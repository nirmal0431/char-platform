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
      {/* Compact Sticky Header for Offers & Review tabs (Menu tab renders its own immersive beachfront hero header) */}
      {activeTab !== "menu" && (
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
      )}

      {/* Main Content Container */}
      <main className={activeTab === "menu" ? "" : "mx-auto max-w-lg px-4 pt-5"}>
        {activeTab === "menu" && (
          <MenuTab
            categories={initialData.categories}
            items={initialData.items}
            table={initialData.table}
            loyaltyInfo={initialData.loyalty}
            onOpenOffers={() => handleTabChange("offers")}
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

      {/* 4. Floating Pill 3-Tab Bottom Dock (Native App Feel in CHAR Palette) */}
      <nav
        aria-label="CHAR guest navigation"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-4 pb-[calc(1rem+env(safe-area-inset-bottom))]"
      >
        <div className="pointer-events-auto mx-auto flex max-w-[336px] items-center justify-between gap-1 rounded-full border border-white/10 bg-[#1f2937]/95 p-1.5 shadow-[0_12px_32px_rgba(31,41,55,0.28)] backdrop-blur-md">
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
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-full px-3.5 py-2.5 text-xs font-medium outline-none transition-all duration-200 focus-visible:ring-2 focus-visible:ring-[#fed7aa] ${
                  active
                    ? "bg-[#b93815] text-white shadow-xs"
                    : "text-white/75 hover:bg-white/10 hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
