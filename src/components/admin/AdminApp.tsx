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
  { id: "qr", label: "QR Zones & Tables", icon: QrCode },
  { id: "loyalty", label: "Offers & Rules", icon: Gift },
  { id: "reviews", label: "Google Reviews AI", icon: Star },
  { id: "feedback", label: "Private Feedback", icon: MessageSquareWarning },
  { id: "audience", label: "WhatsApp Audience", icon: MessageCircle },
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
      <div className="flex min-h-screen items-center justify-center bg-[#fff7ed] text-sm font-medium text-[#4b5563]">
        Loading CHAR Owner Dashboard...
      </div>
    );
  }

  if (!session) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#fff7ed] px-4 py-12">
        <div className="w-full max-w-md rounded-3xl border border-[#fed7aa] bg-white p-8 shadow-sm">
          <div className="flex flex-col items-center text-center">
            <CharLogo size="lg" />
            <h1 className="font-display mt-3 text-2xl font-bold text-[#1f2937]">
              CHAR Owner Dashboard
            </h1>
            <p className="mt-1 flex items-center gap-1 text-xs text-[#4b5563]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#b93815]" />
              <span>Admin authentication required (role = admin)</span>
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

            <div>
              <label
                htmlFor="admin-email"
                className="block text-xs font-semibold text-[#1f2937]"
              >
                Owner Email
              </label>
              <input
                id="admin-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm text-[#1f2937] focus:border-[#b93815] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="block text-xs font-semibold text-[#1f2937]"
              >
                Password
              </label>
              <input
                id="admin-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="mt-1 w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm text-[#1f2937] focus:border-[#b93815] focus:outline-none"
              />
            </div>

            <button
              id="admin-login-btn"
              type="submit"
              disabled={signingIn}
              className="w-full rounded-2xl bg-[#b93815] py-3 text-sm font-semibold text-white transition hover:bg-[#9a2d10] disabled:opacity-60"
            >
              {signingIn ? "Signing in..." : "Sign In to Owner Console"}
            </button>
          </form>

          <p className="mt-5 text-center text-[11px] text-[#4b5563]">
            Local demo credentials: <span className="font-mono">owner@charchennai.in</span>{" "}
            / <span className="font-mono">CharOwner2026!</span>
          </p>
        </div>
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-[#ffffff] lg:grid lg:grid-cols-[260px_1fr]">
      {/* Coastal Owner Sidebar */}
      <aside className="border-b border-[#fed7aa] bg-[#fff7ed] p-5 lg:border-b-0 lg:border-r">
        <div className="flex items-center justify-between lg:block">
          <div className="flex items-center gap-3">
            <CharLogo size="sm" />
            <div>
              <h1 className="font-display text-2xl font-bold leading-none text-[#b93815]">
                CHAR
              </h1>
              <p className="mt-0.5 text-[11px] font-medium text-[#4b5563]">
                Owner Console · Chennai Beachfront
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 lg:hidden">
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1 rounded-xl border border-[#fed7aa] bg-white px-2.5 py-2 text-xs font-semibold text-[#1f2937]"
            >
              <LogOut className="h-3.5 w-3.5 text-[#b93815]" />
              Sign Out
            </button>
            <ShorteningBurgerButton
              open={mobileNavOpen}
              onClick={() => setMobileNavOpen((v) => !v)}
              label="Toggle owner navigation"
            />
          </div>
        </div>

        <nav
          className={`mt-5 flex-col gap-1.5 ${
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
                className={`flex shrink-0 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-xs font-semibold transition-all duration-200 ${
                  active
                    ? "bg-[#b93815] text-white shadow-xs"
                    : "char-row-inset text-[#1f2937] hover:bg-white"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        <div className="mt-8 hidden space-y-2 border-t border-[#fed7aa] pt-5 lg:block">
          <Link
            href="/menu?table=BC-01"
            target="_blank"
            className="flex items-center justify-between rounded-xl border border-[#fed7aa] bg-white px-3 py-2 text-xs font-semibold text-[#1f2937] hover:bg-[#ffedd5]"
          >
            <span>Preview Live Menu</span>
            <ExternalLink className="h-3.5 w-3.5 text-[#b93815]" />
          </Link>
          <Link
            href="/staff"
            target="_blank"
            className="flex items-center justify-between rounded-xl border border-[#99f6e4] bg-[#f0fdfa] px-3 py-2 text-xs font-semibold text-[#0f766e] hover:bg-[#ccfbf1]"
          >
            <span>Open Staff Counter</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-[#4b5563] hover:text-[#1f2937]"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out ({session.email})</span>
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
