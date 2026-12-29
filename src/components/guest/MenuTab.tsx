"use client";

import { useMemo, useState } from "react";
import {
  ChevronRight,
  Flame,
  Gift,
  MapPin,
  Search,
  X,
} from "lucide-react";
import { CharLogo } from "@/components/CharLogo";
import { formatInr } from "@/lib/time";
import type {
  DietaryTag,
  MenuCategoryDTO,
  MenuItemDTO,
  QrCodeDTO,
} from "@/lib/types";
import { DishDetailSheet } from "./DishDetailSheet";

interface MenuTabProps {
  categories: MenuCategoryDTO[];
  items: MenuItemDTO[];
  table: QrCodeDTO | null;
  loyaltyInfo: {
    program_enabled: boolean;
    visits_required: number;
    min_bill_amount: number;
    reward_label: string;
  };
  onOpenOffers: () => void;
}

function DietaryDot({ tag }: { tag: DietaryTag | null }) {
  if (!tag) return null;
  const config: Record<
    DietaryTag,
    { label: string; dot: string; box: string; text: string }
  > = {
    veg: {
      label: "Veg",
      dot: "bg-emerald-600",
      box: "border-emerald-600/80",
      text: "text-emerald-800",
    },
    vegan: {
      label: "Vegan",
      dot: "bg-[#0f766e]",
      box: "border-[#0f766e]/80",
      text: "text-[#0f766e]",
    },
    egg: {
      label: "Egg",
      dot: "bg-amber-600",
      box: "border-amber-600/80",
      text: "text-amber-800",
    },
    non_veg: {
      label: "Non-Veg",
      dot: "bg-[#b93815]",
      box: "border-[#b93815]/80",
      text: "text-[#b93815]",
    },
  };
  const c = config[tag];
  return (
    <span className={`inline-flex items-center gap-1.5 text-[11px] font-medium ${c.text}`}>
      <span
        className={`inline-flex h-3.5 w-3.5 items-center justify-center rounded-[3px] border ${c.box}`}
      >
        <span className={`h-1.5 w-1.5 rounded-full ${c.dot}`} />
      </span>
      {c.label}
    </span>
  );
}

function shortenCategoryLabel(name: string): string {
  const map: Record<string, string> = {
    "Charcoal Grills": "Grills",
    "Coastal Seafood": "Seafood",
    "Truck Bites": "Bites",
    "Sunset Coolers": "Coolers",
    Desserts: "Desserts",
  };
  return map[name] || name.split(" ")[0];
}

export function MenuTab({
  categories,
  items,
  table,
  loyaltyInfo,
  onOpenOffers,
}: MenuTabProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [dietFilter, setDietFilter] = useState<"all" | "veg" | "non_veg">("all");
  const [search, setSearch] = useState("");
  const [activeDish, setActiveDish] = useState<MenuItemDTO | null>(null);

  const specials = useMemo(
    () => items.filter((i) => i.is_special && i.is_available),
    [items]
  );

  // Build circular photo category strip with distinct WebP food thumbnails per circle
  const visualCategories = useMemo(() => {
    const usedImages = new Set<string>();
    const pickDistinct = (candidates: Array<string | null | undefined>, fallback: string): string => {
      for (const img of candidates) {
        if (img && !usedImages.has(img)) {
          usedImages.add(img);
          return img;
        }
      }
      usedImages.add(fallback);
      return fallback;
    };

    const allImg = pickDistinct(
      [
        items.find((i) => i.image_url?.includes("grilled-fish"))?.image_url,
        items.find((i) => i.is_available && i.image_url)?.image_url,
      ],
      "/images/menu/grilled-fish.webp"
    );

    const list: Array<{ id: string; label: string; image: string }> = [
      { id: "all", label: "All", image: allImg },
    ];

    if (specials.length > 0) {
      const specialImg = pickDistinct(
        [
          specials.find((i) => i.image_url?.includes("sunset-mocktail"))?.image_url,
          ...specials.map((i) => i.image_url),
        ],
        "/images/menu/sunset-mocktail.webp"
      );
      list.push({ id: "specials", label: "Specials", image: specialImg });
    }

    for (const cat of categories) {
      const catItems = items.filter((i) => i.category_id === cat.id);
      const catImg = pickDistinct(
        catItems.map((i) => i.image_url),
        catItems.find((i) => i.image_url)?.image_url || "/images/menu/peri-peri-chicken.webp"
      );
      list.push({
        id: cat.id,
        label: shortenCategoryLabel(cat.name),
        image: catImg,
      });
    }
    return list;
  }, [categories, items, specials]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (selectedCategory === "specials" && !item.is_special) return false;
      if (
        selectedCategory !== "all" &&
        selectedCategory !== "specials" &&
        item.category_id !== selectedCategory
      ) {
        return false;
      }
      if (
        dietFilter === "veg" &&
        item.dietary_tag !== "veg" &&
        item.dietary_tag !== "vegan"
      ) {
        return false;
      }
      if (dietFilter === "non_veg" && item.dietary_tag !== "non_veg") {
        return false;
      }
      if (q) {
        const hay =
          `${item.name} ${item.description || ""} ${item.category_name || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, selectedCategory, dietFilter, search]);

  const grouped = useMemo(() => {
    if (selectedCategory !== "all" || search.trim()) {
      return [
        {
          title:
            selectedCategory === "specials"
              ? "Sunset specials"
              : categories.find((c) => c.id === selectedCategory)?.name ||
                "Results",
          items: filteredItems,
        },
      ];
    }
    const map = new Map<string, MenuItemDTO[]>();
    for (const cat of categories) {
      map.set(cat.name, []);
    }
    for (const item of filteredItems) {
      const key = item.category_name || "More";
      const arr = map.get(key) || [];
      arr.push(item);
      map.set(key, arr);
    }
    return Array.from(map.entries())
      .filter(([, arr]) => arr.length > 0)
      .map(([title, groupItems]) => ({ title, items: groupItems }));
  }, [categories, filteredItems, selectedCategory, search]);

  return (
    <div className="pb-6">
      {/* 1. Atmospheric Beachfront Hero Header + Integrated Pill Search + Coastal Wave Divider */}
      <section className="relative overflow-hidden bg-[#1f2937] text-white">
        {/* Background golden-hour beachfront scene */}
        <div aria-hidden="true" className="absolute inset-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/char-hero.webp"
            alt=""
            className="h-full w-full object-cover object-center opacity-50"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#1f2937]/85 via-[#1f2937]/72 to-[#1f2937]/92" />
        </div>

        <div className="relative mx-auto max-w-lg px-4 pt-4 pb-10">
          {/* Top Row: CHAR Brand + Table & Zone Pill */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <CharLogo size="sm" className="ring-white/25" />
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="font-display text-xl font-semibold leading-none tracking-tight text-white">
                    CHAR
                  </h1>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#0f766e]/90 px-2 py-0.5 text-[10px] font-medium text-[#f0fdfa]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#99f6e4]" />
                    Live
                  </span>
                </div>
                <p className="mt-1 whitespace-nowrap text-[10px] tracking-tight text-[#fed7aa]">
                  Good Food · Sea Views · Sunset Hues
                </p>
              </div>
            </div>

            <div className="shrink-0 text-right">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-medium text-white backdrop-blur-xs">
                <MapPin
                  className="h-3.5 w-3.5 shrink-0 text-[#fed7aa]"
                  strokeWidth={1.5}
                />
                <span className="whitespace-nowrap">
                  {table ? table.label : "Beachfront"}
                </span>
              </div>
              {table && (
                <p className="mt-1 text-[10px] font-medium text-[#99f6e4]">
                  {table.zone}
                </p>
              )}
            </div>
          </div>

          {/* Visit Offers Highlight Callout (taps straight to Offers tab) */}
          {loyaltyInfo.program_enabled && (
            <div className="mt-5 flex items-center justify-between gap-3 rounded-2xl border border-white/15 bg-white/10 px-4 py-3 backdrop-blur-sm">
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-xs font-medium text-[#fed7aa]">
                  <Gift className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
                  <span>Beachfront Offers</span>
                </p>
                <p className="mt-0.5 text-sm font-semibold leading-snug text-white">
                  {loyaltyInfo.visits_required} visits →{" "}
                  <span className="text-[#fed7aa]">
                    {loyaltyInfo.reward_label}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenOffers}
                className="inline-flex h-9 shrink-0 items-center gap-1 rounded-full bg-[#b93815] px-3.5 text-xs font-medium text-white shadow-xs transition-colors hover:bg-[#9a2d10]"
              >
                <span>My pass</span>
                <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.75} />
              </button>
            </div>
          )}

          {/* Integrated Floating Pill Search Bar */}
          <div className="relative mt-4">
            <Search
              className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4b5563]"
              strokeWidth={1.5}
            />
            <input
              id="menu-search-input"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search prawns, grills, mocktails..."
              className="h-11 w-full rounded-full bg-white pl-11 pr-10 text-sm text-[#1f2937] shadow-md placeholder:text-[#4b5563]/75 focus:outline-none focus:ring-2 focus:ring-[#b93815]"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Clear search"
                className="absolute right-3.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-[#4b5563] hover:bg-gray-100 hover:text-[#1f2937]"
              >
                <X className="h-4 w-4" strokeWidth={1.5} />
              </button>
            )}
          </div>
        </div>

        {/* Coastal Wave Divider transitioning cleanly into the white menu sheet */}
        <svg
          aria-hidden="true"
          viewBox="0 0 400 22"
          preserveAspectRatio="none"
          className="pointer-events-none absolute -bottom-px left-0 h-5 w-full text-white"
        >
          <path
            d="M0,22 L0,11 Q25,0 50,11 T100,11 T150,11 T200,11 T250,11 T300,11 T350,11 T400,11 L400,22 Z"
            fill="currentColor"
          />
        </svg>
      </section>

      {/* Main White Menu Canvas */}
      <div className="mx-auto max-w-lg space-y-6 px-4 pt-4">
        {/* 2. Circular Photo Category Strip */}
        <div className="space-y-4">
          <div className="no-scrollbar -mx-4 flex gap-3.5 overflow-x-auto px-4 py-1">
            {visualCategories.map((cat) => {
              const active = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className="group flex w-16 shrink-0 flex-col items-center gap-1.5 text-center"
                >
                  <span
                    className={`relative h-15 w-15 overflow-hidden rounded-full bg-[#fff7ed] transition-all duration-200 ${
                      active
                        ? "ring-2 ring-[#b93815] ring-offset-2"
                        : "ring-1 ring-[#1f2937]/10 group-hover:ring-[#b93815]/50"
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={cat.image}
                      alt={cat.label}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  </span>
                  <span
                    className={`text-xs font-medium leading-tight ${
                      active ? "text-[#b93815]" : "text-[#4b5563]"
                    }`}
                  >
                    {cat.label}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Unified Dietary Segmented Control */}
          <div className="grid grid-cols-3 rounded-xl border border-[#1f2937]/[0.08] bg-[#f8f6f2] p-1">
            {(
              [
                { id: "all", label: "All plates" },
                { id: "veg", label: "Veg & vegan" },
                { id: "non_veg", label: "Grills & sea" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setDietFilter(opt.id)}
                className={`rounded-lg py-1.5 text-xs font-medium transition-colors ${
                  dietFilter === opt.id
                    ? "bg-white text-[#0f766e] shadow-[0_1px_2px_rgba(31,41,55,0.06)]"
                    : "text-[#4b5563] hover:text-[#1f2937]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* 3. 2-Column Visual Popular / Sunset Specials Grid */}
        {selectedCategory === "all" && !search.trim() && specials.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-baseline justify-between">
              <h2 className="font-display flex items-center gap-1.5 text-lg font-medium text-[#1f2937]">
                <Flame
                  className="h-4 w-4 text-[#b93815]"
                  strokeWidth={1.5}
                />
                <span>Sunset specials</span>
              </h2>
              <button
                type="button"
                onClick={() => setSelectedCategory("specials")}
                className="char-line-handoff text-xs font-medium text-[#b93815]"
              >
                See all
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {specials.slice(0, 4).map((item) => (
                <button
                  key={`grid-${item.id}`}
                  type="button"
                  onClick={() => setActiveDish(item)}
                  className="char-dial-step group flex flex-col overflow-hidden rounded-2xl border border-[#1f2937]/[0.09] bg-[#fff7ed]/65 text-left transition-colors hover:border-[#b93815]/40 hover:bg-[#fff7ed]"
                >
                  {item.image_url && (
                    <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#fed7aa]/30">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.image_url}
                        alt={item.name}
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    </div>
                  )}
                  <div className="flex flex-1 flex-col justify-between gap-2 p-3">
                    <div className="space-y-1">
                      <DietaryDot tag={item.dietary_tag} />
                      <h3 className="text-[13px] font-semibold leading-snug text-[#1f2937] line-clamp-2">
                        {item.name}
                      </h3>
                    </div>
                    <div className="flex items-center justify-between pt-0.5">
                      <span className="text-sm font-semibold tabular-nums text-[#b93815]">
                        {formatInr(item.price_inr)}
                      </span>
                      <span className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#1f2937]/10 bg-white text-[#1f2937] transition-colors group-hover:border-[#b93815] group-hover:bg-[#b93815] group-hover:text-white">
                        <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                      </span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Categorized Full Menu (Every Dish Opens the Rich Dish Detail Sheet) */}
        {grouped.length === 0 ? (
          <div className="rounded-2xl border border-[#1f2937]/10 bg-[#fff7ed] p-8 text-center">
            <p className="text-sm font-medium text-[#1f2937]">
              No dishes match that filter
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory("all");
                setDietFilter("all");
                setSearch("");
              }}
              className="mt-3 rounded-full bg-[#b93815] px-4 py-2 text-xs font-medium text-white"
            >
              Show full menu
            </button>
          </div>
        ) : (
          grouped.map((section) => (
            <section key={section.title} className="space-y-3">
              <div className="flex items-baseline justify-between border-b border-[#1f2937]/[0.08] pb-2">
                <h2 className="font-display text-lg font-medium text-[#1f2937]">
                  {section.title}
                </h2>
                <span className="font-mono text-xs tabular-nums text-[#4b5563]">
                  {section.items.length}
                </span>
              </div>

              <div className="space-y-3">
                {section.items.map((item) => {
                  const soldOut = !item.is_available;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveDish(item)}
                      className={`flex w-full gap-4 rounded-2xl border p-3 text-left ${
                        soldOut
                          ? "border-[#1f2937]/[0.06] bg-gray-50/75 opacity-70"
                          : "char-row-inset border-[#1f2937]/[0.09] bg-white hover:border-[#b93815]/35 hover:bg-[#fff7ed]/45"
                      }`}
                    >
                      <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <DietaryDot tag={item.dietary_tag} />
                            {item.is_special && !soldOut && (
                              <span className="rounded-md bg-[#fff7ed] px-2 py-0.5 text-[11px] font-medium text-[#b93815]">
                                Sunset special
                              </span>
                            )}
                            {soldOut && (
                              <span className="rounded-md bg-gray-200/90 px-2 py-0.5 text-[11px] font-medium text-gray-700">
                                Sold out
                              </span>
                            )}
                          </div>

                          <h3
                            className={`text-[15px] font-semibold leading-snug ${
                              soldOut
                                ? "text-gray-500 line-through"
                                : "text-[#1f2937]"
                            }`}
                          >
                            {item.name}
                          </h3>

                          {item.description && (
                            <p className="text-xs leading-relaxed text-[#4b5563] line-clamp-2">
                              {item.description}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center justify-between pt-0.5">
                          <p
                            className={`text-sm font-semibold tabular-nums ${
                              soldOut ? "text-gray-400" : "text-[#1f2937]"
                            }`}
                          >
                            {formatInr(item.price_inr)}
                          </p>
                          <span className="text-[11px] font-medium text-[#b93815]">
                            Details →
                          </span>
                        </div>
                      </div>

                      {item.image_url && (
                        <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl border border-[#1f2937]/[0.08] bg-[#fff7ed]">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={item.image_url}
                            alt={item.name}
                            loading="lazy"
                            className={`h-full w-full object-cover ${
                              soldOut ? "grayscale" : ""
                            }`}
                          />
                          {soldOut && (
                            <div className="absolute inset-0 flex items-center justify-center bg-black/45">
                              <span className="rounded-md bg-white/95 px-2 py-0.5 text-[11px] font-medium text-gray-900">
                                Sold out
                              </span>
                            </div>
                          )}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </section>
          ))
        )}
      </div>

      {/* Tap-to-Open Rich Dish Detail & Pairings Sheet */}
      <DishDetailSheet
        item={activeDish}
        allItems={items}
        tableLabel={table?.label || null}
        onClose={() => setActiveDish(null)}
        onSelectItem={(next) => setActiveDish(next)}
      />
    </div>
  );
}
