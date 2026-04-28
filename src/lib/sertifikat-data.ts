import { prisma } from "@/lib/prisma";
import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";

const PAGE_SIZE = 20;

export type SertifikatFilters = {
    q: string;
    status: "all" | "expired" | "expiring" | "active" | "no_expiry";
    page: number;
};

export function normalizeSertifikatFilters(params: {
    q?: string;
    status?: string;
    page?: string;
}): SertifikatFilters {
    const status = params.status ?? "all";
    const allowed = new Set(["all", "expired", "expiring", "active", "no_expiry"]);
    return {
        q: (params.q ?? "").trim(),
        status: allowed.has(status) ? (status as SertifikatFilters["status"]) : "all",
        page: Math.max(1, Number(params.page ?? "1") || 1),
    };
}

export type SertifikatRow = {
    id: number;
    nama: string;
    nomor: string;
    tanggalBerlaku: Date;
    tanggalKadaluwarsa: Date;
    catatan: string | null;
    filePdf: string | null;
};

export async function getSertifikatRows(filters: SertifikatFilters) {
    const today = new Date();
    const todayStr = today.toISOString().slice(0, 10);
    const threeMonths = new Date(today);
    threeMonths.setMonth(threeMonths.getMonth() + 3);
    const threeMonthsStr = threeMonths.toISOString().slice(0, 10);

    const where: string[] = [];
    const args: Array<string | number> = [];

    if (filters.q !== "") {
        where.push("(nama_sertifikat LIKE ? OR nomor_sertifikat LIKE ? OR catatan LIKE ?)");
        const like = `%${filters.q}%`;
        args.push(like, like, like);
    }

    if (filters.status === "expired") {
        where.push("tanggal_kadaluwarsa < ? AND tanggal_kadaluwarsa <> '2999-12-31'");
        args.push(todayStr);
    } else if (filters.status === "expiring") {
        where.push("tanggal_kadaluwarsa >= ? AND tanggal_kadaluwarsa <= ? AND tanggal_kadaluwarsa <> '2999-12-31'");
        args.push(todayStr, threeMonthsStr);
    } else if (filters.status === "active") {
        where.push("tanggal_kadaluwarsa > ? AND tanggal_kadaluwarsa <> '2999-12-31'");
        args.push(threeMonthsStr);
    } else if (filters.status === "no_expiry") {
        where.push("tanggal_kadaluwarsa = '2999-12-31'");
    }

    const whereSql = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";
    const offset = (filters.page - 1) * PAGE_SIZE;

    const countRows = await prisma.$queryRawUnsafe<Array<{ total: bigint | number }>>(
        `SELECT COUNT(*) AS total FROM sertifikat ${whereSql}`,
        ...args
    );
    const totalRows = Number(countRows[0]?.total ?? 0);
    const totalPages = Math.max(1, Math.ceil(totalRows / PAGE_SIZE));

    const rows = await prisma.$queryRawUnsafe<
        Array<{
            id: number;
            nama_sertifikat: string;
            nomor_sertifikat: string;
            tanggal_berlaku: Date;
            tanggal_kadaluwarsa: Date;
            catatan: string | null;
            file_pdf: string | null;
        }>
    >(
        `SELECT *
         FROM sertifikat
         ${whereSql}
         ORDER BY tanggal_kadaluwarsa ASC, id DESC
         LIMIT ? OFFSET ?`,
        ...args,
        PAGE_SIZE,
        offset
    );

    return {
        rows: rows.map((r) => ({
            id: r.id,
            nama: r.nama_sertifikat,
            nomor: r.nomor_sertifikat,
            tanggalBerlaku: r.tanggal_berlaku,
            tanggalKadaluwarsa: r.tanggal_kadaluwarsa,
            catatan: r.catatan,
            filePdf: r.file_pdf,
        })) as SertifikatRow[],
        totalRows,
        totalPages,
        pageSize: PAGE_SIZE,
        today: todayStr,
        threeMonths: threeMonthsStr,
    };
}

export async function saveSertifikat(formData: FormData): Promise<void> {
    const id = Number(formData.get("id") ?? "0");
    const nama = String(formData.get("nama") ?? "").trim();
    const nomor = String(formData.get("nomor") ?? "").trim();
    const berlaku = String(formData.get("berlaku") ?? "").trim();
    const kadaluwarsa = String(formData.get("kadaluwarsa") ?? "").trim();
    const catatan = String(formData.get("catatan") ?? "").trim();
    const tanpaKadaluarsa = String(formData.get("tanpa_kadaluwarsa") ?? "") === "on";
    const effectiveExpire = tanpaKadaluarsa ? "2999-12-31" : kadaluwarsa;
    const fileInput = formData.get("pdf_file");

    if (!nama || !nomor || !berlaku || !effectiveExpire) {
        throw new Error("Data sertifikat belum lengkap.");
    }

    let uploadedFileName: string | null = null;
    if (fileInput instanceof File && fileInput.size > 0) {
        const isPdf = fileInput.type === "application/pdf" || fileInput.name.toLowerCase().endsWith(".pdf");
        if (!isPdf) {
            throw new Error("File harus PDF.");
        }
        if (fileInput.size > 5 * 1024 * 1024) {
            throw new Error("Ukuran file maksimum 5MB.");
        }

        const uploadDir = path.join(process.cwd(), "public", "uploads", "sertifikat");
        await fs.mkdir(uploadDir, { recursive: true });

        const randomPart = crypto.randomBytes(8).toString("hex");
        uploadedFileName = `sertifikat-${Date.now()}-${randomPart}.pdf`;
        const targetPath = path.join(uploadDir, uploadedFileName);
        const buffer = Buffer.from(await fileInput.arrayBuffer());
        await fs.writeFile(targetPath, buffer);
    }

    if (id > 0) {
        const existingRows = await prisma.$queryRaw<Array<{ file_pdf: string | null }>>`
            SELECT file_pdf FROM sertifikat WHERE id = ${id} LIMIT 1
        `;
        const existingFile = existingRows[0]?.file_pdf ?? null;

        await prisma.$executeRaw`
            UPDATE sertifikat
            SET nama_sertifikat = ${nama},
                nomor_sertifikat = ${nomor},
                tanggal_berlaku = ${berlaku},
                tanggal_kadaluwarsa = ${effectiveExpire},
                catatan = ${catatan || null},
                file_pdf = ${uploadedFileName ?? existingFile}
            WHERE id = ${id}
        `;

        if (uploadedFileName && existingFile && existingFile !== uploadedFileName) {
            const oldPath = path.join(process.cwd(), "public", "uploads", "sertifikat", existingFile);
            await fs.unlink(oldPath).catch(() => undefined);
        }
        return;
    }

    await prisma.$executeRaw`
        INSERT INTO sertifikat
            (nama_sertifikat, nomor_sertifikat, tanggal_berlaku, tanggal_kadaluwarsa, catatan, file_pdf)
        VALUES
            (${nama}, ${nomor}, ${berlaku}, ${effectiveExpire}, ${catatan || null}, ${uploadedFileName})
    `;
}

export async function deleteSertifikat(id: number): Promise<void> {
    if (!id) {
        throw new Error("ID sertifikat tidak valid.");
    }
    const existingRows = await prisma.$queryRaw<Array<{ file_pdf: string | null }>>`
        SELECT file_pdf FROM sertifikat WHERE id = ${id} LIMIT 1
    `;
    const existingFile = existingRows[0]?.file_pdf ?? null;

    await prisma.$executeRaw`DELETE FROM sertifikat WHERE id = ${id}`;
    if (existingFile) {
        const filePath = path.join(process.cwd(), "public", "uploads", "sertifikat", existingFile);
        await fs.unlink(filePath).catch(() => undefined);
    }
}

export function getSertifikatStatus(expiredDate: Date, today: string, threeMonths: string): {
    label: string;
    className: string;
} {
    const exp = expiredDate.toISOString().slice(0, 10);
    if (exp === "2999-12-31") {
        return { label: "Tanpa Kadaluarsa", className: "badge" };
    }
    if (exp < today) {
        return { label: "Kadaluarsa", className: "badge" };
    }
    if (exp <= threeMonths) {
        return { label: "Akan Kadaluarsa", className: "badge" };
    }
    return { label: "Aktif", className: "badge ok" };
}
