import Link from "next/link";
import { ArrowRight, QrCode, ShieldCheck, Smartphone, Waves } from "lucide-react";
import { CharLogo } from "@/components/CharLogo";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-[#ffffff] text-[#1f2937]">
      {/* Quiet Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#1f2937]/[0.08] bg-[#ffffff]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <Link href="/" className="flex items-center gap-3">
            <CharLogo size="sm" />
            <span className="font-display text-lg font-semibold tracking-tight text-[#1f2937]">
              CHAR
            </span>
          </Link>

          <nav className="flex items-center gap-6 text-sm">
            <Link
              href="/menu?table=BC-01"
              className="char-line-handoff hidden text-[#4b5563] transition-colors hover:text-[#1f2937] sm:inline-flex"
            >
              Live menu
            </Link>
            <Link
              href="/staff"
              className="char-line-handoff text-[#4b5563] transition-colors hover:text-[#1f2937]"
            >
              Staff counter
            </Link>
            <Link
              href="/admin"
              className="rounded-lg border border-[#1f2937]/12 bg-[#fff7ed] px-3.5 py-2 text-sm font-medium text-[#1f2937] transition-colors hover:border-[#b93815]/40 hover:bg-[#ffedd5]"
            >
              Owner console
            </Link>
          </nav>
        </div>
      </header>

      {/* Editorial Full-Bleed Beachfront Scene Hero */}
      <section className="relative overflow-hidden border-b border-[#1f2937]/[0.08] bg-[#fff7ed]">
        <div className="absolute inset-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/char-hero.webp"
            alt="CHAR Chennai beachfront dining cushions, timber tables, warm lanterns, and food truck at sunset"
            className="h-full w-full object-cover object-[72%_center] sm:object-center"
          />
          {/* Calm sand-toned scrim on the left half so headline sits over quiet space */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#fff7ed]/95 via-[#fff7ed]/80 to-[#fff7ed]/15 sm:via-[#fff7ed]/68 sm:to-transparent"
          />
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#ffffff] to-transparent"
          />
        </div>

        <div className="relative mx-auto flex min-h-[540px] max-w-6xl flex-col justify-center px-6 py-20 sm:min-h-[600px] sm:py-24">
          <div className="max-w-lg">
            <div className="inline-flex items-center gap-2 text-xs font-medium text-[#b93815]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#b93815]" />
              <span>Chennai beachfront grill &amp; food truck</span>
            </div>

            <h1 className="font-display mt-4 text-4xl font-medium leading-[1.06] tracking-[-0.025em] text-[#1f2937] sm:text-6xl">
              Good food, sea views, sunset hues
            </h1>

            <p className="mt-5 max-w-md text-base leading-relaxed text-[#4b5563]">
              One permanent table QR connects Beach Cushions, Dining Tables, and
              the Truck Counter to CHAR&apos;s live charcoal grill menu, visit
              offers pass, and post-meal feedback.
            </p>

            {/* One primary action + one quiet secondary action */}
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                href="/menu?table=BC-01"
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#b93815] px-5 text-sm font-medium text-white shadow-xs transition-colors hover:bg-[#9a2d10]"
              >
                <span>Open live menu</span>
                <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
              </Link>
              <Link
                href="/staff"
                className="inline-flex h-11 items-center gap-2 rounded-xl border border-[#1f2937]/15 bg-white/90 px-5 text-sm font-medium text-[#1f2937] backdrop-blur-xs transition-colors hover:bg-white"
              >
                <Smartphone className="h-4 w-4 text-[#0f766e]" strokeWidth={1.5} />
                <span>Staff counter</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Asymmetric Role Directory — Quiet Chrome & Hairline Craft */}
      <main className="mx-auto max-w-6xl px-6 py-14 sm:py-16">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <h2 className="font-display text-2xl font-medium tracking-[-0.015em] text-[#1f2937] sm:text-3xl">
              Three workspaces, one live menu
            </h2>
            <p className="mt-1.5 text-sm text-[#4b5563]">
              Built for Chennai sunset rush with edge-cached menus and
              transactional counter check-ins
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs text-[#4b5563]">
            <span>Preview a table:</span>
            {(["BC-01", "DT-04", "TC-01"] as const).map((code) => (
              <Link
                key={code}
                href={`/menu?table=${code}`}
                className="rounded-md border border-[#1f2937]/10 bg-[#fff7ed] px-2 py-1 font-mono text-[11px] font-medium text-[#b93815] transition-colors hover:border-[#b93815]/40"
              >
                {code}
              </Link>
            ))}
          </div>
        </div>

        <section className="mt-8 flex flex-col gap-5 lg:flex-row">
          <Link
            href="/menu?table=BC-01"
            className="char-ticket-card group flex flex-1 flex-col justify-between rounded-2xl border border-[#1f2937]/10 bg-[#ffffff] p-6 hover:border-[#b93815]/35 hover:bg-[#fff7ed]/60 lg:hover:flex-[1.25]"
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#1f2937]/10 bg-[#fff7ed] text-[#b93815]">
                  <Waves className="h-4 w-4" strokeWidth={1.5} />
                </span>
                <span className="font-mono text-xs text-[#4b5563]">/menu</span>
              </div>
              <h3 className="font-display mt-5 text-xl font-medium text-[#1f2937]">
                Guest mobile hub
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#4b5563]">
                Loads immediately on scan with zero popups. Filter grills and
                seafood, check live availability, open a phone-based Offers pass
                with a dynamic Member QR, and share post-meal feedback.
              </p>
            </div>
            <span className="char-line-handoff mt-6 text-xs font-medium text-[#b93815]">
              Preview Beach Cushion 1 →
            </span>
          </Link>

          <Link
            href="/staff"
            className="char-ticket-card group flex flex-1 flex-col justify-between rounded-2xl border border-[#1f2937]/10 bg-[#ffffff] p-6 hover:border-[#0f766e]/35 hover:bg-[#f0fdfa]/70 lg:hover:flex-[1.25]"
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#1f2937]/10 bg-[#f0fdfa] text-[#0f766e]">
                  <QrCode className="h-4 w-4" strokeWidth={1.5} />
                </span>
                <span className="font-mono text-xs text-[#4b5563]">/staff</span>
              </div>
              <h3 className="font-display mt-5 text-xl font-medium text-[#1f2937]">
                Staff counter PWA
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#4b5563]">
                Installable PIN-locked counter app with camera QR scanning and
                10-digit phone lookup. Strictly scoped to crediting visits with
                cooldown checks and single-use voucher redemption.
              </p>
            </div>
            <span className="char-line-handoff mt-6 text-xs font-medium text-[#0f766e]">
              Open counter scanner →
            </span>
          </Link>

          <Link
            href="/admin"
            className="char-ticket-card group flex flex-1 flex-col justify-between rounded-2xl border border-[#1f2937]/10 bg-[#ffffff] p-6 hover:border-[#b93815]/35 hover:bg-[#fff7ed]/60 lg:hover:flex-[1.25]"
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#1f2937]/10 bg-[#fff7ed] text-[#b93815]">
                  <ShieldCheck className="h-4 w-4" strokeWidth={1.5} />
                </span>
                <span className="font-mono text-xs text-[#4b5563]">/admin</span>
              </div>
              <h3 className="font-display mt-5 text-xl font-medium text-[#1f2937]">
                Owner dashboard
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#4b5563]">
                Live menu CMS with WebP uploads and Cloudflare cache purge,
                print-ready QR stickers, loyalty rules, coastal AI Google review
                replies, private feedback, and IST analytics.
              </p>
            </div>
            <span className="char-line-handoff mt-6 text-xs font-medium text-[#b93815]">
              Open owner console →
            </span>
          </Link>
        </section>
      </main>
    </div>
  );
}
