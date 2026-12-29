import { NextRequest, NextResponse } from "next/server";
import { query } from "@/db";
import { requireRole } from "@/lib/auth";

export interface AudienceRow {
  id: string;
  member_code: string;
  phone_normalized: string;
  name: string | null;
  birth_day: number | null;
  birth_month: number | null;
  current_visits: number;
  total_visits: number;
  total_vouchers_earned: number;
  total_vouchers_redeemed: number;
  whatsapp_opt_in: boolean;
  opt_in_at: string | null;
  last_visit_at: string | null;
  active_vouchers_count: number;
  next_voucher_expiry: string | null;
}

export async function queryAudienceSegment(segment: string): Promise<AudienceRow[]> {
  const currentMonth = new Date().getMonth() + 1;
  let extraCondition = "";
  const params: unknown[] = [];

  if (segment === "win_back_30d") {
    extraCondition = `AND m.last_visit_at IS NOT NULL AND m.last_visit_at < NOW() - INTERVAL '30 days'`;
  } else if (segment === "expiring_voucher") {
    extraCondition = `AND EXISTS (
      SELECT 1 FROM vouchers v
      WHERE v.member_id = m.id
        AND v.status = 'active'
        AND v.expires_at BETWEEN NOW() AND NOW() + INTERVAL '5 days'
    )`;
  } else if (segment === "birthday_month") {
    params.push(currentMonth);
    extraCondition = `AND m.birth_month = $${params.length}`;
  } else if (segment === "high_visit") {
    extraCondition = `AND m.total_visits >= 3`;
  }

  const res = await query<AudienceRow>(
    `SELECT m.id, m.member_code, m.phone_normalized, m.name, m.birth_day, m.birth_month,
            m.current_visits, m.total_visits, m.total_vouchers_earned, m.total_vouchers_redeemed,
            m.whatsapp_opt_in, m.opt_in_at, m.last_visit_at,
            COUNT(v.id) FILTER (WHERE v.status = 'active' AND v.expires_at >= NOW())::int AS active_vouchers_count,
            MIN(v.expires_at) FILTER (WHERE v.status = 'active' AND v.expires_at >= NOW()) AS next_voucher_expiry
     FROM loyalty_members m
     LEFT JOIN vouchers v ON v.member_id = m.id
     WHERE m.whatsapp_opt_in = TRUE
     ${extraCondition}
     GROUP BY m.id
     ORDER BY m.opt_in_at DESC NULLS LAST, m.total_visits DESC
     LIMIT 500`,
    params
  );

  return res.rows;
}

export async function GET(req: NextRequest) {
  const { errorResponse } = await requireRole(["admin"]);
  if (errorResponse) return errorResponse;

  const segment = req.nextUrl.searchParams.get("segment") || "all";
  const audience = await queryAudienceSegment(segment);
  return NextResponse.json({
    segment,
    count: audience.length,
    audience,
  });
}
