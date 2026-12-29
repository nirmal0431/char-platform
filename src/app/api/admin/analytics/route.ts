import { NextRequest, NextResponse } from "next/server";
import { query } from "@/db";
import { requireRole } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const { errorResponse } = await requireRole(["admin"]);
  if (errorResponse) return errorResponse;

  try {
    const range = req.nextUrl.searchParams.get("range") || "30d";
    const zone = req.nextUrl.searchParams.get("zone")?.trim() || "";
    const fromParam = req.nextUrl.searchParams.get("from")?.trim();
    const toParam = req.nextUrl.searchParams.get("to")?.trim();

    let startExpr = "NOW() - INTERVAL '30 days'";
    let endExpr = "NOW()";
    const baseParams: unknown[] = [];

    if (range === "today") {
      startExpr = "date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata'";
    } else if (range === "7d") {
      startExpr = "NOW() - INTERVAL '7 days'";
    } else if (range === "custom" && fromParam) {
      baseParams.push(fromParam);
      startExpr = `($${baseParams.length}::date::timestamp AT TIME ZONE 'Asia/Kolkata')`;
      if (toParam) {
        baseParams.push(toParam);
        endExpr = `(($${baseParams.length}::date + INTERVAL '1 day')::timestamp AT TIME ZONE 'Asia/Kolkata')`;
      }
    }

    let zoneJoinFilter = "";
    const eventParams = [...baseParams];
    if (zone && zone !== "all") {
      eventParams.push(zone);
      zoneJoinFilter = `AND qr.zone = $${eventParams.length}`;
    }

    const [
      funnelRes,
      zoneRes,
      hourlyRes,
      reviewsKpiRes,
      loyaltyKpiRes,
      feedbackKpiRes,
      topicsRes,
    ] = await Promise.all([
      query<{ event_type: string; total: number; unique_sessions: number }>(
        `SELECT ae.event_type,
                COUNT(*)::int AS total,
                COUNT(DISTINCT ae.session_id)::int AS unique_sessions
         FROM analytics_events ae
         LEFT JOIN qr_codes qr ON qr.id = ae.qr_code_id
         WHERE ae.created_at BETWEEN ${startExpr} AND ${endExpr}
         ${zoneJoinFilter}
         GROUP BY ae.event_type`,
        eventParams
      ),
      query<{ zone: string; scans: number; menu_views: number; offers_opens: number }>(
        `SELECT COALESCE(qr.zone, 'Unassigned') AS zone,
                COUNT(*) FILTER (WHERE ae.event_type = 'qr_scan')::int AS scans,
                COUNT(*) FILTER (WHERE ae.event_type = 'menu_view')::int AS menu_views,
                COUNT(*) FILTER (WHERE ae.event_type = 'offers_open')::int AS offers_opens
         FROM analytics_events ae
         LEFT JOIN qr_codes qr ON qr.id = ae.qr_code_id
         WHERE ae.created_at BETWEEN ${startExpr} AND ${endExpr}
         ${zoneJoinFilter}
         GROUP BY 1
         ORDER BY scans DESC`,
        eventParams
      ),
      query<{ hour_ist: number; scans: number }>(
        `SELECT EXTRACT(HOUR FROM (ae.created_at AT TIME ZONE 'Asia/Kolkata'))::int AS hour_ist,
                COUNT(*)::int AS scans
         FROM analytics_events ae
         LEFT JOIN qr_codes qr ON qr.id = ae.qr_code_id
         WHERE ae.event_type IN ('qr_scan', 'menu_view')
           AND ae.created_at BETWEEN ${startExpr} AND ${endExpr}
           ${zoneJoinFilter}
         GROUP BY 1
         ORDER BY 1 ASC`,
        eventParams
      ),
      query<{
        avg_rating: number;
        total_reviews: number;
        replied_count: number;
        positive_count: number;
        neutral_count: number;
        negative_count: number;
      }>(
        `SELECT COALESCE(ROUND(AVG(rating)::numeric, 2), 0)::float AS avg_rating,
                COUNT(*)::int AS total_reviews,
                COUNT(*) FILTER (WHERE reply_status = 'posted')::int AS replied_count,
                COUNT(*) FILTER (WHERE sentiment = 'positive')::int AS positive_count,
                COUNT(*) FILTER (WHERE sentiment = 'neutral')::int AS neutral_count,
                COUNT(*) FILTER (WHERE sentiment = 'negative')::int AS negative_count
         FROM google_reviews`
      ),
      query<{
        total_members: number;
        repeat_members: number;
        opted_in_members: number;
        vouchers_unlocked: number;
        vouchers_redeemed: number;
      }>(
        `SELECT
           (SELECT COUNT(*)::int FROM loyalty_members) AS total_members,
           (SELECT COUNT(*)::int FROM loyalty_members WHERE total_visits >= 2) AS repeat_members,
           (SELECT COUNT(*)::int FROM loyalty_members WHERE whatsapp_opt_in = TRUE) AS opted_in_members,
           (SELECT COUNT(*)::int FROM vouchers) AS vouchers_unlocked,
           (SELECT COUNT(*)::int FROM vouchers WHERE status = 'redeemed') AS vouchers_redeemed`
      ),
      query<{
        open_issues: number;
        resolved_issues: number;
        avg_resolution_mins: number;
      }>(
        `SELECT
           COUNT(*) FILTER (WHERE status != 'resolved')::int AS open_issues,
           COUNT(*) FILTER (WHERE status = 'resolved')::int AS resolved_issues,
           COALESCE(
             ROUND(AVG(EXTRACT(EPOCH FROM (resolved_at - created_at)) / 60.0) FILTER (WHERE resolved_at IS NOT NULL)::numeric, 1),
             0
           )::float AS avg_resolution_mins
         FROM private_feedback`
      ),
      query<{ topic: string; count: number; negative_count: number }>(
        `WITH combined AS (
           SELECT unnest(topics) AS topic, sentiment FROM google_reviews WHERE topics IS NOT NULL
           UNION ALL
           SELECT category AS topic, 'negative' AS sentiment FROM private_feedback WHERE category IS NOT NULL
         )
         SELECT topic,
                COUNT(*)::int AS count,
                COUNT(*) FILTER (WHERE sentiment = 'negative')::int AS negative_count
         FROM combined
         GROUP BY topic
         ORDER BY count DESC
         LIMIT 8`
      ),
    ]);

    const funnelMap = new Map(funnelRes.rows.map((r) => [r.event_type, r]));
    const rev = reviewsKpiRes.rows[0];
    const loy = loyaltyKpiRes.rows[0];
    const fb = feedbackKpiRes.rows[0];
    const aiReplySlaPct =
      rev && rev.total_reviews > 0
        ? Math.round((rev.replied_count / rev.total_reviews) * 100)
        : 100;

    return NextResponse.json({
      range,
      zone: zone || "all",
      kpis: {
        total_qr_scans: funnelMap.get("qr_scan")?.total || 0,
        unique_menu_views: funnelMap.get("menu_view")?.unique_sessions || 0,
        google_avg_rating: rev?.avg_rating || 0,
        google_review_count: rev?.total_reviews || 0,
        ai_reply_sla_pct: aiReplySlaPct,
        vouchers_unlocked: loy?.vouchers_unlocked || 0,
        vouchers_redeemed: loy?.vouchers_redeemed || 0,
        repeat_visit_members: loy?.repeat_members || 0,
        total_members: loy?.total_members || 0,
        whatsapp_opted_in: loy?.opted_in_members || 0,
        open_private_issues: fb?.open_issues || 0,
        avg_resolution_mins: fb?.avg_resolution_mins || 0,
      },
      funnel: [
        { step: "QR Scans", key: "qr_scan", count: funnelMap.get("qr_scan")?.total || 0 },
        { step: "Menu Views", key: "menu_view", count: funnelMap.get("menu_view")?.total || 0 },
        { step: "Offers Opened", key: "offers_open", count: funnelMap.get("offers_open")?.total || 0 },
        { step: "Offers Opt-In", key: "vip_optin", count: funnelMap.get("vip_optin")?.total || 0 },
        { step: "Review Tap", key: "rating_tap", count: funnelMap.get("rating_tap")?.total || 0 },
        { step: "Google Redirect", key: "google_redirect", count: funnelMap.get("google_redirect")?.total || 0 },
      ],
      by_zone: zoneRes.rows,
      by_hour_ist: Array.from({ length: 24 }, (_, hr) => ({
        hour_ist: hr,
        label: `${hr === 0 ? 12 : hr > 12 ? hr - 12 : hr}${hr < 12 ? "a" : "p"}`,
        scans: hourlyRes.rows.find((r) => r.hour_ist === hr)?.scans || 0,
      })),
      sentiment: {
        positive: rev?.positive_count || 0,
        neutral: rev?.neutral_count || 0,
        negative: (rev?.negative_count || 0) + (fb?.open_issues || 0),
      },
      topic_trends: topicsRes.rows,
    });
  } catch (err) {
    console.error("[GET /api/admin/analytics]", err);
    return NextResponse.json(
      { error: "Unable to load analytics right now." },
      { status: 500 }
    );
  }
}
