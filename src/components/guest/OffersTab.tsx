"use client";

import { useCallback, useEffect, useState } from "react";
import QRCode from "qrcode";
import {
  CheckCircle2,
  Gift,
  MessageCircle,
  RefreshCw,
  Ticket,
  UserCheck,
} from "lucide-react";
import { CharLogo } from "@/components/CharLogo";
import { PlusMinusIcon, TiltCard } from "@/components/ui/MicroInteractions";
import { trackGuestEvent } from "@/lib/analytics-client";
import { formatInr, formatIstDate } from "@/lib/time";
import type { MemberCardDTO } from "@/lib/types";

const STORAGE_MEMBER_CODE = "char_member_code";
const STORAGE_MEMBER_PHONE = "char_member_phone";
const STORAGE_MEMBER_NAME = "char_member_name";

interface OffersTabProps {
  tableCode: string | null;
  loyaltyInfo: {
    program_enabled: boolean;
    visits_required: number;
    min_bill_amount: number;
    reward_label: string;
    valid_days: string[];
  };
  onMemberLoaded?: (info: { name: string | null; phone10: string | null }) => void;
}

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export function OffersTab({
  tableCode,
  loyaltyInfo,
  onMemberLoaded,
}: OffersTabProps) {
  const [member, setMember] = useState<MemberCardDTO | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Identification form state (unchecked-by-default WhatsApp opt-in for Meta compliance)
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [birthDay, setBirthDay] = useState("");
  const [birthMonth, setBirthMonth] = useState("");
  const [whatsappOptIn, setWhatsappOptIn] = useState(false);
  const [pastVouchersOpen, setPastVouchersOpen] = useState(false);

  const renderMemberQr = useCallback(async (memberCode: string) => {
    try {
      const url = await QRCode.toDataURL(memberCode, {
        width: 440,
        margin: 2,
        errorCorrectionLevel: "M",
        color: { dark: "#1f2937", light: "#ffffff" },
      });
      setQrDataUrl(url);
    } catch {
      setQrDataUrl("");
    }
  }, []);

  const fetchMemberByCode = useCallback(
    async (code: string, isManualRefresh = false) => {
      if (isManualRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const res = await fetch(
          `/api/loyalty/member/${encodeURIComponent(code)}`,
          { cache: "no-store" }
        );
        if (!res.ok) {
          window.localStorage.removeItem(STORAGE_MEMBER_CODE);
          setMember(null);
          return;
        }
        const data = (await res.json()) as { member: MemberCardDTO };
        setMember(data.member);
        await renderMemberQr(data.member.member_code);
        onMemberLoaded?.({
          name: data.member.name,
          phone10: window.localStorage.getItem(STORAGE_MEMBER_PHONE),
        });
      } catch {
        setError("Could not refresh your Offers card. Please try again.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [onMemberLoaded, renderMemberQr]
  );

  // Returning guest localStorage hydration (zero OTP friction)
  useEffect(() => {
    let active = true;
    const savedCode = window.localStorage.getItem(STORAGE_MEMBER_CODE);
    const savedPhone = window.localStorage.getItem(STORAGE_MEMBER_PHONE);
    const savedName = window.localStorage.getItem(STORAGE_MEMBER_NAME);

    if (!savedCode) return;

    fetch(`/api/loyalty/member/${encodeURIComponent(savedCode)}`, {
      cache: "no-store",
    })
      .then((res) => (res.ok ? res.json() : null))
      .then(async (data: { member?: MemberCardDTO } | null) => {
        if (!active) return;
        if (!data?.member) {
          window.localStorage.removeItem(STORAGE_MEMBER_CODE);
          return;
        }
        if (savedPhone) setPhone(savedPhone);
        if (savedName) setName(savedName);
        setMember(data.member);
        await renderMemberQr(data.member.member_code);
        onMemberLoaded?.({
          name: data.member.name,
          phone10: savedPhone,
        });
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [onMemberLoaded, renderMemberQr]);

  async function handleIdentify(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/loyalty/identify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone,
          name: name.trim() || undefined,
          birth_day: birthDay ? Number(birthDay) : undefined,
          birth_month: birthMonth ? Number(birthMonth) : undefined,
          whatsapp_opt_in: whatsappOptIn,
        }),
      });
      const data = (await res.json()) as { member?: MemberCardDTO; error?: string };
      if (!res.ok || !data.member) {
        setError(data.error || "Enter a valid 10-digit mobile number.");
        return;
      }

      const digits = phone.replace(/\D+/g, "").slice(-10);
      window.localStorage.setItem(STORAGE_MEMBER_CODE, data.member.member_code);
      if (digits.length === 10) {
        window.localStorage.setItem(STORAGE_MEMBER_PHONE, digits);
      }
      if (data.member.name) {
        window.localStorage.setItem(STORAGE_MEMBER_NAME, data.member.name);
      }

      setMember(data.member);
      await renderMemberQr(data.member.member_code);
      onMemberLoaded?.({
        name: data.member.name,
        phone10: digits.length === 10 ? digits : null,
      });

      trackGuestEvent("vip_optin", {
        qrCode: tableCode,
        metadata: {
          member_code: data.member.member_code,
          whatsapp_opt_in: data.member.whatsapp_opt_in,
        },
      });
    } catch {
      setError("Network error while opening your Offers pass.");
    } finally {
      setLoading(false);
    }
  }

  function handleSwitchNumber() {
    window.localStorage.removeItem(STORAGE_MEMBER_CODE);
    window.localStorage.removeItem(STORAGE_MEMBER_PHONE);
    window.localStorage.removeItem(STORAGE_MEMBER_NAME);
    setMember(null);
    setQrDataUrl("");
    setPhone("");
    setName("");
    setWhatsappOptIn(false);
  }

  if (!loyaltyInfo.program_enabled) {
    return (
      <div className="rounded-2xl border border-[#1f2937]/10 bg-[#fff7ed] p-6 text-center">
        <Gift className="mx-auto h-7 w-7 text-[#b93815]" strokeWidth={1.5} />
        <h2 className="font-display mt-3 text-lg font-medium text-[#1f2937]">
          Seasonal offers paused
        </h2>
        <p className="mt-1.5 text-sm text-[#4b5563]">
          Check back soon for CHAR&apos;s next beachfront visit reward.
        </p>
      </div>
    );
  }

  if (!member) {
    return (
      <div className="space-y-5 pb-8">
        <div className="rounded-2xl border border-[#1f2937]/10 bg-[#fff7ed] p-5">
          <div className="flex items-start gap-3.5">
            <CharLogo size="md" />
            <div>
              <h2 className="font-display text-xl font-medium text-[#1f2937]">
                CHAR beachfront offers
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-[#4b5563]">
                Complete{" "}
                <strong className="font-semibold tabular-nums text-[#b93815]">
                  {loyaltyInfo.visits_required} visits
                </strong>{" "}
                (min bill{" "}
                <span className="tabular-nums">
                  {formatInr(loyaltyInfo.min_bill_amount)}
                </span>
                ) to earn a{" "}
                <strong className="font-semibold text-[#1f2937]">
                  {loyaltyInfo.reward_label}
                </strong>{" "}
                voucher.
              </p>
            </div>
          </div>
        </div>

        <form
          onSubmit={handleIdentify}
          className="space-y-4 rounded-2xl border border-[#1f2937]/10 bg-white p-5 shadow-[0_1px_2px_rgba(31,41,55,0.04)]"
        >
          <div>
            <h3 className="text-base font-semibold text-[#1f2937]">
              Open your member pass
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#4b5563]">
              No app download or OTP. Enter your mobile number to view your
              visits and Member QR.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
            >
              {error}
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="offers-phone"
              className="block text-xs font-medium text-[#1f2937]"
            >
              Mobile number
            </label>
            <div className="flex items-center rounded-xl border border-[#1f2937]/15 bg-white transition-colors focus-within:border-[#b93815]">
              <span className="border-r border-[#1f2937]/10 px-3 py-2.5 font-mono text-xs font-medium text-[#4b5563]">
                +91
              </span>
              <input
                id="offers-phone"
                type="tel"
                inputMode="numeric"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="98401 19842"
                className="w-full rounded-r-xl px-3 py-2.5 text-sm tabular-nums text-[#1f2937] focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="offers-name"
              className="block text-xs font-medium text-[#1f2937]"
            >
              Name <span className="font-normal text-[#4b5563]">(optional)</span>
            </label>
            <input
              id="offers-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name"
              className="w-full rounded-xl border border-[#1f2937]/15 px-3.5 py-2.5 text-sm text-[#1f2937] transition-colors focus:border-[#b93815] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label
                htmlFor="offers-birth-month"
                className="block text-xs font-medium text-[#1f2937]"
              >
                Birth month
              </label>
              <select
                id="offers-birth-month"
                value={birthMonth}
                onChange={(e) => setBirthMonth(e.target.value)}
                className="w-full rounded-xl border border-[#1f2937]/15 bg-white px-3 py-2.5 text-sm text-[#1f2937] focus:border-[#b93815] focus:outline-none"
              >
                <option value="">Optional</option>
                {MONTHS.map((m, idx) => (
                  <option key={m} value={idx + 1}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label
                htmlFor="offers-birth-day"
                className="block text-xs font-medium text-[#1f2937]"
              >
                Birth day
              </label>
              <input
                id="offers-birth-day"
                type="number"
                min={1}
                max={31}
                value={birthDay}
                onChange={(e) => setBirthDay(e.target.value)}
                placeholder="1–31"
                className="w-full rounded-xl border border-[#1f2937]/15 px-3 py-2.5 text-sm tabular-nums text-[#1f2937] focus:border-[#b93815] focus:outline-none"
              />
            </div>
          </div>

          {/* Unchecked-by-default WhatsApp opt-in checkbox (Meta compliance) */}
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#99f6e4] bg-[#f0fdfa] p-3.5">
            <input
              id="offers-whatsapp-optin"
              type="checkbox"
              checked={whatsappOptIn}
              onChange={(e) => setWhatsappOptIn(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded accent-[#0f766e]"
            />
            <span className="text-xs leading-relaxed text-[#1f2937]">
              Send me CHAR specials, offers &amp; vouchers on WhatsApp
            </span>
          </label>

          <button
            id="offers-submit-btn"
            type="submit"
            disabled={loading}
            className="h-11 w-full rounded-xl bg-[#b93815] px-4 text-sm font-medium text-white transition-colors hover:bg-[#9a2d10] disabled:opacity-60"
          >
            {loading ? "Opening pass..." : "View my Offers pass"}
          </button>
        </form>

        <p className="px-2 text-center text-xs leading-relaxed text-[#4b5563]">
          Offers and vouchers are earned exclusively from verified visits and
          purchases at CHAR.
        </p>
      </div>
    );
  }

  const visitsRequired = member.settings.visits_required;
  const remaining = Math.max(visitsRequired - member.current_visits, 0);
  const progressPct = Math.min(
    100,
    Math.round((member.current_visits / Math.max(visitsRequired, 1)) * 100)
  );
  const activeVouchers = member.vouchers.filter((v) => v.status === "active");
  const pastVouchers = member.vouchers.filter((v) => v.status !== "active");

  return (
    <div className="space-y-5 pb-8">
      {/* Member Pass + Dynamic Opaque QR with Subtle 3D Cursor Tilt */}
      <TiltCard
        maxTilt={4.5}
        className="overflow-hidden rounded-2xl border border-[#1f2937]/10 bg-[#fff7ed] shadow-[0_4px_20px_rgba(31,41,55,0.05)]"
      >
        <div className="bg-[#b93815] px-5 py-4 text-white">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-[#fed7aa]">
                CHAR Offers pass
              </p>
              <h2 className="font-display mt-0.5 text-xl font-medium">
                {member.name || "Member pass"}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => void fetchMemberByCode(member.member_code, true)}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-white/25"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
                strokeWidth={1.5}
              />
              Refresh
            </button>
          </div>
          <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-[#fff7ed]/90">
            <span className="tabular-nums">{member.masked_phone}</span>
            <span>·</span>
            <span className="font-mono font-medium">{member.member_code}</span>
            {member.whatsapp_opt_in && (
              <span className="inline-flex items-center gap-1 rounded-md bg-[#0f766e] px-2 py-0.5 text-[11px] font-medium text-white">
                <MessageCircle className="h-3 w-3" strokeWidth={1.5} />
                WhatsApp active
              </span>
            )}
          </div>
        </div>

        {/* Visit Progress Strip + Dial Steps */}
        <div className="space-y-4 p-5">
          <div>
            <div className="flex items-baseline justify-between gap-2">
              <p className="text-sm font-semibold tabular-nums text-[#1f2937]">
                {member.current_visits} of {visitsRequired} visits completed
              </p>
              <span className="text-xs font-medium text-[#b93815]">
                {remaining === 0
                  ? "Reward ready"
                  : `${remaining} more ${remaining === 1 ? "visit" : "visits"}`}
              </span>
            </div>

            <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[#fed7aa]/70">
              <div
                className="char-progress-fill h-full rounded-full bg-[#b93815]"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            <div className="mt-3 grid grid-cols-5 gap-2">
              {Array.from({ length: visitsRequired }).map((_, idx) => {
                const filled = idx < member.current_visits;
                return (
                  <div
                    key={idx}
                    className={`char-dial-step flex h-11 items-center justify-center rounded-xl border text-xs font-semibold tabular-nums ${
                      filled
                        ? "border-[#b93815] bg-[#b93815] text-white"
                        : "border-[#1f2937]/10 bg-white text-[#4b5563]"
                    }`}
                  >
                    {filled ? (
                      <CheckCircle2 className="h-4 w-4" strokeWidth={1.75} />
                    ) : (
                      <span>{idx + 1}</span>
                    )}
                  </div>
                );
              })}
            </div>

            <p className="mt-3 text-xs text-[#4b5563]">
              Reward:{" "}
              <strong className="font-medium text-[#1f2937]">
                {member.settings.reward_label}
              </strong>{" "}
              · min bill{" "}
              <span className="tabular-nums">
                {formatInr(member.settings.min_bill_amount)}
              </span>{" "}
              · 1 visit per {member.settings.cooldown_hours}h
            </p>
          </div>

          {/* Client-Side Dynamic Opaque Member QR */}
          <div className="flex flex-col items-center rounded-xl border border-[#1f2937]/[0.08] bg-white p-4 text-center">
            {qrDataUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={qrDataUrl}
                alt={`CHAR Member QR ${member.member_code}`}
                className="h-44 w-44 rounded-lg"
              />
            ) : (
              <div className="flex h-44 w-44 items-center justify-center rounded-lg bg-gray-100 text-xs text-[#4b5563]">
                Generating Member QR
              </div>
            )}
            <p className="mt-2 font-mono text-sm font-semibold tracking-wider text-[#1f2937]">
              {member.member_code}
            </p>
            <p className="mt-1 max-w-xs text-xs leading-relaxed text-[#4b5563]">
              Show this Member QR at the CHAR counter when paying to add a visit
              or redeem a voucher.
            </p>
          </div>

          <div className="flex items-center justify-between pt-1 text-xs">
            <span className="inline-flex items-center gap-1.5 tabular-nums text-[#4b5563]">
              <UserCheck className="h-3.5 w-3.5 text-[#0f766e]" strokeWidth={1.5} />
              {member.total_visits} lifetime visits
            </span>
            <button
              type="button"
              onClick={handleSwitchNumber}
              className="char-line-handoff font-medium text-[#b93815]"
            >
              Switch number
            </button>
          </div>
        </div>
      </TiltCard>

      {/* Active Vouchers */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display flex items-center gap-2 text-lg font-medium text-[#1f2937]">
            <Ticket className="h-4 w-4 text-[#0f766e]" strokeWidth={1.5} />
            <span>Your vouchers</span>
          </h3>
          <span className="font-mono text-xs tabular-nums text-[#4b5563]">
            {activeVouchers.length} active
          </span>
        </div>

        {activeVouchers.length === 0 ? (
          <div className="rounded-2xl border border-[#99f6e4] bg-[#f0fdfa] p-4 text-xs leading-relaxed text-[#4b5563]">
            No active vouchers yet. Show your Member QR at checkout on your next{" "}
            {remaining} {remaining === 1 ? "visit" : "visits"} to earn{" "}
            <strong className="font-semibold text-[#0f766e]">
              {member.settings.reward_label}
            </strong>
            .
          </div>
        ) : (
          <div className="space-y-2.5">
            {activeVouchers.map((v) => (
              <TiltCard
                key={v.id}
                maxTilt={4}
                className="rounded-2xl border border-[#99f6e4] bg-[#f0fdfa] p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="inline-block rounded-md bg-[#0f766e] px-2 py-0.5 text-[11px] font-medium text-white">
                      Ready to redeem
                    </span>
                    <h4 className="mt-1.5 text-base font-semibold text-[#1f2937]">
                      {v.reward_label}
                    </h4>
                  </div>
                  <span className="rounded-lg border border-[#99f6e4] bg-white px-2.5 py-1 font-mono text-xs font-semibold text-[#0f766e]">
                    {v.voucher_code}
                  </span>
                </div>
                <p className="mt-2 text-xs text-[#4b5563]">
                  Valid until{" "}
                  <strong className="font-medium text-[#1f2937]">
                    {formatIstDate(v.expires_at)}
                  </strong>{" "}
                  · Present your Member QR to the cashier at checkout.
                </p>
              </TiltCard>
            ))}
          </div>
        )}

        {/* Animated Plus-to-Minus Past Vouchers Drawer */}
        {pastVouchers.length > 0 && (
          <div className="rounded-2xl border border-[#1f2937]/10 bg-white p-4 text-xs text-[#4b5563]">
            <button
              type="button"
              onClick={() => setPastVouchersOpen((v) => !v)}
              aria-expanded={pastVouchersOpen}
              className="flex w-full items-center justify-between font-medium text-[#1f2937]"
            >
              <span>Past vouchers ({pastVouchers.length})</span>
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#fff7ed] text-[#b93815]">
                <PlusMinusIcon open={pastVouchersOpen} className="h-3.5 w-3.5" />
              </span>
            </button>
            <div
              className="grid transition-[grid-template-rows,opacity] duration-300"
              style={{
                transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
                gridTemplateRows: pastVouchersOpen ? "1fr" : "0fr",
                opacity: pastVouchersOpen ? 1 : 0,
              }}
            >
              <div className="overflow-hidden">
                <div className="mt-3 space-y-2 border-t border-[#1f2937]/[0.08] pt-3">
                  {pastVouchers.map((v) => (
                    <div
                      key={v.id}
                      className="char-row-inset flex items-center justify-between rounded-xl px-2 py-2"
                    >
                      <div>
                        <p className="font-medium text-[#1f2937]">
                          {v.reward_label}
                        </p>
                        <p className="font-mono text-[11px] text-[#4b5563]">
                          {v.voucher_code}
                        </p>
                      </div>
                      <span className="rounded-md bg-gray-100 px-2 py-0.5 text-[11px] font-medium capitalize text-[#4b5563]">
                        {v.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      <p className="px-2 text-center text-xs text-[#4b5563]">
        Vouchers are earned exclusively from verified visits and bills at CHAR.
      </p>
    </div>
  );
}
