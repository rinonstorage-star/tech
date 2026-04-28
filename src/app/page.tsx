import Link from "next/link";
import { getAvailableYears, getPipelineStats, getSalesCards } from "@/lib/dashboard-data";
import { formatCurrency, formatNumber } from "@/lib/format";

type DashboardPageProps = {
    searchParams: Promise<{
        tahun?: string;
    }>;
};

function percent(numerator: number, denominator: number): string {
    if (denominator <= 0) {
        return "0.0";
    }
    return ((numerator / denominator) * 100).toFixed(1);
}

export default async function DashboardPage({ searchParams }: DashboardPageProps) {
    const params = await searchParams;
    const years = await getAvailableYears();
    const fallbackYear = years[0] ?? new Date().getFullYear();
    const selectedYear = Number(params.tahun ?? fallbackYear);

    const [stats, salesCards] = await Promise.all([getPipelineStats(selectedYear), getSalesCards(selectedYear)]);

    const yearQuery = `?tahun=${selectedYear}`;

    return (
        <>
            <header className="top-nav">
                <div className="container top-nav-inner">
                    <div className="brand">Tech Dashboard</div>
                    <nav className="nav-links">
                        <Link href={`/${yearQuery}`} className="nav-link active">
                            Dashboard
                        </Link>
                        <Link href={`/sales-order${yearQuery}`} className="nav-link">
                            Sales Order
                        </Link>
                        <Link href={`/ph${yearQuery}`} className="nav-link">
                            PH
                        </Link>
                        <Link href={`/kp${yearQuery}`} className="nav-link">
                            KP
                        </Link>
                        <Link href={`/faktur${yearQuery}`} className="nav-link">
                            Faktur
                        </Link>
                    </nav>
                </div>
            </header>

            <main className="main">
                <div className="container">
                    <section className="section">
                        <div className="section-title">Ringkasan Funnel {selectedYear}</div>
                        <div className="section-subtitle">Baseline migrasi dari data `db_tech`.</div>
                        <form className="filters">
                            <select name="tahun" defaultValue={String(selectedYear)}>
                                {years.map((year) => (
                                    <option key={year} value={year}>
                                        {year}
                                    </option>
                                ))}
                            </select>
                            <button type="submit">Terapkan Tahun</button>
                        </form>

                        <div className="grid-cards">
                            <div className="card">
                                <div className="card-title">PH</div>
                                <div className="card-value">{formatNumber(stats.ph)}</div>
                                <div className="card-note">Dokumen penawaran</div>
                            </div>
                            <div className="card">
                                <div className="card-title">KP</div>
                                <div className="card-value">{formatNumber(stats.kp)}</div>
                                <div className="card-note">Konversi PH: {percent(stats.kp, stats.ph)}%</div>
                            </div>
                            <div className="card">
                                <div className="card-title">Sales Order</div>
                                <div className="card-value">{formatNumber(stats.so)}</div>
                                <div className="card-note">Konversi KP: {percent(stats.so, stats.kp)}%</div>
                            </div>
                            <div className="card">
                                <div className="card-title">SO Sudah Faktur</div>
                                <div className="card-value">{formatNumber(stats.soInvoiced)}</div>
                                <div className="card-note">Konversi SO: {percent(stats.soInvoiced, stats.so)}%</div>
                            </div>
                            <div className="card">
                                <div className="card-title">Total Nilai Faktur</div>
                                <div className="card-value">{formatCurrency(stats.fakturValue)}</div>
                                <div className="card-note">Jumlah faktur: {formatNumber(stats.faktur)}</div>
                            </div>
                        </div>
                    </section>

                    <section className="section">
                        <div className="section-title">Ringkasan Sales</div>
                        <div className="section-subtitle">Nilai faktur + total PH/KP per sales aktif.</div>
                        <div className="table-wrap">
                            <table>
                                <thead>
                                    <tr>
                                        <th>Sales</th>
                                        <th>Total Nilai</th>
                                        <th>PH</th>
                                        <th>KP</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {salesCards.length === 0 ? (
                                        <tr>
                                            <td colSpan={4}>Tidak ada data.</td>
                                        </tr>
                                    ) : (
                                        salesCards.map((row) => (
                                            <tr key={row.id}>
                                                <td>{row.name}</td>
                                                <td>{formatCurrency(row.totalValue)}</td>
                                                <td>{formatNumber(row.totalPh)}</td>
                                                <td>{formatNumber(row.totalKp)}</td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </section>
                </div>
            </main>
        </>
    );
}
