import { NextResponse } from "next/server";
import { getDatabaseEnvStatus } from "@/lib/databaseEnv";

function isPrismaError(err: unknown) {
  return (
    err instanceof Error &&
    (err.name.startsWith("Prisma") ||
      err.message.includes("Prisma") ||
      err.message.includes("DATABASE_URL") ||
      err.message.includes("no such table"))
  );
}

export function logApiError(scope: string, err: unknown) {
  console.error(`[${scope}]`, err);
}

export function apiErrorResponse(scope: string, err: unknown) {
  logApiError(scope, err);

  if (isPrismaError(err)) {
    return NextResponse.json(
      {
        message:
          "Database is not configured correctly for this deployment. Check DATABASE_URL and run Prisma migrations.",
        database: getDatabaseEnvStatus(),
      },
      { status: 503 }
    );
  }

  return NextResponse.json(
    { message: "Something went wrong. Please try again." },
    { status: 500 }
  );
}
