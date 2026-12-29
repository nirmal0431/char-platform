import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { generateGuestReviewSuggestion } from "@/lib/adapters/llm";
import { enforceRateLimit } from "@/lib/rate-limit";

const suggestSchema = z.object({
  highlights: z.array(z.string().min(1).max(32)).max(6).default([]),
  rating_label: z.string().max(32).optional(),
  zone: z.string().max(64).optional(),
});

export async function POST(req: NextRequest) {
  const limited = await enforceRateLimit(req, "reviews-suggest", 10, 60);
  if (limited) return limited;

  try {
    const body = await req.json();
    const parsed = suggestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid highlights payload" },
        { status: 400 }
      );
    }

    const result = await generateGuestReviewSuggestion({
      highlights: parsed.data.highlights,
      ratingLabel: parsed.data.rating_label,
      zone: parsed.data.zone,
    });

    return NextResponse.json(result);
  } catch (err) {
    console.error("[POST /api/reviews/suggest]", err);
    return NextResponse.json(
      { error: "Could not draft a review suggestion right now." },
      { status: 500 }
    );
  }
}
