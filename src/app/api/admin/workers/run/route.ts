import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { dispatchPendingManagerAlerts } from "@/workers/alertDispatcher";
import { runDailyIstAnalyticsRollup } from "@/workers/dailyAnalyticsRollup";
import { syncGbpReviews } from "@/workers/gbpReviewSync";
import { flushAnalyticsBuffer } from "@/workers/scanBufferFlusher";
import { runWhatsAppPromoTriggers } from "@/workers/whatsappPromoTriggers";

const runWorkerSchema = z.object({
  job: z.enum([
    "flush_events",
    "gbp_sync",
    "dispatch_alerts",
    "daily_rollup",
    "promo_triggers",
  ]),
});

export async function POST(req: NextRequest) {
  const { errorResponse } = await requireRole(["admin"]);
  if (errorResponse) return errorResponse;

  const parsed = runWorkerSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid job name." }, { status: 400 });
  }

  switch (parsed.data.job) {
    case "flush_events":
      return NextResponse.json({ job: parsed.data.job, result: await flushAnalyticsBuffer(500) });
    case "gbp_sync":
      return NextResponse.json({ job: parsed.data.job, result: await syncGbpReviews() });
    case "dispatch_alerts":
      return NextResponse.json({
        job: parsed.data.job,
        result: { dispatched: await dispatchPendingManagerAlerts() },
      });
    case "daily_rollup":
      return NextResponse.json({ job: parsed.data.job, result: await runDailyIstAnalyticsRollup(7) });
    case "promo_triggers":
      return NextResponse.json({ job: parsed.data.job, result: await runWhatsAppPromoTriggers() });
  }
}
