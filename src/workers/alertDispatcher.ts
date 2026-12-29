import { query } from "@/db";
import {
  sendManagerEmailAlert,
  sendWhatsAppTextMessage,
} from "@/lib/adapters/whatsapp";
import { maskStoredPhone } from "@/lib/phone";

export interface AlertDispatchSummary {
  feedbackId: string;
  whatsappSent: boolean;
  emailSent: boolean;
}

/**
 * Sends instant off-path manager alerts via WhatsApp + email for a private feedback ticket
 * and stamps alert_sent_at in PostgreSQL.
 */
export async function dispatchManagerFeedbackAlert(
  feedbackId: string
): Promise<AlertDispatchSummary> {
  const res = await query<{
    id: string;
    guest_name: string | null;
    phone_normalized: string | null;
    category: string | null;
    comments: string;
    rating_label: string | null;
    zone: string | null;
    code: string | null;
  }>(
    `SELECT pf.id, pf.guest_name, pf.phone_normalized, pf.category, pf.comments, pf.rating_label,
            qr.zone, qr.code
     FROM private_feedback pf
     LEFT JOIN qr_codes qr ON qr.id = pf.qr_code_id
     WHERE pf.id = $1`,
    [feedbackId]
  );

  const ticket = res.rows[0];
  if (!ticket) {
    return { feedbackId, whatsappSent: false, emailSent: false };
  }

  const spot = ticket.code
    ? `${ticket.code} (${ticket.zone || "CHAR"})`
    : "Walk-in / Unspecified";
  const guestInfo = `${ticket.guest_name || "Guest"} (${maskStoredPhone(ticket.phone_normalized)})`;
  const alertBody = `[CHAR Alert · ${ticket.rating_label || "Issue"}] ${spot} | Category: ${ticket.category || "Other"} | ${guestInfo}: "${ticket.comments}"`;

  const managerPhone = process.env.MANAGER_ALERT_WHATSAPP || "+919840000001";
  const [waRes, emailRes] = await Promise.all([
    sendWhatsAppTextMessage({ toE164: managerPhone, body: alertBody }),
    sendManagerEmailAlert({
      subject: `CHAR Manager Alert: ${ticket.category || "Guest Feedback"} at ${spot}`,
      body: alertBody,
    }),
  ]);

  if (waRes.ok || emailRes.ok) {
    await query(
      `UPDATE private_feedback SET alert_sent_at = NOW() WHERE id = $1`,
      [feedbackId]
    );
  }

  return {
    feedbackId,
    whatsappSent: waRes.ok,
    emailSent: emailRes.ok,
  };
}

/**
 * Sweeps any unsent private_feedback tickets and dispatches alerts.
 */
export async function dispatchPendingManagerAlerts(): Promise<number> {
  const pending = await query<{ id: string }>(
    `SELECT id FROM private_feedback WHERE alert_sent_at IS NULL ORDER BY created_at ASC LIMIT 25`
  );
  let count = 0;
  for (const row of pending.rows) {
    await dispatchManagerFeedbackAlert(row.id);
    count += 1;
  }
  return count;
}
