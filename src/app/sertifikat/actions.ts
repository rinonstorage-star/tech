"use server";

import { revalidatePath } from "next/cache";
import { deleteSertifikat, saveSertifikat } from "@/lib/sertifikat-data";
import { requirePermission } from "@/lib/auth";

export async function saveSertifikatAction(formData: FormData): Promise<void> {
    const id = Number(formData.get("id") ?? "0");
    await requirePermission("sertifikat", id > 0 ? "edit" : "create");
    await saveSertifikat(formData);
    revalidatePath("/sertifikat");
}

export async function deleteSertifikatAction(formData: FormData): Promise<void> {
    await requirePermission("sertifikat", "delete");
    await deleteSertifikat(Number(formData.get("id") ?? "0"));
    revalidatePath("/sertifikat");
}
