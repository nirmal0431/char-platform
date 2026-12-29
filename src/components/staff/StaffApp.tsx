"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Clock,
  KeyRound,
  LogOut,
  PlusCircle,
  QrCode,
  Search,
  Ticket,
} from "lucide-react";
import { CharLogo } from "@/components/CharLogo";
import { TiltCard } from "@/components/ui/MicroInteractions";
import { formatInr, formatIstDate, formatIstDateTime } from "@/lib/time";
import type { AuthSession, MemberCardDTO } from "@/lib/types";
import { QrScannerModal } from "./QrScannerModal";

export function StaffApp() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  // Login state
  const [pin, setPin] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  // Counter workflow state
  const [lookupInput, setLookupInput] = useState("");
  const [scannerOpen, setScannerOpen] = useState(false);
  const [member, setMember] = useState<MemberCardDTO | null>(null);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // +1 Visit inputs
  const [billNo, setBillNo] = useState("");
  const [billAmount, setBillAmount] = useState("");
  const [actionBusy, setActionBusy] = useState(false);

  useEffect(() => {
    fetch("/api/auth/me", { cache: "no-store" })
      .then((r) => r.json())
      .then((data: { authenticated?: boolean; user?: AuthSession | null }) => {
        if (
          data.authenticated &&
          data.user &&
          (data.user.role === "staff" || data.user.role === "admin")
        ) {
          setSession(data.user);
        }
      })
      .finally(() => setAuthLoading(false));
  }, []);

  async function handlePinLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoginError(null);
    setSigningIn(true);
    try {
      const res = await fetch("/api/staff/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin: pin.trim() }),
      });
      const data = (await res.json()) as { user?: AuthSession; error?: string };
      if (!res.ok || !data.user) {
        setLoginError(data.error || "Invalid staff PIN.");
        return;
      }
      setSession(data.user);
      setPin("");
    } catch {
      setLoginError("Could not reach server.");
    } finally {
      setSigningIn(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setSession(null);
    setMember(null);
    setStatusMessage(null);
  }

  const runLookup = useCallback(async (queryText: string) => {
    const clean = queryText.trim();
    if (!clean) return;
    setLookupLoading(true);
    setStatusMessage(null);
    try {
      const res = await fetch(
        `/api/staff/lookup?q=${encodeURIComponent(clean)}`,
        { cache: "no-store" }
      );
      const data = (await res.json()) as {
        member?: MemberCardDTO;
        error?: string;
      };
      if (!res.ok || !data.member) {
        setMember(null);
        setStatusMessage({
          type: "error",
          text: data.error || "Member not found.",
        });
        return;
      }
      setMember(data.member);
      setLookupInput(clean);
    } catch {
      setStatusMessage({ type: "error", text: "Lookup failed. Try again." });
    } finally {
      setLookupLoading(false);
    }
  }, []);

  async function handleAddVisit(e: React.FormEvent) {
    e.preventDefault();
    if (!member) return;
    setActionBusy(true);
    setStatusMessage(null);
    try {
      const res = await fetch("/api/staff/visit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          member_id: member.id,
          bill_no: billNo.trim() || undefined,
          bill_amount: billAmount.trim() ? Number(billAmount) : undefined,
        }),
      });
      const data = (await res.json()) as {
        member?: MemberCardDTO;
        voucher_unlocked?: boolean;
        issued_voucher?: { reward_label: string; voucher_code: string };
        error?: string;
      };
      if (!res.ok || !data.member) {
        setStatusMessage({
          type: "error",
          text: data.error || "Could not add visit.",
        });
        return;
      }
      setMember(data.member);
      setBillNo("");
      setBillAmount("");
      setStatusMessage({
        type: "success",
        text: data.voucher_unlocked
          ? `Visit added — voucher issued: ${data.issued_voucher?.reward_label} (${data.issued_voucher?.voucher_code})`
          : `+1 Visit recorded (${data.member.current_visits} of ${data.member.settings.visits_required} visits)`,
      });
    } catch {
      setStatusMessage({ type: "error", text: "Network error adding visit." });
    } finally {
      setActionBusy(false);
    }
  }

  async function handleRedeemVoucher(voucherId: string) {
    setActionBusy(true);
    setStatusMessage(null);
    try {
      const res = await fetch(`/api/staff/vouchers/${voucherId}/redeem`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bill_no: billNo.trim() || undefined }),
      });
      const data = (await res.json()) as {
        member?: MemberCardDTO;
        reward_label?: string;
        voucher_code?: string;
        error?: string;
      };
      if (!res.ok || !data.member) {
        setStatusMessage({
          type: "error",
          text: data.error || "Could not redeem voucher.",
        });
        return;
      }
      setMember(data.member);
      setBillNo("");
      setStatusMessage({
        type: "success",
        text: `Redeemed ${data.reward_label} (${data.voucher_code})`,
      });
    } catch {
      setStatusMessage({
        type: "error",
        text: "Network error redeeming voucher.",
      });
    } finally {
      setActionBusy(false);
    }
  }

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f8f6f2] text-sm text-[#4b5563]">
        Loading staff counter
      </div>
    );
  }

  // Protected PIN Login Gate
  if (!session) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f8f6f2] px-4 py-10">
        <div className="w-full max-w-sm rounded-2xl border border-[#1f2937]/10 bg-white p-7 shadow-[0_8px_24px_rgba(31,41,55,0.06)]">
          <div className="flex flex-col items-center text-center">
            <CharLogo size="lg" />
            <h1 className="font-display mt-4 text-2xl font-medium text-[#1f2937]">
              CHAR staff counter
            </h1>
            <p className="mt-1 flex items-center gap-1.5 text-xs text-[#4b5563]">
              <KeyRound
                className="h-3.5 w-3.5 text-[#b93815]"
                strokeWidth={1.5}
              />
              <span>Visits &amp; voucher redemption</span>
            </p>
          </div>

          <form onSubmit={handlePinLogin} className="mt-6 space-y-4">
            {loginError && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700"
              >
                {loginError}
              </div>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="staff-pin-input"
                className="block text-xs font-medium text-[#1f2937]"
              >
                Counter staff PIN
              </label>
              <input
                id="staff-pin-input"
                type="password"
                inputMode="numeric"
                autoComplete="one-time-code"
                required
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="4–8 digit PIN"
                className="h-12 w-full rounded-xl border border-[#1f2937]/15 bg-[#fafafa] px-4 text-center font-mono text-xl tracking-[0.4em] text-[#1f2937] focus:border-[#b93815] focus:bg-white focus:outline-none"
              />
            </div>

            <button
              id="staff-login-btn"
              type="submit"
              disabled={signingIn}
              className="h-11 w-full rounded-xl bg-[#b93815] text-sm font-medium text-white transition-colors hover:bg-[#9a2d10] disabled:opacity-60"
            >
              {signingIn ? "Unlocking..." : "Unlock counter"}
            </button>
          </form>

          <p className="mt-5 text-center text-xs text-[#4b5563]">
            Demo shift PIN:{" "}
            <span className="font-mono font-medium text-[#1f2937]">2468</span>
          </p>
        </div>
      </main>
    );
  }

  const activeVouchers = (member?.vouchers || []).filter(
    (v) => v.status === "active"
  );

  return (
    <div className="min-h-screen bg-[#f8f6f2] pb-12">
      <header className="sticky top-0 z-30 border-b border-[#1f2937]/[0.08] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-lg items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2.5">
            <CharLogo size="sm" />
            <div>
              <h1 className="font-display text-lg font-semibold leading-none text-[#1f2937]">
                CHAR Staff
              </h1>
              <p className="mt-1 text-xs text-[#4b5563]">{session.name}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#1f2937]/12 bg-white px-3 text-xs font-medium text-[#1f2937] transition-colors hover:bg-[#fff7ed]"
          >
            <LogOut className="h-3.5 w-3.5 text-[#4b5563]" strokeWidth={1.5} />
            <span>Lock</span>
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-lg space-y-4 px-4 pt-5">
        {/* Primary Camera QR Scan + Manual Phone Lookup */}
        <section className="space-y-3 rounded-2xl border border-[#1f2937]/10 bg-white p-4 shadow-[0_1px_2px_rgba(31,41,55,0.04)]">
          <button
            id="staff-open-scanner-btn"
            type="button"
            onClick={() => setScannerOpen(true)}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#b93815] px-4 text-sm font-medium text-white transition-colors hover:bg-[#9a2d10]"
          >
            <QrCode className="h-4 w-4" strokeWidth={1.5} />
            <span>Scan guest Member QR</span>
          </button>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runLookup(lookupInput);
            }}
            className="flex gap-2"
          >
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4b5563]"
                strokeWidth={1.5}
              />
              <input
                id="staff-lookup-input"
                type="text"
                value={lookupInput}
                onChange={(e) => setLookupInput(e.target.value)}
                placeholder="10-digit phone or CHAR-XXXX"
                className="h-10 w-full rounded-xl border border-[#1f2937]/15 pl-9 pr-3 text-sm text-[#1f2937] focus:border-[#0f766e] focus:outline-none"
              />
            </div>
            <button
              id="staff-lookup-btn"
              type="submit"
              disabled={lookupLoading}
              className="h-10 rounded-xl bg-[#0f766e] px-4 text-sm font-medium text-white transition-colors hover:bg-[#0d5e58] disabled:opacity-60"
            >
              {lookupLoading ? "..." : "Find"}
            </button>
          </form>
        </section>

        {statusMessage && (
          <div
            role="alert"
            className={`rounded-xl border px-4 py-3 text-xs font-medium ${
              statusMessage.type === "success"
                ? "border-[#99f6e4] bg-[#f0fdfa] text-[#0f766e]"
                : "border-red-200 bg-red-50 text-red-700"
            }`}
          >
            {statusMessage.text}
          </div>
        )}

        {/* Member Card + Actions */}
        {member && (
          <section className="space-y-4">
            <TiltCard
              maxTilt={3.5}
              className="space-y-4 rounded-2xl border border-[#1f2937]/10 bg-white p-5 shadow-[0_2px_8px_rgba(31,41,55,0.04)]"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-mono text-xs font-medium text-[#b93815]">
                    {member.member_code}
                  </span>
                  <h2 className="font-display text-xl font-medium text-[#1f2937]">
                    {member.name || "CHAR guest"}
                  </h2>
                  <p className="text-xs tabular-nums text-[#4b5563]">
                    {member.masked_phone}
                  </p>
                </div>
                <div className="rounded-xl border border-[#1f2937]/10 bg-[#fff7ed] px-3 py-2 text-right">
                  <p className="text-lg font-semibold tabular-nums text-[#b93815]">
                    {member.current_visits} / {member.settings.visits_required}
                  </p>
                  <p className="text-[11px] font-medium text-[#4b5563]">
                    Visits
                  </p>
                </div>
              </div>

              {/* Animated Visit Progress Strip */}
              <div className="h-2 w-full overflow-hidden rounded-full bg-[#fed7aa]/60">
                <div
                  className="char-progress-fill h-full rounded-full bg-[#b93815]"
                  style={{
                    width: `${Math.min(
                      100,
                      Math.round(
                        (member.current_visits /
                          Math.max(member.settings.visits_required, 1)) *
                          100
                      )
                    )}%`,
                  }}
                />
              </div>

              {/* Cooldown & Last Visit Status */}
              <div
                className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs ${
                  member.cooldown?.eligible
                    ? "border-[#99f6e4] bg-[#f0fdfa] text-[#0f766e]"
                    : "border-amber-200 bg-amber-50 text-amber-900"
                }`}
              >
                {member.cooldown?.eligible ? (
                  <>
                    <CheckCircle2
                      className="h-4 w-4 shrink-0"
                      strokeWidth={1.5}
                    />
                    <span>
                      Eligible now · Last visit{" "}
                      {formatIstDateTime(member.last_visit_at)}
                    </span>
                  </>
                ) : (
                  <>
                    <Clock className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                    <span>
                      Cooldown active ({member.cooldown?.remaining_minutes} min
                      left) · Eligible{" "}
                      {formatIstDateTime(member.cooldown?.next_eligible_at)}
                    </span>
                  </>
                )}
              </div>

              {/* +1 Visit Form */}
              <form
                onSubmit={handleAddVisit}
                className="space-y-3 border-t border-[#1f2937]/[0.08] pt-4"
              >
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="staff-bill-amount"
                      className="block text-xs font-medium text-[#4b5563]"
                    >
                      Bill amount · min{" "}
                      {formatInr(member.settings.min_bill_amount)}
                    </label>
                    <input
                      id="staff-bill-amount"
                      type="number"
                      min={0}
                      step="1"
                      required={member.settings.min_bill_amount > 0}
                      value={billAmount}
                      onChange={(e) => setBillAmount(e.target.value)}
                      placeholder={String(member.settings.min_bill_amount)}
                      className="mt-1 h-10 w-full rounded-xl border border-[#1f2937]/15 px-3 text-sm tabular-nums text-[#1f2937] focus:border-[#b93815] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="staff-bill-no"
                      className="block text-xs font-medium text-[#4b5563]"
                    >
                      Receipt # (optional)
                    </label>
                    <input
                      id="staff-bill-no"
                      type="text"
                      value={billNo}
                      onChange={(e) => setBillNo(e.target.value)}
                      placeholder="CHR-1204"
                      className="mt-1 h-10 w-full rounded-xl border border-[#1f2937]/15 px-3 text-sm text-[#1f2937] focus:border-[#b93815] focus:outline-none"
                    />
                  </div>
                </div>

                <button
                  id="staff-add-visit-btn"
                  type="submit"
                  disabled={actionBusy || !member.cooldown?.eligible}
                  className="char-dial-step flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#b93815] text-sm font-medium text-white hover:bg-[#9a2d10] disabled:opacity-50"
                >
                  <PlusCircle className="h-4 w-4" strokeWidth={1.5} />
                  <span>
                    {actionBusy
                      ? "Saving..."
                      : member.current_visits + 1 >=
                          member.settings.visits_required
                        ? "+1 Visit — unlocks voucher"
                        : "+1 Visit"}
                  </span>
                </button>
              </form>
            </TiltCard>

            {/* Active Vouchers Redemption */}
            <div className="space-y-3 rounded-2xl border border-[#99f6e4] bg-[#f0fdfa] p-5">
              <div className="flex items-center justify-between">
                <h3 className="font-display flex items-center gap-2 text-base font-medium text-[#1f2937]">
                  <Ticket
                    className="h-4 w-4 text-[#0f766e]"
                    strokeWidth={1.5}
                  />
                  <span>Active vouchers</span>
                </h3>
                <span className="font-mono text-xs tabular-nums text-[#0f766e]">
                  {activeVouchers.length} ready
                </span>
              </div>

              {activeVouchers.length === 0 ? (
                <p className="text-xs text-[#4b5563]">
                  No active vouchers to redeem for this guest right now.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {activeVouchers.map((v) => (
                    <div
                      key={v.id}
                      className="char-row-inset flex items-center justify-between gap-3 rounded-xl border border-[#99f6e4] bg-white p-3.5"
                    >
                      <div>
                        <p className="text-sm font-semibold text-[#1f2937]">
                          {v.reward_label}
                        </p>
                        <p className="mt-0.5 font-mono text-xs text-[#0f766e]">
                          {v.voucher_code} · Exp {formatIstDate(v.expires_at)}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => void handleRedeemVoucher(v.id)}
                        className="h-9 shrink-0 rounded-lg bg-[#0f766e] px-3.5 text-xs font-medium text-white transition-colors hover:bg-[#0d5e58] disabled:opacity-50"
                      >
                        Redeem
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}
      </main>

      <QrScannerModal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onScan={(decoded) => void runLookup(decoded)}
      />
    </div>
  );
}
