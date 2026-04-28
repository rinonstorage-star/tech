import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth";
import { syncCustomerIds } from "@/lib/sync-data";

export async function POST() {
    try {
        await requirePermission("sales_order", "edit");
        const result = await syncCustomerIds("sales_order", "nama_cust");
        return NextResponse.json({ ok: true, ...result });
    } catch (error) {
        return NextResponse.json(
            { ok: false, error: error instanceof Error ? error.message : "Gagal sinkronisasi customer Sales Order." },
            { status: 403 }
        );
    }
}
