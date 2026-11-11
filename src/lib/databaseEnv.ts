const DATABASE_ENV_KEYS = [
  "DATABASE_URL",
  "POSTGRES_PRISMA_URL",
  "POSTGRES_URL",
  "POSTGRES_URL_NON_POOLING",
  "DATABASE_URL_UNPOOLED",
  "NEON_DATABASE_URL",
] as const;

export function getDatabaseEnvStatus() {
  const source = DATABASE_ENV_KEYS.find((key) => Boolean(process.env[key]));
  const value = source ? process.env[source] : undefined;

  let host: string | null = null;
  let database: string | null = null;

  if (value) {
    try {
      const url = new URL(value);
      host = url.hostname;
      database = url.pathname.replace(/^\//, "") || null;
    } catch {
      host = "invalid-url";
    }
  }

  return {
    configured: Boolean(value),
    source: source ?? null,
    host,
    database,
  };
}
