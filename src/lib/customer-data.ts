import { prisma } from "@/lib/prisma";

const PAGE_SIZE = 25;

export function normalizeCustomerFilters(params: { q?: string; page?: string }) {
    return {
        q: (params.q ?? "").trim(),
        page: Math.max(1, Number(params.page ?? "1") || 1),
    };
}

export async function getCustomerRows(filters: { q: string; page: number }) {
    const whereSql = filters.q !== "" ? "WHERE c.nama LIKE ?" : "";
    const args: Array<string | number> = filters.q !== "" ? [`%${filters.q}%`] : [];
    const offset = (filters.page - 1) * PAGE_SIZE;

    const countRows = await prisma.$queryRawUnsafe<Array<{ total: bigint | number }>>(
        `SELECT COUNT(*) AS total FROM customers c ${whereSql}`,
        ...args
    );
    const totalRows = Number(countRows[0]?.total ?? 0);
    const totalPages = Math.max(1, Math.ceil(totalRows / PAGE_SIZE));

    const rows = await prisma.$queryRawUnsafe<
        Array<{
            id_customer: number;
            nama: string;
            is_active: number;
            sales_names: string | null;
            primary_sales: string | null;
        }>
    >(
        `SELECT
            c.id_customer,
            c.nama,
            c.is_active,
            GROUP_CONCAT(DISTINCT s.nama ORDER BY s.nama SEPARATOR ', ') AS sales_names,
            MAX(CASE WHEN cs.is_primary = 1 THEN s.nama ELSE NULL END) AS primary_sales
         FROM customers c
         LEFT JOIN customer_sales cs ON cs.customer_id = c.id_customer
         LEFT JOIN sales s ON s.id_sales = cs.sales_id
         ${whereSql}
         GROUP BY c.id_customer, c.nama, c.is_active
         ORDER BY c.nama
         LIMIT ? OFFSET ?`,
        ...args,
        PAGE_SIZE,
        offset
    );

    return { rows, totalRows, totalPages, pageSize: PAGE_SIZE };
}
