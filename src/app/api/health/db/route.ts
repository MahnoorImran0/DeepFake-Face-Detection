import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getDatabaseEnvStatus } from "@/lib/databaseEnv";

export const runtime = "nodejs";

function errorMessage(err: unknown) {
  return err instanceof Error ? err.message : "Unknown database error";
}

export async function GET() {
  const env = getDatabaseEnvStatus();

  if (!env.configured) {
    return NextResponse.json(
      {
        ok: false,
        env,
        message:
          "No database URL was found. Set DATABASE_URL or connect Neon/Postgres env vars in Vercel.",
      },
      { status: 503 }
    );
  }

  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        env,
        message: "Prisma could not connect to the database.",
        error: errorMessage(err),
      },
      { status: 503 }
    );
  }

  try {
    const modelCount = await prisma.modelVersion.count();
    const userCount = await prisma.user.count();

    return NextResponse.json({
      ok: true,
      env,
      tables: {
        User: true,
        ModelVersion: true,
      },
      counts: {
        users: userCount,
        modelVersions: modelCount,
      },
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        env,
        message:
          "Database connection works, but required Prisma tables are missing. Run prisma db push and seed.",
        error: errorMessage(err),
      },
      { status: 503 }
    );
  }
}
