import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getRedisAdapter } from "@/lib/adapters/redis";
import { enforceRateLimit } from "@/lib/rate-limit";
import { flushAnalyticsBuffer } from "@/workers/scanBufferFlusher";

const ALLOWED_EVENTS = new Set([
  "qr_scan",
  "menu_view",
  "offers_open",
  "vip_optin",
  "rating_tap",
  "ai_draft_copy",
  "google_redirect",
  "feedback_submit",
]);

const eventSchema = z.object({
  event_type: z.string().min(1).max(64),
  qr_code: z.string().max(32).optional().nullable(),
  qr_code_id: z.string().uuid().optional().nullable(),
  session_id: z.string().max(128).optional().nullable(),
  metadata: z.record(z.string(), z.unknown()).optional().nullable(),
});

// Lightweight background flusher for single-process deployments without external cron
declare global {
  var __charInlineFlusherTimer: ReturnType<typeof setTimeout> | undefined;
}

function scheduleAsyncFlush(): void {
  if (globalThis.__charInlineFlusherTimer) return;
  globalThis.__charInlineFlusherTimer = setTimeout(() => {
    globalThis.__charInlineFlusherTimer = undefined;
    void flushAnalyticsBuffer(200).catch((err) =>
      console.warn("[analytics:inline-flush]", err)
    );
  }, 5_000);
}

/**
 * Lightweight fire-and-forget endpoint for navigator.sendBeacon('/api/events', ...).
 * Pushes events into Upstash Redis buffer and returns immediately (<100ms).
 */
export async function POST(req: NextRequest) {
  const limited = await enforceRateLimit(req, "events", 60, 60);
  if (limited) return limited;

  try {
    const rawText = await req.text();
    const parsedJson = rawText ? JSON.parse(rawText) : {};
    const parsed = eventSchema.safeParse(parsedJson);
    if (!parsed.success || !ALLOWED_EVENTS.has(parsed.data.event_type)) {
      return NextResponse.json({ error: "Invalid event payload" }, { status: 400 });
    }

    const redis = getRedisAdapter();
    const queueLength = await redis.pushAnalyticsEvent({
      event_type: parsed.data.event_type,
      qr_code: parsed.data.qr_code ?? null,
      qr_code_id: parsed.data.qr_code_id ?? null,
      session_id: parsed.data.session_id ?? null,
      metadata: parsed.data.metadata ?? {},
      created_at: new Date().toISOString(),
    });

    // Schedule off-critical-path batch flush in 5s when running without standalone worker
    scheduleAsyncFlush();

    return NextResponse.json(
      { accepted: true, buffered: queueLength, mode: redis.mode },
      { status: 202 }
    );
  } catch {
    return NextResponse.json({ error: "Malformed event body" }, { status: 400 });
  }
}
