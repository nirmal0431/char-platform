"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  BarChart3,
  Flame,
  MessageSquareWarning,
  Play,
  RefreshCw,
  Star,
  Ticket,
  Users,
} from "lucide-react";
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-semibold text-[#1f2937]">
            Beachfront Analytics (IST)
          </h2>
          <p className="text-xs text-[#4b5563]">
            Sunset peak traffic, Menu → Offers → Review funnel, and unified
            reputation insights
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl border border-[#fed7aa] bg-[#fff7ed] p-1">
            {(
              [
                { id: "today", label: "Today" },
                { id: "7d", label: "7 Days" },
                { id: "30d", label: "30 Days" },
              ] as const
            ).map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setRange(r.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  range === r.id
                    ? "bg-[#b93815] text-white"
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
            className="rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs font-semibold text-[#1f2937]"
          >
            <option value="all">All Seating Zones</option>
            {SEATING_ZONES.map((z) => (
              <option key={z} value={z}>
                {z}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#fed7aa] bg-white px-3 py-2 text-xs font-semibold text-[#1f2937] hover:bg-[#fff7ed]"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
            />
            Refresh
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      {data && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-[#fed7aa] bg-[#fff7ed] p-4">
              <div className="flex items-center justify-between text-xs font-semibold text-[#b93815]">
                <span>QR Scans / Unique Views</span>
                <Activity className="h-4 w-4" />
              </div>
              <p className="mt-2 text-2xl font-bold text-[#1f2937]">
                {data.kpis.total_qr_scans}{" "}
                <span className="text-sm font-medium text-[#4b5563]">
                  / {data.kpis.unique_menu_views} unique
                </span>
              </p>
            </div>

            <div className="rounded-2xl border border-[#99f6e4] bg-[#f0fdfa] p-4">
              <div className="flex items-center justify-between text-xs font-semibold text-[#0f766e]">
                <span>Google Rating &amp; AI SLA</span>
                <Star className="h-4 w-4" />
              </div>
              <p className="mt-2 text-2xl font-bold text-[#1f2937]">
                {data.kpis.google_avg_rating.toFixed(1)}★{" "}
                <span className="text-sm font-medium text-[#0f766e]">
                  ({data.kpis.ai_reply_sla_pct}% replied)
                </span>
              </p>
            </div>

            <div className="rounded-2xl border border-[#fed7aa] bg-white p-4">
              <div className="flex items-center justify-between text-xs font-semibold text-[#b93815]">
                <span>Vouchers &amp; Repeat Guests</span>
                <Ticket className="h-4 w-4" />
              </div>
              <p className="mt-2 text-2xl font-bold text-[#1f2937]">
                {data.kpis.vouchers_unlocked} / {data.kpis.vouchers_redeemed}
                <span className="ml-1.5 text-xs font-medium text-[#4b5563]">
                  redeemed
                </span>
              </p>
              <p className="mt-1 text-[11px] text-[#4b5563]">
                {data.kpis.repeat_visit_members} repeat ·{" "}
                {data.kpis.whatsapp_opted_in} WhatsApp opted-in
              </p>
            </div>

            <div className="rounded-2xl border border-gray-200 bg-white p-4">
              <div className="flex items-center justify-between text-xs font-semibold text-[#4b5563]">
                <span>Open Private Issues</span>
                <MessageSquareWarning className="h-4 w-4 text-[#b93815]" />
              </div>
              <p className="mt-2 text-2xl font-bold text-[#1f2937]">
                {data.kpis.open_private_issues}{" "}
                <span className="text-xs font-medium text-[#4b5563]">
                  avg {data.kpis.avg_resolution_mins}m resolve
                </span>
              </p>
            </div>
          </div>

          {/* Scans by IST Hour (Sunset Peak) + Conversion Funnel */}
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="rounded-2xl border border-[#fed7aa] bg-white p-5">
              <div className="flex items-center justify-between">
                <h3 className="font-display flex items-center gap-2 text-base font-semibold text-[#1f2937]">
                  <Flame className="h-4 w-4 text-[#b93815]" />
                  <span>Activity by Hour (IST · Sunset Peak)</span>
                </h3>
                <span className="text-[11px] font-medium text-[#b93815]">
                  Asia/Kolkata
                </span>
              </div>

              <div className="mt-5 flex h-44 items-end gap-1">
                {data.by_hour_ist.map((h) => {
                  const pct = Math.max(
                    Math.round((h.scans / maxHourScans) * 100),
                    h.scans > 0 ? 8 : 2
                  );
                  const isSunset = h.hour_ist >= 17 && h.hour_ist <= 21;
                  return (
                    <div
                      key={h.hour_ist}
                      className="flex flex-1 flex-col items-center gap-1"
                      title={`${h.label} IST: ${h.scans} events`}
                    >
                      <div className="flex h-36 w-full items-end">
                        <div
                          style={{ height: `${pct}%` }}
                          className={`w-full rounded-t-sm transition-all ${
                            isSunset
                              ? "bg-[#b93815]"
                              : h.scans > 0
                                ? "bg-[#0f766e]/70"
                                : "bg-gray-100"
                          }`}
                        />
                      </div>
                      {h.hour_ist % 3 === 0 && (
                        <span className="text-[9px] text-[#4b5563]">
                          {h.label}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
              <p className="mt-2 text-[11px] text-[#4b5563]">
                Burnt-orange bars highlight 5 PM – 9 PM IST sunset rush hours.
              </p>
            </div>

            <div className="rounded-2xl border border-[#99f6e4] bg-white p-5">
              <h3 className="font-display flex items-center gap-2 text-base font-semibold text-[#1f2937]">
                <BarChart3 className="h-4 w-4 text-[#0f766e]" />
                <span>Menu → Offers → Review Funnel</span>
              </h3>
              <div className="mt-4 space-y-3">
                {data.funnel.map((step) => {
                  const pct = Math.round((step.count / maxFunnel) * 100);
                  return (
                    <div key={step.key} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-medium text-[#1f2937]">
                          {step.step}
                        </span>
                        <span className="font-bold text-[#0f766e]">
                          {step.count}
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#f0fdfa]">
                        <div
                          style={{ width: `${Math.max(pct, step.count > 0 ? 5 : 0)}%` }}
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
            <div className="rounded-2xl border border-gray-200 bg-white p-5">
              <h3 className="font-display flex items-center gap-2 text-base font-semibold text-[#1f2937]">
                <Users className="h-4 w-4 text-[#b93815]" />
                <span>Scans by Seating Zone</span>
              </h3>
              <div className="mt-4 space-y-2.5">
                {data.by_zone.length === 0 ? (
                  <p className="text-xs text-[#4b5563]">No scans in range.</p>
                ) : (
                  data.by_zone.map((z) => (
                    <div
                      key={z.zone}
                      className="flex items-center justify-between rounded-xl border border-[#fed7aa]/70 bg-[#fff7ed]/60 px-3.5 py-2.5 text-xs"
                    >
                      <span className="font-semibold text-[#1f2937]">
                        {z.zone}
                      </span>
                      <div className="flex gap-4 text-[#4b5563]">
                        <span>
                          <strong className="text-[#b93815]">{z.scans}</strong>{" "}
                          scans
                        </span>
                        <span>
                          <strong className="text-[#0f766e]">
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

            <div className="rounded-2xl border border-gray-200 bg-white p-5">
              <h3 className="font-display text-base font-semibold text-[#1f2937]">
                Sentiment &amp; AI-Tagged Topic Trends
              </h3>
              <div className="mt-3 flex gap-2 text-xs font-semibold">
                <span className="rounded-full bg-[#f0fdfa] border border-[#99f6e4] px-3 py-1 text-[#0f766e]">
                  Positive: {data.sentiment.positive}
                </span>
                <span className="rounded-full bg-[#fff7ed] border border-[#fed7aa] px-3 py-1 text-[#b93815]">
                  Neutral: {data.sentiment.neutral}
                </span>
                <span className="rounded-full bg-red-50 border border-red-200 px-3 py-1 text-red-700">
                  Negative / Issues: {data.sentiment.negative}
                </span>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                {data.topic_trends.map((t) => (
                  <span
                    key={t.topic}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 bg-gray-50 px-3 py-1.5 text-xs font-medium text-[#1f2937]"
                  >
                    <span>{t.topic}</span>
                    <span className="rounded-full bg-white px-1.5 py-0.5 text-[10px] font-bold text-[#0f766e]">
                      {t.count}
                    </span>
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Background Worker Operations Strip */}
          <div className="rounded-2xl border border-[#fed7aa] bg-[#fff7ed] p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-[#1f2937]">
                  Background Workers (On-Demand Run)
                </p>
                <p className="text-[11px] text-[#4b5563]">
                  Flush Redis scan buffer, recompute IST daily rollups, or run
                  Phase 2 WhatsApp promo triggers.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { id: "flush_events", label: "Flush Scan Buffer" },
                    { id: "daily_rollup", label: "Run IST Rollup" },
                    { id: "promo_triggers", label: "Run Promo Triggers" },
                  ] as const
                ).map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    disabled={workerBusy}
                    onClick={() => void triggerWorker(w.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#fed7aa] bg-white px-3 py-1.5 text-xs font-semibold text-[#1f2937] hover:bg-[#ffedd5] disabled:opacity-50"
                  >
                    <Play className="h-3 w-3 text-[#b93815]" />
                    {w.label}
                  </button>
                ))}
              </div>
            </div>
            {workerNote && (
              <p className="mt-2 rounded-lg bg-white px-3 py-1.5 font-mono text-[11px] text-[#0f766e]">
                {workerNote}
              </p>
            )}
          </div>
        </>
      )}
    </div>
  );
}
