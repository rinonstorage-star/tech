import Link from "next/link";
import { formatNumber } from "@/lib/format";
import { getCustomerRows, normalizeCustomerFilters } from "@/lib/customer-data";

type CustomerPageProps = {
    searchParams: Promise<{ q?: string; page?: string }>;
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

export default async function CustomerPage({ searchParams }: CustomerPageProps) {
    const params = await searchParams;
    const filters = normalizeCustomerFilters(params);
    const result = await getCustomerRows(filters);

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
                        <Link href="/customer" className="nav-link active">Customer</Link>
                    </nav>
                </div>
            </header>

            <main className="main">
                <div className="container">
                    <section className="section">
                        <div className="section-title">Master Customer</div>
                        <form className="filters">
                            <input name="q" defaultValue={filters.q} placeholder="Cari customer..." />
                            <button type="submit">Cari</button>
                        </form>

                        <div className="table-wrap">
                            <table>
                                <thead>
                                    <tr>
                                        <th>No</th>
                                        <th>Nama Customer</th>
                                        <th>Status</th>
                                        <th>Primary Sales</th>
                                        <th>Semua Sales</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {result.rows.length === 0 ? (
                                        <tr><td colSpan={5}>Data tidak ditemukan.</td></tr>
                                    ) : result.rows.map((row, idx) => (
                                        <tr key={row.id_customer}>
                                            <td>{formatNumber((filters.page - 1) * result.pageSize + idx + 1)}</td>
                                            <td>{row.nama}</td>
                                            <td><span className={`badge ${row.is_active ? "ok" : ""}`}>{row.is_active ? "Aktif" : "Nonaktif"}</span></td>
                                            <td>{row.primary_sales ?? "-"}</td>
                                            <td>{row.sales_names ?? "-"}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        <div className="pager">
                            <div className="muted">Total {formatNumber(result.totalRows)} data, page {filters.page} / {result.totalPages}</div>
                            <div className="pager-links">
                                <Link className="pager-link" href={`/customer${buildQuery({ q: filters.q, page: 1 })}`}>First</Link>
                                <Link className="pager-link" href={`/customer${buildQuery({ q: filters.q, page: prevPage })}`}>Prev</Link>
                                <Link className="pager-link" href={`/customer${buildQuery({ q: filters.q, page: nextPage })}`}>Next</Link>
                                <Link className="pager-link" href={`/customer${buildQuery({ q: filters.q, page: result.totalPages })}`}>Last</Link>
                            </div>
                        </div>
                    </section>
                </div>
            </main>
        </>
    );
}
