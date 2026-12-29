import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { syncGbpReviews } from "@/workers/gbpReviewSync";

export async function POST() {
  const { errorResponse } = await requireRole(["admin"]);
  if (errorResponse) return errorResponse;

  try {
    const result = await syncGbpReviews();
    return NextResponse.json(result);
  } catch (err) {
    console.error("[POST /api/admin/reviews/sync]", err);
    return NextResponse.json(
      { error: "Unable to sync Google reviews right now." },
      { status: 500 }
    );
  }
}
