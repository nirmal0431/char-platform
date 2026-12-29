"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, RefreshCw, Send, SkipForward, Star } from "lucide-react";
import { formatIstDateTime } from "@/lib/time";

interface GoogleReviewRow {
  id: string;
  gbp_review_id: string;
  reviewer_name: string | null;
  rating: number;
  comment: string | null;
  sentiment: "positive" | "neutral" | "negative" | null;
  topics: string[] | null;
  ai_reply_draft: string | null;
  reply_status: "pending" | "approved" | "posted" | "skipped";
  posted_reply: string | null;
  review_created_at: string;
  replied_at: string | null;
}

export function ReviewsInbox() {
  const [reviews, setReviews] = useState<GoogleReviewRow[]>([]);
  const [filter, setFilter] = useState<string>("all");
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [syncing, setSyncing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    const qs = filter === "all" ? "" : `?status=${filter}`;
    const res = await fetch(`/api/admin/reviews${qs}`, { cache: "no-store" });
    if (res.ok) {
      const data = (await res.json()) as { reviews: GoogleReviewRow[] };
      setReviews(data.reviews);
      const nextDrafts: Record<string, string> = {};
      for (const r of data.reviews) {
        nextDrafts[r.id] = r.posted_reply || r.ai_reply_draft || "";
      }
      setDrafts(nextDrafts);
    }
  }, [filter]);

  useEffect(() => {
    let active = true;
    const qs = filter === "all" ? "" : `?status=${filter}`;
    fetch(`/api/admin/reviews${qs}`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { reviews: GoogleReviewRow[] } | null) => {
        if (!active || !data) return;
        setReviews(data.reviews);
        const nextDrafts: Record<string, string> = {};
        for (const r of data.reviews) {
          nextDrafts[r.id] = r.posted_reply || r.ai_reply_draft || "";
        }
        setDrafts(nextDrafts);
      });
    return () => {
      active = false;
    };
  }, [filter]);

  async function handleSync() {
    setSyncing(true);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/reviews/sync", { method: "POST" });
      const data = await res.json();
      if (res.ok) {
        setNotice(
          `GBP sync (${data.mode}): ${data.inserted} new reviews (${data.autoReplied} auto-replied 4–5★, ${data.queuedForApproval} queued for approval).`
        );
        await load();
      }
    } finally {
      setSyncing(false);
    }
  }

  async function handlePostReply(id: string, action: "post" | "skip") {
    const res = await fetch(`/api/admin/reviews/${id}/reply`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action,
        reply_text: drafts[id],
      }),
    });
    if (res.ok) {
      setNotice(
        action === "post"
          ? "Coastal reply posted to Google Business Profile."
          : "Review marked as skipped."
      );
      await load();
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-semibold text-[#1f2937]">
            Google Reviews &amp; AI Reply Inbox
          </h2>
          <p className="text-xs text-[#4b5563]">
            4–5★ reviews can auto-reply in CHAR&apos;s coastal tone; 1–3★
            reviews wait in your approval queue. Replies never include promos.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs font-semibold text-[#1f2937]"
          >
            <option value="all">All Reviews</option>
            <option value="pending">Needs Approval</option>
            <option value="posted">Posted</option>
            <option value="skipped">Skipped</option>
          </select>

          <button
            type="button"
            onClick={() => void handleSync()}
            disabled={syncing}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#b93815] px-4 py-2 text-xs font-semibold text-white hover:bg-[#9a2d10] disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`} />
            {syncing ? "Syncing GBP..." : "Sync GBP Reviews"}
          </button>
        </div>
      </div>

      {notice && (
        <div className="rounded-xl border border-[#99f6e4] bg-[#f0fdfa] px-4 py-2.5 text-xs font-semibold text-[#0f766e]">
          {notice}
        </div>
      )}

      <div className="space-y-4">
        {reviews.map((rev) => (
          <div
            key={rev.id}
            className="rounded-2xl border border-gray-200 bg-white p-5 space-y-3"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <p className="text-sm font-bold text-[#1f2937]">
                    {rev.reviewer_name || "Google Guest"}
                  </p>
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-[#fff7ed] border border-[#fed7aa] px-2 py-0.5 text-xs font-bold text-[#b93815]">
                    {rev.rating}
                    <Star className="h-3 w-3 fill-[#b93815]" />
                  </span>
                  {rev.sentiment && (
                    <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-[#4b5563]">
                      {rev.sentiment}
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-[11px] text-[#4b5563]">
                  {formatIstDateTime(rev.review_created_at)}
                </p>
              </div>

              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase ${
                  rev.reply_status === "posted"
                    ? "bg-[#f0fdfa] text-[#0f766e] border border-[#99f6e4]"
                    : rev.reply_status === "pending"
                      ? "bg-[#fff7ed] text-[#b93815] border border-[#fed7aa]"
                      : "bg-gray-100 text-gray-600"
                }`}
              >
                {rev.reply_status === "posted" && (
                  <CheckCircle2 className="h-3 w-3" />
                )}
                {rev.reply_status}
              </span>
            </div>

            {rev.comment && (
              <p className="text-sm leading-relaxed text-[#1f2937]">
                &ldquo;{rev.comment}&rdquo;
              </p>
            )}

            {rev.topics && rev.topics.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {rev.topics.map((t) => (
                  <span
                    key={t}
                    className="rounded-lg bg-[#f0fdfa] border border-[#99f6e4] px-2 py-0.5 text-[11px] font-medium text-[#0f766e]"
                  >
                    {t}
                  </span>
                ))}
              </div>
            )}

            <div className="space-y-2 border-t border-gray-100 pt-3">
              <label className="block text-[11px] font-semibold text-[#4b5563]">
                {rev.reply_status === "posted"
                  ? "Posted Owner Reply"
                  : "Coastal AI Reply Draft (Editable before posting)"}
              </label>
              <textarea
                rows={3}
                value={drafts[rev.id] || ""}
                disabled={rev.reply_status === "posted"}
                onChange={(e) =>
                  setDrafts((d) => ({ ...d, [rev.id]: e.target.value }))
                }
                className="w-full rounded-xl border border-gray-300 p-3 text-xs leading-relaxed text-[#1f2937] disabled:bg-gray-50"
              />
              {rev.reply_status !== "posted" && (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void handlePostReply(rev.id, "post")}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#0f766e] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0d5e58]"
                  >
                    <Send className="h-3.5 w-3.5" />
                    Approve &amp; Post Reply
                  </button>
                  <button
                    type="button"
                    onClick={() => void handlePostReply(rev.id, "skip")}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs font-semibold text-[#4b5563] hover:bg-gray-50"
                  >
                    <SkipForward className="h-3.5 w-3.5" />
                    Skip
                  </button>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
