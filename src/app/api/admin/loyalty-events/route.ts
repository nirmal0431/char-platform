import { NextRequest, NextResponse } from "next/server";
import { query } from "@/db";
import { requireRole } from "@/lib/auth";
import { maskStoredPhone } from "@/lib/phone";

export async function GET(req: NextRequest) {
  const { errorResponse } = await requireRole(["admin"]);
  if (errorResponse) return errorResponse;

  const billNo = req.nextUrl.searchParams.get("bill_no")?.trim();
  const eventType = req.nextUrl.searchParams.get("event_type")?.trim();
  const limit = Math.min(Number(req.nextUrl.searchParams.get("limit") || 60), 200);

  const conditions: string[] = [];
  const params: unknown[] = [];

  if (billNo) {
    params.push(`%${billNo}%`);
    conditions.push(`le.bill_no ILIKE $${params.length}`);
  }
  if (
    eventType &&
    ["visit_added", "voucher_issued", "voucher_redeemed"].includes(eventType)
  ) {
    params.push(eventType);
    conditions.push(`le.event_type = $${params.length}`);
  }

  params.push(limit);
  const whereClause = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  const res = await query<{
    id: string;
    event_type: string;
    bill_no: string | null;
    bill_amount: number | null;
    created_at: string;
    member_code: string;
    member_name: string | null;
    phone_normalized: string;
    staff_name: string | null;
    qr_code: string | null;
  }>(
    `SELECT le.id, le.event_type, le.bill_no,
            CASE WHEN le.bill_amount IS NULL THEN NULL ELSE le.bill_amount::float END AS bill_amount,
            le.created_at,
            m.member_code, m.name AS member_name, m.phone_normalized,
            u.name AS staff_name,
            qr.code AS qr_code
     FROM loyalty_events le
     JOIN loyalty_members m ON m.id = le.member_id
     LEFT JOIN users u ON u.id = le.staff_user_id
     LEFT JOIN qr_codes qr ON qr.id = le.qr_code_id
     ${whereClause}
     ORDER BY le.created_at DESC
     LIMIT $${params.length}`,
    params
  );

  return NextResponse.json({
    events: res.rows.map((row) => ({
      ...row,
      masked_phone: maskStoredPhone(row.phone_normalized),
    })),
  });
}
