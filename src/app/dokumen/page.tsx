import Link from "next/link";
import { formatDate, formatNumber } from "@/lib/format";
import { getDokumenRows, getDokumenSummary, normalizeDokumenFilters } from "@/lib/dokumen-data";

type DokumenPageProps = {
    searchParams: Promise<{ jenis?: string; q?: string; page?: string }>;
};

function buildQuery(params: Record<string, string | number | null | undefined>): string {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
        if (value === undefined || value === null || value === "") return;
        query.set(key, String(value));
    });
    const text = query.toString();
    return text === "" ? "" : `?${text}`;
}

export default async function DokumenPage({ searchParams }: DokumenPageProps) {
    const params = await searchParams;
    const filters = normalizeDokumenFilters(params);
    const [summary, result] = await Promise.all([getDokumenSummary(), getDokumenRows(filters)]);

    const prevPage = Math.max(1, filters.page - 1);
    const nextPage = Math.min(result.totalPages, filters.page + 1);

    return (
        <>
            <header className="top-nav">
                <div className="container top-nav-inner">
                    <div className="brand">Tech Dashboard</div>
                    <nav className="nav-links">
                        <Link href="/" className="nav-link">Dashboard</Link>
                        <Link href="/sales-order" className="nav-link">Sales Order</Link>
                        <Link href="/ph" className="nav-link">PH</Link>
                        <Link href="/kp" className="nav-link">KP</Link>
                        <Link href="/faktur" className="nav-link">Faktur</Link>
                        <Link href="/sertifikat" className="nav-link">Sertifikat</Link>
                        <Link href="/pricelist" className="nav-link">Pricelist</Link>
                        <Link href="/customer" className="nav-link">Customer</Link>
                        <Link href="/dokumen" className="nav-link active">Dokumen</Link>
                    </nav>
                </div>
            </header>

            <main className="main">
                <div className="container">
                    <section className="section">
                        <div className="section-title">Ringkasan Dokumen</div>
                        <div className="grid-cards" style={{ marginTop: 12 }}>
                            <div className="card"><div className="card-title">Surat Dukungan</div><div className="card-value">{formatNumber(Number(summary.surat_dukungan ?? 0))}</div></div>
                            <div className="card"><div className="card-title">Surat Garansi Pabrik</div><div className="card-value">{formatNumber(Number(summary.surat_garansi_pabrik ?? 0))}</div></div>
                            <div className="card"><div className="card-title">Penunjukan Keagenan</div><div className="card-value">{formatNumber(Number(summary.surat_penunjukan_keagenan ?? 0))}</div></div>
                            <div className="card"><div className="card-title">Perjanjian Kerjasama</div><div className="card-value">{formatNumber(Number(summary.surat_perjanjian_kerjasama ?? 0))}</div></div>
                            <div className="card"><div className="card-title">Packing List</div><div className="card-value">{formatNumber(Number(summary.packing_list ?? 0))}</div></div>
                        </div>
                    </section>

                    <section className="section">
                        <div className="section-title">{result.title}</div>
                        <form className="filters" style={{ marginTop: 12 }}>
                            <select name="jenis" defaultValue={filters.jenis}>
                                <option value="surat_dukungan">Surat Dukungan</option>
                                <option value="surat_garansi_pabrik">Surat Garansi Pabrik</option>
                                <option value="surat_penunjukan_keagenan">Surat Penunjukan Keagenan</option>
                                <option value="surat_perjanjian_kerjasama">Surat Perjanjian Kerjasama</option>
                                <option value="packing_list">Packing List</option>
                            </select>
                            <input name="q" defaultValue={filters.q} placeholder="Cari nomor/customer..." />
                            <button type="submit">Filter</button>
                        </form>

                        <div className="table-wrap" style={{ marginTop: 12 }}>
                            <table>
                                <thead>
                                    <tr>
                                        <th>No</th>
                                        <th>Tanggal</th>
                                        <th>Nomor Dokumen</th>
                                        <th>Customer / Pihak</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {result.rows.length === 0 ? (
                                        <tr><td colSpan={4}>Data tidak ditemukan.</td></tr>
                                    ) : result.rows.map((row, idx) => (
                                        <tr key={row.id}>
                                            <td>{formatNumber((filters.page - 1) * result.pageSize + idx + 1)}</td>
                                            <td>{formatDate(row.tgl_doc)}</td>
                                            <td>{row.no_doc ?? "-"}</td>
                                            <td>{row.cust_doc ?? "-"}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        <div className="pager">
                            <div className="muted">Total {formatNumber(result.totalRows)} data, page {filters.page} / {result.totalPages}</div>
                            <div className="pager-links">
                                <Link className="pager-link" href={`/dokumen${buildQuery({ jenis: filters.jenis, q: filters.q, page: 1 })}`}>First</Link>
                                <Link className="pager-link" href={`/dokumen${buildQuery({ jenis: filters.jenis, q: filters.q, page: prevPage })}`}>Prev</Link>
                                <Link className="pager-link" href={`/dokumen${buildQuery({ jenis: filters.jenis, q: filters.q, page: nextPage })}`}>Next</Link>
                                <Link className="pager-link" href={`/dokumen${buildQuery({ jenis: filters.jenis, q: filters.q, page: result.totalPages })}`}>Last</Link>
                            </div>
                        </div>
                    </section>
                </div>
            </main>
        </>
    );
}
