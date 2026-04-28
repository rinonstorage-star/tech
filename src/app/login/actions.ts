"use server";

import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { setAuthSession, clearAuthSession } from "@/lib/auth";

export async function loginAction(formData: FormData): Promise<void> {
    const username = String(formData.get("user") ?? "").trim();
    const password = String(formData.get("pass") ?? "");
    const next = String(formData.get("next") ?? "/");

    if (!username || !password) {
        throw new Error("Username dan password wajib diisi.");
    }

    const users = await prisma.$queryRaw<
        Array<{
            id_user: number;
            user: string;
            password: string;
            role: string | null;
            is_active: number;
        }>
    >`
        SELECT id_user, user, password, role, is_active
        FROM tb_login
        WHERE user = ${username}
        LIMIT 1
    `;
    const row = users[0];
    if (!row) {
        throw new Error("Username atau password salah.");
    }
    if (Number(row.is_active ?? 1) !== 1) {
        throw new Error("Akun dinonaktifkan.");
    }

    const ok = await bcrypt.compare(password, row.password);
    if (!ok) {
        throw new Error("Username atau password salah.");
    }

    await setAuthSession({
        userId: row.id_user,
        username: row.user,
        role: row.role ?? "Admin",
    });

    const safeNext = next.startsWith("/") ? next : "/";
    redirect(safeNext);
}

export async function logoutAction(): Promise<void> {
    await clearAuthSession();
    redirect("/");
}
