import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { query } from "@/db";
import { buildMemberCard } from "@/lib/loyalty-service";
import { generateMemberCode } from "@/lib/member-code";
import { normalizeIndianPhone } from "@/lib/phone";
import { enforceRateLimit } from "@/lib/rate-limit";

const identifySchema = z.object({
  phone: z.string().min(10).max(20),
  name: z.string().trim().max(80).optional().nullable(),
  birth_day: z.coerce.number().int().min(1).max(31).optional().nullable(),
  birth_month: z.coerce.number().int().min(1).max(12).optional().nullable(),
  whatsapp_opt_in: z.boolean().optional(),
});

export async function POST(req: NextRequest) {
  const limited = await enforceRateLimit(req, "loyalty-identify", 10, 60);
  if (limited) return limited;

  try {
    const body = await req.json();
    const parsed = identifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please enter a valid 10-digit Indian mobile number." },
        { status: 400 }
      );
    }

    const normalized = normalizeIndianPhone(parsed.data.phone);
    if (!normalized) {
      return NextResponse.json(
        {
          error:
            "Enter a valid 10-digit Indian mobile number (starting with 6–9, with or without +91).",
        },
        { status: 400 }
      );
    }

    const existing = await query<{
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
    }>(`SELECT * FROM loyalty_members WHERE phone_normalized = $1`, [
      normalized.e164,
    ]);

    let memberRow = existing.rows[0];

    if (memberRow) {
      // Update name / birthday / WhatsApp opt-in if provided
      const newOptIn =
        typeof parsed.data.whatsapp_opt_in === "boolean"
          ? parsed.data.whatsapp_opt_in
          : memberRow.whatsapp_opt_in;
      const optInAtSql =
        newOptIn && !memberRow.whatsapp_opt_in
          ? "NOW()"
          : newOptIn
            ? "opt_in_at"
            : "NULL";

      const updated = await query<typeof memberRow>(
        `UPDATE loyalty_members
         SET name = COALESCE(NULLIF($2, ''), name),
             birth_day = COALESCE($3, birth_day),
             birth_month = COALESCE($4, birth_month),
             whatsapp_opt_in = $5,
             opt_in_at = ${optInAtSql}
         WHERE id = $1
         RETURNING *`,
        [
          memberRow.id,
          parsed.data.name ?? null,
          parsed.data.birth_day ?? null,
          parsed.data.birth_month ?? null,
          newOptIn,
        ]
      );
      memberRow = updated.rows[0];
    } else {
      // Generate unique opaque member_code (never raw phone)
      let memberCode = generateMemberCode();
      for (let attempt = 0; attempt < 5; attempt++) {
        const collision = await query(
          `SELECT 1 FROM loyalty_members WHERE member_code = $1`,
          [memberCode]
        );
        if (collision.rows.length === 0) break;
        memberCode = generateMemberCode();
      }

      const optIn = Boolean(parsed.data.whatsapp_opt_in);
      const created = await query<typeof memberRow>(
        `INSERT INTO loyalty_members (
          member_code, phone_normalized, name, birth_day, birth_month,
          whatsapp_opt_in, opt_in_at
        ) VALUES ($1, $2, NULLIF($3, ''), $4, $5, $6, CASE WHEN $6 THEN NOW() ELSE NULL END)
        RETURNING *`,
        [
          memberCode,
          normalized.e164,
          parsed.data.name ?? null,
          parsed.data.birth_day ?? null,
          parsed.data.birth_month ?? null,
          optIn,
        ]
      );
      memberRow = created.rows[0];
    }

    const card = await buildMemberCard(memberRow);
    return NextResponse.json({ member: card });
  } catch (err) {
    console.error("[POST /api/loyalty/identify]", err);
    return NextResponse.json(
      { error: "Unable to load your Offers pass right now." },
      { status: 500 }
    );
  }
}
