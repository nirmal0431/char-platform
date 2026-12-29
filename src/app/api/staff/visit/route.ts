import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { withTransaction } from "@/db";
import { requireRole } from "@/lib/auth";
import {
  buildMemberCard,
  computeCooldown,
  getLoyaltySettings,
} from "@/lib/loyalty-service";
import { generateVoucherCode } from "@/lib/member-code";
import { normalizeIndianPhone } from "@/lib/phone";

const visitSchema = z.object({
  member_id: z.string().uuid().optional(),
  member_code: z.string().trim().min(3).max(32).optional(),
  phone: z.string().trim().min(10).max(20).optional(),
  bill_no: z.string().trim().max(48).optional().nullable(),
  bill_amount: z.coerce.number().min(0).max(500_000).optional().nullable(),
  table_code: z.string().trim().max(32).optional().nullable(),
});

class VisitValidationError extends Error {
  status: number;
  code: string;
  meta?: Record<string, unknown>;
  constructor(
    message: string,
    status: number,
    code: string,
    meta?: Record<string, unknown>
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.meta = meta;
  }
}

/**
 * Transactional +1 Visit credit endpoint with SELECT ... FOR UPDATE row locking.
 * Enforces program_enabled, min_bill_amount, and cooldown_hours.
 * Atomically resets current_visits to 0 and issues an active voucher when visits_required is reached.
 */
export async function POST(req: NextRequest) {
  const { session, errorResponse } = await requireRole(["staff", "admin"]);
  if (errorResponse) return errorResponse;

  try {
    const body = await req.json();
    const parsed = visitSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid visit request payload." },
        { status: 400 }
      );
    }

    const { member_id, member_code, phone, bill_no, bill_amount, table_code } =
      parsed.data;
    if (!member_id && !member_code && !phone) {
      return NextResponse.json(
        { error: "Provide member_id, member_code, or phone." },
        { status: 400 }
      );
    }

    const normalizedPhone = phone ? normalizeIndianPhone(phone) : null;

    const result = await withTransaction(async (client) => {
      const settings = await getLoyaltySettings(client);
      if (!settings.program_enabled) {
        throw new VisitValidationError(
          "The CHAR Offers program is currently paused in Admin Settings.",
          409,
          "PROGRAM_DISABLED"
        );
      }

      if (settings.min_bill_amount > 0) {
        if (bill_amount === undefined || bill_amount === null) {
          throw new VisitValidationError(
            `Enter a bill amount of at least ₹${settings.min_bill_amount} to add a visit.`,
            400,
            "MIN_BILL_REQUIRED",
            { min_bill_amount: settings.min_bill_amount }
          );
        }
        if (bill_amount < settings.min_bill_amount) {
          throw new VisitValidationError(
            `Minimum bill of ₹${settings.min_bill_amount} is required (entered ₹${bill_amount}).`,
            400,
            "MIN_BILL_NOT_MET",
            { min_bill_amount: settings.min_bill_amount, bill_amount }
          );
        }
      }

      // Row-level lock on loyalty_members prevents double-counting on rapid taps
      const memberRes = await client.query<{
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
        member_id
          ? `SELECT * FROM loyalty_members WHERE id = $1 FOR UPDATE`
          : member_code
            ? `SELECT * FROM loyalty_members WHERE UPPER(member_code) = UPPER($1) FOR UPDATE`
            : `SELECT * FROM loyalty_members WHERE phone_normalized = $1 FOR UPDATE`,
        [member_id || member_code || normalizedPhone?.e164 || ""]
      );

      const member = memberRes.rows[0];
      if (!member) {
        throw new VisitValidationError("Member not found.", 404, "NOT_FOUND");
      }

      const cooldown = computeCooldown(
        member.last_visit_at,
        settings.cooldown_hours
      );
      if (!cooldown.eligible) {
        throw new VisitValidationError(
          `Cooldown active: only 1 visit allowed every ${settings.cooldown_hours} hours. Next eligible in ${cooldown.remaining_minutes} mins.`,
          409,
          "COOLDOWN_ACTIVE",
          {
            next_eligible_at: cooldown.next_eligible_at,
            remaining_minutes: cooldown.remaining_minutes,
          }
        );
      }

      let qrCodeId: string | null = null;
      if (table_code) {
        const qrRes = await client.query<{ id: string }>(
          `SELECT id FROM qr_codes WHERE UPPER(code) = UPPER($1) LIMIT 1`,
          [table_code]
        );
        qrCodeId = qrRes.rows[0]?.id ?? null;
      }

      const nextVisits = member.current_visits + 1;
      const goalReached = nextVisits >= settings.visits_required;
      const finalCurrentVisits = goalReached ? 0 : nextVisits;

      const updatedMemberRes = await client.query<typeof member>(
        `UPDATE loyalty_members
         SET current_visits = $2,
             total_visits = total_visits + 1,
             total_vouchers_earned = total_vouchers_earned + $3,
             last_visit_at = NOW()
         WHERE id = $1
         RETURNING *`,
        [member.id, finalCurrentVisits, goalReached ? 1 : 0]
      );

      await client.query(
        `INSERT INTO loyalty_events (
          member_id, event_type, qr_code_id, staff_user_id, bill_no, bill_amount
        ) VALUES ($1, 'visit_added', $2, $3, NULLIF($4, ''), $5)`,
        [
          member.id,
          qrCodeId,
          session.userId,
          bill_no ?? null,
          bill_amount ?? null,
        ]
      );

      let issuedVoucher: {
        id: string;
        voucher_code: string;
        reward_label: string;
        expires_at: string;
      } | null = null;

      if (goalReached) {
        const voucherCode = generateVoucherCode();
        const voucherRes = await client.query<{
          id: string;
          voucher_code: string;
          reward_label: string;
          expires_at: string;
        }>(
          `INSERT INTO vouchers (member_id, voucher_code, reward_label, status, expires_at)
           VALUES ($1, $2, $3, 'active', NOW() + make_interval(days => $4::int))
           RETURNING id, voucher_code, reward_label, expires_at`,
          [
            member.id,
            voucherCode,
            settings.reward_label,
            settings.voucher_expiry_days,
          ]
        );
        issuedVoucher = voucherRes.rows[0];

        await client.query(
          `INSERT INTO loyalty_events (
            member_id, event_type, qr_code_id, staff_user_id, bill_no, bill_amount
          ) VALUES ($1, 'voucher_issued', $2, $3, NULLIF($4, ''), $5)`,
          [
            member.id,
            qrCodeId,
            session.userId,
            bill_no ?? null,
            bill_amount ?? null,
          ]
        );
      }

      const card = await buildMemberCard(updatedMemberRes.rows[0], client);
      return {
        member: card,
        voucher_unlocked: Boolean(issuedVoucher),
        issued_voucher: issuedVoucher,
      };
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    if (err instanceof VisitValidationError) {
      return NextResponse.json(
        { error: err.message, code: err.code, ...err.meta },
        { status: err.status }
      );
    }
    console.error("[POST /api/staff/visit]", err);
    return NextResponse.json(
      { error: "Unable to record visit right now." },
      { status: 500 }
    );
  }
}
