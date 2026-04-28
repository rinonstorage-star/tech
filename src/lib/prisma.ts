import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "@prisma/client";

declare global {
    var prismaGlobal: PrismaClient | undefined;
}

function createAdapter(): PrismaMariaDb {
    const rawUrl = process.env.DATABASE_URL;
    if (!rawUrl) {
        throw new Error("DATABASE_URL belum diatur.");
    }

    const url = new URL(rawUrl);
    return new PrismaMariaDb({
        host: url.hostname,
        user: decodeURIComponent(url.username),
        password: decodeURIComponent(url.password),
        database: url.pathname.replace(/^\//, ""),
        port: Number(url.port || "3306"),
    });
}

export const prisma =
    globalThis.prismaGlobal ??
    new PrismaClient({
        adapter: createAdapter(),
    });

if (process.env.NODE_ENV !== "production") {
    globalThis.prismaGlobal = prisma;
}
