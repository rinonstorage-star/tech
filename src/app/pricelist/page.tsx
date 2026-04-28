import Link from "next/link";
import { redirect } from "next/navigation";
import { formatCurrency, formatNumber } from "@/lib/format";
import { requireAuth } from "@/lib/auth";
import {
    getFitJisByType,
    getFitPeByType,
    getPipaEtcByTipe,
    getPipaPeByPn,
    getPricelistOptions,
} from "@/lib/pricelist-data";

type PricelistPageProps = {
    searchParams: Promise<{
        pn_pe?: string;
        panjang_pe?: string;
        harga_dasar_pe?: string;
        tipe_etc?: string;
        tipe_fit_pe?: string;
        tipe_fit_jis?: string;
    }>;
};

export default async function PricelistPage({ searchParams }: PricelistPageProps) {
    const user = await requireAuth();
    if (user.role.toLowerCase() !== "master") {
        redirect("/");
    }

    const params = await searchParams;
    const options = await getPricelistOptions();

    const pnPe = params.pn_pe ?? "";
    const tipeEtc = params.tipe_etc ?? "";
    const tipeFitPe = params.tipe_fit_pe ?? "";
    const tipeFitJis = params.tipe_fit_jis ?? "";
    const panjangPe = Number(params.panjang_pe ?? "0") || 0;
    const hargaDasarPe = Number(params.harga_dasar_pe ?? "0") || 0;

    const [pipaPeRows, pipaEtcRows, fitPeRows, fitJisRows] = await Promise.all([
        getPipaPeByPn(pnPe),
        getPipaEtcByTipe(tipeEtc),
        getFitPeByType(tipeFitPe),
        getFitJisByType(tipeFitJis),
    ]);

    const totalPipaPe = pipaPeRows.reduce((acc, row) => acc + (Number(row.berat) || 0) * panjangPe * hargaDasarPe, 0);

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
                        <Link href="/pricelist" className="nav-link active">Pricelist</Link>
                    </nav>
                </div>
            </header>

            <main className="main">
                <div className="container">
                    <section className="section">
                        <div className="section-title">Pricelist</div>
                        <div className="section-subtitle">Kalkulator read-only berbasis tabel pricelist legacy.</div>

                        <form className="filters" style={{ marginTop: 12 }}>
                            <select name="pn_pe" defaultValue={pnPe}>
                                <option value="">Pilih PN Pipa PE</option>
                                {options.pnPe.map((pn) => (
                                    <option key={pn} value={pn}>{pn}</option>
                                ))}
                            </select>
                            <input type="number" name="panjang_pe" defaultValue={String(panjangPe || "")} placeholder="Panjang (meter)" />
                            <input type="number" name="harga_dasar_pe" defaultValue={String(hargaDasarPe || "")} placeholder="Harga dasar" />
                            <select name="tipe_etc" defaultValue={tipeEtc}>
                                <option value="">Pilih Tipe Pipa Lain</option>
                                {options.tipeEtc.map((tipe) => (
                                    <option key={tipe} value={tipe}>{tipe}</option>
                                ))}
                            </select>
                            <select name="tipe_fit_pe" defaultValue={tipeFitPe}>
                                <option value="">Pilih Tipe Fitting PE</option>
                                {options.tipeFitPe.map((tipe) => (
                                    <option key={tipe} value={tipe}>{tipe}</option>
                                ))}
                            </select>
                            <select name="tipe_fit_jis" defaultValue={tipeFitJis}>
                                <option value="">Pilih Tipe Fitting JIS</option>
                                {options.tipeFitJis.map((tipe) => (
                                    <option key={tipe} value={tipe}>{tipe}</option>
                                ))}
                            </select>
                            <button type="submit">Hitung / Tampilkan</button>
                        </form>
                    </section>

                    <section className="section">
                        <div className="section-title">Pipa PE</div>
                        <div className="section-subtitle">Total simulasi: {formatCurrency(totalPipaPe)}</div>
                        <div className="table-wrap">
                            <table>
                                <thead>
                                    <tr>
                                        <th>No</th>
                                        <th>Size</th>
                                        <th>Berat</th>
                                        <th>Total Simulasi</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {pipaPeRows.length === 0 ? (
                                        <tr><td colSpan={4}>Pilih PN untuk melihat data.</td></tr>
                                    ) : pipaPeRows.map((row, idx) => {
                                        const total = (Number(row.berat) || 0) * panjangPe * hargaDasarPe;
                                        return (
                                            <tr key={`${row.size}-${idx}`}>
                                                <td>{formatNumber(idx + 1)}</td>
                                                <td>{row.size}</td>
                                                <td>{formatNumber(Number(row.berat) || 0)}</td>
                                                <td>{formatCurrency(total)}</td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </section>

                    <section className="section">
                        <div className="section-title">Pipa Lain-lain</div>
                        <div className="table-wrap">
                            <table>
                                <thead>
                                    <tr>
                                        <th>No</th>
                                        <th>Nama Pipa</th>
                                        <th>Size</th>
                                        <th>Harga</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {pipaEtcRows.length === 0 ? (
                                        <tr><td colSpan={4}>Pilih tipe pipa lain untuk melihat data.</td></tr>
                                    ) : pipaEtcRows.map((row, idx) => (
                                        <tr key={`${row.nama_pipa}-${row.size_pipa}-${idx}`}>
                                            <td>{formatNumber(idx + 1)}</td>
                                            <td>{row.nama_pipa}</td>
                                            <td>{row.size_pipa}</td>
                                            <td>{formatCurrency(Number(row.harga_pipa ?? 0))}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </section>

                    <section className="section">
                        <div className="section-title">Fitting PE</div>
                        <div className="table-wrap">
                            <table>
                                <thead>
                                    <tr>
                                        <th>No</th>
                                        <th>Nama Fitting</th>
                                        <th>Size</th>
                                        <th>Harga</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {fitPeRows.length === 0 ? (
                                        <tr><td colSpan={4}>Pilih tipe fitting PE untuk melihat data.</td></tr>
                                    ) : fitPeRows.map((row, idx) => (
                                        <tr key={`${row.nama_fit}-${row.size_fit}-${idx}`}>
                                            <td>{formatNumber(idx + 1)}</td>
                                            <td>{row.nama_fit}</td>
                                            <td>{row.size_fit}</td>
                                            <td>{formatCurrency(Number(row.harga_fit ?? 0))}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </section>

                    <section className="section">
                        <div className="section-title">Fitting JIS</div>
                        <div className="table-wrap">
                            <table>
                                <thead>
                                    <tr>
                                        <th>No</th>
                                        <th>Nama Fitting</th>
                                        <th>Size</th>
                                        <th>Harga</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {fitJisRows.length === 0 ? (
                                        <tr><td colSpan={4}>Pilih tipe fitting JIS untuk melihat data.</td></tr>
                                    ) : fitJisRows.map((row, idx) => (
                                        <tr key={`${row.nama_fit}-${row.size_fit}-${idx}`}>
                                            <td>{formatNumber(idx + 1)}</td>
                                            <td>{row.nama_fit}</td>
                                            <td>{row.size_fit}</td>
                                            <td>{formatCurrency(Number(row.harga_fit ?? 0))}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </section>
                </div>
            </main>
        </>
    );
}
