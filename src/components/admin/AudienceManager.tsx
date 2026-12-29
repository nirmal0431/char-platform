"use client";

import { useEffect, useState } from "react";
import { Download, MessageCircle } from "lucide-react";
import { formatIstDate, formatIstDateTime } from "@/lib/time";

interface AudienceRow {
  id: string;
  member_code: string;
  phone_normalized: string;
  name: string | null;
  birth_day: number | null;
  birth_month: number | null;
  current_visits: number;
  total_visits: number;
  whatsapp_opt_in: boolean;
  opt_in_at: string | null;
  last_visit_at: string | null;
  active_vouchers_count: number;
  next_voucher_expiry: string | null;
}

const SEGMENTS = [
  { id: "all", label: "All Opted-In" },
  { id: "high_visit", label: "High-Visit (3+)" },
  { id: "expiring_voucher", label: "Expiring Voucher (5d)" },
  { id: "win_back_30d", label: "Lapsed 30+ Days" },
  { id: "birthday_month", label: "Birthday This Month" },
] as const;

export function AudienceManager() {
  const [segment, setSegment] = useState<string>("all");
  const [rows, setRows] = useState<AudienceRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetch(`/api/admin/audience?segment=${encodeURIComponent(segment)}`, {
      cache: "no-store",
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { audience: AudienceRow[] } | null) => {
        if (active && data) setRows(data.audience);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [segment]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-semibold text-[#1f2937]">
            WhatsApp Promo Audience
          </h2>
          <p className="text-xs text-[#4b5563]">
            Strictly lists guests with verified Meta WhatsApp opt-in consent
            (whatsapp_opt_in = true). Export CSV for Interakt / Gupshup / Meta
            Cloud API.
          </p>
        </div>

        <a
          href={`/api/admin/audience/export?segment=${encodeURIComponent(segment)}`}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#0f766e] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0d5e58]"
        >
          <Download className="h-3.5 w-3.5" />
          Export Segment CSV ({rows.length})
        </a>
      </div>

      <div className="flex flex-wrap gap-2">
        {SEGMENTS.map((seg) => (
          <button
            key={seg.id}
            type="button"
            onClick={() => setSegment(seg.id)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              segment === seg.id
                ? "bg-[#b93815] text-white"
                : "border border-[#fed7aa] bg-[#fff7ed] text-[#1f2937] hover:bg-[#ffedd5]"
            }`}
          >
            {seg.label}
          </button>
        ))}
      </div>

      <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-gray-200 bg-[#f0fdfa] text-[#0f766e]">
            <tr>
              <th className="px-4 py-3">Member</th>
              <th className="px-4 py-3">WhatsApp (+91)</th>
              <th className="px-4 py-3">Visits</th>
              <th className="px-4 py-3">Active Vouchers</th>
              <th className="px-4 py-3">Opt-In Timestamp</th>
              <th className="px-4 py-3">Last Visit</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {loading ? (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-[#4b5563]">
                  Loading opted-in guests...
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-[#4b5563]">
                  No opted-in members in this segment yet.
                </td>
              </tr>
            ) : (
              rows.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3">
                    <p className="font-bold text-[#1f2937]">
                      {r.name || "CHAR Guest"}
                    </p>
                    <p className="font-mono text-[11px] text-[#b93815]">
                      {r.member_code}
                    </p>
                  </td>
                  <td className="px-4 py-3 font-mono text-[#1f2937]">
                    <span className="inline-flex items-center gap-1">
                      <MessageCircle className="h-3.5 w-3.5 text-[#0f766e]" />
                      {r.phone_normalized}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-semibold text-[#1f2937]">
                    {r.total_visits} total ({r.current_visits} curr)
                  </td>
                  <td className="px-4 py-3 text-[#4b5563]">
                    {r.active_vouchers_count > 0 ? (
                      <span className="rounded-full bg-[#f0fdfa] border border-[#99f6e4] px-2 py-0.5 font-semibold text-[#0f766e]">
                        {r.active_vouchers_count} · Exp{" "}
                        {formatIstDate(r.next_voucher_expiry)}
                      </span>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="px-4 py-3 text-[#4b5563]">
                    {formatIstDateTime(r.opt_in_at)}
                  </td>
                  <td className="px-4 py-3 text-[#4b5563]">
                    {formatIstDateTime(r.last_visit_at)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
