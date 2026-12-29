export interface ExternalGbpReview {
  gbp_review_id: string;
  reviewer_name: string;
  rating: number;
  comment: string;
  review_created_at: string;
  existing_reply?: string | null;
}

export interface GbpReplyPostResult {
  ok: boolean;
  mode: "gbp" | "mock";
  detail?: string;
}

function hasGbpCredentials(): boolean {
  return Boolean(
    process.env.GOOGLE_OAUTH_CLIENT_ID?.trim() &&
      process.env.GOOGLE_OAUTH_CLIENT_SECRET?.trim() &&
      process.env.GOOGLE_OAUTH_REFRESH_TOKEN?.trim() &&
      process.env.GBP_ACCOUNT_ID?.trim() &&
      process.env.GBP_LOCATION_ID?.trim()
  );
}

async function fetchGbpAccessToken(): Promise<string | null> {
  if (!hasGbpCredentials()) return null;
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_OAUTH_CLIENT_ID!,
      client_secret: process.env.GOOGLE_OAUTH_CLIENT_SECRET!,
      refresh_token: process.env.GOOGLE_OAUTH_REFRESH_TOKEN!,
      grant_type: "refresh_token",
    }),
  });
  if (!res.ok) return null;
  const data = (await res.json()) as { access_token?: string };
  return data.access_token || null;
}

const STAR_MAP: Record<string, number> = {
  ONE: 1,
  TWO: 2,
  THREE: 3,
  FOUR: 4,
  FIVE: 5,
};

export async function fetchGbpReviews(): Promise<{
  mode: "gbp" | "mock";
  reviews: ExternalGbpReview[];
}> {
  if (hasGbpCredentials()) {
    try {
      const token = await fetchGbpAccessToken();
      if (token) {
        const accountId = process.env.GBP_ACCOUNT_ID!;
        const locationId = process.env.GBP_LOCATION_ID!;
        const url = `https://mybusiness.googleapis.com/v4/accounts/${encodeURIComponent(accountId)}/locations/${encodeURIComponent(locationId)}/reviews?pageSize=50`;
        const res = await fetch(url, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = (await res.json()) as {
            reviews?: Array<{
              reviewId?: string;
              reviewer?: { displayName?: string };
              starRating?: string;
              comment?: string;
              createTime?: string;
              reviewReply?: { comment?: string };
            }>;
          };
          const reviews: ExternalGbpReview[] = (data.reviews || []).map((r) => ({
            gbp_review_id: r.reviewId || `gbp-${Date.now()}`,
            reviewer_name: r.reviewer?.displayName || "Google Guest",
            rating: STAR_MAP[r.starRating || "FIVE"] || 5,
            comment: r.comment || "",
            review_created_at: r.createTime || new Date().toISOString(),
            existing_reply: r.reviewReply?.comment || null,
          }));
          return { mode: "gbp", reviews };
        }
      }
    } catch (err) {
      console.warn("[gbp] Live review fetch failed, falling back to mock:", err);
    }
  }

  // Working local mock reviews representing realistic Chennai beachfront guests
  const now = Date.now();
  return {
    mode: "mock",
    reviews: [
      {
        gbp_review_id: "gbp-char-sync-101",
        reviewer_name: "Deepak Narayanan",
        rating: 5,
        comment:
          "Best sunset seating on ECR! The whole grilled red snapper on banana leaf and tender coconut cooler were unforgettable.",
        review_created_at: new Date(now - 6 * 60 * 60 * 1000).toISOString(),
      },
      {
        gbp_review_id: "gbp-char-sync-102",
        reviewer_name: "Lakshmi Iyer",
        rating: 4,
        comment:
          "Warm ambience on the beach cushions and super helpful staff. Coastal malai paneer tikka had lovely smoky flavor.",
        review_created_at: new Date(now - 19 * 60 * 60 * 1000).toISOString(),
      },
      {
        gbp_review_id: "gbp-char-sync-103",
        reviewer_name: "Harish Kumar",
        rating: 3,
        comment:
          "Food off the grill was delicious, just wished the wait time at the truck counter was a bit quicker during peak 7 PM sunset.",
        review_created_at: new Date(now - 28 * 60 * 60 * 1000).toISOString(),
      },
    ],
  };
}

export async function postGbpReviewReply(
  gbpReviewId: string,
  replyText: string
): Promise<GbpReplyPostResult> {
  if (hasGbpCredentials()) {
    try {
      const token = await fetchGbpAccessToken();
      if (token) {
        const accountId = process.env.GBP_ACCOUNT_ID!;
        const locationId = process.env.GBP_LOCATION_ID!;
        const url = `https://mybusiness.googleapis.com/v4/accounts/${encodeURIComponent(accountId)}/locations/${encodeURIComponent(locationId)}/reviews/${encodeURIComponent(gbpReviewId)}/reply`;
        const res = await fetch(url, {
          method: "PUT",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ comment: replyText }),
        });
        if (res.ok) {
          return { ok: true, mode: "gbp" };
        }
        return {
          ok: false,
          mode: "gbp",
          detail: `GBP API returned HTTP ${res.status}`,
        };
      }
    } catch (err) {
      return {
        ok: false,
        mode: "gbp",
        detail: err instanceof Error ? err.message : "GBP network error",
      };
    }
  }

  console.info(`[gbp:mock] Posted reply to ${gbpReviewId}: "${replyText}"`);
  return {
    ok: true,
    mode: "mock",
    detail: "GBP credentials unset; reply recorded in local mock mode.",
  };
}
