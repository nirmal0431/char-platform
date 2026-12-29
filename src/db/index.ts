import fs from "node:fs";
import path from "node:path";
import type { PGlite } from "@electric-sql/pglite";
import { Pool, type QueryResultRow } from "pg";
import { seedEmbeddedDatabase } from "./bootstrap";

export interface DbQueryResult<T extends QueryResultRow = QueryResultRow> {
  rows: T[];
  rowCount: number | null;
}

export interface DbQueryable {
  query<T extends QueryResultRow = QueryResultRow>(
    text: string,
    params?: unknown[]
  ): Promise<DbQueryResult<T>>;
}

declare global {
  var __charPgPool: Pool | undefined;
  var __charPglite: PGlite | undefined;
  var __charPgliteInitPromise: Promise<PGlite> | undefined;
}

export function hasExternalDatabaseUrl(): boolean {
  return Boolean(process.env.DATABASE_URL?.trim());
}

function createPool(): Pool {
  const connectionString = process.env.DATABASE_URL!.trim();
  const useSsl =
    process.env.PGSSL === "true" ||
    connectionString.includes("sslmode=require") ||
    connectionString.includes("neon.tech") ||
    connectionString.includes("render.com");

  return new Pool({
    connectionString,
    max: Number(process.env.PG_POOL_MAX || 10),
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
    allowExitOnIdle: true,
    ssl: useSsl ? { rejectUnauthorized: false } : undefined,
  });
}

export function getPool(): Pool {
  if (!globalThis.__charPgPool) {
    globalThis.__charPgPool = createPool();
  }
  return globalThis.__charPgPool;
}

async function getPglite(): Promise<PGlite> {
  if (globalThis.__charPglite) return globalThis.__charPglite;
  if (!globalThis.__charPgliteInitPromise) {
    globalThis.__charPgliteInitPromise = (async () => {
      const { PGlite: PGliteCtor } = await import("@electric-sql/pglite");
      const dataDir = process.env.PGLITE_DATA_DIR || "/tmp/char-pglite-data";
      fs.mkdirSync(dataDir, { recursive: true });
      const db = new PGliteCtor(dataDir);
      await db.waitReady;

      // Apply 001_initial_schema.sql (strip pgcrypto extension line since Postgres 16 has built-in gen_random_uuid())
      const schemaPath = path.join(
        process.cwd(),
        "db",
        "migrations",
        "001_initial_schema.sql"
      );
      const rawSql = fs.readFileSync(schemaPath, "utf8");
      const sql = rawSql.replace(
        /CREATE EXTENSION IF NOT EXISTS "pgcrypto";/gi,
        "-- gen_random_uuid() is built into PostgreSQL 16"
      );
      await db.exec(sql);

      const adapter: DbQueryable = {
        async query<T extends QueryResultRow = QueryResultRow>(
          text: string,
          params?: unknown[]
        ) {
          const res = await db.query<T>(text, params);
          return { rows: res.rows, rowCount: res.affectedRows ?? res.rows.length };
        },
      };
      await seedEmbeddedDatabase(adapter);
      globalThis.__charPglite = db;
      return db;
    })();
  }
  return globalThis.__charPgliteInitPromise;
}

export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: unknown[]
): Promise<DbQueryResult<T>> {
  if (hasExternalDatabaseUrl()) {
    const res = await getPool().query<T>(text, params);
    return { rows: res.rows, rowCount: res.rowCount };
  }
  const db = await getPglite();
  const res = await db.query<T>(text, params);
  return { rows: res.rows, rowCount: res.affectedRows ?? res.rows.length };
}

/**
 * Executes a callback inside a PostgreSQL transaction.
 * Uses PgBouncer-compatible pg Pool when DATABASE_URL is configured, or embedded PostgreSQL 16 (PGlite) when unset.
 */
export async function withTransaction<T>(
  fn: (client: DbQueryable) => Promise<T>
): Promise<T> {
  if (hasExternalDatabaseUrl()) {
    const client = await getPool().connect();
    try {
      await client.query("BEGIN");
      const result = await fn(client);
      await client.query("COMMIT");
      return result;
    } catch (err) {
      try {
        await client.query("ROLLBACK");
      } catch {
        // Ignore secondary rollback failure
      }
      throw err;
    } finally {
      client.release();
    }
  }

  const db = await getPglite();
  return db.transaction(async (tx) => {
    const txAdapter: DbQueryable = {
      async query<R extends QueryResultRow = QueryResultRow>(
        text: string,
        params?: unknown[]
      ) {
        const res = await tx.query<R>(text, params);
        return { rows: res.rows, rowCount: res.affectedRows ?? res.rows.length };
      },
    };
    return fn(txAdapter);
  });
}

export async function closePool(): Promise<void> {
  if (globalThis.__charPgPool) {
    await globalThis.__charPgPool.end();
    globalThis.__charPgPool = undefined;
  }
  if (globalThis.__charPglite) {
    await globalThis.__charPglite.close();
    globalThis.__charPglite = undefined;
    globalThis.__charPgliteInitPromise = undefined;
  }
}
