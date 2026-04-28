import Link from "next/link";
import { formatDate, formatNumber } from "@/lib/format";
import { deleteKpAction, saveKpAction } from "@/app/kp/actions";
import { getDocOptions, getDocRows, getDocYears, normalizeDocFilters } from "@/lib/document-modules";

type KpPageProps = {
    searchParams: Promise<{
        tahun?: string;
        q?: string;
        sales?: string;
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

export default async function KpPage({ searchParams }: KpPageProps) {
    const params = await searchParams;
    const filters = normalizeDocFilters(params);
    const [years, options, result] = await Promise.all([
        getDocYears("kp"),
        getDocOptions(),
        getDocRows("kp", filters),
    ]);

    const prevPage = Math.max(1, filters.page - 1);
    const nextPage = Math.min(result.totalPages, filters.page + 1);
    const baseQuery = { tahun: filters.year, q: filters.keyword, sales: filters.salesId };

    return (
        <>
            <header className="top-nav">
                <div className="container top-nav-inner">
                    <div className="brand">Tech Dashboard</div>
                    <nav className="nav-links">
                        <Link href="/" className="nav-link">Dashboard</Link>
                        <Link href="/sales-order" className="nav-link">Sales Order</Link>
                        <Link href="/ph" className="nav-link">PH</Link>
                        <Link href="/kp" className="nav-link active">KP</Link>
                        <Link href="/faktur" className="nav-link">Faktur</Link>
                    </nav>
                </div>
            </header>

            <main className="main">
                <div className="container">
                    <section className="section">
                        <div className="section-title">Laporan KP</div>
                        <div className="section-subtitle">CRUD dasar untuk migrasi modul KP.</div>

                        <form className="filters" style={{ marginTop: 12 }}>
                            <select name="tahun" defaultValue={String(filters.year)}>
                                {years.map((year) => <option key={year} value={year}>{year}</option>)}
                            </select>
                            <select name="sales" defaultValue={filters.salesId ? String(filters.salesId) : ""}>
                                <option value="">Semua Sales</option>
                                {options.sales.map((sales) => (
                                    <option key={sales.id} value={sales.id}>{sales.nama}</option>
                                ))}
                            </select>
                            <input name="q" placeholder="Cari no/revisi/customer/item/project" defaultValue={filters.keyword} />
                            <button type="submit">Filter</button>
                        </form>

                        <div className="section" style={{ marginTop: 12 }}>
                            <div className="section-title">Tambah Data KP</div>
                            <form action={saveKpAction} className="filters" style={{ marginTop: 12 }}>
                                <input type="hidden" name="id" value="0" />
                                <input type="number" name="tahun" defaultValue={filters.year} placeholder="Tahun" required />
                                <input type="date" name="tanggal" required />
                                <input type="text" name="no_doc" placeholder="No KP" required />
                                <input type="text" name="no_rv" placeholder="No Revisi" required />
                                <select name="customer_id" required>
                                    <option value="">Pilih Customer</option>
                                    {options.customers.map((customer) => (
                                        <option key={customer.id} value={customer.id}>{customer.nama}</option>
                                    ))}
                                </select>
                                <select name="sales_id">
                                    <option value="">Sales (opsional)</option>
                                    {options.sales.map((sales) => (
                                        <option key={sales.id} value={sales.id}>{sales.nama}</option>
                                    ))}
                                </select>
                                <select name="admin_id">
                                    <option value="">Admin (opsional)</option>
                                    {options.admin.map((admin) => (
                                        <option key={admin.id} value={admin.id}>{admin.nama}</option>
                                    ))}
                                </select>
                                <input type="text" name="item" placeholder="Item" />
                                <input type="text" name="project" placeholder="Project" />
                                <button type="submit">Simpan</button>
                            </form>
                        </div>

                        <div className="table-wrap">
                            <table>
                                <thead>
                                    <tr>
                                        <th>No</th>
                                        <th>Tanggal</th>
                                        <th>No KP</th>
                                        <th>RV</th>
                                        <th>Customer</th>
                                        <th>Sales</th>
                                        <th>Item</th>
                                        <th>Project</th>
                                        <th>Admin</th>
                                        <th>Aksi</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {result.rows.length === 0 ? (
                                        <tr><td colSpan={10}>Data tidak ditemukan.</td></tr>
                                    ) : result.rows.map((row, idx) => (
                                        <tr key={row.id}>
                                            <td>{formatNumber((filters.page - 1) * result.pageSize + idx + 1)}</td>
                                            <td>{formatDate(row.tanggal)}</td>
                                            <td>{row.noDoc ?? "-"}</td>
                                            <td>{row.noRv ?? "-"}</td>
                                            <td>{row.customer ?? "-"}</td>
                                            <td>{row.sales ?? "-"}</td>
                                            <td>{row.item ?? "-"}</td>
                                            <td>{row.project ?? "-"}</td>
                                            <td>{row.admin ?? "-"}</td>
                                            <td>
                                                <details>
                                                    <summary className="pager-link" style={{ display: "inline-block", cursor: "pointer" }}>
                                                        Edit
                                                    </summary>
                                                    <form action={saveKpAction} className="filters" style={{ marginTop: 8 }}>
                                                        <input type="hidden" name="id" value={row.id} />
                                                        <input type="number" name="tahun" defaultValue={row.tahun} required />
                                                        <input type="date" name="tanggal" defaultValue={row.tanggal?.toISOString().slice(0, 10) ?? ""} required />
                                                        <input type="text" name="no_doc" defaultValue={row.noDoc ?? ""} required />
                                                        <input type="text" name="no_rv" defaultValue={row.noRv ?? ""} required />
                                                        <select name="customer_id" defaultValue={row.customerId ? String(row.customerId) : ""} required>
                                                            <option value="">Pilih Customer</option>
                                                            {options.customers.map((customer) => (
                                                                <option key={customer.id} value={customer.id}>{customer.nama}</option>
                                                            ))}
                                                        </select>
                                                        <select name="sales_id" defaultValue={row.salesId ? String(row.salesId) : ""}>
                                                            <option value="">Sales (opsional)</option>
                                                            {options.sales.map((sales) => (
                                                                <option key={sales.id} value={sales.id}>{sales.nama}</option>
                                                            ))}
                                                        </select>
                                                        <select name="admin_id" defaultValue={row.adminId ? String(row.adminId) : ""}>
                                                            <option value="">Admin (opsional)</option>
                                                            {options.admin.map((admin) => (
                                                                <option key={admin.id} value={admin.id}>{admin.nama}</option>
                                                            ))}
                                                        </select>
                                                        <input type="text" name="item" defaultValue={row.item ?? ""} />
                                                        <input type="text" name="project" defaultValue={row.project ?? ""} />
                                                        <button type="submit">Update</button>
                                                    </form>
                                                </details>
                                                <form action={deleteKpAction}>
                                                    <input type="hidden" name="id" value={row.id} />
                                                    <button type="submit" className="pager-link" style={{ marginTop: 6 }}>Hapus</button>
                                                </form>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        <div className="pager">
                            <div className="muted">Total {formatNumber(result.totalRows)} data, page {filters.page} / {result.totalPages}</div>
                            <div className="pager-links">
                                <Link className="pager-link" href={`/kp${buildQuery({ ...baseQuery, page: 1 })}`}>First</Link>
                                <Link className="pager-link" href={`/kp${buildQuery({ ...baseQuery, page: prevPage })}`}>Prev</Link>
                                <Link className="pager-link" href={`/kp${buildQuery({ ...baseQuery, page: nextPage })}`}>Next</Link>
                                <Link className="pager-link" href={`/kp${buildQuery({ ...baseQuery, page: result.totalPages })}`}>Last</Link>
                            </div>
                        </div>
                    </section>
                </div>
            </main>
        </>
    );
}
