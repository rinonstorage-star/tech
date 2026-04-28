import Link from "next/link";
import { formatDate, formatNumber } from "@/lib/format";
import { getDocOptions } from "@/lib/document-modules";
import {
    getSalesOptions,
    getSalesOrderRows,
    getSalesOrderYears,
    hasNullYearSalesOrder,
    normalizeSalesOrderFilters,
} from "@/lib/sales-order-data";
import { deleteSalesOrderAction, saveSalesOrderAction } from "@/app/sales-order/actions";

type SalesOrderPageProps = {
    searchParams: Promise<{
        tahun?: string;
        bulan?: string;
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

export default async function SalesOrderPage({ searchParams }: SalesOrderPageProps) {
    const params = await searchParams;
    const filters = normalizeSalesOrderFilters(params);
    const [years, hasNullYear, salesOptions, options, result] = await Promise.all([
        getSalesOrderYears(),
        hasNullYearSalesOrder(),
        getSalesOptions(),
        getDocOptions(),
        getSalesOrderRows(filters),
    ]);

    const prevPage = Math.max(1, filters.page - 1);
    const nextPage = Math.min(result.totalPages, filters.page + 1);

    const baseQuery = {
        tahun: filters.year === null ? "null" : filters.year,
        bulan: filters.month,
        q: filters.keyword,
        sales: filters.salesId,
    };

    return (
        <>
            <header className="top-nav">
                <div className="container top-nav-inner">
                    <div className="brand">Tech Dashboard</div>
                    <nav className="nav-links">
                        <Link
                            href={buildQuery({ tahun: filters.year ?? years[0] ?? new Date().getFullYear() }) || "/"}
                            className="nav-link"
                        >
                            Dashboard
                        </Link>
                        <Link href="/sales-order" className="nav-link active">
                            Sales Order
                        </Link>
                        <Link href={`/ph${buildQuery({ tahun: filters.year ?? years[0] ?? new Date().getFullYear() })}`} className="nav-link">
                            PH
                        </Link>
                        <Link href={`/kp${buildQuery({ tahun: filters.year ?? years[0] ?? new Date().getFullYear() })}`} className="nav-link">
                            KP
                        </Link>
                        <Link href={`/faktur${buildQuery({ tahun: filters.year ?? years[0] ?? new Date().getFullYear() })}`} className="nav-link">
                            Faktur
                        </Link>
                    </nav>
                </div>
            </header>

            <main className="main">
                <div className="container">
                    <section className="section">
                        <div className="section-title">Laporan Sales Order</div>
                        <div className="section-subtitle">Read-only baseline untuk validasi hasil migrasi data.</div>

                        <form className="filters" style={{ marginTop: 12 }}>
                            <select name="tahun" defaultValue={filters.year === null ? "null" : String(filters.year ?? "")}>
                                {years.map((year) => (
                                    <option key={year} value={year}>
                                        {year}
                                    </option>
                                ))}
                                {hasNullYear ? <option value="null">Tanpa Tahun</option> : null}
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
                            <input name="q" placeholder="Cari nomor/customer/barang/PO/SJ" defaultValue={filters.keyword} />
                            <button type="submit">Filter</button>
                        </form>

                        <div className="section" style={{ marginTop: 12 }}>
                            <div className="section-title">Tambah Sales Order</div>
                            <form action={saveSalesOrderAction} className="filters" style={{ marginTop: 12 }}>
                                <input type="hidden" name="id" value="0" />
                                <input
                                    type="number"
                                    name="tahun"
                                    defaultValue={filters.year === null ? "" : String(filters.year)}
                                    placeholder="Tahun (opsional)"
                                />
                                <input type="date" name="tanggal" required />
                                <input type="text" name="nomor_so" placeholder="Nomor SO" required />
                                <select name="customer_id" required>
                                    <option value="">Pilih Customer</option>
                                    {options.customers.map((customer) => (
                                        <option key={customer.id} value={customer.id}>
                                            {customer.nama}
                                        </option>
                                    ))}
                                </select>
                                <select name="sales_id">
                                    <option value="">Sales (opsional)</option>
                                    {options.sales.map((sales) => (
                                        <option key={sales.id} value={sales.id}>
                                            {sales.nama}
                                        </option>
                                    ))}
                                </select>
                                <input type="text" name="nama_barang" placeholder="Nama Barang" />
                                <input type="text" name="nomor_po" placeholder="Nomor PO" />
                                <input type="text" name="sj1" placeholder="Surat Jalan" />
                                <button type="submit">Simpan</button>
                            </form>
                        </div>

                        <div className="table-wrap">
                            <table>
                                <thead>
                                    <tr>
                                        <th>No</th>
                                        <th>Tanggal</th>
                                        <th>Nomor SO</th>
                                        <th>Customer</th>
                                        <th>Sales</th>
                                        <th>Barang</th>
                                        <th>PO</th>
                                        <th>SJ</th>
                                        <th>Status Faktur</th>
                                        <th>Aksi</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {result.rows.length === 0 ? (
                                        <tr>
                                            <td colSpan={10}>Data tidak ditemukan.</td>
                                        </tr>
                                    ) : (
                                        result.rows.map((row, index) => (
                                            <tr key={row.id}>
                                                <td>{formatNumber((filters.page - 1) * 25 + index + 1)}</td>
                                                <td>{formatDate(row.tanggal)}</td>
                                                <td>{row.nomorSo}</td>
                                                <td>{row.namaCust ?? "-"}</td>
                                                <td>{row.salesName ?? "-"}</td>
                                                <td>{row.namaBarang ?? "-"}</td>
                                                <td>{row.nomorPo ?? "-"}</td>
                                                <td>{row.suratJalan ?? "-"}</td>
                                                <td>
                                                    <span className={`badge ${row.hasFaktur ? "ok" : ""}`}>
                                                        {row.hasFaktur ? "Sudah Faktur" : "Belum Faktur"}
                                                    </span>
                                                </td>
                                                <td>
                                                    <details>
                                                        <summary className="pager-link" style={{ display: "inline-block", cursor: "pointer" }}>
                                                            Edit
                                                        </summary>
                                                        <form action={saveSalesOrderAction} className="filters" style={{ marginTop: 8 }}>
                                                            <input type="hidden" name="id" value={row.id} />
                                                            <input
                                                                type="number"
                                                                name="tahun"
                                                                defaultValue={row.tahun === null ? "" : String(row.tahun)}
                                                                placeholder="Tahun (opsional)"
                                                            />
                                                            <input
                                                                type="date"
                                                                name="tanggal"
                                                                defaultValue={row.tanggal?.toISOString().slice(0, 10) ?? ""}
                                                                required
                                                            />
                                                            <input type="text" name="nomor_so" defaultValue={row.nomorSo} required />
                                                            <select
                                                                name="customer_id"
                                                                defaultValue={row.customerId ? String(row.customerId) : ""}
                                                                required
                                                            >
                                                                <option value="">Pilih Customer</option>
                                                                {options.customers.map((customer) => (
                                                                    <option key={customer.id} value={customer.id}>
                                                                        {customer.nama}
                                                                    </option>
                                                                ))}
                                                            </select>
                                                            <select name="sales_id" defaultValue={row.salesId ? String(row.salesId) : ""}>
                                                                <option value="">Sales (opsional)</option>
                                                                {options.sales.map((sales) => (
                                                                    <option key={sales.id} value={sales.id}>
                                                                        {sales.nama}
                                                                    </option>
                                                                ))}
                                                            </select>
                                                            <input type="text" name="nama_barang" defaultValue={row.namaBarang ?? ""} />
                                                            <input type="text" name="nomor_po" defaultValue={row.nomorPo ?? ""} />
                                                            <input type="text" name="sj1" defaultValue={row.suratJalan ?? ""} />
                                                            <button type="submit">Update</button>
                                                        </form>
                                                    </details>
                                                    <form action={deleteSalesOrderAction}>
                                                        <input type="hidden" name="id" value={row.id} />
                                                        <button type="submit" className="pager-link" style={{ marginTop: 6 }}>
                                                            Hapus
                                                        </button>
                                                    </form>
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>

                        <div className="pager">
                            <div className="muted">
                                Total {formatNumber(result.totalRows)} data, page {filters.page} / {result.totalPages}
                            </div>
                            <div className="pager-links">
                                <Link className="pager-link" href={`/sales-order${buildQuery({ ...baseQuery, page: 1 })}`}>
                                    First
                                </Link>
                                <Link
                                    className="pager-link"
                                    href={`/sales-order${buildQuery({ ...baseQuery, page: prevPage })}`}
                                >
                                    Prev
                                </Link>
                                <Link
                                    className="pager-link"
                                    href={`/sales-order${buildQuery({ ...baseQuery, page: nextPage })}`}
                                >
                                    Next
                                </Link>
                                <Link
                                    className="pager-link"
                                    href={`/sales-order${buildQuery({ ...baseQuery, page: result.totalPages })}`}
                                >
                                    Last
                                </Link>
                            </div>
                        </div>
                    </section>
                </div>
            </main>
        </>
    );
}
