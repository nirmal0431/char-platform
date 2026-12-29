"use client";

import { useEffect, useRef, useState } from "react";
import { Gift, MapPin, MessageSquareHeart, UtensilsCrossed } from "lucide-react";
import { CharLogo } from "@/components/CharLogo";
import { ScrollProgressStrip } from "@/components/ui/MicroInteractions";
import { trackGuestEvent } from "@/lib/analytics-client";
import type { MenuCategoryDTO, MenuItemDTO, QrCodeDTO } from "@/lib/types";
import { MenuTab } from "./MenuTab";
import { OffersTab } from "./OffersTab";
import { ReviewTab } from "./ReviewTab";

export interface GuestMenuPayload {
  brand: { name: string; tagline: string; location: string };
  table: QrCodeDTO | null;
  categories: MenuCategoryDTO[];
  items: MenuItemDTO[];
  loyalty: {
    program_enabled: boolean;
    visits_required: number;
    min_bill_amount: number;
    reward_label: string;
    valid_days: string[];
  };
  reviews: {
    google_place_id: string;
    write_review_url: string;
    highlight_chips: string[];
  };
}

type GuestTab = "menu" | "offers" | "review";

export function GuestHub({
  initialData,
  tableCodeParam,
}: {
  initialData: GuestMenuPayload;
  tableCodeParam: string | null;
}) {
  const [activeTab, setActiveTab] = useState<GuestTab>("menu");
  const [knownGuest, setKnownGuest] = useState<{
    name: string | null;
    phone10: string | null;
  }>({ name: null, phone10: null });
  const trackedInitial = useRef(false);

  const effectiveTableCode = initialData.table?.code || tableCodeParam;

  // Non-blocking async scan & menu_view tracking via navigator.sendBeacon
  useEffect(() => {
    if (trackedInitial.current) return;
    trackedInitial.current = true;
    trackGuestEvent("qr_scan", {
      qrCode: effectiveTableCode,
      metadata: { zone: initialData.table?.zone || null },
    });
    trackGuestEvent("menu_view", {
      qrCode: effectiveTableCode,
      metadata: { zone: initialData.table?.zone || null },
    });
  }, [effectiveTableCode, initialData.table?.zone]);

  function handleTabChange(tab: GuestTab) {
    setActiveTab(tab);
    if (tab === "offers") {
      trackGuestEvent("offers_open", {
        qrCode: effectiveTableCode,
        metadata: { zone: initialData.table?.zone || null },
      });
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <div className="min-h-screen bg-[#ffffff] pb-32">
      {/* Calm Sticky Header — Balanced at 390px with Zero Awkward Wrapping */}
      <header className="sticky top-0 z-30 border-b border-[#1f2937]/[0.08] bg-[#fff7ed]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-lg items-center justify-between gap-3 px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <CharLogo size="sm" />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="font-display text-xl font-semibold leading-none tracking-tight text-[#b93815]">
                  CHAR
                </h1>
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0f766e]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#0f766e]" />
                  Live
                </span>
              </div>
              <p className="mt-1 truncate text-xs text-[#4b5563]">
                Chennai beachfront
              </p>
            </div>
          </div>

          <div className="shrink-0 text-right">
            <div className="inline-flex items-center gap-1.5 rounded-lg border border-[#1f2937]/10 bg-white px-2.5 py-1 text-xs font-medium text-[#1f2937]">
              <MapPin
                className="h-3.5 w-3.5 shrink-0 text-[#b93815]"
                strokeWidth={1.5}
              />
              <span className="whitespace-nowrap">
                {initialData.table ? initialData.table.label : "Beachfront"}
              </span>
            </div>
            {initialData.table && (
              <p className="mt-1 text-[11px] font-medium text-[#0f766e]">
                {initialData.table.zone}
              </p>
            )}
          </div>
        </div>
        <ScrollProgressStrip />
      </header>

      {/* Main Content Container */}
      <main className="mx-auto max-w-lg px-4 pt-5">
        {activeTab === "menu" && (
          <MenuTab
            categories={initialData.categories}
            items={initialData.items}
          />
        )}
        {activeTab === "offers" && (
          <OffersTab
            tableCode={effectiveTableCode}
            loyaltyInfo={initialData.loyalty}
            onMemberLoaded={setKnownGuest}
          />
        )}
        {activeTab === "review" && (
          <ReviewTab
            tableCode={effectiveTableCode}
            zone={initialData.table?.zone || null}
            writeReviewUrl={initialData.reviews.write_review_url}
            highlightChips={initialData.reviews.highlight_chips}
            knownGuest={knownGuest}
          />
        )}
      </main>

      {/* Fixed 3-Tab Bottom Bar with Generous Clearance & Sliding Indicator */}
      <nav
        aria-label="CHAR guest navigation"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-[#1f2937]/10 bg-white/95 shadow-[0_-4px_16px_rgba(31,41,55,0.04)] backdrop-blur-md"
      >
        <div className="relative mx-auto grid max-w-lg grid-cols-3 pb-[env(safe-area-inset-bottom)]">
          {/* Sliding top line hand-off indicator */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-0 left-0 h-[2px] w-1/3 px-8 transition-transform duration-300"
            style={{
              transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
              transform: `translateX(${
                activeTab === "menu" ? 0 : activeTab === "offers" ? 100 : 200
              }%)`,
            }}
          >
            <div className="h-full w-full rounded-full bg-[#b93815]" />
          </div>

          {(
            [
              { id: "menu", label: "Menu", icon: UtensilsCrossed },
              { id: "offers", label: "Offers", icon: Gift },
              { id: "review", label: "Review", icon: MessageSquareHeart },
            ] as const
          ).map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                id={`guest-tab-${id}`}
                type="button"
                onClick={() => handleTabChange(id)}
                className={`flex flex-col items-center justify-center gap-1 pt-3 pb-2.5 text-xs font-medium outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#b93815]/40 ${
                  active
                    ? "text-[#b93815]"
                    : "text-[#4b5563] hover:text-[#1f2937]"
                }`}
              >
                <span
                  className={`flex h-7 w-11 items-center justify-center rounded-lg transition-colors duration-200 ${
                    active ? "bg-[#fff7ed]" : "bg-transparent"
                  }`}
                >
                  <Icon className="h-[18px] w-[18px]" strokeWidth={1.5} />
                </span>
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
