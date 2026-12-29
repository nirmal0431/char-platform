"use client";

import { useCallback, useEffect, useState } from "react";
import { Play, RefreshCw } from "lucide-react";
import { SEATING_ZONES } from "@/lib/types";

interface AnalyticsPayload {
  range: string;
  zone: string;
  kpis: {
    total_qr_scans: number;
    unique_menu_views: number;
    google_avg_rating: number;
    google_review_count: number;
    ai_reply_sla_pct: number;
    vouchers_unlocked: number;
    vouchers_redeemed: number;
    repeat_visit_members: number;
    total_members: number;
    whatsapp_opted_in: number;
    open_private_issues: number;
    avg_resolution_mins: number;
  };
  funnel: Array<{ step: string; key: string; count: number }>;
  by_zone: Array<{
    zone: string;
    scans: number;
    menu_views: number;
    offers_opens: number;
  }>;
  by_hour_ist: Array<{ hour_ist: number; label: string; scans: number }>;
  sentiment: { positive: number; neutral: number; negative: number };
  topic_trends: Array<{ topic: string; count: number; negative_count: number }>;
}

export function AnalyticsDashboard() {
  const [range, setRange] = useState<"today" | "7d" | "30d">("30d");
  const [zone, setZone] = useState<string>("all");
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [workerNote, setWorkerNote] = useState<string | null>(null);
  const [workerBusy, setWorkerBusy] = useState(false);

  const load = useCallback(async () => {
    const qs = new URLSearchParams({ range });
    if (zone !== "all") qs.set("zone", zone);
    const res = await fetch(`/api/admin/analytics?${qs.toString()}`, {
      cache: "no-store",
    });
    if (res.ok) {
      setData((await res.json()) as AnalyticsPayload);
    }
    setLoading(false);
  }, [range, zone]);

  useEffect(() => {
    let active = true;
    const qs = new URLSearchParams({ range });
    if (zone !== "all") qs.set("zone", zone);
    fetch(`/api/admin/analytics?${qs.toString()}`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: AnalyticsPayload | null) => {
        if (active && json) setData(json);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [range, zone]);

  async function triggerWorker(
    job: "flush_events" | "daily_rollup" | "promo_triggers"
  ) {
    setWorkerBusy(true);
    setWorkerNote(null);
    try {
      const res = await fetch("/api/admin/workers/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ job }),
      });
      const out = await res.json();
      setWorkerNote(`Worker "${job}" completed: ${JSON.stringify(out.result)}`);
      await load();
    } finally {
      setWorkerBusy(false);
    }
  }

  const maxHourScans = Math.max(
    ...(data?.by_hour_ist.map((h) => h.scans) || [1]),
    1
  );
  const maxFunnel = Math.max(...(data?.funnel.map((f) => f.count) || [1]), 1);

  return (
    <div className="space-y-6">
      {/* Header Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-medium tracking-[-0.015em] text-[#1f2937]">
            Beachfront analytics
          </h2>
          <p className="mt-1 text-xs text-[#4b5563]">
            IST sunset traffic, guest conversion funnel, and reputation trends
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl border border-[#1f2937]/10 bg-[#f8f6f2] p-1">
            {(
              [
                { id: "today", label: "Today" },
                { id: "7d", label: "7 days" },
                { id: "30d", label: "30 days" },
              ] as const
            ).map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setRange(r.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  range === r.id
                    ? "bg-white text-[#1f2937] shadow-[0_1px_2px_rgba(31,41,55,0.06)]"
                    : "text-[#4b5563] hover:text-[#1f2937]"
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>

          <select
            value={zone}
            onChange={(e) => setZone(e.target.value)}
            aria-label="Filter by seating zone"
            className="h-9 rounded-xl border border-[#1f2937]/12 bg-white px-3 text-xs font-medium text-[#1f2937]"
          >
            <option value="all">All seating zones</option>
            {SEATING_ZONES.map((z) => (
              <option key={z} value={z}>
                {z}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#1f2937]/12 bg-white px-3 text-xs font-medium text-[#1f2937] transition-colors hover:bg-[#fff7ed]"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 text-[#4b5563] ${loading ? "animate-spin" : ""}`}
              strokeWidth={1.5}
            />
            Refresh
          </button>
        </div>
      </div>

      {/* Clean Numbers-Only KPI Strip */}
      {data && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-[#1f2937]/[0.09] bg-white p-5">
              <p className="text-xs font-medium text-[#4b5563]">QR scans</p>
              <p className="mt-2 text-3xl font-medium tracking-tight tabular-nums text-[#1f2937]">
                {data.kpis.total_qr_scans.toLocaleString("en-IN")}
              </p>
              <p className="mt-1.5 text-xs tabular-nums text-[#4b5563]">
                {data.kpis.unique_menu_views.toLocaleString("en-IN")} unique menu
                views
              </p>
            </div>

            <div className="rounded-2xl border border-[#1f2937]/[0.09] bg-white p-5">
              <p className="text-xs font-medium text-[#4b5563]">Google rating</p>
              <p className="mt-2 text-3xl font-medium tracking-tight tabular-nums text-[#1f2937]">
                {data.kpis.google_avg_rating.toFixed(1)}
                <span className="ml-1 text-base font-normal text-[#4b5563]">
                  / 5
                </span>
              </p>
              <p className="mt-1.5 text-xs tabular-nums text-[#0f766e]">
                {data.kpis.ai_reply_sla_pct}% reply SLA across{" "}
                {data.kpis.google_review_count} reviews
              </p>
            </div>

            <div className="rounded-2xl border border-[#1f2937]/[0.09] bg-white p-5">
              <p className="text-xs font-medium text-[#4b5563]">
                Vouchers redeemed
              </p>
              <p className="mt-2 text-3xl font-medium tracking-tight tabular-nums text-[#1f2937]">
                {data.kpis.vouchers_redeemed}
                <span className="ml-1 text-base font-normal text-[#4b5563]">
                  / {data.kpis.vouchers_unlocked}
                </span>
              </p>
              <p className="mt-1.5 text-xs tabular-nums text-[#4b5563]">
                {data.kpis.repeat_visit_members} repeat ·{" "}
                {data.kpis.whatsapp_opted_in} WhatsApp opted-in
              </p>
            </div>

            <div className="rounded-2xl border border-[#1f2937]/[0.09] bg-white p-5">
              <p className="text-xs font-medium text-[#4b5563]">
                Open private issues
              </p>
              <p className="mt-2 text-3xl font-medium tracking-tight tabular-nums text-[#b93815]">
                {data.kpis.open_private_issues}
              </p>
              <p className="mt-1.5 text-xs tabular-nums text-[#4b5563]">
                Avg {data.kpis.avg_resolution_mins} min resolution
              </p>
            </div>
          </div>

          {/* 2/3 Primary Sunset Peak Chart + 1/3 Compact Conversion Funnel */}
          <div className="grid gap-5 lg:grid-cols-3">
            <div className="rounded-2xl border border-[#1f2937]/[0.09] bg-white p-6 lg:col-span-2">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h3 className="font-display text-lg font-medium text-[#1f2937]">
                    Activity by hour (IST)
                  </h3>
                  <p className="mt-0.5 text-xs text-[#4b5563]">
                    Sunset rush window (5p – 9p) highlighted in burnt-orange
                  </p>
                </div>
                <span className="font-mono text-xs text-[#4b5563]">
                  Asia/Kolkata
                </span>
              </div>

              <div className="relative mt-6">
                {/* Subtle Horizontal Gridlines */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 flex h-48 flex-col justify-between"
                >
                  {[0, 1, 2, 3].map((row) => (
                    <div
                      key={row}
                      className="w-full border-t border-dashed border-[#1f2937]/[0.07]"
                    />
                  ))}
                </div>

                <div className="relative flex h-56 items-end gap-1.5 pt-2">
                  {data.by_hour_ist.map((h) => {
                    const pct = Math.max(
                      Math.round((h.scans / maxHourScans) * 100),
                      h.scans > 0 ? 6 : 2
                    );
                    const isSunset = h.hour_ist >= 17 && h.hour_ist <= 21;
                    return (
                      <div
                        key={h.hour_ist}
                        className="flex flex-1 flex-col items-center gap-2"
                        title={`${h.label} IST: ${h.scans} events`}
                      >
                        <div className="flex h-48 w-full items-end">
                          <div
                            style={{ height: `${pct}%` }}
                            className={`w-full rounded-t-[3px] transition-all duration-300 ${
                              isSunset
                                ? "bg-[#b93815]"
                                : h.scans > 0
                                  ? "bg-[#1f2937]/25"
                                  : "bg-[#1f2937]/[0.06]"
                            }`}
                          />
                        </div>
                        <span className="h-3.5 font-mono text-[10px] tabular-nums text-[#4b5563]">
                          {h.hour_ist % 3 === 0 ? h.label : ""}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-[#1f2937]/[0.09] bg-white p-6">
              <h3 className="font-display text-lg font-medium text-[#1f2937]">
                Guest funnel
              </h3>
              <p className="mt-0.5 text-xs text-[#4b5563]">
                Scan to review progression
              </p>

              <div className="mt-5 space-y-4">
                {data.funnel.map((step) => {
                  const pct = Math.round((step.count / maxFunnel) * 100);
                  return (
                    <div key={step.key} className="space-y-1.5">
                      <div className="flex justify-between text-xs">
                        <span className="text-[#4b5563]">{step.step}</span>
                        <span className="font-mono font-medium tabular-nums text-[#1f2937]">
                          {step.count}
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#1f2937]/[0.07]">
                        <div
                          style={{
                            width: `${Math.max(pct, step.count > 0 ? 4 : 0)}%`,
                          }}
                          className="h-full rounded-full bg-[#0f766e]"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Zone Breakdown + Sentiment & Topic Trends */}
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="rounded-2xl border border-[#1f2937]/[0.09] bg-white p-6">
              <h3 className="font-display text-lg font-medium text-[#1f2937]">
                Scans by seating zone
              </h3>
              <div className="mt-4 divide-y divide-[#1f2937]/[0.07]">
                {data.by_zone.length === 0 ? (
                  <p className="py-4 text-xs text-[#4b5563]">No scans in range.</p>
                ) : (
                  data.by_zone.map((z) => (
                    <div
                      key={z.zone}
                      className="flex items-center justify-between py-3 text-sm"
                    >
                      <span className="font-medium text-[#1f2937]">
                        {z.zone}
                      </span>
                      <div className="flex gap-5 font-mono text-xs tabular-nums text-[#4b5563]">
                        <span>
                          <strong className="font-medium text-[#1f2937]">
                            {z.scans}
                          </strong>{" "}
                          scans
                        </span>
                        <span>
                          <strong className="font-medium text-[#0f766e]">
                            {z.offers_opens}
                          </strong>{" "}
                          offers
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-[#1f2937]/[0.09] bg-white p-6">
              <h3 className="font-display text-lg font-medium text-[#1f2937]">
                Sentiment &amp; topic trends
              </h3>
              <div className="mt-3 flex flex-wrap gap-3 font-mono text-xs tabular-nums">
                <span className="inline-flex items-center gap-1.5 text-[#0f766e]">
                  <span className="h-2 w-2 rounded-full bg-[#0f766e]" />
                  Positive {data.sentiment.positive}
                </span>
                <span className="inline-flex items-center gap-1.5 text-[#4b5563]">
                  <span className="h-2 w-2 rounded-full bg-[#fed7aa]" />
                  Neutral {data.sentiment.neutral}
                </span>
                <span className="inline-flex items-center gap-1.5 text-[#b93815]">
                  <span className="h-2 w-2 rounded-full bg-[#b93815]" />
                  Issues {data.sentiment.negative}
                </span>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                {data.topic_trends.map((t) => (
                  <span
                    key={t.topic}
                    className="inline-flex items-center gap-2 rounded-lg border border-[#1f2937]/10 bg-[#fafafa] px-3 py-1.5 text-xs text-[#1f2937]"
                  >
                    <span>{t.topic}</span>
                    <span className="font-mono text-[11px] font-medium tabular-nums text-[#4b5563]">
                      {t.count}
                    </span>
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Background Worker Operations Strip */}
          <div className="rounded-2xl border border-[#1f2937]/[0.09] bg-[#fff7ed]/60 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-[#1f2937]">
                  Background workers
                </p>
                <p className="mt-0.5 text-xs text-[#4b5563]">
                  Flush Redis scan buffer, recompute IST daily rollups, or run
                  Phase 2 WhatsApp promo triggers
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { id: "flush_events", label: "Flush scan buffer" },
                    { id: "daily_rollup", label: "Run IST rollup" },
                    { id: "promo_triggers", label: "Run promo triggers" },
                  ] as const
                ).map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    disabled={workerBusy}
                    onClick={() => void triggerWorker(w.id)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#1f2937]/12 bg-white px-3 text-xs font-medium text-[#1f2937] transition-colors hover:border-[#b93815]/40 hover:bg-[#fff7ed] disabled:opacity-50"
                  >
                    <Play
                      className="h-3 w-3 text-[#b93815]"
                      strokeWidth={1.75}
                    />
                    {w.label}
                  </button>
                ))}
              </div>
            </div>
            {workerNote && (
              <p className="mt-3 rounded-lg border border-[#1f2937]/[0.08] bg-white px-3 py-2 font-mono text-[11px] text-[#0f766e]">
                {workerNote}
              </p>
            )}
          </div>
        </>
      )}
    </div>
  );
}
