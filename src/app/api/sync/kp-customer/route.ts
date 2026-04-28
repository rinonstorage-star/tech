import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth";
import { syncCustomerIds } from "@/lib/sync-data";

export async function POST() {
    try {
        await requirePermission("kp", "edit");
        const result = await syncCustomerIds("kp", "cust");
        return NextResponse.json({ ok: true, ...result });
    } catch (error) {
        return NextResponse.json(
            { ok: false, error: error instanceof Error ? error.message : "Gagal sinkronisasi KP." },
            { status: 403 }
        );
    }
}
