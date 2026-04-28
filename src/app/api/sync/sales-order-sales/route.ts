import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth";
import { syncSalesOrderSalesFromCustomer } from "@/lib/sync-data";

export async function POST() {
    try {
        await requirePermission("sales_order", "edit");
        const result = await syncSalesOrderSalesFromCustomer();
        return NextResponse.json({ ok: true, ...result });
    } catch (error) {
        return NextResponse.json(
            { ok: false, error: error instanceof Error ? error.message : "Gagal sinkronisasi sales Sales Order." },
            { status: 403 }
        );
    }
}
