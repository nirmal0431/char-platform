"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  BarChart3,
  ExternalLink,
  Gift,
  LogOut,
  MessageCircle,
  MessageSquareWarning,
  QrCode,
  ShieldCheck,
  Star,
  UtensilsCrossed,
} from "lucide-react";
import { CharLogo } from "@/components/CharLogo";
import { ShorteningBurgerButton } from "@/components/ui/MicroInteractions";
import type { AuthSession } from "@/lib/types";
import { AnalyticsDashboard } from "./AnalyticsDashboard";
import { AudienceManager } from "./AudienceManager";
import { FeedbackInbox } from "./FeedbackInbox";
import { LoyaltyManager } from "./LoyaltyManager";
import { MenuManager } from "./MenuManager";
import { QrManager } from "./QrManager";
import { ReviewsInbox } from "./ReviewsInbox";

type AdminSection =
  | "analytics"
  | "menu"
  | "qr"
  | "loyalty"
  | "reviews"
  | "feedback"
  | "audience";

const NAV_ITEMS: Array<{
  id: AdminSection;
  label: string;
  icon: typeof BarChart3;
}> = [
  { id: "analytics", label: "Analytics", icon: BarChart3 },
  { id: "menu", label: "Menu CMS", icon: UtensilsCrossed },
  { id: "qr", label: "QR zones & tables", icon: QrCode },
  { id: "loyalty", label: "Offers & rules", icon: Gift },
  { id: "reviews", label: "Google reviews", icon: Star },
  { id: "feedback", label: "Private feedback", icon: MessageSquareWarning },
  { id: "audience", label: "WhatsApp audience", icon: MessageCircle },
];

export function AdminApp() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [section, setSection] = useState<AdminSection>("analytics");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Admin Login Form
  const [email, setEmail] = useState("owner@charchennai.in");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  useEffect(() => {
    fetch("/api/auth/me", { cache: "no-store" })
      .then((r) => r.json())
      .then((data: { authenticated?: boolean; user?: AuthSession | null }) => {
        if (data.authenticated && data.user?.role === "admin") {
          setSession(data.user);
        }
      })
      .finally(() => setAuthLoading(false));
  }, []);

  async function handleAdminLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoginError(null);
    setSigningIn(true);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = (await res.json()) as { user?: AuthSession; error?: string };
      if (!res.ok || !data.user) {
        setLoginError(data.error || "Invalid owner credentials.");
        return;
      }
      setSession(data.user);
      setPassword("");
    } catch {
      setLoginError("Could not reach server.");
    } finally {
      setSigningIn(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setSession(null);
  }

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#fafafa] text-sm text-[#4b5563]">
        Loading owner console
      </div>
    );
  }

  if (!session) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f8f6f2] px-4 py-12">
        <div className="w-full max-w-md rounded-2xl border border-[#1f2937]/10 bg-white p-8 shadow-[0_8px_24px_rgba(31,41,55,0.06)]">
          <div className="flex flex-col items-center text-center">
            <CharLogo size="lg" />
            <h1 className="font-display mt-4 text-2xl font-medium text-[#1f2937]">
              CHAR owner console
            </h1>
            <p className="mt-1 flex items-center gap-1.5 text-xs text-[#4b5563]">
              <ShieldCheck
                className="h-3.5 w-3.5 text-[#b93815]"
                strokeWidth={1.5}
              />
              <span>Admin sign-in required</span>
            </p>
          </div>

          <form onSubmit={handleAdminLogin} className="mt-6 space-y-4">
            {loginError && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
              >
                {loginError}
              </div>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="admin-email"
                className="block text-xs font-medium text-[#1f2937]"
              >
                Owner email
              </label>
              <input
                id="admin-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-10 w-full rounded-xl border border-[#1f2937]/15 px-3.5 text-sm text-[#1f2937] focus:border-[#b93815] focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="admin-password"
                className="block text-xs font-medium text-[#1f2937]"
              >
                Password
              </label>
              <input
                id="admin-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="h-10 w-full rounded-xl border border-[#1f2937]/15 px-3.5 text-sm text-[#1f2937] focus:border-[#b93815] focus:outline-none"
              />
            </div>

            <button
              id="admin-login-btn"
              type="submit"
              disabled={signingIn}
              className="h-11 w-full rounded-xl bg-[#b93815] text-sm font-medium text-white transition-colors hover:bg-[#9a2d10] disabled:opacity-60"
            >
              {signingIn ? "Signing in..." : "Sign in"}
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-[#4b5563]">
            Demo login:{" "}
            <span className="font-mono text-[#1f2937]">owner@charchennai.in</span>{" "}
            / <span className="font-mono text-[#1f2937]">CharOwner2026!</span>
          </p>
        </div>
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-[#fafafa] lg:grid lg:grid-cols-[256px_1fr]">
      {/* Quiet Neutral Owner Sidebar on 4px Grid */}
      <aside className="border-b border-[#1f2937]/[0.08] bg-[#ffffff] p-4 lg:border-b-0 lg:border-r lg:p-5">
        <div className="flex items-center justify-between lg:block">
          <div className="flex items-center gap-3">
            <CharLogo size="sm" />
            <div>
              <h1 className="font-display text-lg font-semibold leading-none text-[#1f2937]">
                CHAR
              </h1>
              <p className="mt-1 text-xs text-[#4b5563]">Owner console</p>
            </div>
          </div>
          <div className="flex items-center gap-2 lg:hidden">
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#1f2937]/12 bg-white px-3 text-xs font-medium text-[#1f2937]"
            >
              <LogOut
                className="h-3.5 w-3.5 text-[#4b5563]"
                strokeWidth={1.5}
              />
              Sign out
            </button>
            <ShorteningBurgerButton
              open={mobileNavOpen}
              onClick={() => setMobileNavOpen((v) => !v)}
              label="Toggle owner navigation"
            />
          </div>
        </div>

        <nav
          className={`mt-6 flex-col gap-1 ${
            mobileNavOpen ? "flex" : "hidden lg:flex"
          }`}
        >
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = section === id;
            return (
              <button
                key={id}
                id={`admin-nav-${id}`}
                type="button"
                onClick={() => {
                  setSection(id);
                  setMobileNavOpen(false);
                }}
                className={`flex h-9 shrink-0 items-center gap-2.5 rounded-lg px-3 text-left text-sm font-medium transition-colors ${
                  active
                    ? "bg-[#fff7ed] text-[#b93815] ring-1 ring-inset ring-[#fed7aa]"
                    : "char-row-inset text-[#4b5563] hover:bg-[#f8f6f2] hover:text-[#1f2937]"
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    active ? "text-[#b93815]" : "text-[#4b5563]"
                  }`}
                  strokeWidth={1.5}
                />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        <div className="mt-6 hidden space-y-1.5 border-t border-[#1f2937]/[0.08] pt-5 lg:block">
          <Link
            href="/menu?table=BC-01"
            target="_blank"
            className="flex h-9 items-center justify-between rounded-lg px-3 text-xs font-medium text-[#4b5563] transition-colors hover:bg-[#f8f6f2] hover:text-[#1f2937]"
          >
            <span>Preview live menu</span>
            <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.5} />
          </Link>
          <Link
            href="/staff"
            target="_blank"
            className="flex h-9 items-center justify-between rounded-lg px-3 text-xs font-medium text-[#4b5563] transition-colors hover:bg-[#f0fdfa] hover:text-[#0f766e]"
          >
            <span>Open staff counter</span>
            <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.5} />
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="mt-2 flex h-9 w-full items-center gap-2 rounded-lg border border-[#1f2937]/10 bg-[#fafafa] px-3 text-xs font-medium text-[#4b5563] transition-colors hover:bg-white hover:text-[#1f2937]"
          >
            <LogOut className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span className="truncate">Sign out ({session.email})</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="p-5 sm:p-8">
        <div className="mx-auto max-w-6xl">
          {section === "analytics" && <AnalyticsDashboard />}
          {section === "menu" && <MenuManager />}
          {section === "qr" && <QrManager />}
          {section === "loyalty" && <LoyaltyManager />}
          {section === "reviews" && <ReviewsInbox />}
          {section === "feedback" && <FeedbackInbox />}
          {section === "audience" && <AudienceManager />}
        </div>
      </main>
    </div>
  );
}
