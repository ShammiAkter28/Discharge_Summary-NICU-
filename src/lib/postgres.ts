import { Pool, QueryResult, QueryResultRow } from "pg";

declare global {
  // eslint-disable-next-line no-var
  var __pgPool: Pool | undefined;
}

/**
 * Returns the configured PostgreSQL connection string (Neon Cloud or Local PostgreSQL).
 */
export function getPostgresConnectionString(): string | undefined {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL || undefined;
  if (!url) return undefined;
  // Ignore unedited example placeholders
  if (url.includes("ep-xxxx") || url.includes("YOUR_PASSWORD")) {
    return undefined;
  }
  return url;
}

/**
 * Determines whether the configured PostgreSQL connection is Neon Cloud or local PC.
 */
export function getPostgresProviderLabel(): "Neon PostgreSQL" | "Local PostgreSQL" {
  const url = getPostgresConnectionString() || "";
  if (url.includes("neon.tech")) {
    return "Neon PostgreSQL";
  }
  return "Local PostgreSQL";
}

/**
 * Initializes or retrieves the singleton PostgreSQL connection pool.
 */
export function getPostgresPool(): Pool {
  const connectionString = getPostgresConnectionString();
  if (!connectionString) {
    throw new Error("DATABASE_URL is not configured.");
  }

  if (globalThis.__pgPool) {
    return globalThis.__pgPool;
  }

  const isLocal =
    connectionString.includes("localhost") ||
    connectionString.includes("127.0.0.1") ||
    connectionString.includes("sslmode=disable");

  const pool = new Pool({
    connectionString,
    ssl: isLocal ? false : { rejectUnauthorized: false },
    max: Number(process.env.PG_POOL_MAX) || 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
  });

  globalThis.__pgPool = pool;
  return pool;
}

/**
 * Executes a parameterized PostgreSQL query safely using $1, $2, ... placeholders.
 */
export async function executePostgresQuery<T extends QueryResultRow = any>(
  sql: string,
  params: any[] = []
): Promise<QueryResult<T>> {
  const pool = getPostgresPool();
  return pool.query<T>(sql, params);
}

/**
 * Verifies connectivity to PostgreSQL (Neon or Local) and returns diagnostics.
 */
export async function testPostgresHealth() {
  const connectionString = getPostgresConnectionString();
  if (!connectionString) {
    return {
      connected: false,
      provider: null,
      data: null,
      error: "DATABASE_URL not configured",
    };
  }

  try {
    const res = await executePostgresQuery<{
      version: string;
      current_time: string;
      db_user: string;
      db_name: string;
    }>(
      `SELECT 
         version() AS version,
         TO_CHAR(NOW(), 'YYYY-MM-DD HH24:MI:SS') AS current_time,
         current_user AS db_user,
         current_database() AS db_name`
    );

    return {
      connected: true,
      provider: getPostgresProviderLabel(),
      data: res.rows?.[0] || null,
      error: null,
    };
  } catch (err: any) {
    return {
      connected: false,
      provider: getPostgresProviderLabel(),
      data: null,
      error: err.message || "Failed to connect to PostgreSQL",
    };
  }
}
