import Link from "next/link";
import { ArrowRight, Flame, QrCode, ShieldCheck, Smartphone, Waves } from "lucide-react";
import { CharLogo } from "@/components/CharLogo";

export default function HomePage() {
  return (
    <main className="min-h-screen bg-[#ffffff] text-[#1f2937]">
      <div className="mx-auto max-w-5xl px-6 py-14 sm:py-20">
        <div className="rounded-3xl border border-[#fed7aa] bg-[#fff7ed] p-8 sm:p-12 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.22em] text-[#b93815]">
            <Flame className="h-4 w-4" />
            <span>Chennai Beachfront Restaurant &amp; Food Truck</span>
          </div>

          <div className="mt-4 flex items-center gap-4">
            <CharLogo size="lg" />
            <div>
              <h1 className="font-display text-4xl sm:text-6xl font-semibold tracking-tight text-[#1f2937] leading-none">
                CHAR
              </h1>
              <p className="mt-1.5 text-base sm:text-xl font-medium text-[#b93815]">
                Good Food · Sea Views · Sunset Hues
              </p>
            </div>
          </div>
          <p className="mt-4 max-w-2xl text-sm sm:text-base leading-relaxed text-[#4b5563]">
            One permanent table QR connects guests at our Beach Cushions, Dining
            Tables, and Truck Counter to CHAR&apos;s live coastal grill menu, visit
            offers pass, and instant dining feedback—paired with our dedicated
            cashier counter PWA and owner operations hub.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/menu?table=BC-01"
              className="inline-flex items-center gap-2 rounded-full bg-[#b93815] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#9a2d10]"
            >
              <span>Open Guest Menu Hub (BC-01)</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/staff"
              className="inline-flex items-center gap-2 rounded-full border border-[#99f6e4] bg-[#f0fdfa] px-6 py-3 text-sm font-semibold text-[#0f766e] transition hover:bg-[#ccfbf1]"
            >
              <Smartphone className="h-4 w-4" />
              <span>Staff Counter App</span>
            </Link>
            <Link
              href="/admin"
              className="inline-flex items-center gap-2 rounded-full border border-[#fed7aa] bg-white px-6 py-3 text-sm font-semibold text-[#1f2937] transition hover:bg-[#fff7ed]"
            >
              <ShieldCheck className="h-4 w-4 text-[#b93815]" />
              <span>Owner Dashboard</span>
            </Link>
          </div>
        </div>

        <section className="mt-10 flex flex-col gap-5 sm:flex-row">
          <Link
            href="/menu?table=BC-01"
            className="char-ticket-card group flex-1 sm:hover:flex-[1.35] rounded-2xl border border-[#fed7aa] bg-white p-6 hover:border-[#b93815]/50 hover:bg-[#fff7ed] hover:shadow-md"
          >
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#fff7ed] text-[#b93815] border border-[#fed7aa] transition-transform duration-300 group-hover:scale-105">
              <Waves className="h-5 w-5" />
            </div>
            <h2 className="font-display mt-4 text-xl font-semibold text-[#1f2937]">
              Guest Mobile Hub
            </h2>
            <p className="mt-2 text-sm text-[#4b5563] leading-relaxed">
              Instant live menu with dietary tags &amp; Sold Out badges, mobile
              Offers pass with dynamic Member QR, and coastal review flow.
            </p>
            <div className="mt-4 flex flex-wrap gap-1.5 text-xs font-medium text-[#b93815]">
              <span className="rounded-full bg-[#fff7ed] px-2.5 py-1 border border-[#fed7aa]">
                BC-01
              </span>
              <span className="rounded-full bg-[#fff7ed] px-2.5 py-1 border border-[#fed7aa]">
                DT-04
              </span>
              <span className="rounded-full bg-[#fff7ed] px-2.5 py-1 border border-[#fed7aa]">
                TC-01
              </span>
            </div>
          </Link>

          <Link
            href="/staff"
            className="char-ticket-card group flex-1 sm:hover:flex-[1.35] rounded-2xl border border-[#99f6e4] bg-white p-6 hover:border-[#0f766e]/50 hover:bg-[#f0fdfa] hover:shadow-md"
          >
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#f0fdfa] text-[#0f766e] border border-[#99f6e4] transition-transform duration-300 group-hover:scale-105">
              <QrCode className="h-5 w-5" />
            </div>
            <h2 className="font-display mt-4 text-xl font-semibold text-[#1f2937]">
              Staff Counter PWA
            </h2>
            <p className="mt-2 text-sm text-[#4b5563] leading-relaxed">
              PIN-locked cashier web app with camera Member QR scanner, manual
              10-digit phone lookup, transactional +1 Visit, and Voucher Redeem.
            </p>
            <span className="char-line-handoff mt-4 text-xs font-semibold text-[#0f766e]">
              Installable via Add to Home Screen →
            </span>
          </Link>

          <Link
            href="/admin"
            className="char-ticket-card group flex-1 sm:hover:flex-[1.35] rounded-2xl border border-[#fed7aa] bg-white p-6 hover:border-[#b93815]/50 hover:bg-[#fff7ed] hover:shadow-md"
          >
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#fff7ed] text-[#b93815] border border-[#fed7aa] transition-transform duration-300 group-hover:scale-105">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <h2 className="font-display mt-4 text-xl font-semibold text-[#1f2937]">
              Owner Dashboard
            </h2>
            <p className="mt-2 text-sm text-[#4b5563] leading-relaxed">
              Menu CMS with Cloudflare Cache Purge, printable QR stickers, Offers
              rules, AI Google Review replies, Private Feedback, and IST
              Analytics.
            </p>
            <span className="char-line-handoff mt-4 text-xs font-semibold text-[#b93815]">
              Role-gated Owner Console →
            </span>
          </Link>
        </section>
      </div>
    </main>
  );
}
