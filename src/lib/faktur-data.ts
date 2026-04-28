import { prisma } from "@/lib/prisma";

const PAGE_SIZE = 25;
const STUCK_PAGE_SIZE = 10;

export type FakturFilters = {
    year: number;
    month: number;
    salesId: number | null;
    search: string;
    page: number;
};

export type FakturRow = {
    id: number;
    noFaktur: string;
    tglFaktur: Date;
    customer: string;
    nilaiFaktur: number;
    noSo: string;
    salesDisplay: string;
};

export function normalizeFakturFilters(params: {
    tahun?: string;
    bulan?: string;
    sales?: string;
    search?: string;
    page?: string;
}): FakturFilters {
    const year = Number(params.tahun ?? new Date().getFullYear());
    const month = Number(params.bulan ?? "0");
    const salesId = Number(params.sales ?? "");
    const page = Number(params.page ?? "1");

    return {
        year: Number.isInteger(year) && year > 0 ? year : new Date().getFullYear(),
        month: Number.isInteger(month) && month >= 1 && month <= 12 ? month : 0,
        salesId: Number.isInteger(salesId) && salesId > 0 ? salesId : null,
        search: (params.search ?? "").trim(),
        page: Number.isInteger(page) && page > 0 ? page : 1,
    };
}

export async function getFakturYears(): Promise<number[]> {
    const rows = await prisma.$queryRaw<Array<{ tahun: number }>>`
        SELECT DISTINCT tahun FROM faktur ORDER BY tahun DESC
    `;
    return rows.map((row) => Number(row.tahun)).filter((year) => Number.isFinite(year));
}

export async function getFakturSalesOptions(): Promise<Array<{ id: number; nama: string }>> {
    const rows = await prisma.$queryRaw<Array<{ id_sales: number; nama: string }>>`
        SELECT id_sales, nama
        FROM sales
        WHERE is_active = 1
        ORDER BY nama
    `;
    return rows.map((row) => ({ id: row.id_sales, nama: row.nama }));
}

export async function getFakturSummary(filters: FakturFilters) {
    if (filters.salesId === null && filters.month === 0) {
        const rows = await prisma.$queryRaw<Array<{ total_nilai: bigint | number }>>`
            SELECT COALESCE(SUM(nilai_faktur), 0) AS total_nilai
            FROM faktur
            WHERE tahun = ${filters.year}
        `;
        return {
            grandTotal: Number(rows[0]?.total_nilai ?? 0),
            salesTotals: [] as Array<{ salesDisplay: string; totalNilai: number }>,
        };
    }

    const rows = await prisma.$queryRawUnsafe<Array<{ sales_display: string | null; total_nilai: bigint | number }>>(
        `SELECT COALESCE(s.nama, f.sales_name) AS sales_display, SUM(f.nilai_faktur) AS total_nilai
         FROM faktur f
         LEFT JOIN sales s ON f.sales_id = s.id_sales
         WHERE f.tahun = ?
           ${filters.salesId !== null ? "AND f.sales_id = ?" : ""}
           ${filters.month > 0 ? "AND MONTH(f.tgl_faktur) = ?" : ""}
         GROUP BY sales_display`,
        ...[
            filters.year,
            ...(filters.salesId !== null ? [filters.salesId] : []),
            ...(filters.month > 0 ? [filters.month] : []),
        ]
    );

    return {
        grandTotal: null as number | null,
        salesTotals: rows.map((row) => ({
            salesDisplay: row.sales_display ?? "-",
            totalNilai: Number(row.total_nilai ?? 0),
        })),
    };
}

export async function getFakturRows(filters: FakturFilters) {
    const whereParts = ["f.tahun = ?"];
    const args: Array<number | string> = [filters.year];

    if (filters.salesId !== null) {
        whereParts.push("f.sales_id = ?");
        args.push(filters.salesId);
    }
    if (filters.month > 0) {
        whereParts.push("MONTH(f.tgl_faktur) = ?");
        args.push(filters.month);
    }
    if (filters.search !== "") {
        whereParts.push("(f.no_faktur LIKE ? OR f.customer LIKE ? OR f.no_so LIKE ?)");
        const like = `%${filters.search}%`;
        args.push(like, like, like);
    }

    const whereSql = whereParts.join(" AND ");
    const offset = (filters.page - 1) * PAGE_SIZE;

    const countRows = await prisma.$queryRawUnsafe<Array<{ total: bigint | number }>>(
        `SELECT COUNT(*) AS total
         FROM faktur f
         LEFT JOIN sales s ON f.sales_id = s.id_sales
         WHERE ${whereSql}`,
        ...args
    );
    const totalRows = Number(countRows[0]?.total ?? 0);
    const totalPages = Math.max(1, Math.ceil(totalRows / PAGE_SIZE));

    const rows = await prisma.$queryRawUnsafe<
        Array<{
            id: number;
            no_faktur: string;
            tgl_faktur: Date;
            customer: string;
            nilai_faktur: bigint | number;
            no_so: string;
            sales_display: string | null;
        }>
    >(
        `SELECT
            f.id,
            f.no_faktur,
            f.tgl_faktur,
            f.customer,
            f.nilai_faktur,
            f.no_so,
            COALESCE(s.nama, f.sales_name) AS sales_display
         FROM faktur f
         LEFT JOIN sales s ON f.sales_id = s.id_sales
         WHERE ${whereSql}
         ORDER BY CAST(f.no_faktur AS UNSIGNED) DESC, f.id DESC
         LIMIT ? OFFSET ?`,
        ...args,
        PAGE_SIZE,
        offset
    );

    return {
        rows: rows.map((row) => ({
            id: row.id,
            noFaktur: row.no_faktur,
            tglFaktur: row.tgl_faktur,
            customer: row.customer,
            nilaiFaktur: Number(row.nilai_faktur ?? 0),
            noSo: row.no_so,
            salesDisplay: row.sales_display ?? "-",
        })) as FakturRow[],
        totalRows,
        totalPages,
        pageSize: PAGE_SIZE,
    };
}

export async function getStuckSoRows(year: number, customer: string, page: number) {
    const safePage = Number.isInteger(page) && page > 0 ? page : 1;
    const offset = (safePage - 1) * STUCK_PAGE_SIZE;
    const whereCustomer = customer.trim();

    const countRows = await prisma.$queryRawUnsafe<Array<{ total: bigint | number }>>(
        `SELECT COUNT(*) AS total
         FROM sales_order so
         WHERE so.tahun = ?
           AND so.tanggal IS NOT NULL
           AND so.tanggal <> '0000-00-00'
           AND DATEDIFF(CURDATE(), so.tanggal) >= 30
           AND NOT EXISTS (SELECT 1 FROM faktur f WHERE f.no_so = so.nomor_so)
           ${whereCustomer !== "" ? "AND so.nama_cust LIKE ?" : ""}`,
        ...[year, ...(whereCustomer !== "" ? [`%${whereCustomer}%`] : [])]
    );

    const totalRows = Number(countRows[0]?.total ?? 0);
    const totalPages = Math.max(1, Math.ceil(totalRows / STUCK_PAGE_SIZE));

    const rows = await prisma.$queryRawUnsafe<
        Array<{ tanggal: Date | null; nomor_so: string; nama_cust: string | null; age_days: number }>
    >(
        `SELECT
            so.tanggal,
            so.nomor_so,
            so.nama_cust,
            DATEDIFF(CURDATE(), so.tanggal) AS age_days
         FROM sales_order so
         WHERE so.tahun = ?
           AND so.tanggal IS NOT NULL
           AND so.tanggal <> '0000-00-00'
           AND DATEDIFF(CURDATE(), so.tanggal) >= 30
           AND NOT EXISTS (SELECT 1 FROM faktur f WHERE f.no_so = so.nomor_so)
           ${whereCustomer !== "" ? "AND so.nama_cust LIKE ?" : ""}
         ORDER BY age_days DESC, so.tanggal ASC
         LIMIT ? OFFSET ?`,
        ...[year, ...(whereCustomer !== "" ? [`%${whereCustomer}%`] : []), STUCK_PAGE_SIZE, offset]
    );

    return {
        rows,
        totalRows,
        totalPages,
        pageSize: STUCK_PAGE_SIZE,
        page: safePage,
    };
}
