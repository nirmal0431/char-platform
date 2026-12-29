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
    <div className="min-h-screen bg-[#ffffff] pb-24">
      {/* Compact Coastal Sticky Header — Zero Blocking Popups */}
      <header className="sticky top-0 z-30 border-b border-[#fed7aa] bg-[#fff7ed]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-lg items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2.5">
            <CharLogo size="sm" />
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-display text-2xl font-bold leading-none tracking-tight text-[#b93815]">
                  CHAR
                </h1>
                <span className="inline-flex items-center gap-1 rounded-full border border-[#99f6e4] bg-[#f0fdfa] px-2 py-0.5 text-[10px] font-semibold text-[#0f766e]">
                  Live Menu
                </span>
              </div>
              <p className="mt-0.5 text-[11px] font-medium text-[#4b5563]">
                Good Food · Sea Views · Sunset Hues
              </p>
            </div>
          </div>

          <div className="text-right">
            {initialData.table ? (
              <div className="inline-flex items-center gap-1 rounded-xl border border-[#fed7aa] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#1f2937]">
                <MapPin className="h-3.5 w-3.5 text-[#b93815]" />
                <span>{initialData.table.label}</span>
              </div>
            ) : (
              <div className="inline-flex items-center gap-1 rounded-xl border border-[#fed7aa] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#4b5563]">
                <MapPin className="h-3.5 w-3.5 text-[#b93815]" />
                <span>Chennai Beachfront</span>
              </div>
            )}
            {initialData.table && (
              <p className="mt-0.5 text-[10px] font-medium text-[#0f766e]">
                {initialData.table.zone}
              </p>
            )}
          </div>
        </div>
        <ScrollProgressStrip />
      </header>

      {/* Main Content Container */}
      <main className="mx-auto max-w-lg px-4 pt-4">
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

      {/* Fixed 3-Tab Bottom Bar with Sliding Line & Pill Hand-Off */}
      <nav
        aria-label="CHAR guest navigation"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-[#fed7aa] bg-white/95 backdrop-blur-md"
      >
        <div className="relative mx-auto grid max-w-lg grid-cols-3">
          {/* Sliding top line hand-off indicator */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-0 left-0 h-[2.5px] w-1/3 px-6 transition-transform duration-300"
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
                className={`flex flex-col items-center justify-center gap-1 py-2.5 text-xs font-semibold transition-colors duration-200 ${
                  active
                    ? "text-[#b93815]"
                    : "text-[#4b5563] hover:text-[#1f2937]"
                }`}
              >
                <span
                  className={`flex h-7 w-12 items-center justify-center rounded-full transition-all duration-300 ${
                    active
                      ? "bg-[#fff7ed] border border-[#fed7aa] scale-105"
                      : "scale-100"
                  }`}
                >
                  <Icon className="h-4 w-4" />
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
