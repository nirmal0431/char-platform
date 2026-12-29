import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { query } from "@/db";
import { normalizeIndianPhone } from "@/lib/phone";
import { enforceRateLimit } from "@/lib/rate-limit";
import { dispatchManagerFeedbackAlert } from "@/workers/alertDispatcher";

const feedbackSchema = z.object({
  table_code: z.string().max(32).optional().nullable(),
  guest_name: z.string().trim().max(80).optional().nullable(),
  phone: z.string().max(20).optional().nullable(),
  category: z.enum(["Food", "Wait Time", "Cleanliness", "Staff", "Other"]).default("Other"),
  comments: z.string().trim().min(3, "Please share a quick note so our team can help.").max(1200),
  rating_label: z.enum(["Okay", "Issue"]).default("Issue"),
  whatsapp_opt_in: z.boolean().optional(),
});

export async function POST(req: NextRequest) {
  const limited = await enforceRateLimit(req, "feedback-submit", 10, 60);
  if (limited) return limited;

  try {
    const body = await req.json();
    const parsed = feedbackSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Please complete the feedback form." },
        { status: 400 }
      );
    }

    let qrCodeId: string | null = null;
    if (parsed.data.table_code) {
      const qrRes = await query<{ id: string }>(
        `SELECT id FROM qr_codes WHERE UPPER(code) = $1 LIMIT 1`,
        [parsed.data.table_code.trim().toUpperCase()]
      );
      qrCodeId = qrRes.rows[0]?.id ?? null;
    }

    let phoneNormalized: string | null = null;
    if (parsed.data.phone && parsed.data.phone.trim()) {
      const norm = normalizeIndianPhone(parsed.data.phone);
      if (norm) {
        phoneNormalized = norm.e164;
        // If guest explicitly checked WhatsApp opt-in on feedback form, update existing member opt-in cleanly
        if (parsed.data.whatsapp_opt_in) {
          await query(
            `UPDATE loyalty_members
             SET whatsapp_opt_in = TRUE, opt_in_at = COALESCE(opt_in_at, NOW())
             WHERE phone_normalized = $1`,
            [phoneNormalized]
          );
        }
      }
    }

    const inserted = await query<{ id: string; created_at: string }>(
      `INSERT INTO private_feedback (
        qr_code_id, guest_name, phone_normalized, category, comments, rating_label, status
      ) VALUES ($1, NULLIF($2, ''), $3, $4, $5, $6, 'open')
      RETURNING id, created_at`,
      [
        qrCodeId,
        parsed.data.guest_name ?? null,
        phoneNormalized,
        parsed.data.category,
        parsed.data.comments,
        parsed.data.rating_label,
      ]
    );

    const feedbackId = inserted.rows[0].id;

    // Fire-and-forget manager alert off the critical HTTP request path (<100ms response)
    setImmediate(() => {
      void dispatchManagerFeedbackAlert(feedbackId).catch((err) =>
        console.warn("[feedback:alert-dispatch]", err)
      );
    });

    return NextResponse.json(
      {
        id: feedbackId,
        status: "open",
        message: "Thank you for telling us directly. Our on-duty manager has been alerted.",
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("[POST /api/feedback]", err);
    return NextResponse.json(
      { error: "Unable to submit feedback right now." },
      { status: 500 }
    );
  }
}
