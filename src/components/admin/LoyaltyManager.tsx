"use client";

import { useEffect, useState } from "react";
import { KeyRound, Save, ShieldAlert } from "lucide-react";
import { formatInr, formatIstDateTime } from "@/lib/time";
import type { LoyaltySettingsDTO, RewardType } from "@/lib/types";

interface StaffAccount {
  id: string;
  name: string;
  email: string | null;
  is_active: boolean;
}

interface AuditEvent {
  id: string;
  event_type: string;
  bill_no: string | null;
  bill_amount: number | null;
  created_at: string;
  member_code: string;
  member_name: string | null;
  masked_phone: string;
  staff_name: string | null;
}

const WEEKDAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;

export function LoyaltyManager() {
  const [settings, setSettings] = useState<LoyaltySettingsDTO | null>(null);
  const [staff, setStaff] = useState<StaffAccount[]>([]);
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [pinInputs, setPinInputs] = useState<Record<string, string>>({});
  const [pinNotice, setPinNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/admin/loyalty-settings", { cache: "no-store" }).then((r) =>
        r.ok ? r.json() : null
      ),
      fetch("/api/admin/staff-pin", { cache: "no-store" }).then((r) =>
        r.ok ? r.json() : null
      ),
      fetch("/api/admin/loyalty-events?limit=40", { cache: "no-store" }).then((r) =>
        r.ok ? r.json() : null
      ),
    ]).then(([sData, pData, eData]) => {
      if (!active) return;
      if (sData?.settings) setSettings(sData.settings as LoyaltySettingsDTO);
      if (pData?.staff) setStaff(pData.staff as StaffAccount[]);
      if (eData?.events) setEvents(eData.events as AuditEvent[]);
    });
    return () => {
      active = false;
    };
  }, []);

  async function saveSettings(e: React.FormEvent) {
    e.preventDefault();
    if (!settings) return;
    setSavedNotice(null);
    const res = await fetch("/api/admin/loyalty-settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(settings),
    });
    if (res.ok) {
      const d = (await res.json()) as { settings: LoyaltySettingsDTO };
      setSettings(d.settings);
      setSavedNotice("Offers rules saved & live menu cache updated.");
    }
  }

  function toggleDay(day: string) {
    if (!settings) return;
    const exists = settings.valid_days.includes(day);
    const next = exists
      ? settings.valid_days.filter((d) => d !== day)
      : [...settings.valid_days, day];
    setSettings({
      ...settings,
      valid_days: next.length ? next : [day],
    });
  }

  async function rotateStaffPin(userId: string) {
    const newPin = pinInputs[userId]?.trim();
    if (!newPin) return;
    setPinNotice(null);
    const res = await fetch("/api/admin/staff-pin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ user_id: userId, pin: newPin }),
    });
    const data = await res.json();
    if (res.ok) {
      setPinNotice(`Rotated counter PIN for ${data.staff?.name}.`);
      setPinInputs((prev) => ({ ...prev, [userId]: "" }));
    } else {
      setPinNotice(data.error || "PIN rotation failed.");
    }
  }

  if (!settings) {
    return <p className="text-xs text-[#4b5563]">Loading offers settings...</p>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-semibold text-[#1f2937]">
          Offers &amp; Loyalty Rules Engine
        </h2>
        <p className="text-xs text-[#4b5563]">
          Configure visit goals, minimum bill, cooldown window, voucher rewards,
          and rotating cashier PINs without redeploying.
        </p>
      </div>

      {savedNotice && (
        <div className="rounded-xl border border-[#99f6e4] bg-[#f0fdfa] px-4 py-2.5 text-xs font-semibold text-[#0f766e]">
          {savedNotice}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <form
          onSubmit={saveSettings}
          className="space-y-4 rounded-2xl border border-[#fed7aa] bg-white p-5 lg:col-span-2"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-[#1f2937]">
              Singleton Program Rules
            </h3>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#1f2937]">
              <input
                type="checkbox"
                checked={settings.program_enabled}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    program_enabled: e.target.checked,
                  })
                }
                className="accent-[#0f766e]"
              />
              Program Active
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-[11px] font-semibold text-[#4b5563]">
                Visits Required
              </label>
              <input
                type="number"
                min={1}
                max={30}
                value={settings.visits_required}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    visits_required: Number(e.target.value),
                  })
                }
                className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-2 text-sm text-[#1f2937]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#4b5563]">
                Min Bill Amount (₹)
              </label>
              <input
                type="number"
                min={0}
                value={settings.min_bill_amount}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    min_bill_amount: Number(e.target.value),
                  })
                }
                className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-2 text-sm text-[#1f2937]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#4b5563]">
                Cooldown Window (Hours)
              </label>
              <input
                type="number"
                min={0}
                max={168}
                value={settings.cooldown_hours}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    cooldown_hours: Number(e.target.value),
                  })
                }
                className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-2 text-sm text-[#1f2937]"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-[11px] font-semibold text-[#4b5563]">
                Reward Type
              </label>
              <select
                value={settings.reward_type}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    reward_type: e.target.value as RewardType,
                  })
                }
                className="mt-1 w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm text-[#1f2937]"
              >
                <option value="free_item">Free Item</option>
                <option value="percent_off">% Off</option>
                <option value="flat_off">Flat ₹ Off</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-[#4b5563]">
                Reward Label (shown to guests)
              </label>
              <input
                type="text"
                value={settings.reward_label}
                onChange={(e) =>
                  setSettings({ ...settings, reward_label: e.target.value })
                }
                className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-2 text-sm text-[#1f2937]"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] font-semibold text-[#4b5563]">
                Voucher Expiry (Days)
              </label>
              <input
                type="number"
                min={1}
                max={365}
                value={settings.voucher_expiry_days}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    voucher_expiry_days: Number(e.target.value),
                  })
                }
                className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-2 text-sm text-[#1f2937]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#4b5563]">
                Valid Redemption Days (IST)
              </label>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {WEEKDAYS.map((day) => {
                  const on = settings.valid_days.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => toggleDay(day)}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-bold uppercase ${
                        on
                          ? "bg-[#0f766e] text-white"
                          : "border border-gray-200 bg-gray-50 text-[#4b5563]"
                      }`}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-gray-100 pt-3">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-[#1f2937]">
              <input
                type="checkbox"
                checked={settings.auto_reply_positive}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    auto_reply_positive: e.target.checked,
                  })
                }
                className="accent-[#b93815]"
              />
              Auto-post AI replies on 4–5★ Google reviews
            </label>

            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#b93815] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#9a2d10]"
            >
              <Save className="h-4 w-4" />
              Save Rules
            </button>
          </div>
        </form>

        {/* Rotating Staff PIN Panel */}
        <div className="space-y-3 rounded-2xl border border-[#99f6e4] bg-[#f0fdfa]/60 p-5">
          <h3 className="font-display flex items-center gap-2 text-base font-semibold text-[#1f2937]">
            <KeyRound className="h-4 w-4 text-[#0f766e]" />
            <span>Rotating Staff Counter PINs</span>
          </h3>
          <p className="text-xs text-[#4b5563]">
            Rotate cashier shift PINs anytime without changing your owner
            password.
          </p>
          {pinNotice && (
            <p className="rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-[#0f766e]">
              {pinNotice}
            </p>
          )}
          <div className="space-y-3">
            {staff.map((u) => (
              <div
                key={u.id}
                className="rounded-xl border border-[#99f6e4] bg-white p-3 space-y-2"
              >
                <p className="text-xs font-bold text-[#1f2937]">{u.name}</p>
                <div className="flex gap-2">
                  <input
                    type="password"
                    inputMode="numeric"
                    value={pinInputs[u.id] || ""}
                    onChange={(e) =>
                      setPinInputs((p) => ({ ...p, [u.id]: e.target.value }))
                    }
                    placeholder="New 4–8 digit PIN"
                    className="flex-1 rounded-lg border border-gray-300 px-2.5 py-1.5 font-mono text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => void rotateStaffPin(u.id)}
                    className="rounded-lg bg-[#0f766e] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0d5e58]"
                  >
                    Rotate
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Loyalty Audit Log */}
      <div className="rounded-2xl border border-gray-200 bg-white p-5">
        <h3 className="font-display flex items-center gap-2 text-base font-semibold text-[#1f2937]">
          <ShieldAlert className="h-4 w-4 text-[#b93815]" />
          <span>Counter Visit &amp; Voucher Audit Log</span>
        </h3>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-gray-200 text-[#4b5563]">
                <th className="py-2 pr-3">Time (IST)</th>
                <th className="py-2 pr-3">Event</th>
                <th className="py-2 pr-3">Member</th>
                <th className="py-2 pr-3">Bill # / Amt</th>
                <th className="py-2">Staff</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {events.map((ev) => (
                <tr key={ev.id}>
                  <td className="py-2 pr-3 text-[#4b5563]">
                    {formatIstDateTime(ev.created_at)}
                  </td>
                  <td className="py-2 pr-3 font-semibold text-[#1f2937]">
                    {ev.event_type.replace("_", " ")}
                  </td>
                  <td className="py-2 pr-3">
                    <span className="font-mono font-semibold text-[#b93815]">
                      {ev.member_code}
                    </span>{" "}
                    <span className="text-[#4b5563]">
                      ({ev.member_name || ev.masked_phone})
                    </span>
                  </td>
                  <td className="py-2 pr-3 text-[#1f2937]">
                    {ev.bill_no || "—"}
                    {ev.bill_amount ? ` · ${formatInr(ev.bill_amount)}` : ""}
                  </td>
                  <td className="py-2 text-[#4b5563]">
                    {ev.staff_name || "Counter"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
