import { query } from "@/db";
import { getRedisAdapter } from "@/lib/adapters/redis";

export interface FlushResult {
  flushed: number;
  remaining: number;
}

/**
 * Drains buffered analytics events from Upstash Redis (or local memory fallback)
 * and bulk-inserts them into PostgreSQL analytics_events.
 */
export async function flushAnalyticsBuffer(maxBatch = 200): Promise<FlushResult> {
  const redis = getRedisAdapter();
  const events = await redis.drainAnalyticsEvents(maxBatch);
  if (events.length === 0) {
    return { flushed: 0, remaining: await redis.getBufferSize() };
  }

  // Resolve table/zone QR codes in a single lookup query
  const distinctCodes = Array.from(
    new Set(
      events
        .map((e) => e.qr_code?.trim().toUpperCase())
        .filter((c): c is string => Boolean(c))
    )
  );
  const codeToId = new Map<string, string>();
  if (distinctCodes.length > 0) {
    const res = await query<{ id: string; code: string }>(
      `SELECT id, UPPER(code) AS code FROM qr_codes WHERE UPPER(code) = ANY($1::text[])`,
      [distinctCodes]
    );
    for (const row of res.rows) {
      codeToId.set(row.code, row.id);
    }
  }

  // Build parameterized bulk INSERT
  const values: unknown[] = [];
  const placeholders: string[] = [];
  events.forEach((ev, idx) => {
    const base = idx * 5;
    const resolvedQrId =
      ev.qr_code_id ||
      (ev.qr_code ? codeToId.get(ev.qr_code.trim().toUpperCase()) ?? null : null);
    placeholders.push(
      `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4}::jsonb, $${base + 5}::timestamptz)`
    );
    values.push(
      ev.event_type,
      resolvedQrId,
      ev.session_id ?? null,
      JSON.stringify(ev.metadata ?? {}),
      ev.created_at || new Date().toISOString()
    );
  });

  await query(
    `INSERT INTO analytics_events (event_type, qr_code_id, session_id, metadata, created_at)
     VALUES ${placeholders.join(", ")}`,
    values
  );

  return {
    flushed: events.length,
    remaining: await redis.getBufferSize(),
  };
}
