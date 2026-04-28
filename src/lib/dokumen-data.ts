import { prisma } from "@/lib/prisma";

type DocKey =
    | "surat_dukungan"
    | "surat_garansi_pabrik"
    | "surat_penunjukan_keagenan"
    | "surat_perjanjian_kerjasama"
    | "packing_list";

const configs: Record<DocKey, { title: string; noColumn: string; dateColumn: string; customerColumn: string }> = {
    surat_dukungan: {
        title: "Surat Dukungan",
        noColumn: "no_surduk",
        dateColumn: "tanggal",
        customerColumn: "cust",
    },
    surat_garansi_pabrik: {
        title: "Surat Garansi Pabrik",
        noColumn: "no_surat_garansi",
        dateColumn: "tanggal",
        customerColumn: "cust",
    },
    surat_penunjukan_keagenan: {
        title: "Surat Penunjukan Keagenan",
        noColumn: "no_spk",
        dateColumn: "tanggal_surat",
        customerColumn: "agen_nama",
    },
    surat_perjanjian_kerjasama: {
        title: "Surat Perjanjian Kerjasama",
        noColumn: "no_spk",
        dateColumn: "tanggal",
        customerColumn: "nama_cust",
    },
    packing_list: {
        title: "Packing List",
        noColumn: "no_po",
        dateColumn: "tanggal",
        customerColumn: "cust",
    },
};

export function normalizeDokumenFilters(params: { jenis?: string; q?: string; page?: string }) {
    const jenis = (params.jenis ?? "surat_dukungan") as DocKey;
    return {
        jenis: (Object.keys(configs) as DocKey[]).includes(jenis) ? jenis : "surat_dukungan",
        q: (params.q ?? "").trim(),
        page: Math.max(1, Number(params.page ?? "1") || 1),
    };
}

export async function getDokumenSummary() {
    const rows = await prisma.$queryRaw<
        Array<{
            surat_dukungan: bigint | number;
            surat_garansi_pabrik: bigint | number;
            surat_penunjukan_keagenan: bigint | number;
            surat_perjanjian_kerjasama: bigint | number;
            packing_list: bigint | number;
        }>
    >`
        SELECT
            (SELECT COUNT(*) FROM surat_dukungan) AS surat_dukungan,
            (SELECT COUNT(*) FROM surat_garansi_pabrik) AS surat_garansi_pabrik,
            (SELECT COUNT(*) FROM surat_penunjukan_keagenan) AS surat_penunjukan_keagenan,
            (SELECT COUNT(*) FROM surat_perjanjian_kerjasama) AS surat_perjanjian_kerjasama,
            (SELECT COUNT(*) FROM packing_list) AS packing_list
    `;
    return rows[0];
}

export async function getDokumenRows(filters: { jenis: DocKey; q: string; page: number }) {
    const cfg = configs[filters.jenis];
    const whereSql = filters.q !== "" ? `WHERE ${cfg.noColumn} LIKE ? OR ${cfg.customerColumn} LIKE ?` : "";
    const args: string[] = filters.q !== "" ? [`%${filters.q}%`, `%${filters.q}%`] : [];
    const perPage = 20;
    const offset = (filters.page - 1) * perPage;

    const countRows = await prisma.$queryRawUnsafe<Array<{ total: bigint | number }>>(
        `SELECT COUNT(*) AS total FROM ${filters.jenis} ${whereSql}`,
        ...args
    );
    const totalRows = Number(countRows[0]?.total ?? 0);
    const totalPages = Math.max(1, Math.ceil(totalRows / perPage));

    const rows = await prisma.$queryRawUnsafe<
        Array<{ id: number; no_doc: string | null; tgl_doc: Date | null; cust_doc: string | null }>
    >(
        `SELECT
            id,
            ${cfg.noColumn} AS no_doc,
            ${cfg.dateColumn} AS tgl_doc,
            ${cfg.customerColumn} AS cust_doc
         FROM ${filters.jenis}
         ${whereSql}
         ORDER BY id DESC
         LIMIT ? OFFSET ?`,
        ...args,
        perPage,
        offset
    );

    return { rows, totalRows, totalPages, pageSize: perPage, title: cfg.title };
}
