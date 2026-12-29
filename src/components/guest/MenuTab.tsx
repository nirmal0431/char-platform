"use client";

import { useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import { DragCarousel } from "@/components/ui/MicroInteractions";
import { formatInr } from "@/lib/time";
import type { DietaryTag, MenuCategoryDTO, MenuItemDTO } from "@/lib/types";

interface MenuTabProps {
  categories: MenuCategoryDTO[];
  items: MenuItemDTO[];
}

function DietaryBadge({ tag }: { tag: DietaryTag | null }) {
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
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${c.text}`}>
      <span
        className={`inline-flex h-3.5 w-3.5 items-center justify-center rounded-[3px] border ${c.box}`}
      >
        <span className={`h-1.5 w-1.5 rounded-full ${c.dot}`} />
      </span>
      {c.label}
    </span>
  );
}

export function MenuTab({ categories, items }: MenuTabProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [dietFilter, setDietFilter] = useState<"all" | "veg" | "non_veg">("all");
  const [search, setSearch] = useState("");

  const specials = useMemo(
    () => items.filter((i) => i.is_special && i.is_available),
    [items]
  );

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
    <div className="space-y-6 pb-6">
      {/* Search, Category Filter & Unified Dietary Segmented Control */}
      <div className="space-y-3">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4b5563]"
            strokeWidth={1.5}
          />
          <input
            id="menu-search-input"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search menu"
            className="h-10 w-full rounded-xl border border-[#1f2937]/12 bg-[#fff7ed]/60 pl-10 pr-9 text-sm text-[#1f2937] placeholder:text-[#4b5563]/75 transition-colors focus:border-[#b93815] focus:bg-white focus:outline-none"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#4b5563] hover:text-[#1f2937]"
            >
              <X className="h-4 w-4" strokeWidth={1.5} />
            </button>
          )}
        </div>

        {/* Category Filter Chips */}
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 py-0.5">
          <button
            type="button"
            onClick={() => setSelectedCategory("all")}
            className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              selectedCategory === "all"
                ? "bg-[#b93815] text-white"
                : "border border-[#1f2937]/10 bg-white text-[#4b5563] hover:bg-[#fff7ed] hover:text-[#1f2937]"
            }`}
          >
            All menu
          </button>
          {specials.length > 0 && (
            <button
              type="button"
              onClick={() => setSelectedCategory("specials")}
              className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                selectedCategory === "specials"
                  ? "bg-[#b93815] text-white"
                  : "border border-[#1f2937]/10 bg-[#fff7ed] text-[#b93815] hover:bg-[#ffedd5]"
              }`}
            >
              Sunset specials
            </button>
          )}
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                selectedCategory === cat.id
                  ? "bg-[#b93815] text-white"
                  : "border border-[#1f2937]/10 bg-white text-[#4b5563] hover:bg-[#fff7ed] hover:text-[#1f2937]"
              }`}
            >
              {cat.name}
            </button>
          ))}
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

      {/* Featured Sunset Specials — Unclipped Titles + Crisp Editorial Cards */}
      {selectedCategory === "all" && !search.trim() && specials.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-baseline justify-between">
            <h2 className="font-display text-lg font-medium text-[#1f2937]">
              Sunset specials
            </h2>
            <span className="text-xs text-[#4b5563]">Fresh off the coals</span>
          </div>

          <DragCarousel className="-mx-4 gap-3 px-4 pb-2">
            {specials.slice(0, 5).map((item) => (
              <div
                key={`special-${item.id}`}
                className="char-ticket-card group w-[272px] shrink-0 overflow-hidden rounded-2xl border border-[#1f2937]/10 bg-[#fff7ed] sm:hover:w-[300px]"
              >
                {item.image_url && (
                  <div className="relative h-36 w-full overflow-hidden bg-[#fed7aa]/30">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.image_url}
                      alt={item.name}
                      loading="lazy"
                      draggable={false}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                    <span className="absolute right-2.5 bottom-2.5 rounded-lg bg-[#1f2937]/85 px-2.5 py-1 text-xs font-medium tabular-nums text-white backdrop-blur-xs">
                      {formatInr(item.price_inr)}
                    </span>
                  </div>
                )}
                <div className="space-y-1.5 p-3.5">
                  <h3 className="text-sm font-semibold leading-snug text-[#1f2937]">
                    {item.name}
                  </h3>
                  <p className="text-xs leading-relaxed text-[#4b5563] line-clamp-2">
                    {item.description}
                  </p>
                </div>
              </div>
            ))}
          </DragCarousel>
        </section>
      )}

      {/* Categorized Live Menu */}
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
            className="mt-3 rounded-lg bg-[#b93815] px-4 py-2 text-xs font-medium text-white"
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
                  <article
                    key={item.id}
                    className={`flex gap-4 rounded-2xl border p-3 ${
                      soldOut
                        ? "border-[#1f2937]/[0.06] bg-gray-50/75 opacity-70"
                        : "char-row-inset border-[#1f2937]/[0.09] bg-white hover:border-[#b93815]/30 hover:bg-[#fff7ed]/40"
                    }`}
                  >
                    <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <DietaryBadge tag={item.dietary_tag} />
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

                      <p
                        className={`text-sm font-semibold tabular-nums ${
                          soldOut ? "text-gray-400" : "text-[#1f2937]"
                        }`}
                      >
                        {formatInr(item.price_inr)}
                      </p>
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
                  </article>
                );
              })}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
