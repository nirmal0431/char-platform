import Link from "next/link";
import { ArrowRight, ArrowUpRight, Smartphone } from "lucide-react";
import { CharLogo } from "@/components/CharLogo";

const FEATURED_PLATES = [
  {
    name: "Chennai Masala Tiger Prawns",
    note: "Coconut husk embers, curry leaf butter, charred lime",
    price: "₹540",
    image: "/images/menu/grilled-prawns.webp",
  },
  {
    name: "Whole Flame-Charred Red Snapper",
    note: "Line-caught ECR snapper on banana leaf with pickled shallots",
    price: "₹680",
    image: "/images/menu/grilled-fish.webp",
  },
  {
    name: "Sunset Passionfruit & Hibiscus",
    note: "Burnt-orange signature pour with fresh mint and sea-salt rim",
    price: "₹220",
    image: "/images/menu/sunset-mocktail.webp",
  },
];

const SEATING_ZONES = [
  { zone: "Beach Cushions", codes: ["BC-01", "BC-02", "BC-03", "BC-04"] },
  { zone: "Dining Tables", codes: ["DT-01", "DT-02", "DT-04", "DT-06"] },
  { zone: "Truck Counter", codes: ["TC-01", "TC-02"] },
];

const PORTAL_ROUTES = [
  {
    path: "/menu?table=BC-01",
    routeLabel: "/menu",
    title: "Guest mobile hub",
    description:
      "Live grill and seafood menu, phone-based Offers pass with opaque Member QR, and post-meal feedback.",
    accent: "text-[#b93815]",
  },
  {
    path: "/staff",
    routeLabel: "/staff",
    title: "Staff counter PWA",
    description:
      "PIN-locked cashier app with camera QR scanning, 10-digit phone lookup, +1 Visit with cooldown checks, and single-use voucher redemption.",
    accent: "text-[#0f766e]",
  },
  {
    path: "/admin",
    routeLabel: "/admin",
    title: "Owner console",
    description:
      "Menu CMS with WebP uploads and Cloudflare cache purge, print-ready QR stickers, loyalty rules, Google review replies, and IST analytics.",
    accent: "text-[#b93815]",
  },
];

export default function HomePage() {
  return (
    <div className="min-h-screen bg-[#ffffff] text-[#1f2937]">
      {/* Solid Crisp Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#1f2937]/[0.08] bg-[#ffffff]">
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
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#fff7ed]/95 via-[#fff7ed]/78 to-[#fff7ed]/10 sm:via-[#fff7ed]/68 sm:to-transparent"
          />
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#ffffff] to-transparent"
          />
        </div>

        <div className="relative mx-auto flex min-h-[460px] max-w-6xl flex-col justify-center px-6 py-16 sm:min-h-[500px] sm:py-20">
          <div className="max-w-lg">
            <p className="text-xs font-medium text-[#b93815]">
              Chennai beachfront grill &amp; food truck
            </p>

            <h1 className="font-display mt-3 text-4xl font-medium leading-[1.06] tracking-[-0.025em] text-[#1f2937] sm:text-6xl">
              Good food, sea views, sunset hues
            </h1>

            <p className="mt-4 max-w-md text-base leading-relaxed text-[#4b5563]">
              One permanent table QR connects Beach Cushions, Dining Tables, and
              the Truck Counter to CHAR&apos;s live charcoal grill menu, visit
              offers pass, and post-meal feedback.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                href="/menu?table=BC-01"
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#b93815] px-5 text-sm font-medium text-white transition-colors hover:bg-[#9a2d10]"
              >
                <span>Open live menu</span>
                <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
              </Link>
              <Link
                href="/staff"
                className="inline-flex h-11 items-center gap-2 rounded-xl border border-[#1f2937]/15 bg-[#ffffff] px-5 text-sm font-medium text-[#1f2937] transition-colors hover:bg-[#fff7ed]"
              >
                <Smartphone
                  className="h-4 w-4 text-[#0f766e]"
                  strokeWidth={1.5}
                />
                <span>Staff counter</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Asymmetric Editorial Split: Live Signature Plates + Typographic Portal Directory */}
      <main className="mx-auto max-w-6xl px-6 py-12 sm:py-16">
        <div className="grid gap-12 lg:grid-cols-12 lg:gap-10">
          {/* Left 7 Columns: Signature Plates & Table Seating Jump Links */}
          <section className="space-y-8 lg:col-span-7">
            <div className="flex items-end justify-between border-b border-[#1f2937]/[0.08] pb-3">
              <div>
                <h2 className="font-display text-2xl font-medium tracking-[-0.015em] text-[#1f2937]">
                  Off the coals tonight
                </h2>
                <p className="mt-1 text-sm text-[#4b5563]">
                  Live kitchen pricing and availability straight from CHAR
                </p>
              </div>
              <Link
                href="/menu?table=BC-01"
                className="char-line-handoff shrink-0 text-xs font-medium text-[#b93815]"
              >
                Full menu →
              </Link>
            </div>

            <div className="divide-y divide-[#1f2937]/[0.08]">
              {FEATURED_PLATES.map((plate) => (
                <Link
                  key={plate.name}
                  href="/menu?table=BC-01"
                  className="char-row-inset group flex items-center gap-4 rounded-xl py-3.5 pr-2 pl-1 hover:bg-[#fff7ed]/60"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={plate.image}
                    alt={plate.name}
                    className="h-16 w-20 shrink-0 rounded-xl border border-[#1f2937]/[0.08] object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-semibold text-[#1f2937] group-hover:text-[#b93815]">
                      {plate.name}
                    </h3>
                    <p className="mt-0.5 text-xs leading-relaxed text-[#4b5563]">
                      {plate.note}
                    </p>
                  </div>
                  <span className="shrink-0 text-sm font-semibold tabular-nums text-[#1f2937]">
                    {plate.price}
                  </span>
                </Link>
              ))}
            </div>

            {/* Table QR Zone Directory */}
            <div className="rounded-2xl border border-[#1f2937]/[0.09] bg-[#fff7ed]/70 p-5">
              <p className="text-xs font-semibold text-[#1f2937]">
                Test a table QR sticker link
              </p>
              <div className="mt-3 space-y-2.5">
                {SEATING_ZONES.map((group) => (
                  <div
                    key={group.zone}
                    className="flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <span className="font-medium text-[#4b5563]">
                      {group.zone}
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {group.codes.map((code) => (
                        <Link
                          key={code}
                          href={`/menu?table=${code}`}
                          className="rounded-md border border-[#1f2937]/12 bg-white px-2.5 py-1 font-mono text-[11px] font-medium text-[#b93815] transition-colors hover:border-[#b93815] hover:bg-[#b93815] hover:text-white"
                        >
                          {code}
                        </Link>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Right 5 Columns: Clean Typographic Route Index (Zero Icon-Box Template Cards) */}
          <aside className="space-y-4 lg:col-span-5">
            <div className="border-b border-[#1f2937]/[0.08] pb-3">
              <h2 className="font-display text-2xl font-medium tracking-[-0.015em] text-[#1f2937]">
                Platform routes
              </h2>
              <p className="mt-1 text-sm text-[#4b5563]">
                Role-separated views backed by one PostgreSQL database
              </p>
            </div>

            <div className="divide-y divide-[#1f2937]/[0.08]">
              {PORTAL_ROUTES.map((item) => (
                <Link
                  key={item.routeLabel}
                  href={item.path}
                  className="char-row-inset group block rounded-xl px-2 py-5 hover:bg-[#f8f6f2]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`font-mono text-xs font-medium ${item.accent}`}
                    >
                      {item.routeLabel}
                    </span>
                    <ArrowUpRight
                      className="h-4 w-4 text-[#4b5563] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#1f2937]"
                      strokeWidth={1.5}
                    />
                  </div>
                  <h3 className="font-display mt-1.5 text-lg font-medium text-[#1f2937]">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed text-[#4b5563]">
                    {item.description}
                  </p>
                </Link>
              ))}
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
