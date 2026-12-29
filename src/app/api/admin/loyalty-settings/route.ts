import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { query } from "@/db";
import { purgeMenuEdgeCache } from "@/lib/adapters/cloudflare";
import { requireRole } from "@/lib/auth";
import { getLoyaltySettings } from "@/lib/loyalty-service";

const updateSettingsSchema = z.object({
  program_enabled: z.boolean().optional(),
  visits_required: z.coerce.number().int().min(1).max(30).optional(),
  min_bill_amount: z.coerce.number().min(0).max(100_000).optional(),
  cooldown_hours: z.coerce.number().int().min(0).max(168).optional(),
  reward_type: z.enum(["free_item", "percent_off", "flat_off"]).optional(),
  reward_label: z.string().trim().min(2).max(120).optional(),
  reward_cap_amount: z.coerce.number().min(0).max(100_000).nullable().optional(),
  voucher_expiry_days: z.coerce.number().int().min(1).max(365).optional(),
  valid_days: z
    .array(z.enum(["mon", "tue", "wed", "thu", "fri", "sat", "sun", "all"]))
    .min(1)
    .optional(),
  review_highlight_chips: z.array(z.string().trim().min(1).max(32)).min(1).max(8).optional(),
  auto_reply_positive: z.boolean().optional(),
});

export async function GET() {
  const { errorResponse } = await requireRole(["admin"]);
  if (errorResponse) return errorResponse;

  const settings = await getLoyaltySettings();
  return NextResponse.json({ settings });
}

export async function PUT(req: NextRequest) {
  const { errorResponse } = await requireRole(["admin"]);
  if (errorResponse) return errorResponse;

  try {
    const parsed = updateSettingsSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid settings." },
        { status: 400 }
      );
    }

    const current = await getLoyaltySettings();
    const d = parsed.data;

    const updated = await query(
      `UPDATE loyalty_settings
       SET program_enabled = $1,
           visits_required = $2,
           min_bill_amount = $3,
           cooldown_hours = $4,
           reward_type = $5,
           reward_label = $6,
           reward_cap_amount = $7,
           voucher_expiry_days = $8,
           valid_days = $9,
           review_highlight_chips = $10,
           auto_reply_positive = $11,
           updated_at = NOW()
       WHERE id = 1
       RETURNING id, program_enabled, visits_required, min_bill_amount::float AS min_bill_amount,
                 cooldown_hours, reward_type, reward_label,
                 CASE WHEN reward_cap_amount IS NULL THEN NULL ELSE reward_cap_amount::float END AS reward_cap_amount,
                 voucher_expiry_days, valid_days, review_highlight_chips, auto_reply_positive, updated_at`,
      [
        d.program_enabled ?? current.program_enabled,
        d.visits_required ?? current.visits_required,
        d.min_bill_amount ?? current.min_bill_amount,
        d.cooldown_hours ?? current.cooldown_hours,
        d.reward_type ?? current.reward_type,
        d.reward_label ?? current.reward_label,
        d.reward_cap_amount === undefined
          ? current.reward_cap_amount
          : d.reward_cap_amount,
        d.voucher_expiry_days ?? current.voucher_expiry_days,
        d.valid_days ?? current.valid_days,
        d.review_highlight_chips ?? current.review_highlight_chips,
        d.auto_reply_positive ?? current.auto_reply_positive,
      ]
    );

    const cachePurge = await purgeMenuEdgeCache();
    return NextResponse.json({
      settings: updated.rows[0],
      cache_purge: cachePurge,
    });
  } catch (err) {
    console.error("[PUT /api/admin/loyalty-settings]", err);
    return NextResponse.json(
      { error: "Unable to save loyalty settings." },
      { status: 500 }
    );
  }
}
