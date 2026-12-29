import { NextRequest, NextResponse } from "next/server";
import { query } from "@/db";
import { requireRole } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const { errorResponse } = await requireRole(["admin"]);
  if (errorResponse) return errorResponse;

  const status = req.nextUrl.searchParams.get("status")?.trim();
  const params: unknown[] = [];
  let where = "";
  if (status && ["pending", "approved", "posted", "skipped"].includes(status)) {
    params.push(status);
    where = `WHERE reply_status = $1`;
  }

  const res = await query(
    `SELECT id, gbp_review_id, reviewer_name, rating, comment, sentiment, topics,
            ai_reply_draft, reply_status, posted_reply, review_created_at, replied_at, synced_at
     FROM google_reviews
     ${where}
     ORDER BY
       CASE reply_status WHEN 'pending' THEN 0 ELSE 1 END,
       review_created_at DESC
     LIMIT 100`,
    params
  );

  return NextResponse.json({ reviews: res.rows });
}
