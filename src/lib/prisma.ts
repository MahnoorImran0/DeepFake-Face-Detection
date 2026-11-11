// lib/prisma.ts

import { PrismaClient } from "@prisma/client";
import { getDatabaseEnvStatus } from "@/lib/databaseEnv";

function resolveDatabaseUrl() {
    const status = getDatabaseEnvStatus();
    return status.source ? process.env[status.source] : undefined;
}

const databaseUrl = resolveDatabaseUrl();

if (!process.env.DATABASE_URL && databaseUrl) {
    process.env.DATABASE_URL = databaseUrl;
}

const globalForPrisma = globalThis as unknown as {
    prisma: PrismaClient | undefined;
};

export const prisma =
    globalForPrisma.prisma ??
    new PrismaClient({
        log: ["query", "error", "warn"],
    });

if (process.env.NODE_ENV !== "production") {
    globalForPrisma.prisma = prisma;
}
