import { query } from "@/db";
import { sendWhatsAppTextMessage } from "@/lib/adapters/whatsapp";
import { getIstDateString } from "@/lib/time";

export interface PromoRunResult {
  dateIst: string;
  expiringVoucherSent: number;
  winBackSent: number;
  birthdaySent: number;
}

/**
 * Phase 2 WhatsApp Promo Triggers (strictly for members with whatsapp_opt_in = TRUE):
 * 1. Vouchers expiring within 5 days.
 * 2. Members inactive for 30+ days (win-back).
 * 3. Birthday perks matching today's IST day & month.
 * Idempotent per (member_id, campaign_type, dispatch_date).
 */
export async function runWhatsAppPromoTriggers(): Promise<PromoRunResult> {
  const dateIst = getIstDateString();
  const [, monthStr, dayStr] = dateIst.split("-");
  const currentMonth = Number(monthStr);
  const currentDay = Number(dayStr);

  let expiringVoucherSent = 0;
  let winBackSent = 0;
  let birthdaySent = 0;

  // 1. Vouchers expiring within the next 5 days
  const expiring = await query<{
    member_id: string;
    name: string | null;
    phone_normalized: string;
    reward_label: string;
    expires_at: string;
  }>(
    `SELECT DISTINCT ON (m.id)
       m.id AS member_id, m.name, m.phone_normalized, v.reward_label, v.expires_at
     FROM vouchers v
     JOIN loyalty_members m ON m.id = v.member_id
     WHERE m.whatsapp_opt_in = TRUE
       AND v.status = 'active'
       AND v.expires_at BETWEEN NOW() AND NOW() + INTERVAL '5 days'
       AND NOT EXISTS (
         SELECT 1 FROM promo_dispatch_logs l
         WHERE l.member_id = m.id
           AND l.campaign_type = 'expiring_voucher_5d'
           AND l.dispatch_date >= ($1::date - INTERVAL '5 days')
       )`,
    [dateIst]
  );

  for (const row of expiring.rows) {
    const res = await sendWhatsAppTextMessage({
      toE164: row.phone_normalized,
      body: `Hi ${row.name || "friend"}! Your CHAR voucher (${row.reward_label}) expires soon. Drop by the beach for sunset grills and redeem it at the counter!`,
    });
    if (res.ok) {
      await query(
        `INSERT INTO promo_dispatch_logs (member_id, campaign_type, dispatch_date, provider_message_id, status)
         VALUES ($1, 'expiring_voucher_5d', $2::date, $3, 'sent')
         ON CONFLICT DO NOTHING`,
        [row.member_id, dateIst, res.messageId]
      );
      expiringVoucherSent += 1;
    }
  }

  // 2. Inactive 30+ days win-back
  const lapsed = await query<{
    member_id: string;
    name: string | null;
    phone_normalized: string;
  }>(
    `SELECT m.id AS member_id, m.name, m.phone_normalized
     FROM loyalty_members m
     WHERE m.whatsapp_opt_in = TRUE
       AND m.last_visit_at IS NOT NULL
       AND m.last_visit_at < NOW() - INTERVAL '30 days'
       AND NOT EXISTS (
         SELECT 1 FROM promo_dispatch_logs l
         WHERE l.member_id = m.id
           AND l.campaign_type = 'win_back_30d'
           AND l.dispatch_date >= ($1::date - INTERVAL '30 days')
       )
     LIMIT 50`,
    [dateIst]
  );

  for (const row of lapsed.rows) {
    const res = await sendWhatsAppTextMessage({
      toE164: row.phone_normalized,
      body: `We miss you by the waves, ${row.name || "friend"}! Sunset grills and chilled coastal coolers are firing at CHAR Chennai this week—come say hi.`,
    });
    if (res.ok) {
      await query(
        `INSERT INTO promo_dispatch_logs (member_id, campaign_type, dispatch_date, provider_message_id, status)
         VALUES ($1, 'win_back_30d', $2::date, $3, 'sent')
         ON CONFLICT DO NOTHING`,
        [row.member_id, dateIst, res.messageId]
      );
      winBackSent += 1;
    }
  }

  // 3. Birthday perks (IST day + month)
  const birthdays = await query<{
    member_id: string;
    name: string | null;
    phone_normalized: string;
  }>(
    `SELECT m.id AS member_id, m.name, m.phone_normalized
     FROM loyalty_members m
     WHERE m.whatsapp_opt_in = TRUE
       AND m.birth_month = $2
       AND (m.birth_day IS NULL OR m.birth_day = $3)
       AND NOT EXISTS (
         SELECT 1 FROM promo_dispatch_logs l
         WHERE l.member_id = m.id
           AND l.campaign_type = 'birthday_perk'
           AND l.dispatch_date >= ($1::date - INTERVAL '25 days')
       )`,
    [dateIst, currentMonth, currentDay]
  );

  for (const row of birthdays.rows) {
    const res = await sendWhatsAppTextMessage({
      toE164: row.phone_normalized,
      body: `Happy Birthday from CHAR Chennai, ${row.name || "friend"}! Celebrate golden hour on the beach with us—show your Member QR at the counter for your birthday coastal treat.`,
    });
    if (res.ok) {
      await query(
        `INSERT INTO promo_dispatch_logs (member_id, campaign_type, dispatch_date, provider_message_id, status)
         VALUES ($1, 'birthday_perk', $2::date, $3, 'sent')
         ON CONFLICT DO NOTHING`,
        [row.member_id, dateIst, res.messageId]
      );
      birthdaySent += 1;
    }
  }

  return {
    dateIst,
    expiringVoucherSent,
    winBackSent,
    birthdaySent,
  };
}
