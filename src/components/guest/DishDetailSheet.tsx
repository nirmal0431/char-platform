"use client";

import { useEffect } from "react";
import { ArrowLeft, ChevronRight, Flame, Utensils } from "lucide-react";
import { formatInr } from "@/lib/time";
import type { DietaryTag, MenuItemDTO } from "@/lib/types";

interface DishDetailSheetProps {
  item: MenuItemDTO | null;
  allItems: MenuItemDTO[];
  tableLabel: string | null;
  onClose: () => void;
  onSelectItem: (item: MenuItemDTO) => void;
}

function DietaryPill({ tag }: { tag: DietaryTag | null }) {
  if (!tag) return null;
  const styles: Record<DietaryTag, { label: string; dot: string; cls: string }> =
    {
      veg: {
        label: "Veg",
        dot: "bg-emerald-600",
        cls: "border-emerald-600/25 bg-emerald-50 text-emerald-800",
      },
      vegan: {
        label: "Vegan",
        dot: "bg-[#0f766e]",
        cls: "border-[#99f6e4] bg-[#f0fdfa] text-[#0f766e]",
      },
      egg: {
        label: "Contains egg",
        dot: "bg-amber-600",
        cls: "border-amber-600/25 bg-amber-50 text-amber-800",
      },
      non_veg: {
        label: "Non-Veg",
        dot: "bg-[#b93815]",
        cls: "border-[#fed7aa] bg-[#fff7ed] text-[#b93815]",
      },
    };
  const s = styles[tag];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${s.cls}`}
    >
      <span className={`h-2 w-2 rounded-full ${s.dot}`} />
      {s.label}
    </span>
  );
}

export function DishDetailSheet({
  item,
  allItems,
  tableLabel,
  onClose,
  onSelectItem,
}: DishDetailSheetProps) {
  useEffect(() => {
    if (!item) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [item, onClose]);

  if (!item) return null;

  const soldOut = !item.is_available;

  // Smart pairings: recommend available dishes from complementary categories (e.g. coolers/desserts with grills, or grills with coolers)
  const pairings = allItems
    .filter((candidate) => candidate.id !== item.id && candidate.is_available)
    .sort((a, b) => {
      const aDiff = a.category_id !== item.category_id ? 1 : 0;
      const bDiff = b.category_id !== item.category_id ? 1 : 0;
      if (aDiff !== bDiff) return bDiff - aDiff;
      const aCooler =
        /cooler|dessert/i.test(a.category_name || "") &&
        !/cooler|dessert/i.test(item.category_name || "")
          ? 1
          : 0;
      const bCooler =
        /cooler|dessert/i.test(b.category_name || "") &&
        !/cooler|dessert/i.test(item.category_name || "")
          ? 1
          : 0;
      return bCooler - aCooler;
    })
    .slice(0, 4);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={item.name}
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#1f2937]/60 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-[28px] bg-white shadow-2xl sm:rounded-[28px]"
      >
        {/* Top Hero Photo Area with Coastal Wave Transition */}
        <div className="relative h-64 w-full shrink-0 overflow-hidden bg-[#1f2937] sm:h-72">
          {item.image_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={item.image_url}
              alt={item.name}
              className={`h-full w-full object-cover ${soldOut ? "grayscale opacity-80" : ""}`}
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-[#fff7ed] text-[#b93815]">
              <Utensils className="h-10 w-10" strokeWidth={1.5} />
            </div>
          )}

          {/* Subtle top & bottom contrast gradients */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-black/50 to-transparent"
          />

          {/* Top Bar Controls over Hero */}
          <div className="absolute inset-x-4 top-4 flex items-center justify-between">
            <button
              id="dish-detail-close-btn"
              type="button"
              onClick={onClose}
              aria-label="Back to menu"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-[#1f2937] shadow-sm backdrop-blur-xs transition-colors hover:bg-white"
            >
              <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
            </button>

            <div className="flex items-center gap-2">
              {item.is_special && !soldOut && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#b93815] px-3 py-1 text-xs font-medium text-white shadow-xs">
                  <Flame className="h-3.5 w-3.5" strokeWidth={1.75} />
                  Sunset special
                </span>
              )}
              <span
                className={`rounded-full px-3 py-1 text-xs font-medium shadow-xs backdrop-blur-xs ${
                  soldOut
                    ? "bg-[#1f2937]/90 text-white"
                    : "bg-[#f0fdfa]/95 text-[#0f766e]"
                }`}
              >
                {soldOut ? "Sold out" : "Available"}
              </span>
            </div>
          </div>

          {/* Smooth Curved Wave Edge into White Sheet */}
          <svg
            aria-hidden="true"
            viewBox="0 0 400 24"
            preserveAspectRatio="none"
            className="pointer-events-none absolute -bottom-px left-0 h-6 w-full text-white"
          >
            <path
              d="M0,24 L0,12 Q50,0 100,12 T200,12 T300,12 T400,12 L400,24 Z"
              fill="currentColor"
            />
          </svg>
        </div>

        {/* Scrollable Details Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 pt-2 pb-6">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <DietaryPill tag={item.dietary_tag} />
              {item.category_name && (
                <span className="text-xs font-medium text-[#4b5563]">
                  {item.category_name}
                </span>
              )}
            </div>

            <div className="mt-3 flex items-start justify-between gap-3">
              <h2 className="font-display text-2xl font-medium leading-tight text-[#1f2937]">
                {item.name}
              </h2>
              <p className="shrink-0 text-2xl font-semibold tabular-nums text-[#b93815]">
                {formatInr(item.price_inr)}
              </p>
            </div>
          </div>

          {item.description && (
            <div className="space-y-1.5">
              <h3 className="text-xs font-semibold text-[#1f2937]">
                About this dish
              </h3>
              <p className="text-sm leading-relaxed text-[#4b5563]">
                {item.description}
              </p>
            </div>
          )}

          {/* Pairs Well With Recommendations */}
          {pairings.length > 0 && (
            <div className="space-y-3 border-t border-[#1f2937]/[0.08] pt-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#1f2937]">
                  Pairs well with
                </h3>
                <span className="text-xs text-[#4b5563]">Tap to view</span>
              </div>

              <div className="no-scrollbar -mx-5 flex gap-3 overflow-x-auto px-5 pb-1">
                {pairings.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onSelectItem(p)}
                    className="flex w-52 shrink-0 items-center gap-3 rounded-2xl border border-[#1f2937]/10 bg-[#fff7ed]/60 p-2.5 text-left transition-colors hover:border-[#b93815]/40 hover:bg-[#fff7ed]"
                  >
                    {p.image_url && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={p.image_url}
                        alt={p.name}
                        className="h-14 w-14 shrink-0 rounded-xl object-cover"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 text-xs font-semibold leading-snug text-[#1f2937]">
                        {p.name}
                      </p>
                      <p className="mt-1 text-xs font-semibold tabular-nums text-[#b93815]">
                        {formatInr(p.price_inr)}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Clean Dine-In Footer */}
        <div className="border-t border-[#1f2937]/[0.08] bg-[#fff7ed]/60 px-5 py-3.5 pb-[calc(0.875rem+env(safe-area-inset-bottom))]">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs leading-snug text-[#4b5563]">
              {soldOut
                ? "Currently sold out at the kitchen"
                : tableLabel
                  ? `Order with your server at ${tableLabel} or the Truck Counter`
                  : "Order with your server or at the CHAR Truck Counter"}
            </p>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-10 shrink-0 items-center gap-1 rounded-full bg-[#1f2937] px-4 text-xs font-medium text-white transition-colors hover:bg-[#b93815]"
            >
              <span>Back</span>
              <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
