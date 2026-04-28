import { prisma } from "@/lib/prisma";

export async function getPricelistOptions() {
    const [pnPe, tipeEtc, tipeFitPe, tipeFitJis] = await Promise.all([
        prisma.$queryRaw<Array<{ pn: string }>>`SELECT DISTINCT pn FROM tb_pipa_pe ORDER BY pn`,
        prisma.$queryRaw<Array<{ tipe_pipa: string }>>`SELECT DISTINCT tipe_pipa FROM tb_pipa_etc ORDER BY tipe_pipa`,
        prisma.$queryRaw<Array<{ tipe_fit: string }>>`SELECT DISTINCT tipe_fit FROM tb_fhdpe ORDER BY tipe_fit`,
        prisma.$queryRaw<Array<{ tipe_fit: string }>>`SELECT DISTINCT tipe_fit FROM tb_fjis ORDER BY tipe_fit`,
    ]);

    return {
        pnPe: pnPe.map((r) => r.pn),
        tipeEtc: tipeEtc.map((r) => r.tipe_pipa),
        tipeFitPe: tipeFitPe.map((r) => r.tipe_fit),
        tipeFitJis: tipeFitJis.map((r) => r.tipe_fit),
    };
}

export async function getPipaPeByPn(pn: string) {
    if (!pn) return [];
    return prisma.$queryRaw<Array<{ size: string; berat: number }>>`
        SELECT size, berat
        FROM tb_pipa_pe
        WHERE pn = ${pn}
        ORDER BY size
    `;
}

export async function getPipaEtcByTipe(tipePipa: string) {
    if (!tipePipa) return [];
    return prisma.$queryRaw<Array<{ nama_pipa: string; size_pipa: string; harga_pipa: bigint | number }>>`
        SELECT nama_pipa, size_pipa, harga_pipa
        FROM tb_pipa_etc
        WHERE tipe_pipa = ${tipePipa}
        ORDER BY nama_pipa, size_pipa
    `;
}

export async function getFitPeByType(tipeFit: string) {
    if (!tipeFit) return [];
    return prisma.$queryRaw<Array<{ nama_fit: string; size_fit: string; harga_fit: bigint | number }>>`
        SELECT nama_fit, size_fit, harga_fit
        FROM tb_fhdpe
        WHERE tipe_fit = ${tipeFit}
        ORDER BY nama_fit, size_fit
    `;
}

export async function getFitJisByType(tipeFit: string) {
    if (!tipeFit) return [];
    return prisma.$queryRaw<Array<{ nama_fit: string; size_fit: string; harga_fit: bigint | number }>>`
        SELECT nama_fit, size_fit, harga_fit
        FROM tb_fjis
        WHERE tipe_fit = ${tipeFit}
        ORDER BY nama_fit, size_fit
    `;
}
