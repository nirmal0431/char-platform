import fs from "node:fs";
import path from "node:path";
import { closePool } from "@/db";
import { dispatchPendingManagerAlerts } from "./alertDispatcher";
import { runDailyIstAnalyticsRollup } from "./dailyAnalyticsRollup";
import { syncGbpReviews } from "./gbpReviewSync";
import { flushAnalyticsBuffer } from "./scanBufferFlusher";
import { runWhatsAppPromoTriggers } from "./whatsappPromoTriggers";

function loadEnvLocal(): void {
  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim();
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

async function startWorkers(): Promise<void> {
  loadEnvLocal();
  console.log("[worker] Starting CHAR background workers...");

  // 1. Scan Buffer Flusher: every 7 seconds
  const flushTimer = setInterval(async () => {
    try {
      const res = await flushAnalyticsBuffer(200);
      if (res.flushed > 0) {
        console.log(`[worker:flush] Flushed ${res.flushed} analytics events (${res.remaining} remaining).`);
      }
    } catch (err) {
      console.error("[worker:flush] Error:", err);
    }
  }, 7_000);

  // 2. Manager Alert Sweeper: every 15 seconds (catches any missed async alerts)
  const alertTimer = setInterval(async () => {
    try {
      const count = await dispatchPendingManagerAlerts();
      if (count > 0) {
        console.log(`[worker:alerts] Dispatched ${count} pending manager alerts.`);
      }
    } catch (err) {
      console.error("[worker:alerts] Error:", err);
    }
  }, 15_000);

  // 3. GBP Review Sync: every 20 minutes
  const gbpTimer = setInterval(async () => {
    try {
      const res = await syncGbpReviews();
      console.log(
        `[worker:gbp] Synced (${res.mode}): ${res.inserted} new, ${res.autoReplied} auto-replied, ${res.queuedForApproval} queued.`
      );
    } catch (err) {
      console.error("[worker:gbp] Error:", err);
    }
  }, 20 * 60 * 1000);

  // 4. Daily IST Analytics Rollup + Phase 2 WhatsApp Promo Triggers: every 60 minutes
  const dailyTimer = setInterval(async () => {
    try {
      const rollup = await runDailyIstAnalyticsRollup(2);
      const promos = await runWhatsAppPromoTriggers();
      console.log(
        `[worker:daily] Rollup upserted ${rollup.rowsUpserted} rows; Promos (${promos.dateIst}) -> expiring:${promos.expiringVoucherSent}, winback:${promos.winBackSent}, birthday:${promos.birthdaySent}`
      );
    } catch (err) {
      console.error("[worker:daily] Error:", err);
    }
  }, 60 * 60 * 1000);

  // Run initial sweep at boot
  await runDailyIstAnalyticsRollup(7).catch((e) => console.error("[worker:init]", e));

  const shutdown = async () => {
    console.log("[worker] Shutting down gracefully...");
    clearInterval(flushTimer);
    clearInterval(alertTimer);
    clearInterval(gbpTimer);
    clearInterval(dailyTimer);
    await flushAnalyticsBuffer(500).catch(() => {});
    await closePool();
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

startWorkers().catch((err) => {
  console.error("[worker] Fatal startup error:", err);
  process.exit(1);
});
