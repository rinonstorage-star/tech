"use server";

import { revalidatePath } from "next/cache";
import { deleteDocRecord, saveDocRecord } from "@/lib/document-modules";
import { requirePermission } from "@/lib/auth";

export async function savePhAction(formData: FormData): Promise<void> {
    const id = Number(formData.get("id") ?? "0");
    await requirePermission("ph", id > 0 ? "edit" : "create");
    await saveDocRecord("ph", formData);
    revalidatePath("/ph");
}

export async function deletePhAction(formData: FormData): Promise<void> {
    await requirePermission("ph", "delete");
    await deleteDocRecord("ph", formData);
    revalidatePath("/ph");
}
