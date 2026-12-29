import { NextRequest, NextResponse } from "next/server";
import { query } from "@/db";
import { buildMemberCard } from "@/lib/loyalty-service";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ memberCode: string }> }
) {
  try {
    const { memberCode } = await context.params;
    const cleanCode = decodeURIComponent(memberCode || "").trim().toUpperCase();
    if (!cleanCode || cleanCode.length > 32) {
      return NextResponse.json({ error: "Invalid member code" }, { status: 400 });
    }

    const res = await query<{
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
      created_at: string;
    }>(`SELECT * FROM loyalty_members WHERE UPPER(member_code) = $1`, [
      cleanCode,
    ]);

    if (!res.rows[0]) {
      return NextResponse.json({ error: "Member pass not found" }, { status: 404 });
    }

    const card = await buildMemberCard(res.rows[0]);
    return NextResponse.json({ member: card });
  } catch (err) {
    console.error("[GET /api/loyalty/member/:memberCode]", err);
    return NextResponse.json(
      { error: "Unable to refresh member pass." },
      { status: 500 }
    );
  }
}
