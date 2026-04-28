import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";

export type DocModuleKey = "ph" | "kp";

type ModuleConfig = {
    table: "ph" | "kp";
    noColumn: "no_ph" | "no_kp";
};

const PAGE_SIZE = 25;

const moduleMap: Record<DocModuleKey, ModuleConfig> = {
    ph: { table: "ph", noColumn: "no_ph" },
    kp: { table: "kp", noColumn: "no_kp" },
};

export type DocFilters = {
    year: number;
    keyword: string;
    salesId: number | null;
    page: number;
};

export type DocRow = {
    id: number;
    tahun: number;
    tanggal: Date | null;
    noDoc: string | null;
    noRv: string | null;
    customer: string | null;
    customerId: number | null;
    sales: string | null;
    salesId: number | null;
    item: string | null;
    project: string | null;
    admin: string | null;
    adminId: number | null;
};

export function normalizeDocFilters(params: {
    tahun?: string;
    q?: string;
    sales?: string;
    page?: string;
}): DocFilters {
    const year = Number(params.tahun ?? new Date().getFullYear());
    const page = Number(params.page ?? "1");
    const salesId = Number(params.sales ?? "");

    return {
        year: Number.isInteger(year) && year > 0 ? year : new Date().getFullYear(),
        keyword: (params.q ?? "").trim(),
        salesId: Number.isInteger(salesId) && salesId > 0 ? salesId : null,
        page: Number.isInteger(page) && page > 0 ? page : 1,
    };
}

export async function getDocYears(moduleKey: DocModuleKey): Promise<number[]> {
    const config = moduleMap[moduleKey];
    const rows = await prisma.$queryRawUnsafe<Array<{ tahun: number }>>(
        `SELECT DISTINCT tahun FROM ${config.table} ORDER BY tahun DESC`
    );
    return rows.map((row) => Number(row.tahun)).filter((year) => Number.isFinite(year));
}

export async function getDocOptions() {
    const [sales, admin, customers] = await Promise.all([
        prisma.$queryRaw<Array<{ id_sales: number; nama: string }>>`
            SELECT id_sales, nama
            FROM sales
            WHERE is_active = 1
            ORDER BY nama
        `,
        prisma.$queryRaw<Array<{ id_admin: number; nama: string }>>`
            SELECT id_admin, nama
            FROM admin
            WHERE is_active = 1
            ORDER BY nama
        `,
        prisma.$queryRaw<Array<{ id_customer: number; nama: string }>>`
            SELECT id_customer, nama
            FROM customers
            WHERE is_active = 1
            ORDER BY nama
        `,
    ]);

    return {
        sales: sales.map((row) => ({ id: row.id_sales, nama: row.nama })),
        admin: admin.map((row) => ({ id: row.id_admin, nama: row.nama })),
        customers: customers.map((row) => ({ id: row.id_customer, nama: row.nama })),
    };
}

export async function getDocRows(moduleKey: DocModuleKey, filters: DocFilters) {
    const config = moduleMap[moduleKey];
    const whereParts = ["m.tahun = ?"];
    const args: Array<string | number> = [filters.year];

    if (filters.keyword !== "") {
        whereParts.push(`(m.${config.noColumn} LIKE ? OR m.no_rv LIKE ? OR m.cust LIKE ? OR m.item LIKE ? OR m.project LIKE ?)`);
        const like = `%${filters.keyword}%`;
        args.push(like, like, like, like, like);
    }

    if (filters.salesId !== null) {
        whereParts.push("m.sales_id = ?");
        args.push(filters.salesId);
    }

    const whereSql = whereParts.join(" AND ");
    const offset = (filters.page - 1) * PAGE_SIZE;

    const totalRowsData = await prisma.$queryRawUnsafe<Array<{ total: bigint | number }>>(
        `SELECT COUNT(*) AS total FROM ${config.table} m WHERE ${whereSql}`,
        ...args
    );
    const totalRows = Number(totalRowsData[0]?.total ?? 0);
    const totalPages = Math.max(1, Math.ceil(totalRows / PAGE_SIZE));

    const rows = await prisma.$queryRawUnsafe<
        Array<{
            id: number;
            tahun: number;
            tanggal: Date | null;
            no_doc: string | null;
            no_rv: string | null;
            cust: string | null;
            customer_id: number | null;
            sales_display: string | null;
            sales_id: number | null;
            item: string | null;
            project: string | null;
            admin_display: string | null;
            admin_id: number | null;
        }>
    >(
        `SELECT
            m.id,
            m.tahun,
            m.tanggal,
            m.${config.noColumn} AS no_doc,
            m.no_rv,
            m.cust,
            m.customer_id,
            COALESCE(s.nama, m.sales) AS sales_display,
            m.sales_id,
            m.item,
            m.project,
            COALESCE(a.nama, m.admin) AS admin_display,
            m.admin_id
         FROM ${config.table} m
         LEFT JOIN sales s ON m.sales_id = s.id_sales
         LEFT JOIN admin a ON m.admin_id = a.id_admin
         WHERE ${whereSql}
         ORDER BY m.tanggal DESC, m.id DESC
         LIMIT ? OFFSET ?`,
        ...args,
        PAGE_SIZE,
        offset
    );

    const mapped: DocRow[] = rows.map((row) => ({
        id: row.id,
        tahun: row.tahun,
        tanggal: row.tanggal,
        noDoc: row.no_doc,
        noRv: row.no_rv,
        customer: row.cust,
        customerId: row.customer_id,
        sales: row.sales_display,
        salesId: row.sales_id,
        item: row.item,
        project: row.project,
        admin: row.admin_display,
        adminId: row.admin_id,
    }));

    return { rows: mapped, totalRows, totalPages, pageSize: PAGE_SIZE };
}

export async function saveDocRecord(moduleKey: DocModuleKey, formData: FormData): Promise<void> {
    const config = moduleMap[moduleKey];

    const id = Number(formData.get("id") ?? "0");
    const tahun = Number(formData.get("tahun") ?? "0");
    const tanggal = String(formData.get("tanggal") ?? "").trim();
    const noDoc = String(formData.get("no_doc") ?? "").trim();
    const noRv = String(formData.get("no_rv") ?? "").trim();
    const customerId = Number(formData.get("customer_id") ?? "0");
    const salesId = Number(formData.get("sales_id") ?? "0");
    const adminId = Number(formData.get("admin_id") ?? "0");
    const item = String(formData.get("item") ?? "").trim();
    const project = String(formData.get("project") ?? "").trim();

    if (!tahun || !tanggal || !noDoc || !noRv || !customerId) {
        throw new Error("Field wajib belum lengkap.");
    }

    const customerRows = await prisma.$queryRaw<Array<{ nama: string }>>`
        SELECT nama FROM customers WHERE id_customer = ${customerId} LIMIT 1
    `;
    if (customerRows.length === 0) {
        throw new Error("Customer tidak ditemukan.");
    }
    const customerName = customerRows[0].nama;

    const salesRows =
        salesId > 0
            ? await prisma.$queryRaw<Array<{ nama: string }>>`
                  SELECT nama FROM sales WHERE id_sales = ${salesId} LIMIT 1
              `
            : [];
    const adminRows =
        adminId > 0
            ? await prisma.$queryRaw<Array<{ nama: string }>>`
                  SELECT nama FROM admin WHERE id_admin = ${adminId} LIMIT 1
              `
            : [];

    const salesName = salesRows[0]?.nama ?? null;
    const adminName = adminRows[0]?.nama ?? null;

    const duplicate = await prisma.$queryRawUnsafe<Array<{ total: bigint | number }>>(
        `SELECT COUNT(*) AS total
         FROM ${config.table}
         WHERE tahun = ? AND ${config.noColumn} = ? AND no_rv = ? AND (? = 0 OR id <> ?)`,
        tahun,
        noDoc,
        noRv,
        id,
        id
    );
    if (Number(duplicate[0]?.total ?? 0) > 0) {
        throw new Error("Nomor dokumen + revisi sudah dipakai di tahun yang sama.");
    }

    if (id > 0) {
        await prisma.$executeRawUnsafe(
            `UPDATE ${config.table}
             SET tahun = ?,
                 tanggal = ?,
                 ${config.noColumn} = ?,
                 no_rv = ?,
                 cust = ?,
                 customer_id = ?,
                 sales_id = ?,
                 sales = ?,
                 item = ?,
                 project = ?,
                 admin_id = ?,
                 admin = ?
             WHERE id = ?`,
            tahun,
            tanggal,
            noDoc,
            noRv,
            customerName,
            customerId,
            salesId > 0 ? salesId : null,
            salesName,
            item || null,
            project || null,
            adminId > 0 ? adminId : null,
            adminName,
            id
        );
    } else {
        await prisma.$executeRawUnsafe(
            `INSERT INTO ${config.table}
                (tahun, tanggal, ${config.noColumn}, no_rv, cust, customer_id, sales_id, sales, item, project, admin_id, admin)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            tahun,
            tanggal,
            noDoc,
            noRv,
            customerName,
            customerId,
            salesId > 0 ? salesId : null,
            salesName,
            item || null,
            project || null,
            adminId > 0 ? adminId : null,
            adminName
        );
    }
}

export async function deleteDocRecord(moduleKey: DocModuleKey, formData: FormData): Promise<void> {
    const config = moduleMap[moduleKey];
    const id = Number(formData.get("id") ?? "0");
    if (!id) {
        throw new Error("ID tidak valid.");
    }

    await prisma.$executeRawUnsafe(`DELETE FROM ${config.table} WHERE id = ?`, id);
}

export async function saveAndRefresh(moduleKey: DocModuleKey, formData: FormData, path: string): Promise<void> {
    await saveDocRecord(moduleKey, formData);
    revalidatePath(path);
}

export async function deleteAndRefresh(moduleKey: DocModuleKey, formData: FormData, path: string): Promise<void> {
    await deleteDocRecord(moduleKey, formData);
    revalidatePath(path);
}
