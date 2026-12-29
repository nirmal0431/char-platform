import { query } from "@/db";
import { fetchGbpReviews, postGbpReviewReply } from "@/lib/adapters/gbp";
import { analyzeAndDraftReviewReply, sanitizeOwnerReply } from "@/lib/adapters/llm";

export interface GbpSyncResult {
  mode: "gbp" | "mock";
  fetched: number;
  inserted: number;
  autoReplied: number;
  queuedForApproval: number;
}

/**
 * Syncs Google Business Profile reviews, tags sentiment & topics via LLM,
 * drafts coastal-tone replies, auto-posts 4-5★ replies when enabled, and queues 1-3★ for owner approval.
 */
export async function syncGbpReviews(): Promise<GbpSyncResult> {
  const settingsRes = await query<{ auto_reply_positive: boolean }>(
    `SELECT auto_reply_positive FROM loyalty_settings WHERE id = 1`
  );
  const autoReplyPositive = settingsRes.rows[0]?.auto_reply_positive ?? true;

  const { mode, reviews } = await fetchGbpReviews();
  let inserted = 0;
  let autoReplied = 0;
  let queuedForApproval = 0;

  for (const rev of reviews) {
    const existing = await query<{ id: string }>(
      `SELECT id FROM google_reviews WHERE gbp_review_id = $1`,
      [rev.gbp_review_id]
    );
    if (existing.rows.length > 0) {
      await query(
        `UPDATE google_reviews SET synced_at = NOW() WHERE gbp_review_id = $1`,
        [rev.gbp_review_id]
      );
      continue;
    }

    const analysis = await analyzeAndDraftReviewReply({
      reviewerName: rev.reviewer_name,
      rating: rev.rating,
      comment: rev.comment,
    });

    const safeDraft = sanitizeOwnerReply(analysis.aiReplyDraft);
    let replyStatus: "pending" | "posted" = "pending";
    let postedReply: string | null = rev.existing_reply ?? null;
    let repliedAt: string | null = rev.existing_reply
      ? new Date().toISOString()
      : null;

    if (postedReply) {
      replyStatus = "posted";
    } else if (rev.rating >= 4 && autoReplyPositive) {
      const postRes = await postGbpReviewReply(rev.gbp_review_id, safeDraft);
      if (postRes.ok) {
        replyStatus = "posted";
        postedReply = safeDraft;
        repliedAt = new Date().toISOString();
        autoReplied += 1;
      }
    } else {
      queuedForApproval += 1;
    }

    await query(
      `INSERT INTO google_reviews (
        gbp_review_id, reviewer_name, rating, comment, sentiment, topics,
        ai_reply_draft, reply_status, posted_reply, review_created_at, replied_at, synced_at
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,NOW())
      ON CONFLICT (gbp_review_id) DO NOTHING`,
      [
        rev.gbp_review_id,
        rev.reviewer_name,
        rev.rating,
        rev.comment,
        analysis.sentiment,
        analysis.topics,
        safeDraft,
        replyStatus,
        postedReply,
        rev.review_created_at,
        repliedAt,
      ]
    );
    inserted += 1;
  }

  return {
    mode,
    fetched: reviews.length,
    inserted,
    autoReplied,
    queuedForApproval,
  };
}
