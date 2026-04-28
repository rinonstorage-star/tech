import Link from "next/link";
import { formatCurrency, formatDate, formatNumber } from "@/lib/format";
import {
    getFakturRows,
    getFakturSalesOptions,
    getFakturSummary,
    getFakturYears,
    getStuckSoRows,
    normalizeFakturFilters,
} from "@/lib/faktur-data";

type FakturPageProps = {
    searchParams: Promise<{
        tahun?: string;
        bulan?: string;
        sales?: string;
        search?: string;
        page?: string;
        stuck_customer?: string;
        stuck_page?: string;
    }>;
};

function buildQuery(params: Record<string, string | number | null | undefined>): string {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
        if (value === undefined || value === null || value === "") {
            return;
        }
        query.set(key, String(value));
    });
    const text = query.toString();
    return text === "" ? "" : `?${text}`;
}

export default async function FakturPage({ searchParams }: FakturPageProps) {
    const params = await searchParams;
    const filters = normalizeFakturFilters(params);
    const stuckCustomer = (params.stuck_customer ?? "").trim();
    const stuckPage = Number(params.stuck_page ?? "1");

    const [years, salesOptions, summary, fakturResult, stuckResult] = await Promise.all([
        getFakturYears(),
        getFakturSalesOptions(),
        getFakturSummary(filters),
        getFakturRows(filters),
        getStuckSoRows(filters.year, stuckCustomer, Number.isInteger(stuckPage) && stuckPage > 0 ? stuckPage : 1),
    ]);

    const prevPage = Math.max(1, filters.page - 1);
    const nextPage = Math.min(fakturResult.totalPages, filters.page + 1);
    const stuckPrev = Math.max(1, stuckResult.page - 1);
    const stuckNext = Math.min(stuckResult.totalPages, stuckResult.page + 1);

    const baseQuery = {
        tahun: filters.year,
        bulan: filters.month,
        sales: filters.salesId,
        search: filters.search,
    };

    return (
        <>
            <header className="top-nav">
                <div className="container top-nav-inner">
                    <div className="brand">Tech Dashboard</div>
                    <nav className="nav-links">
                        <Link href="/" className="nav-link">Dashboard</Link>
                        <Link href="/sales-order" className="nav-link">Sales Order</Link>
                        <Link href={`/ph${buildQuery({ tahun: filters.year })}`} className="nav-link">PH</Link>
                        <Link href={`/kp${buildQuery({ tahun: filters.year })}`} className="nav-link">KP</Link>
                        <Link href="/faktur" className="nav-link active">Faktur</Link>
                    </nav>
                </div>
            </header>

            <main className="main">
                <div className="container">
                    <section className="section">
                        <div className="section-title">Laporan Faktur</div>
                        <div className="section-subtitle">Parity report dari modul faktur sistem lama.</div>

                        <form className="filters" style={{ marginTop: 12 }}>
                            <select name="tahun" defaultValue={String(filters.year)}>
                                {years.map((year) => (
                                    <option key={year} value={year}>
                                        {year}
                                    </option>
                                ))}
                            </select>
                            <select name="bulan" defaultValue={String(filters.month)}>
                                <option value="0">Semua Bulan</option>
                                <option value="1">Januari</option>
                                <option value="2">Februari</option>
                                <option value="3">Maret</option>
                                <option value="4">April</option>
                                <option value="5">Mei</option>
                                <option value="6">Juni</option>
                                <option value="7">Juli</option>
                                <option value="8">Agustus</option>
                                <option value="9">September</option>
                                <option value="10">Oktober</option>
                                <option value="11">November</option>
                                <option value="12">Desember</option>
                            </select>
                            <select name="sales" defaultValue={filters.salesId ? String(filters.salesId) : ""}>
                                <option value="">Semua Sales</option>
                                {salesOptions.map((sales) => (
                                    <option key={sales.id} value={sales.id}>
                                        {sales.nama}
                                    </option>
                                ))}
                            </select>
                            <input name="search" defaultValue={filters.search} placeholder="Cari faktur/customer/no SO" />
                            <button type="submit">Filter</button>
                        </form>

                        {summary.grandTotal !== null ? (
                            <div className="section" style={{ marginTop: 12 }}>
                                <div className="section-title">Total Semua Sales</div>
                                <div className="card-value">{formatCurrency(summary.grandTotal)}</div>
                            </div>
                        ) : (
                            <div className="section" style={{ marginTop: 12 }}>
                                <div className="section-title">Total Per Sales</div>
                                <div className="table-wrap">
                                    <table>
                                        <thead>
                                            <tr>
                                                <th>Sales</th>
                                                <th>Total Nilai</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {summary.salesTotals.length === 0 ? (
                                                <tr>
                                                    <td colSpan={2}>Tidak ada data.</td>
                                                </tr>
                                            ) : (
                                                summary.salesTotals.map((row) => (
                                                    <tr key={row.salesDisplay}>
                                                        <td>{row.salesDisplay}</td>
                                                        <td>{formatCurrency(row.totalNilai)}</td>
                                                    </tr>
                                                ))
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        )}

                        <div className="table-wrap" style={{ marginTop: 12 }}>
                            <table>
                                <thead>
                                    <tr>
                                        <th>No</th>
                                        <th>Tanggal</th>
                                        <th>No Faktur</th>
                                        <th>Customer</th>
                                        <th>Nilai</th>
                                        <th>No SO</th>
                                        <th>Sales</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {fakturResult.rows.length === 0 ? (
                                        <tr>
                                            <td colSpan={7}>Data tidak ditemukan.</td>
                                        </tr>
                                    ) : (
                                        fakturResult.rows.map((row, index) => (
                                            <tr key={row.id}>
                                                <td>{formatNumber((filters.page - 1) * fakturResult.pageSize + index + 1)}</td>
                                                <td>{formatDate(row.tglFaktur)}</td>
                                                <td>{row.noFaktur}</td>
                                                <td>{row.customer}</td>
                                                <td>{formatCurrency(row.nilaiFaktur)}</td>
                                                <td>{row.noSo || "-"}</td>
                                                <td>{row.salesDisplay}</td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>

                        <div className="pager">
                            <div className="muted">
                                Total {formatNumber(fakturResult.totalRows)} data, page {filters.page} / {fakturResult.totalPages}
                            </div>
                            <div className="pager-links">
                                <Link className="pager-link" href={`/faktur${buildQuery({ ...baseQuery, page: 1, stuck_customer: stuckCustomer, stuck_page: stuckResult.page })}`}>First</Link>
                                <Link className="pager-link" href={`/faktur${buildQuery({ ...baseQuery, page: prevPage, stuck_customer: stuckCustomer, stuck_page: stuckResult.page })}`}>Prev</Link>
                                <Link className="pager-link" href={`/faktur${buildQuery({ ...baseQuery, page: nextPage, stuck_customer: stuckCustomer, stuck_page: stuckResult.page })}`}>Next</Link>
                                <Link className="pager-link" href={`/faktur${buildQuery({ ...baseQuery, page: fakturResult.totalPages, stuck_customer: stuckCustomer, stuck_page: stuckResult.page })}`}>Last</Link>
                            </div>
                        </div>
                    </section>

                    <section className="section">
                        <div className="section-title">SO Belum Faktur (&gt;= 30 hari)</div>
                        <div className="section-subtitle">Monitoring keterlambatan penerbitan faktur.</div>
                        <form className="filters" style={{ marginTop: 12 }}>
                            <input type="hidden" name="tahun" value={filters.year} />
                            <input type="hidden" name="bulan" value={filters.month} />
                            <input type="hidden" name="sales" value={filters.salesId ?? ""} />
                            <input type="hidden" name="search" value={filters.search} />
                            <input type="hidden" name="page" value={filters.page} />
                            <input name="stuck_customer" defaultValue={stuckCustomer} placeholder="Filter customer..." />
                            <button type="submit">Cari SO Tertunda</button>
                        </form>

                        <div className="table-wrap" style={{ marginTop: 12 }}>
                            <table>
                                <thead>
                                    <tr>
                                        <th>No</th>
                                        <th>Tanggal SO</th>
                                        <th>Nomor SO</th>
                                        <th>Customer</th>
                                        <th>Umur (hari)</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {stuckResult.rows.length === 0 ? (
                                        <tr>
                                            <td colSpan={5}>Tidak ada data SO tertunda.</td>
                                        </tr>
                                    ) : (
                                        stuckResult.rows.map((row, index) => (
                                            <tr key={`${row.nomor_so}-${index}`}>
                                                <td>{formatNumber((stuckResult.page - 1) * stuckResult.pageSize + index + 1)}</td>
                                                <td>{formatDate(row.tanggal)}</td>
                                                <td>{row.nomor_so}</td>
                                                <td>{row.nama_cust ?? "-"}</td>
                                                <td>{formatNumber(row.age_days)}</td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>

                        <div className="pager">
                            <div className="muted">
                                Total {formatNumber(stuckResult.totalRows)} data, page {stuckResult.page} / {stuckResult.totalPages}
                            </div>
                            <div className="pager-links">
                                <Link className="pager-link" href={`/faktur${buildQuery({ ...baseQuery, page: filters.page, stuck_customer: stuckCustomer, stuck_page: 1 })}`}>First</Link>
                                <Link className="pager-link" href={`/faktur${buildQuery({ ...baseQuery, page: filters.page, stuck_customer: stuckCustomer, stuck_page: stuckPrev })}`}>Prev</Link>
                                <Link className="pager-link" href={`/faktur${buildQuery({ ...baseQuery, page: filters.page, stuck_customer: stuckCustomer, stuck_page: stuckNext })}`}>Next</Link>
                                <Link className="pager-link" href={`/faktur${buildQuery({ ...baseQuery, page: filters.page, stuck_customer: stuckCustomer, stuck_page: stuckResult.totalPages })}`}>Last</Link>
                            </div>
                        </div>
                    </section>
                </div>
            </main>
        </>
    );
}
