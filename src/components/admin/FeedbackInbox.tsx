"use client";

import { useCallback, useEffect, useState } from "react";
import { Bell, CheckCircle2, MapPin, Save } from "lucide-react";
import { formatIstDateTime } from "@/lib/time";
import type { FeedbackStatus } from "@/lib/types";

interface FeedbackRow {
  id: string;
  guest_name: string | null;
  masked_phone: string;
  category: string | null;
  comments: string;
  rating_label: string | null;
  status: FeedbackStatus;
  manager_notes: string | null;
  alert_sent_at: string | null;
  resolved_at: string | null;
  created_at: string;
  qr_code: string | null;
  zone: string | null;
}

export function FeedbackInbox() {
  const [items, setItems] = useState<FeedbackRow[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [statuses, setStatuses] = useState<Record<string, FeedbackStatus>>({});
  const [savedId, setSavedId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const qs = statusFilter === "all" ? "" : `?status=${statusFilter}`;
    const res = await fetch(`/api/admin/feedback${qs}`, { cache: "no-store" });
    if (res.ok) {
      const data = (await res.json()) as { feedback: FeedbackRow[] };
      setItems(data.feedback);
      const nextNotes: Record<string, string> = {};
      const nextStatuses: Record<string, FeedbackStatus> = {};
      for (const f of data.feedback) {
        nextNotes[f.id] = f.manager_notes || "";
        nextStatuses[f.id] = f.status;
      }
      setNotes(nextNotes);
      setStatuses(nextStatuses);
    }
  }, [statusFilter]);

  useEffect(() => {
    let active = true;
    const qs = statusFilter === "all" ? "" : `?status=${statusFilter}`;
    fetch(`/api/admin/feedback${qs}`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { feedback: FeedbackRow[] } | null) => {
        if (!active || !data) return;
        setItems(data.feedback);
        const nextNotes: Record<string, string> = {};
        const nextStatuses: Record<string, FeedbackStatus> = {};
        for (const f of data.feedback) {
          nextNotes[f.id] = f.manager_notes || "";
          nextStatuses[f.id] = f.status;
        }
        setNotes(nextNotes);
        setStatuses(nextStatuses);
      });
    return () => {
      active = false;
    };
  }, [statusFilter]);

  async function saveTicket(id: string) {
    const res = await fetch(`/api/admin/feedback/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status: statuses[id],
        manager_notes: notes[id],
      }),
    });
    if (res.ok) {
      setSavedId(id);
      await load();
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-semibold text-[#1f2937]">
            Private Feedback Inbox
          </h2>
          <p className="text-xs text-[#4b5563]">
            Live Okay / Issue guest submissions with instant manager alert logs
            and resolution tracking.
          </p>
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs font-semibold text-[#1f2937]"
        >
          <option value="all">All Statuses</option>
          <option value="open">Open</option>
          <option value="in_progress">In Progress</option>
          <option value="resolved">Resolved</option>
        </select>
      </div>

      <div className="space-y-4">
        {items.length === 0 ? (
          <div className="rounded-2xl border border-[#99f6e4] bg-[#f0fdfa] p-6 text-center text-xs text-[#0f766e]">
            No private feedback tickets matching this filter.
          </div>
        ) : (
          items.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl border border-[#fed7aa] bg-white p-5 space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-[#fff7ed] border border-[#fed7aa] px-2.5 py-0.5 text-[11px] font-bold text-[#b93815]">
                      {item.rating_label || "Issue"} · {item.category || "Other"}
                    </span>
                    {item.qr_code && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0f766e]">
                        <MapPin className="h-3.5 w-3.5" />
                        {item.qr_code} ({item.zone})
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 text-sm font-bold text-[#1f2937]">
                    {item.guest_name || "Anonymous Guest"}{" "}
                    <span className="font-normal text-xs text-[#4b5563]">
                      · {item.masked_phone}
                    </span>
                  </p>
                  <p className="text-[11px] text-[#4b5563]">
                    Submitted {formatIstDateTime(item.created_at)}
                    {item.alert_sent_at && (
                      <span className="ml-2 inline-flex items-center gap-1 text-[#0f766e]">
                        <Bell className="h-3 w-3" />
                        Alert sent {formatIstDateTime(item.alert_sent_at)}
                      </span>
                    )}
                  </p>
                </div>

                <select
                  value={statuses[item.id] || item.status}
                  onChange={(e) =>
                    setStatuses((s) => ({
                      ...s,
                      [item.id]: e.target.value as FeedbackStatus,
                    }))
                  }
                  className="rounded-xl border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#1f2937]"
                >
                  <option value="open">Open</option>
                  <option value="in_progress">In Progress</option>
                  <option value="resolved">Resolved</option>
                </select>
              </div>

              <p className="rounded-xl bg-[#fff7ed]/60 p-3 text-sm text-[#1f2937]">
                {item.comments}
              </p>

              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  value={notes[item.id] || ""}
                  onChange={(e) =>
                    setNotes((n) => ({ ...n, [item.id]: e.target.value }))
                  }
                  placeholder="Manager resolution note (e.g. replaced dish & apologized at table)"
                  className="flex-1 rounded-xl border border-gray-300 px-3 py-2 text-xs text-[#1f2937]"
                />
                <button
                  type="button"
                  onClick={() => void saveTicket(item.id)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0f766e] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0d5e58]"
                >
                  <Save className="h-3.5 w-3.5" />
                  Update Ticket
                </button>
              </div>

              {savedId === item.id && (
                <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0f766e]">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Saved ticket status &amp; manager note.
                </p>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
