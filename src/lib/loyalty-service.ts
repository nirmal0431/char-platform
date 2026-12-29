import { PoolClient } from "pg";
import { query } from "@/db";
import { maskStoredPhone } from "./phone";
import type { LoyaltySettingsDTO, MemberCardDTO, VoucherDTO } from "./types";

interface MemberRow {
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
}

export async function getLoyaltySettings(
  client?: PoolClient
): Promise<LoyaltySettingsDTO> {
  const exec = client ? client.query.bind(client) : query;
  const res = await exec<LoyaltySettingsDTO>(
    `SELECT id, program_enabled, visits_required, min_bill_amount::float AS min_bill_amount,
            cooldown_hours, reward_type, reward_label,
            CASE WHEN reward_cap_amount IS NULL THEN NULL ELSE reward_cap_amount::float END AS reward_cap_amount,
            voucher_expiry_days, valid_days, review_highlight_chips, auto_reply_positive, updated_at
     FROM loyalty_settings WHERE id = 1`
  );
  if (res.rows[0]) return res.rows[0];

  // Auto-initialize singleton settings row if missing
  const inserted = await exec<LoyaltySettingsDTO>(
    `INSERT INTO loyalty_settings (id) VALUES (1)
     ON CONFLICT (id) DO UPDATE SET updated_at = NOW()
     RETURNING id, program_enabled, visits_required, min_bill_amount::float AS min_bill_amount,
               cooldown_hours, reward_type, reward_label,
               CASE WHEN reward_cap_amount IS NULL THEN NULL ELSE reward_cap_amount::float END AS reward_cap_amount,
               voucher_expiry_days, valid_days, review_highlight_chips, auto_reply_positive, updated_at`
  );
  return inserted.rows[0];
}

export function computeCooldown(
  lastVisitAt: string | null,
  cooldownHours: number
): {
  eligible: boolean;
  next_eligible_at: string | null;
  remaining_minutes: number;
} {
  if (!lastVisitAt || cooldownHours <= 0) {
    return { eligible: true, next_eligible_at: null, remaining_minutes: 0 };
  }
  const lastMs = new Date(lastVisitAt).getTime();
  const nextMs = lastMs + cooldownHours * 60 * 60 * 1000;
  const nowMs = Date.now();
  if (nowMs >= nextMs) {
    return { eligible: true, next_eligible_at: null, remaining_minutes: 0 };
  }
  return {
    eligible: false,
    next_eligible_at: new Date(nextMs).toISOString(),
    remaining_minutes: Math.ceil((nextMs - nowMs) / 60_000),
  };
}

export async function buildMemberCard(
  memberRow: MemberRow,
  client?: PoolClient
): Promise<MemberCardDTO> {
  const exec = client ? client.query.bind(client) : query;

  // Mark overdue active vouchers as expired automatically
  await exec(
    `UPDATE vouchers SET status = 'expired'
     WHERE member_id = $1 AND status = 'active' AND expires_at < NOW()`,
    [memberRow.id]
  );

  const [vouchersRes, settings] = await Promise.all([
    exec<VoucherDTO>(
      `SELECT id, member_id, voucher_code, reward_label, status,
              issued_at, expires_at, redeemed_at, redeemed_by, bill_no
       FROM vouchers
       WHERE member_id = $1
       ORDER BY
         CASE status WHEN 'active' THEN 0 WHEN 'redeemed' THEN 1 ELSE 2 END,
         expires_at ASC`,
      [memberRow.id]
    ),
    getLoyaltySettings(client),
  ]);

  return {
    id: memberRow.id,
    member_code: memberRow.member_code,
    masked_phone: maskStoredPhone(memberRow.phone_normalized),
    name: memberRow.name,
    birth_day: memberRow.birth_day,
    birth_month: memberRow.birth_month,
    current_visits: memberRow.current_visits,
    total_visits: memberRow.total_visits,
    total_vouchers_earned: memberRow.total_vouchers_earned,
    total_vouchers_redeemed: memberRow.total_vouchers_redeemed,
    whatsapp_opt_in: memberRow.whatsapp_opt_in,
    opt_in_at: memberRow.opt_in_at,
    last_visit_at: memberRow.last_visit_at,
    created_at: memberRow.created_at,
    vouchers: vouchersRes.rows,
    cooldown: computeCooldown(memberRow.last_visit_at, settings.cooldown_hours),
    settings: {
      program_enabled: settings.program_enabled,
      visits_required: settings.visits_required,
      min_bill_amount: settings.min_bill_amount,
      cooldown_hours: settings.cooldown_hours,
      reward_label: settings.reward_label,
      valid_days: settings.valid_days,
    },
  };
}
