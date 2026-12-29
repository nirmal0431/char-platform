"use client";

import { useCallback, useEffect, useState } from "react";
import { Download, ExternalLink, Plus, QrCode } from "lucide-react";
import { SEATING_ZONES, type SeatingZone } from "@/lib/types";

interface QrRow {
  id: string;
  code: string;
  zone: SeatingZone;
  label: string;
  is_active: boolean;
  total_scans: number;
}

export function QrManager() {
  const [codes, setCodes] = useState<QrRow[]>([]);
  const [code, setCode] = useState("");
  const [zone, setZone] = useState<SeatingZone>("Beach Cushions");
  const [label, setLabel] = useState("");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/qr-codes", { cache: "no-store" });
    if (res.ok) {
      const data = (await res.json()) as { qr_codes: QrRow[] };
      setCodes(data.qr_codes);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/admin/qr-codes", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { qr_codes: QrRow[] } | null) => {
        if (active && data) setCodes(data.qr_codes);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/admin/qr-codes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: code.trim(), zone, label: label.trim() }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Unable to create QR code.");
      return;
    }
    setCode("");
    setLabel("");
    await load();
  }

  async function toggleActive(row: QrRow) {
    await fetch(`/api/admin/qr-codes/${row.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_active: !row.is_active }),
    });
    await load();
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-semibold text-[#1f2937]">
          QR Zone &amp; Table Stickers
        </h2>
        <p className="text-xs text-[#4b5563]">
          Permanent table stickers for Beach Cushions, Dining Tables, and Truck
          Counter. Export print-ready high-DPI PNG or vector SVG.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs text-red-700"
        >
          {error}
        </div>
      )}

      <form
        onSubmit={handleCreate}
        className="grid gap-3 rounded-2xl border border-[#fed7aa] bg-[#fff7ed]/70 p-4 sm:grid-cols-4"
      >
        <input
          type="text"
          required
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="Code (e.g. BC-05)"
          className="rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs font-mono uppercase text-[#1f2937]"
        />
        <select
          value={zone}
          onChange={(e) => setZone(e.target.value as SeatingZone)}
          className="rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs text-[#1f2937]"
        >
          {SEATING_ZONES.map((z) => (
            <option key={z} value={z}>
              {z}
            </option>
          ))}
        </select>
        <input
          type="text"
          required
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder="Label (e.g. Beach Cushion 5)"
          className="rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs text-[#1f2937]"
        />
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#b93815] px-4 py-2 text-xs font-semibold text-white hover:bg-[#9a2d10]"
        >
          <Plus className="h-4 w-4" />
          Add Table QR
        </button>
      </form>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {codes.map((row) => (
          <div
            key={row.id}
            className="flex flex-col justify-between gap-3 rounded-2xl border border-gray-200 bg-white p-4"
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-mono text-sm font-bold text-[#b93815]">
                  <QrCode className="h-4 w-4" />
                  {row.code}
                </span>
                <button
                  type="button"
                  onClick={() => void toggleActive(row)}
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                    row.is_active
                      ? "bg-[#f0fdfa] text-[#0f766e] border border-[#99f6e4]"
                      : "bg-gray-100 text-gray-500"
                  }`}
                >
                  {row.is_active ? "Active" : "Paused"}
                </button>
              </div>
              <p className="mt-1 text-sm font-semibold text-[#1f2937]">
                {row.label}
              </p>
              <p className="text-xs text-[#4b5563]">
                {row.zone} · {row.total_scans} scans
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 border-t border-gray-100 pt-3">
              <a
                href={`/api/admin/qr-codes/${row.id}/export?format=png`}
                className="inline-flex items-center gap-1 rounded-lg bg-[#fff7ed] border border-[#fed7aa] px-2.5 py-1.5 text-[11px] font-semibold text-[#b93815] hover:bg-[#ffedd5]"
              >
                <Download className="h-3 w-3" />
                High-DPI PNG
              </a>
              <a
                href={`/api/admin/qr-codes/${row.id}/export?format=svg`}
                className="inline-flex items-center gap-1 rounded-lg bg-[#f0fdfa] border border-[#99f6e4] px-2.5 py-1.5 text-[11px] font-semibold text-[#0f766e] hover:bg-[#ccfbf1]"
              >
                <Download className="h-3 w-3" />
                Sticker SVG
              </a>
              <a
                href={`/menu?table=${encodeURIComponent(row.code)}`}
                target="_blank"
                rel="noreferrer"
                className="ml-auto inline-flex items-center gap-1 text-[11px] font-medium text-[#4b5563] hover:text-[#1f2937]"
              >
                Preview
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
