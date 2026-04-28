import crypto from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";

const COOKIE_NAME = "tech_session";
const SESSION_SECRET = process.env.SESSION_SECRET || "tech-dev-secret-change-me";

type SessionPayload = {
    userId: number;
    username: string;
    role: string;
    issuedAt: number;
};

function sign(data: string): string {
    return crypto.createHmac("sha256", SESSION_SECRET).update(data).digest("base64url");
}

function encode(payload: SessionPayload): string {
    const body = Buffer.from(JSON.stringify(payload), "utf-8").toString("base64url");
    const signature = sign(body);
    return `${body}.${signature}`;
}

function decode(token: string): SessionPayload | null {
    const [body, signature] = token.split(".");
    if (!body || !signature) {
        return null;
    }
    if (sign(body) !== signature) {
        return null;
    }
    try {
        const raw = Buffer.from(body, "base64url").toString("utf-8");
        const parsed = JSON.parse(raw) as SessionPayload;
        if (!parsed?.userId || !parsed?.username || !parsed?.role) {
            return null;
        }
        return parsed;
    } catch {
        return null;
    }
}

export async function setAuthSession(payload: Omit<SessionPayload, "issuedAt">): Promise<void> {
    const token = encode({ ...payload, issuedAt: Date.now() });
    const jar = await cookies();
    jar.set(COOKIE_NAME, token, {
        httpOnly: true,
        sameSite: "lax",
        secure: false,
        path: "/",
        maxAge: 60 * 60 * 12,
    });
}

export async function clearAuthSession(): Promise<void> {
    const jar = await cookies();
    jar.delete(COOKIE_NAME);
}

export async function getAuthUser(): Promise<SessionPayload | null> {
    const jar = await cookies();
    const raw = jar.get(COOKIE_NAME)?.value;
    if (!raw) {
        return null;
    }
    return decode(raw);
}

export async function requireAuth(): Promise<SessionPayload> {
    const user = await getAuthUser();
    if (!user) {
        redirect("/login");
    }
    return user;
}

export async function hasPermission(moduleKey: string, actionKey: string): Promise<boolean> {
    const user = await getAuthUser();
    if (!user) {
        return false;
    }
    if (user.role.toLowerCase() === "master") {
        return true;
    }

    const rows = await prisma.$queryRaw<
        Array<{ total: bigint | number }>
    >`
        SELECT COUNT(*) AS total
        FROM user_permissions up
        INNER JOIN permissions p ON p.id = up.permission_id
        WHERE up.id_user = ${user.userId}
          AND p.module_key = ${moduleKey}
          AND p.action_key = ${actionKey}
    `;
    return Number(rows[0]?.total ?? 0) > 0;
}

export async function requirePermission(moduleKey: string, actionKey: string): Promise<void> {
    const allowed = await hasPermission(moduleKey, actionKey);
    if (!allowed) {
        throw new Error("Akses ditolak.");
    }
}
