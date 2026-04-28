import { prisma } from "@/lib/prisma";

function buildCollationJoin(nameExpr: string): string {
    return `c.nama COLLATE utf8mb4_general_ci = TRIM(${nameExpr}) COLLATE utf8mb4_general_ci`;
}

export async function syncCustomerIds(table: "ph" | "kp" | "sales_order", nameColumn: "cust" | "nama_cust") {
    const sql = `
        UPDATE ${table} t
        INNER JOIN customers c
            ON ${buildCollationJoin(`t.${nameColumn}`)}
        SET t.customer_id = c.id_customer
        WHERE (t.customer_id IS NULL OR t.customer_id = 0)
          AND t.${nameColumn} IS NOT NULL
          AND TRIM(t.${nameColumn}) <> ''
    `;
    const updated = await prisma.$executeRawUnsafe(sql);
    return { updated: Number(updated) };
}

export async function syncSalesOrderSalesFromCustomer() {
    const updatedFromSalesId = await prisma.$executeRawUnsafe(`
        UPDATE sales_order so
        INNER JOIN sales s ON s.id_sales = so.sales_id
        SET so.sales = s.nama
        WHERE so.sales_id IS NOT NULL
          AND (so.sales IS NULL OR TRIM(so.sales) = '')
    `);

    const updatedFromPrimary = await prisma.$executeRawUnsafe(`
        UPDATE sales_order so
        INNER JOIN customers c
            ON c.nama COLLATE utf8mb4_general_ci = TRIM(so.nama_cust) COLLATE utf8mb4_general_ci
        INNER JOIN (
            SELECT customer_id, sales_id
            FROM customer_sales
            WHERE is_primary = 1
        ) map ON map.customer_id = c.id_customer
        INNER JOIN sales s ON s.id_sales = map.sales_id
        SET
            so.sales_id = map.sales_id,
            so.sales = s.nama
        WHERE (so.sales_id IS NULL OR so.sales_id = 0)
          AND (so.sales IS NULL OR TRIM(so.sales) = '')
          AND so.nama_cust IS NOT NULL
          AND TRIM(so.nama_cust) <> ''
    `);

    const updatedFromMinSales = await prisma.$executeRawUnsafe(`
        UPDATE sales_order so
        INNER JOIN customers c
            ON c.nama COLLATE utf8mb4_general_ci = TRIM(so.nama_cust) COLLATE utf8mb4_general_ci
        INNER JOIN (
            SELECT customer_id, MIN(sales_id) AS sales_id
            FROM customer_sales
            WHERE customer_id NOT IN (
                SELECT customer_id FROM customer_sales WHERE is_primary = 1
            )
            GROUP BY customer_id
        ) map ON map.customer_id = c.id_customer
        INNER JOIN sales s ON s.id_sales = map.sales_id
        SET
            so.sales_id = map.sales_id,
            so.sales = s.nama
        WHERE (so.sales_id IS NULL OR so.sales_id = 0)
          AND (so.sales IS NULL OR TRIM(so.sales) = '')
          AND so.nama_cust IS NOT NULL
          AND TRIM(so.nama_cust) <> ''
    `);

    const remainingRows = await prisma.$queryRaw<Array<{ total: bigint | number }>>`
        SELECT COUNT(*) AS total
        FROM sales_order
        WHERE (sales IS NULL OR TRIM(sales) = '')
          AND nama_cust IS NOT NULL
          AND TRIM(nama_cust) <> ''
    `;

    return {
        updatedFromSalesId: Number(updatedFromSalesId),
        updatedFromCustomer: Number(updatedFromPrimary) + Number(updatedFromMinSales),
        remainingBlank: Number(remainingRows[0]?.total ?? 0),
    };
}
