import { NextRequest, NextResponse } from "next/server";
import { query } from "@/db";
import { requireRole } from "@/lib/auth";
import { buildMemberCard } from "@/lib/loyalty-service";
import { normalizeIndianPhone } from "@/lib/phone";

/**
 * Staff guest lookup by opaque Member QR code (e.g., "CHAR-9842") OR 10-digit Indian phone number.
 * Locked strictly to role IN ('staff', 'admin').
 */
export async function GET(req: NextRequest) {
  const { errorResponse } = await requireRole(["staff", "admin"]);
  if (errorResponse) return errorResponse;

  try {
    const rawQ = req.nextUrl.searchParams.get("q")?.trim() || "";
    if (!rawQ) {
      return NextResponse.json(
        { error: "Scan a Member QR or enter a 10-digit mobile number." },
        { status: 400 }
      );
    }

    // Extract member code if a URL or raw code was scanned
    let candidateCode = rawQ.toUpperCase();
    const charCodeMatch = rawQ.toUpperCase().match(/CHAR-[A-Z0-9]{4,10}/);
    if (charCodeMatch) {
      candidateCode = charCodeMatch[0];
    }

    const normalizedPhone = normalizeIndianPhone(rawQ);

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
    }>(
      `SELECT * FROM loyalty_members
       WHERE UPPER(member_code) = $1
          OR ($2::text IS NOT NULL AND phone_normalized = $2)
       LIMIT 1`,
      [candidateCode, normalizedPhone?.e164 ?? null]
    );

    if (!res.rows[0]) {
      return NextResponse.json(
        {
          error:
            "No CHAR member found for that QR code or mobile number. Ask the guest to open the Offers tab on the table menu to join.",
        },
        { status: 404 }
      );
    }

    const card = await buildMemberCard(res.rows[0]);
    return NextResponse.json({ member: card });
  } catch (err) {
    console.error("[GET /api/staff/lookup]", err);
    return NextResponse.json(
      { error: "Lookup failed. Please try again." },
      { status: 500 }
    );
  }
}
