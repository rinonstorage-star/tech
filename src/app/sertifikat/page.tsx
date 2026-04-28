import Link from "next/link";
import { formatDate, formatNumber } from "@/lib/format";
import { deleteSertifikatAction, saveSertifikatAction } from "@/app/sertifikat/actions";
import { getSertifikatRows, getSertifikatStatus, normalizeSertifikatFilters } from "@/lib/sertifikat-data";

type SertifikatPageProps = {
    searchParams: Promise<{
        q?: string;
        status?: string;
        page?: string;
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

export default async function SertifikatPage({ searchParams }: SertifikatPageProps) {
    const params = await searchParams;
    const filters = normalizeSertifikatFilters(params);
    const result = await getSertifikatRows(filters);

    const prevPage = Math.max(1, filters.page - 1);
    const nextPage = Math.min(result.totalPages, filters.page + 1);
    const baseQuery = { q: filters.q, status: filters.status };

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
                        <Link href="/sertifikat" className="nav-link active">Sertifikat</Link>
                    </nav>
                </div>
            </header>

            <main className="main">
                <div className="container">
                    <section className="section">
                        <div className="section-title">Modul Sertifikat</div>
                        <div className="section-subtitle">Migrasi CRUD inti sertifikat.</div>

                        <form className="filters" style={{ marginTop: 12 }}>
                            <input name="q" defaultValue={filters.q} placeholder="Cari nama/nomor/catatan..." />
                            <select name="status" defaultValue={filters.status}>
                                <option value="all">Semua</option>
                                <option value="expired">Kadaluarsa</option>
                                <option value="expiring">Akan Kadaluarsa</option>
                                <option value="active">Aktif</option>
                                <option value="no_expiry">Tanpa Kadaluarsa</option>
                            </select>
                            <button type="submit">Filter</button>
                        </form>

                        <div className="section" style={{ marginTop: 12 }}>
                            <div className="section-title">Tambah Sertifikat</div>
                            <form action={saveSertifikatAction} className="filters" style={{ marginTop: 12 }} encType="multipart/form-data">
                                <input type="hidden" name="id" value="0" />
                                <input name="nama" placeholder="Nama Sertifikat" required />
                                <input name="nomor" placeholder="Nomor Sertifikat" required />
                                <input type="date" name="berlaku" required />
                                <input type="date" name="kadaluwarsa" required />
                                <input name="catatan" placeholder="Catatan (opsional)" />
                                <input type="file" name="pdf_file" accept="application/pdf" />
                                <label className="muted">
                                    <input type="checkbox" name="tanpa_kadaluwarsa" /> Tanpa Kadaluarsa
                                </label>
                                <button type="submit">Simpan</button>
                            </form>
                        </div>

                        <div className="table-wrap" style={{ marginTop: 12 }}>
                            <table>
                                <thead>
                                    <tr>
                                        <th>No</th>
                                        <th>Nama</th>
                                        <th>Nomor</th>
                                        <th>Berlaku</th>
                                        <th>Kadaluwarsa</th>
                                        <th>Status</th>
                                        <th>Catatan</th>
                                        <th>Aksi</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {result.rows.length === 0 ? (
                                        <tr><td colSpan={8}>Data tidak ditemukan.</td></tr>
                                    ) : result.rows.map((row, idx) => {
                                        const status = getSertifikatStatus(row.tanggalKadaluwarsa, result.today, result.threeMonths);
                                        return (
                                            <tr key={row.id}>
                                                <td>{formatNumber((filters.page - 1) * result.pageSize + idx + 1)}</td>
                                                <td>{row.nama}</td>
                                                <td>{row.nomor}</td>
                                                <td>{formatDate(row.tanggalBerlaku)}</td>
                                                <td>{row.tanggalKadaluwarsa.toISOString().slice(0, 10) === "2999-12-31" ? "Tidak ada kadaluarsa" : formatDate(row.tanggalKadaluwarsa)}</td>
                                                <td><span className={status.className}>{status.label}</span></td>
                                                <td>{row.catatan ?? "-"}</td>
                                                <td>
                                                    {row.filePdf ? (
                                                        <a
                                                            className="pager-link"
                                                            href={`/uploads/sertifikat/${encodeURIComponent(row.filePdf)}`}
                                                            target="_blank"
                                                            rel="noreferrer"
                                                        >
                                                            PDF
                                                        </a>
                                                    ) : null}
                                                    <details>
                                                        <summary className="pager-link" style={{ display: "inline-block", cursor: "pointer" }}>Edit</summary>
                                                        <form action={saveSertifikatAction} className="filters" style={{ marginTop: 8 }} encType="multipart/form-data">
                                                            <input type="hidden" name="id" value={row.id} />
                                                            <input name="nama" defaultValue={row.nama} required />
                                                            <input name="nomor" defaultValue={row.nomor} required />
                                                            <input type="date" name="berlaku" defaultValue={row.tanggalBerlaku.toISOString().slice(0, 10)} required />
                                                            <input
                                                                type="date"
                                                                name="kadaluwarsa"
                                                                defaultValue={row.tanggalKadaluwarsa.toISOString().slice(0, 10)}
                                                                required
                                                            />
                                                            <input name="catatan" defaultValue={row.catatan ?? ""} />
                                                            <input type="file" name="pdf_file" accept="application/pdf" />
                                                            <label className="muted">
                                                                <input
                                                                    type="checkbox"
                                                                    name="tanpa_kadaluwarsa"
                                                                    defaultChecked={row.tanggalKadaluwarsa.toISOString().slice(0, 10) === "2999-12-31"}
                                                                /> Tanpa Kadaluarsa
                                                            </label>
                                                            <button type="submit">Update</button>
                                                        </form>
                                                    </details>
                                                    <form action={deleteSertifikatAction}>
                                                        <input type="hidden" name="id" value={row.id} />
                                                        <button type="submit" className="pager-link" style={{ marginTop: 6 }}>Hapus</button>
                                                    </form>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>

                        <div className="pager">
                            <div className="muted">Total {formatNumber(result.totalRows)} data, page {filters.page} / {result.totalPages}</div>
                            <div className="pager-links">
                                <Link className="pager-link" href={`/sertifikat${buildQuery({ ...baseQuery, page: 1 })}`}>First</Link>
                                <Link className="pager-link" href={`/sertifikat${buildQuery({ ...baseQuery, page: prevPage })}`}>Prev</Link>
                                <Link className="pager-link" href={`/sertifikat${buildQuery({ ...baseQuery, page: nextPage })}`}>Next</Link>
                                <Link className="pager-link" href={`/sertifikat${buildQuery({ ...baseQuery, page: result.totalPages })}`}>Last</Link>
                            </div>
                        </div>
                    </section>
                </div>
            </main>
        </>
    );
}
