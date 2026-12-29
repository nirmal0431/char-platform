import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { query } from "@/db";
import { postGbpReviewReply } from "@/lib/adapters/gbp";
import { sanitizeOwnerReply } from "@/lib/adapters/llm";
import { requireRole } from "@/lib/auth";

const replySchema = z.object({
  reply_text: z.string().trim().min(5).max(1500).optional(),
  action: z.enum(["post", "skip"]).default("post"),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await requireRole(["admin"]);
  if (errorResponse) return errorResponse;

  try {
    const { id } = await context.params;
    const parsed = replySchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Provide a valid reply message (at least 5 characters)." },
        { status: 400 }
      );
    }

    const existing = await query<{
      id: string;
      gbp_review_id: string;
      ai_reply_draft: string | null;
    }>(`SELECT id, gbp_review_id, ai_reply_draft FROM google_reviews WHERE id = $1`, [
      id,
    ]);
    const review = existing.rows[0];
    if (!review) {
      return NextResponse.json({ error: "Review not found." }, { status: 404 });
    }

    if (parsed.data.action === "skip") {
      const updated = await query(
        `UPDATE google_reviews SET reply_status = 'skipped' WHERE id = $1 RETURNING *`,
        [id]
      );
      return NextResponse.json({ review: updated.rows[0] });
    }

    const safeReply = sanitizeOwnerReply(
      parsed.data.reply_text || review.ai_reply_draft || ""
    );
    if (!safeReply) {
      return NextResponse.json(
        { error: "Reply text cannot be empty." },
        { status: 400 }
      );
    }

    const gbpResult = await postGbpReviewReply(review.gbp_review_id, safeReply);
    if (!gbpResult.ok) {
      return NextResponse.json(
        { error: gbpResult.detail || "Failed to post reply to Google Business Profile." },
        { status: 502 }
      );
    }

    const updated = await query(
      `UPDATE google_reviews
       SET posted_reply = $2,
           ai_reply_draft = $2,
           reply_status = 'posted',
           replied_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [id, safeReply]
    );

    return NextResponse.json({ review: updated.rows[0], gbp: gbpResult });
  } catch (err) {
    console.error("[POST /api/admin/reviews/:id/reply]", err);
    return NextResponse.json(
      { error: "Unable to post review reply." },
      { status: 500 }
    );
  }
}
