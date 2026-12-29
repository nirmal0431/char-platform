import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { withTransaction } from "@/db";
import { requireRole } from "@/lib/auth";
import { buildMemberCard, getLoyaltySettings } from "@/lib/loyalty-service";
import { getCurrentIstWeekday } from "@/lib/time";

const redeemSchema = z.object({
  bill_no: z.string().trim().max(48).optional().nullable(),
});

class RedeemError extends Error {
  status: number;
  code: string;
  constructor(message: string, status: number, code: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

/**
 * Transactional single-use voucher redemption with SELECT ... FOR UPDATE row locking.
 * Enforces active status, expiry timestamp, and IST valid_days rules.
 */
export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { session, errorResponse } = await requireRole(["staff", "admin"]);
  if (errorResponse) return errorResponse;

  try {
    const { id } = await context.params;
    const rawBody = await req.json().catch(() => ({}));
    const parsed = redeemSchema.safeParse(rawBody);
    const billNo = parsed.success ? parsed.data.bill_no ?? null : null;

    const result = await withTransaction(async (client) => {
      const settings = await getLoyaltySettings(client);

      // Enforce IST valid_days rule
      const todayIst = getCurrentIstWeekday();
      const allowedDays = (settings.valid_days || []).map((d) =>
        d.toLowerCase()
      );
      if (
        allowedDays.length > 0 &&
        !allowedDays.includes("all") &&
        !allowedDays.includes(todayIst)
      ) {
        throw new RedeemError(
          `Vouchers can only be redeemed on: ${allowedDays.map((d) => d.toUpperCase()).join(", ")} (IST).`,
          409,
          "INVALID_REDEMPTION_DAY"
        );
      }

      // Row-level lock on vouchers prevents concurrent double-redemption
      const voucherRes = await client.query<{
        id: string;
        member_id: string;
        voucher_code: string;
        reward_label: string;
        status: string;
        expires_at: string;
      }>(`SELECT * FROM vouchers WHERE id = $1 FOR UPDATE`, [id]);

      const voucher = voucherRes.rows[0];
      if (!voucher) {
        throw new RedeemError("Voucher not found.", 404, "NOT_FOUND");
      }
      if (voucher.status === "redeemed") {
        throw new RedeemError(
          "This voucher has already been redeemed.",
          409,
          "ALREADY_REDEEMED"
        );
      }
      if (
        voucher.status === "expired" ||
        new Date(voucher.expires_at).getTime() < Date.now()
      ) {
        await client.query(
          `UPDATE vouchers SET status = 'expired' WHERE id = $1`,
          [voucher.id]
        );
        throw new RedeemError("This voucher has expired.", 409, "EXPIRED");
      }

      await client.query(
        `UPDATE vouchers
         SET status = 'redeemed',
             redeemed_at = NOW(),
             redeemed_by = $2,
             bill_no = NULLIF($3, '')
         WHERE id = $1`,
        [voucher.id, session.userId, billNo]
      );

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
        `UPDATE loyalty_members
         SET total_vouchers_redeemed = total_vouchers_redeemed + 1
         WHERE id = $1
         RETURNING *`,
        [voucher.member_id]
      );

      await client.query(
        `INSERT INTO loyalty_events (member_id, event_type, staff_user_id, bill_no)
         VALUES ($1, 'voucher_redeemed', $2, NULLIF($3, ''))`,
        [voucher.member_id, session.userId, billNo]
      );

      const card = await buildMemberCard(memberRes.rows[0], client);
      return {
        redeemed_voucher_id: voucher.id,
        voucher_code: voucher.voucher_code,
        reward_label: voucher.reward_label,
        member: card,
      };
    });

    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof RedeemError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.status }
      );
    }
    console.error("[POST /api/staff/vouchers/:id/redeem]", err);
    return NextResponse.json(
      { error: "Unable to redeem voucher right now." },
      { status: 500 }
    );
  }
}
