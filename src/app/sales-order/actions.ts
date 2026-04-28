"use server";

import { revalidatePath } from "next/cache";
import { deleteSalesOrder, saveSalesOrder } from "@/lib/sales-order-data";
import { requirePermission } from "@/lib/auth";

export async function saveSalesOrderAction(formData: FormData): Promise<void> {
    const id = Number(formData.get("id") ?? "0");
    await requirePermission("sales_order", id > 0 ? "edit" : "create");
    await saveSalesOrder({
        id: id || undefined,
        tahun: (() => {
            const raw = String(formData.get("tahun") ?? "").trim();
            if (raw === "") {
                return null;
            }
            const value = Number(raw);
            return Number.isInteger(value) ? value : null;
        })(),
        tanggal: String(formData.get("tanggal") ?? ""),
        nomorSo: String(formData.get("nomor_so") ?? ""),
        customerId: Number(formData.get("customer_id") ?? "0"),
        salesId: (() => {
            const value = Number(formData.get("sales_id") ?? "0");
            return Number.isInteger(value) && value > 0 ? value : null;
        })(),
        namaBarang: String(formData.get("nama_barang") ?? ""),
        nomorPo: String(formData.get("nomor_po") ?? ""),
        sj1: String(formData.get("sj1") ?? ""),
    });
    revalidatePath("/sales-order");
}

export async function deleteSalesOrderAction(formData: FormData): Promise<void> {
    await requirePermission("sales_order", "delete");
    await deleteSalesOrder(Number(formData.get("id") ?? "0"));
    revalidatePath("/sales-order");
}
