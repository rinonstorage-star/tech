import { prisma } from "@/lib/prisma";
import { asInt } from "@/lib/format";

export type PipelineStats = {
    ph: number;
    kp: number;
    so: number;
    soInvoiced: number;
    faktur: number;
    fakturValue: number;
};

export type SalesCard = {
    id: number;
    name: string;
    totalValue: number;
    totalPh: number;
    totalKp: number;
};

export async function getAvailableYears(): Promise<number[]> {
    const rows = await prisma.$queryRaw<Array<{ tahun: number }>>`
        SELECT DISTINCT tahun FROM faktur
        UNION
        SELECT DISTINCT tahun FROM ph
        UNION
        SELECT DISTINCT tahun FROM kp
        UNION
        SELECT DISTINCT tahun FROM sales_order WHERE tahun IS NOT NULL
        ORDER BY tahun DESC
    `;

    return rows.map((row) => Number(row.tahun)).filter((year) => Number.isFinite(year));
}

export async function getPipelineStats(year: number): Promise<PipelineStats> {
    const [ph, kp, so, invoiced, faktur] = await Promise.all([
        prisma.$queryRaw<Array<{ total: bigint | number }>>`
            SELECT COUNT(*) AS total FROM ph WHERE tahun = ${year}
        `,
        prisma.$queryRaw<Array<{ total: bigint | number }>>`
            SELECT COUNT(*) AS total FROM kp WHERE tahun = ${year}
        `,
        prisma.$queryRaw<Array<{ total: bigint | number }>>`
            SELECT COUNT(*) AS total FROM sales_order WHERE tahun = ${year}
        `,
        prisma.$queryRaw<Array<{ total: bigint | number }>>`
            SELECT COUNT(*) AS total
            FROM sales_order so
            WHERE so.tahun = ${year}
              AND EXISTS (
                SELECT 1 FROM faktur f WHERE f.no_so = so.nomor_so
              )
        `,
        prisma.$queryRaw<Array<{ total: bigint | number; total_nilai: bigint | number }>>`
            SELECT COUNT(*) AS total, COALESCE(SUM(nilai_faktur), 0) AS total_nilai
            FROM faktur
            WHERE tahun = ${year}
        `,
    ]);

    return {
        ph: asInt(ph[0]?.total),
        kp: asInt(kp[0]?.total),
        so: asInt(so[0]?.total),
        soInvoiced: asInt(invoiced[0]?.total),
        faktur: asInt(faktur[0]?.total),
        fakturValue: asInt(faktur[0]?.total_nilai),
    };
}

export async function getSalesCards(year: number): Promise<SalesCard[]> {
    const rows = await prisma.$queryRaw<
        Array<{
            id_sales: number;
            nama: string;
            total_nilai: bigint | number;
            total_ph: bigint | number;
            total_kp: bigint | number;
        }>
    >`
        SELECT
            s.id_sales,
            s.nama,
            COALESCE(f.total_nilai, 0) AS total_nilai,
            COALESCE(p.total_ph, 0) AS total_ph,
            COALESCE(k.total_kp, 0) AS total_kp
        FROM sales s
        LEFT JOIN (
            SELECT sales_id, SUM(nilai_faktur) AS total_nilai
            FROM faktur
            WHERE tahun = ${year}
            GROUP BY sales_id
        ) f ON f.sales_id = s.id_sales
        LEFT JOIN (
            SELECT sales_id, COUNT(*) AS total_ph
            FROM ph
            WHERE tahun = ${year}
            GROUP BY sales_id
        ) p ON p.sales_id = s.id_sales
        LEFT JOIN (
            SELECT sales_id, COUNT(*) AS total_kp
            FROM kp
            WHERE tahun = ${year}
            GROUP BY sales_id
        ) k ON k.sales_id = s.id_sales
        WHERE s.is_active = 1
        ORDER BY s.nama
    `;

    return rows.map((row) => ({
        id: row.id_sales,
        name: row.nama,
        totalValue: asInt(row.total_nilai),
        totalPh: asInt(row.total_ph),
        totalKp: asInt(row.total_kp),
    }));
}
