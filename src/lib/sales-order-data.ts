import { prisma } from "@/lib/prisma";

const PAGE_SIZE = 25;

export type SalesOrderFilters = {
    year: number | null;
    month: number;
    keyword: string;
    salesId: number | null;
    page: number;
};

export type SalesOrderRow = {
    id: number;
    tahun: number | null;
    tanggal: Date | null;
    nomorSo: string;
    namaCust: string | null;
    customerId: number | null;
    namaBarang: string | null;
    nomorPo: string | null;
    suratJalan: string | null;
    salesName: string | null;
    salesId: number | null;
    hasFaktur: boolean;
};

export type SalesOrderResult = {
    rows: SalesOrderRow[];
    totalRows: number;
    totalPages: number;
};

export type SalesOrderInput = {
    id?: number;
    tahun: number | null;
    tanggal: string;
    nomorSo: string;
    customerId: number;
    salesId: number | null;
    namaBarang: string;
    nomorPo: string;
    sj1: string;
};

type CountRow = { total: bigint | number };

function normalizeMonth(month: number): number {
    if (Number.isInteger(month) && month >= 1 && month <= 12) {
        return month;
    }
    return 0;
}

export function normalizeSalesOrderFilters(searchParams: {
    tahun?: string;
    bulan?: string;
    q?: string;
    sales?: string;
    page?: string;
}): SalesOrderFilters {
    const yearParam = searchParams.tahun ?? "";
    const monthParam = Number(searchParams.bulan ?? "0");
    const pageParam = Number(searchParams.page ?? "1");
    const salesParam = Number(searchParams.sales ?? "");

    return {
        year: yearParam === "null" || yearParam === "" ? null : Number(yearParam),
        month: normalizeMonth(monthParam),
        keyword: (searchParams.q ?? "").trim(),
        salesId: Number.isInteger(salesParam) && salesParam > 0 ? salesParam : null,
        page: Number.isInteger(pageParam) && pageParam > 0 ? pageParam : 1,
    };
}

export async function getSalesOrderYears(): Promise<number[]> {
    const rows = await prisma.$queryRaw<Array<{ tahun: number }>>`
        SELECT DISTINCT tahun
        FROM sales_order
        WHERE tahun IS NOT NULL
        ORDER BY tahun DESC
    `;
    return rows.map((row) => Number(row.tahun)).filter((year) => Number.isFinite(year));
}

export async function hasNullYearSalesOrder(): Promise<boolean> {
    const rows = await prisma.$queryRaw<Array<{ has_null: number }>>`
        SELECT CASE WHEN EXISTS(
            SELECT 1 FROM sales_order WHERE tahun IS NULL
        ) THEN 1 ELSE 0 END AS has_null
    `;
    return Number(rows[0]?.has_null ?? 0) === 1;
}

export async function getSalesOptions(): Promise<Array<{ id: number; nama: string }>> {
    const rows = await prisma.$queryRaw<Array<{ id_sales: number; nama: string }>>`
        SELECT id_sales, nama
        FROM sales
        WHERE is_active = 1
        ORDER BY nama
    `;
    return rows.map((row) => ({ id: row.id_sales, nama: row.nama }));
}

export async function getSalesOrderRows(filters: SalesOrderFilters): Promise<SalesOrderResult> {
    const whereParts: string[] = [];
    const params: Array<number | string> = [];

    if (filters.year === null) {
        whereParts.push("sj.tahun IS NULL");
    } else {
        whereParts.push("sj.tahun = ?");
        params.push(filters.year);
    }

    if (filters.keyword !== "") {
        whereParts.push("(sj.nomor_so LIKE ? OR sj.nama_cust LIKE ? OR sj.nama_barang LIKE ? OR sj.nomor_po LIKE ? OR sj.sj1 LIKE ?)");
        const like = `%${filters.keyword}%`;
        params.push(like, like, like, like, like);
    }

    if (filters.month > 0) {
        whereParts.push("MONTH(sj.tanggal) = ?");
        params.push(filters.month);
    }

    if (filters.salesId !== null) {
        whereParts.push("sj.sales_id = ?");
        params.push(filters.salesId);
    }

    const whereSql = whereParts.join(" AND ");
    const offset = (filters.page - 1) * PAGE_SIZE;

    const countRows = await prisma.$queryRawUnsafe<Array<CountRow>>(
        `SELECT COUNT(*) AS total
         FROM sales_order sj
         WHERE ${whereSql}`,
        ...params
    );
    const totalRows = Number(countRows[0]?.total ?? 0);
    const totalPages = Math.max(1, Math.ceil(totalRows / PAGE_SIZE));

    const dataRows = await prisma.$queryRawUnsafe<
        Array<{
            id: number;
            tahun: number | null;
            tanggal: Date | null;
            nomor_so: string;
            nama_cust: string | null;
            customer_id: number | null;
            nama_barang: string | null;
            nomor_po: string | null;
            sj1: string | null;
            sales_display: string | null;
            sales_id: number | null;
            has_faktur: number;
        }>
    >(
        `SELECT
            sj.id,
            sj.tahun,
            sj.tanggal,
            sj.nomor_so,
            sj.nama_cust,
            sj.customer_id,
            sj.nama_barang,
            sj.nomor_po,
            sj.sj1,
            COALESCE(s.nama, sj.sales) AS sales_display,
            sj.sales_id,
            EXISTS(SELECT 1 FROM faktur f WHERE f.no_so = sj.nomor_so) AS has_faktur
         FROM sales_order sj
         LEFT JOIN sales s ON sj.sales_id = s.id_sales
         WHERE ${whereSql}
         ORDER BY sj.tanggal DESC, sj.id DESC
         LIMIT ? OFFSET ?`,
        ...params,
        PAGE_SIZE,
        offset
    );

    return {
        rows: dataRows.map((row) => ({
            id: row.id,
            tahun: row.tahun,
            tanggal: row.tanggal,
            nomorSo: row.nomor_so,
            namaCust: row.nama_cust,
            customerId: row.customer_id,
            namaBarang: row.nama_barang,
            nomorPo: row.nomor_po,
            suratJalan: row.sj1,
            salesName: row.sales_display,
            salesId: row.sales_id,
            hasFaktur: Number(row.has_faktur) === 1,
        })),
        totalRows,
        totalPages,
    };
}

export const salesOrderPageSize = PAGE_SIZE;

export async function saveSalesOrder(input: SalesOrderInput): Promise<void> {
    const tahun = input.tahun;
    const nomorSo = input.nomorSo.trim();
    const tanggal = input.tanggal.trim();
    const customerId = Number(input.customerId);

    if (!nomorSo || !tanggal || !customerId) {
        throw new Error("Field wajib Sales Order belum lengkap.");
    }

    const customerRows = await prisma.$queryRaw<Array<{ nama: string }>>`
        SELECT nama FROM customers WHERE id_customer = ${customerId} LIMIT 1
    `;
    if (customerRows.length === 0) {
        throw new Error("Customer tidak ditemukan.");
    }
    const customerName = customerRows[0].nama;

    const salesId = input.salesId && input.salesId > 0 ? input.salesId : null;
    const salesRows =
        salesId !== null
            ? await prisma.$queryRaw<Array<{ nama: string }>>`
                  SELECT nama FROM sales WHERE id_sales = ${salesId} LIMIT 1
              `
            : [];
    const salesName = salesRows[0]?.nama ?? null;

    const duplicate = await prisma.$queryRaw<Array<{ total: bigint | number }>>`
        SELECT COUNT(*) AS total
        FROM sales_order
        WHERE nomor_so = ${nomorSo}
          AND (${input.id ?? 0} = 0 OR id <> ${input.id ?? 0})
    `;
    if (Number(duplicate[0]?.total ?? 0) > 0) {
        throw new Error("Nomor SO sudah dipakai.");
    }

    if (input.id && input.id > 0) {
        await prisma.$executeRaw`
            UPDATE sales_order
            SET tahun = ${tahun},
                tanggal = ${tanggal},
                nomor_so = ${nomorSo},
                nama_cust = ${customerName},
                customer_id = ${customerId},
                sales_id = ${salesId},
                sales = ${salesName},
                nama_barang = ${input.namaBarang || null},
                nomor_po = ${input.nomorPo || null},
                sj1 = ${input.sj1 || null}
            WHERE id = ${input.id}
        `;
        return;
    }

    await prisma.$executeRaw`
        INSERT INTO sales_order
            (tahun, tanggal, nomor_so, nama_cust, customer_id, sales_id, sales, nama_barang, nomor_po, sj1)
        VALUES
            (${tahun}, ${tanggal}, ${nomorSo}, ${customerName}, ${customerId}, ${salesId}, ${salesName}, ${input.namaBarang || null}, ${input.nomorPo || null}, ${input.sj1 || null})
    `;
}

export async function deleteSalesOrder(id: number): Promise<void> {
    if (!id) {
        throw new Error("ID tidak valid.");
    }
    await prisma.$executeRaw`DELETE FROM sales_order WHERE id = ${id}`;
}
