"use server";

import { revalidatePath } from "next/cache";
import { deleteDocRecord, saveDocRecord } from "@/lib/document-modules";
import { requirePermission } from "@/lib/auth";

export async function saveKpAction(formData: FormData): Promise<void> {
    const id = Number(formData.get("id") ?? "0");
    await requirePermission("kp", id > 0 ? "edit" : "create");
    await saveDocRecord("kp", formData);
    revalidatePath("/kp");
}

export async function deleteKpAction(formData: FormData): Promise<void> {
    await requirePermission("kp", "delete");
    await deleteDocRecord("kp", formData);
    revalidatePath("/kp");
}
