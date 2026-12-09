import { testOracleHealth } from "@/lib/oracle";
import { getPostgresConnectionString, testPostgresHealth } from "@/lib/postgres";

export type DbMode = "postgres" | "oracle" | "offline";

export interface DbHealthStatus {
  connected: boolean;
  mode: DbMode;
  providerLabel: string;
  data: any;
  error: string | null;
}

function withTimeout<T>(promise: Promise<T>, ms: number, fallbackValue: T): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((resolve) => setTimeout(() => resolve(fallbackValue), ms)),
  ]);
}

/**
 * Resolves the active database health and mode in priority order:
 * 1. Explicit DB_PROVIDER=offline -> Offline Local Store
 * 2. DATABASE_URL configured (Neon Cloud or Local PostgreSQL) -> PostgreSQL
 * 3. Oracle 12c (when hospital LAN is reachable, 2.5s fast check)
 * 4. Automatic fallback -> Offline Local Store (data/offline-discharge-db.json)
 */
export async function resolveDatabaseHealth(): Promise<DbHealthStatus> {
  const forcedProvider = (process.env.DB_PROVIDER || "auto").toLowerCase().trim();

  if (forcedProvider === "offline") {
    return {
      connected: true,
      mode: "offline",
      providerLabel: "Offline Local Mode (JSON)",
      data: { storage: "data/offline-discharge-db.json" },
      error: null,
    };
  }

  // 1. Check PostgreSQL (Neon Console or Local PostgreSQL)
  const hasPgUrl = Boolean(getPostgresConnectionString());
  if (forcedProvider === "postgres" || (forcedProvider === "auto" && hasPgUrl)) {
    const pgHealth = await testPostgresHealth();
    if (pgHealth.connected) {
      return {
        connected: true,
        mode: "postgres",
        providerLabel: pgHealth.provider || "Neon PostgreSQL",
        data: pgHealth.data,
        error: null,
      };
    }

    if (forcedProvider === "postgres") {
      // Postgres explicitly requested, but unreachable -> fallback cleanly to offline store
      return {
        connected: true,
        mode: "offline",
        providerLabel: "Offline Local Mode (Postgres Unreachable)",
        data: { storage: "data/offline-discharge-db.json" },
        error: pgHealth.error,
      };
    }
  }

  // 2. Check Oracle 12c (only if ORACLE_HOST / ORACLE_CONNECT_STRING exists)
  const hasOracle = Boolean(process.env.ORACLE_HOST || process.env.ORACLE_CONNECT_STRING);
  if (forcedProvider === "oracle" || (forcedProvider === "auto" && hasOracle)) {
    const oracleHealth = await withTimeout(testOracleHealth(), 2500, {
      connected: false,
      data: null,
      error: "Oracle host timeout (offline or outside hospital LAN)",
    });

    if (oracleHealth.connected) {
      return {
        connected: true,
        mode: "oracle",
        providerLabel: "Oracle 12c",
        data: oracleHealth.data,
        error: null,
      };
    }
  }

  // 3. Automatic Offline Fallback (always works on local PC & GitHub clones!)
  return {
    connected: true,
    mode: "offline",
    providerLabel: "Offline Local Mode (JSON)",
    data: { storage: "data/offline-discharge-db.json" },
    error: null,
  };
}
