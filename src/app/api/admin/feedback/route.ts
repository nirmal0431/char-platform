import { NextRequest, NextResponse } from "next/server";
import { query } from "@/db";
import { requireRole } from "@/lib/auth";
import { maskStoredPhone } from "@/lib/phone";

export async function GET(req: NextRequest) {
  const { errorResponse } = await requireRole(["admin"]);
  if (errorResponse) return errorResponse;

  const status = req.nextUrl.searchParams.get("status")?.trim();
  const category = req.nextUrl.searchParams.get("category")?.trim();
  const conditions: string[] = [];
  const params: unknown[] = [];

  if (status && ["open", "in_progress", "resolved"].includes(status)) {
    params.push(status);
    conditions.push(`pf.status = $${params.length}`);
  }
  if (category && category !== "all") {
    params.push(category);
    conditions.push(`pf.category = $${params.length}`);
  }

  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  const res = await query<{
    id: string;
    guest_name: string | null;
    phone_normalized: string | null;
    category: string | null;
    comments: string;
    rating_label: string | null;
    status: string;
    manager_notes: string | null;
    alert_sent_at: string | null;
    resolved_at: string | null;
    created_at: string;
    qr_code: string | null;
    zone: string | null;
  }>(
    `SELECT pf.id, pf.guest_name, pf.phone_normalized, pf.category, pf.comments,
            pf.rating_label, pf.status, pf.manager_notes, pf.alert_sent_at,
            pf.resolved_at, pf.created_at,
            qr.code AS qr_code, qr.zone
     FROM private_feedback pf
     LEFT JOIN qr_codes qr ON qr.id = pf.qr_code_id
     ${where}
     ORDER BY
       CASE pf.status WHEN 'open' THEN 0 WHEN 'in_progress' THEN 1 ELSE 2 END,
       pf.created_at DESC
     LIMIT 100`,
    params
  );

  return NextResponse.json({
    feedback: res.rows.map((r) => ({
      ...r,
      masked_phone: maskStoredPhone(r.phone_normalized),
    })),
  });
}
