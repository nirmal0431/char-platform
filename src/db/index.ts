import { Pool, PoolClient, QueryResult, QueryResultRow } from "pg";

declare global {
  var __charPgPool: Pool | undefined;
}

function createPool(): Pool {
  const connectionString =
    process.env.DATABASE_URL ||
    "postgresql://char:char_dev_password@localhost:5432/char_db";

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

export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: unknown[]
): Promise<QueryResult<T>> {
  return getPool().query<T>(text, params);
}

/**
 * Executes a callback inside a PostgreSQL transaction.
 * Compatible with PgBouncer transaction pooling and supports SELECT ... FOR UPDATE row locking.
 */
export async function withTransaction<T>(
  fn: (client: PoolClient) => Promise<T>
): Promise<T> {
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

export async function closePool(): Promise<void> {
  if (globalThis.__charPgPool) {
    await globalThis.__charPgPool.end();
    globalThis.__charPgPool = undefined;
  }
}
