import { query } from "@/db";

export interface RollupResult {
  daysProcessed: number;
  rowsUpserted: number;
}

/**
 * Aggregates raw analytics_events into analytics_daily_rollups grouped by IST date (Asia/Kolkata),
 * seating zone, and event_type so /admin analytics queries stay fast.
 */
export async function runDailyIstAnalyticsRollup(
  lookbackDays = 2
): Promise<RollupResult> {
  const res = await query<{ upserted: string }>(
    `WITH aggregated AS (
       SELECT
         (ae.created_at AT TIME ZONE 'Asia/Kolkata')::date AS rollup_date,
         COALESCE(qr.zone, 'Unassigned') AS zone,
         ae.event_type,
         COUNT(*)::int AS event_count,
         COUNT(DISTINCT ae.session_id)::int AS unique_sessions
       FROM analytics_events ae
       LEFT JOIN qr_codes qr ON qr.id = ae.qr_code_id
       WHERE (ae.created_at AT TIME ZONE 'Asia/Kolkata')::date >=
             ((NOW() AT TIME ZONE 'Asia/Kolkata')::date - ($1::int))
       GROUP BY 1, 2, 3
     ),
     upserted AS (
       INSERT INTO analytics_daily_rollups (rollup_date, zone, event_type, event_count, unique_sessions, updated_at)
       SELECT rollup_date, zone, event_type, event_count, unique_sessions, NOW()
       FROM aggregated
       ON CONFLICT (rollup_date, zone, event_type)
       DO UPDATE SET
         event_count = EXCLUDED.event_count,
         unique_sessions = EXCLUDED.unique_sessions,
         updated_at = NOW()
       RETURNING 1
     )
     SELECT COUNT(*)::text AS upserted FROM upserted`,
    [lookbackDays]
  );

  return {
    daysProcessed: lookbackDays + 1,
    rowsUpserted: Number(res.rows[0]?.upserted || 0),
  };
}
