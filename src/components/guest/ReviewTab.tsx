"use client";

import { useState } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  HeartHandshake,
  RefreshCw,
  Send,
  Star,
} from "lucide-react";
import { trackGuestEvent } from "@/lib/analytics-client";

interface ReviewTabProps {
  tableCode: string | null;
  zone: string | null;
  writeReviewUrl: string;
  highlightChips: string[];
  knownGuest?: { name: string | null; phone10: string | null };
}

type ExperienceChoice = "Great" | "Good" | "Okay" | "Issue";

const EXPERIENCE_OPTIONS: Array<{
  id: ExperienceChoice;
  label: string;
  sub: string;
  tone: "positive" | "negative";
}> = [
  { id: "Great", label: "Great", sub: "Loved it", tone: "positive" },
  { id: "Good", label: "Good", sub: "Really nice", tone: "positive" },
  { id: "Okay", label: "Okay", sub: "Could be better", tone: "negative" },
  { id: "Issue", label: "Issue", sub: "Need help now", tone: "negative" },
];

const ISSUE_CATEGORIES = [
  "Food",
  "Wait Time",
  "Cleanliness",
  "Staff",
  "Other",
] as const;

export function ReviewTab({
  tableCode,
  zone,
  writeReviewUrl,
  highlightChips,
  knownGuest,
}: ReviewTabProps) {
  const [selected, setSelected] = useState<ExperienceChoice | null>(null);
  const [chosenChips, setChosenChips] = useState<string[]>(["Food", "Sea View"]);
  const [draft, setDraft] = useState<string>("");
  const [draftLoading, setDraftLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  // Private feedback form state (unchecked-by-default Meta WhatsApp opt-in)
  const [guestName, setGuestName] = useState(knownGuest?.name || "");
  const [guestPhone, setGuestPhone] = useState(knownGuest?.phone10 || "");
  const [category, setCategory] =
    useState<(typeof ISSUE_CATEGORIES)[number]>("Food");
  const [comments, setComments] = useState("");
  const [whatsappOptIn, setWhatsappOptIn] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [feedbackDone, setFeedbackDone] = useState(false);

  async function requestAiDraft(chips: string[], ratingLabel: string) {
    setDraftLoading(true);
    setCopied(false);
    try {
      const res = await fetch("/api/reviews/suggest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          highlights: chips,
          rating_label: ratingLabel,
          zone: zone || undefined,
        }),
      });
      const data = (await res.json()) as { draft?: string };
      if (data.draft) {
        setDraft(data.draft);
      }
    } finally {
      setDraftLoading(false);
    }
  }

  function handleSelectExperience(choice: ExperienceChoice) {
    setSelected(choice);
    setFeedbackDone(false);
    setFeedbackError(null);
    trackGuestEvent("rating_tap", {
      qrCode: tableCode,
      metadata: { rating: choice, zone },
    });

    if (choice === "Great" || choice === "Good") {
      void requestAiDraft(chosenChips, choice);
    }
  }

  function toggleChip(chip: string) {
    const next = chosenChips.includes(chip)
      ? chosenChips.filter((c) => c !== chip)
      : [...chosenChips, chip];
    const finalChips = next.length > 0 ? next : [chip];
    setChosenChips(finalChips);
    if (selected === "Great" || selected === "Good") {
      void requestAiDraft(finalChips, selected);
    }
  }

  async function handleCopyAndPost() {
    if (draft) {
      try {
        await navigator.clipboard.writeText(draft);
        setCopied(true);
      } catch {
        // Ignore clipboard denial on non-HTTPS previews
      }
      trackGuestEvent("ai_draft_copy", {
        qrCode: tableCode,
        metadata: { highlights: chosenChips },
      });
    }
    trackGuestEvent("google_redirect", {
      qrCode: tableCode,
      metadata: { source: "ai_helper", rating: selected },
    });
    window.open(writeReviewUrl, "_blank", "noopener,noreferrer");
  }

  function handleDirectGoogle(source: string) {
    trackGuestEvent("google_redirect", {
      qrCode: tableCode,
      metadata: { source, rating: selected },
    });
    window.open(writeReviewUrl, "_blank", "noopener,noreferrer");
  }

  async function handleSubmitFeedback(e: React.FormEvent) {
    e.preventDefault();
    setFeedbackError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          table_code: tableCode,
          guest_name: guestName.trim() || undefined,
          phone: guestPhone.trim() || undefined,
          category,
          comments: comments.trim(),
          rating_label: selected === "Okay" ? "Okay" : "Issue",
          whatsapp_opt_in: whatsappOptIn,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFeedbackError(data.error || "Please add a short note.");
        return;
      }
      setFeedbackDone(true);
      setComments("");
      trackGuestEvent("feedback_submit", {
        qrCode: tableCode,
        metadata: { category, rating_label: selected },
      });
    } catch {
      setFeedbackError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-5 pb-8">
      <div className="rounded-2xl border border-[#1f2937]/10 bg-[#fff7ed] p-5">
        <h2 className="font-display text-xl font-medium text-[#1f2937]">
          How was your time at CHAR?
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-[#4b5563]">
          Your honest thoughts help our Chennai beachfront kitchen and crew make
          every evening better.
        </p>

        {/* 4-Option Experience Selector */}
        <div className="mt-4 grid grid-cols-2 gap-3">
          {EXPERIENCE_OPTIONS.map((opt) => {
            const active = selected === opt.id;
            return (
              <button
                key={opt.id}
                id={`review-exp-${opt.id.toLowerCase()}`}
                type="button"
                onClick={() => handleSelectExperience(opt.id)}
                className={`char-dial-step rounded-xl border p-3.5 text-left ${
                  active
                    ? opt.tone === "positive"
                      ? "border-[#0f766e] bg-[#f0fdfa] ring-1 ring-[#0f766e]"
                      : "border-[#b93815] bg-white ring-1 ring-[#b93815]"
                    : "border-[#1f2937]/10 bg-white hover:border-[#b93815]/40"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-[#1f2937]">
                    {opt.label}
                  </span>
                  {opt.tone === "positive" ? (
                    <Star
                      className="h-4 w-4 text-[#b93815]"
                      strokeWidth={1.5}
                    />
                  ) : (
                    <HeartHandshake
                      className="h-4 w-4 text-[#0f766e]"
                      strokeWidth={1.5}
                    />
                  )}
                </div>
                <p className="mt-0.5 text-xs text-[#4b5563]">{opt.sub}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Positive Path: Optional Review Helper + Google Review */}
      {(selected === "Great" || selected === "Good") && (
        <div className="space-y-4 rounded-2xl border border-[#99f6e4] bg-[#f0fdfa] p-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="font-display text-lg font-medium text-[#1f2937]">
                Optional review draft
              </h3>
              <p className="mt-0.5 text-xs text-[#4b5563]">
                Pick what stood out and edit the wording however you like.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void requestAiDraft(chosenChips, selected)}
              disabled={draftLoading}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#99f6e4] bg-white px-2.5 py-1.5 text-xs font-medium text-[#0f766e] transition-colors hover:bg-[#ccfbf1]"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${draftLoading ? "animate-spin" : ""}`}
                strokeWidth={1.5}
              />
              New phrasing
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {highlightChips.map((chip) => {
              const on = chosenChips.includes(chip);
              return (
                <button
                  key={chip}
                  type="button"
                  onClick={() => toggleChip(chip)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                    on
                      ? "bg-[#0f766e] text-white"
                      : "border border-[#99f6e4] bg-white text-[#1f2937] hover:bg-[#ccfbf1]"
                  }`}
                >
                  {chip}
                </button>
              );
            })}
          </div>

          <textarea
            id="review-draft-textarea"
            rows={4}
            value={draftLoading ? "Drafting a fresh note..." : draft}
            onChange={(e) => setDraft(e.target.value)}
            className="w-full rounded-xl border border-[#99f6e4] bg-white p-3.5 text-sm leading-relaxed text-[#1f2937] focus:border-[#0f766e] focus:outline-none"
          />

          <div className="space-y-2.5">
            <button
              id="review-copy-post-btn"
              type="button"
              onClick={handleCopyAndPost}
              disabled={draftLoading}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#b93815] px-4 text-sm font-medium text-white transition-colors hover:bg-[#9a2d10]"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4" strokeWidth={1.5} />
                  <span>Copied — opening Google Reviews</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" strokeWidth={1.5} />
                  <span>Copy &amp; post on Google</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleDirectGoogle("direct_positive")}
              className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-[#99f6e4] bg-white px-4 text-xs font-medium text-[#0f766e] transition-colors hover:bg-[#ccfbf1]"
            >
              <span>Go straight to Google</span>
              <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.5} />
            </button>
          </div>
        </div>
      )}

      {/* Negative / Neutral Path: Private Feedback Form + Policy-Safe Soft Route */}
      {(selected === "Okay" || selected === "Issue") && (
        <div className="space-y-4 rounded-2xl border border-[#1f2937]/10 bg-white p-5 shadow-[0_1px_2px_rgba(31,41,55,0.04)]">
          {feedbackDone ? (
            <div className="space-y-3 py-4 text-center">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-[#99f6e4] bg-[#f0fdfa] text-[#0f766e]">
                <Check className="h-5 w-5" strokeWidth={1.5} />
              </div>
              <h3 className="font-display text-lg font-medium text-[#1f2937]">
                Manager alerted
              </h3>
              <p className="text-xs leading-relaxed text-[#4b5563]">
                Thank you for telling us directly. Our on-duty shift manager has
                received your note and will look into it right away.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmitFeedback} className="space-y-3.5">
              <div>
                <h3 className="font-display text-lg font-medium text-[#1f2937]">
                  Tell our on-duty manager directly
                </h3>
                <p className="mt-0.5 text-xs leading-relaxed text-[#4b5563]">
                  We alert our floor manager immediately so we can make this
                  right before you leave.
                </p>
              </div>

              {feedbackError && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
                >
                  {feedbackError}
                </div>
              )}

              <div className="flex flex-wrap gap-1.5">
                {ISSUE_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                      category === cat
                        ? "bg-[#b93815] text-white"
                        : "border border-[#1f2937]/10 bg-[#f8f6f2] text-[#4b5563] hover:text-[#1f2937]"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <input
                  id="feedback-name"
                  type="text"
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  placeholder="Name (optional)"
                  className="rounded-xl border border-[#1f2937]/15 px-3 py-2.5 text-sm text-[#1f2937] focus:border-[#b93815] focus:outline-none"
                />
                <input
                  id="feedback-phone"
                  type="tel"
                  inputMode="numeric"
                  value={guestPhone}
                  onChange={(e) => setGuestPhone(e.target.value)}
                  placeholder="Mobile (optional)"
                  className="rounded-xl border border-[#1f2937]/15 px-3 py-2.5 text-sm tabular-nums text-[#1f2937] focus:border-[#b93815] focus:outline-none"
                />
              </div>

              <textarea
                id="feedback-comments"
                required
                rows={4}
                value={comments}
                onChange={(e) => setComments(e.target.value)}
                placeholder="What happened (dish, table, or wait time)?"
                className="w-full rounded-xl border border-[#1f2937]/15 p-3 text-sm text-[#1f2937] focus:border-[#b93815] focus:outline-none"
              />

              {/* Unchecked-by-default Meta WhatsApp opt-in checkbox */}
              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#99f6e4] bg-[#f0fdfa] p-3">
                <input
                  id="feedback-whatsapp-optin"
                  type="checkbox"
                  checked={whatsappOptIn}
                  onChange={(e) => setWhatsappOptIn(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded accent-[#0f766e]"
                />
                <span className="text-xs leading-relaxed text-[#1f2937]">
                  Also send me CHAR specials, offers &amp; vouchers on WhatsApp
                </span>
              </label>

              <button
                id="feedback-submit-btn"
                type="submit"
                disabled={submitting}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#b93815] px-4 text-sm font-medium text-white transition-colors hover:bg-[#9a2d10] disabled:opacity-60"
              >
                <Send className="h-4 w-4" strokeWidth={1.5} />
                <span>
                  {submitting ? "Alerting manager..." : "Send to manager"}
                </span>
              </button>
            </form>
          )}

          {/* Soft-routed secondary Google Review link for Google Maps UGC policy compliance */}
          <div className="border-t border-[#1f2937]/[0.08] pt-3 text-center">
            <button
              id="review-soft-route-google"
              type="button"
              onClick={() => handleDirectGoogle("soft_route_negative")}
              className="char-line-handoff gap-1 text-xs font-medium text-[#4b5563] hover:text-[#1f2937]"
            >
              <span>Or leave a public Google review</span>
              <ExternalLink className="h-3 w-3" strokeWidth={1.5} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
