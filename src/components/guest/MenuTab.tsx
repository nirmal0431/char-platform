"use client";

import { useMemo, useState } from "react";
import { Flame, Search, Sparkles, X } from "lucide-react";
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
      box: "border-emerald-600",
      text: "text-emerald-800",
    },
    vegan: {
      label: "Vegan",
      dot: "bg-[#0f766e]",
      box: "border-[#0f766e]",
      text: "text-[#0f766e]",
    },
    egg: {
      label: "Egg",
      dot: "bg-amber-600",
      box: "border-amber-600",
      text: "text-amber-800",
    },
    non_veg: {
      label: "Non-Veg",
      dot: "bg-[#b93815]",
      box: "border-[#b93815]",
      text: "text-[#b93815]",
    },
  };
  const c = config[tag];
  return (
    <span className={`inline-flex items-center gap-1.5 text-[11px] font-semibold ${c.text}`}>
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
        const hay = `${item.name} ${item.description || ""} ${item.category_name || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, selectedCategory, dietFilter, search]);

  const grouped = useMemo(() => {
    if (selectedCategory !== "all" || search.trim()) {
      return [{ title: selectedCategory === "specials" ? "Sunset Specials" : "Menu", items: filteredItems }];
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
    <div className="space-y-5 pb-4">
      {/* Search & Diet Toggles */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4b5563]" />
          <input
            id="menu-search-input"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search grills, prawns, mocktails..."
            className="w-full rounded-2xl border border-[#fed7aa] bg-[#fff7ed]/60 py-2.5 pl-10 pr-9 text-sm text-[#1f2937] placeholder:text-[#4b5563]/75 focus:border-[#b93815] focus:bg-white focus:outline-none"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#4b5563] hover:text-[#1f2937]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Category Filter Pills */}
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
          <button
            type="button"
            onClick={() => setSelectedCategory("all")}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              selectedCategory === "all"
                ? "bg-[#b93815] text-white"
                : "border border-[#fed7aa] bg-[#fff7ed] text-[#1f2937] hover:bg-[#ffedd5]"
            }`}
          >
            All Menu
          </button>
          {specials.length > 0 && (
            <button
              type="button"
              onClick={() => setSelectedCategory("specials")}
              className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                selectedCategory === "specials"
                  ? "bg-[#b93815] text-white"
                  : "border border-[#fed7aa] bg-[#fff7ed] text-[#b93815] hover:bg-[#ffedd5]"
              }`}
            >
              <Flame className="h-3.5 w-3.5" />
              Sunset Specials
            </button>
          )}
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                selectedCategory === cat.id
                  ? "bg-[#b93815] text-white"
                  : "border border-gray-200 bg-white text-[#4b5563] hover:border-[#fed7aa] hover:bg-[#fff7ed]"
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        {/* Compact Veg / Non-Veg quick filter */}
        <div className="flex items-center gap-2">
          {(
            [
              { id: "all", label: "All Plates" },
              { id: "veg", label: "Veg & Vegan" },
              { id: "non_veg", label: "Seafood & Grills" },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setDietFilter(opt.id)}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                dietFilter === opt.id
                  ? "bg-[#f0fdfa] text-[#0f766e] border border-[#99f6e4]"
                  : "text-[#4b5563] border border-transparent hover:bg-gray-100"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Featured Sunset Specials Banner (when viewing All with no search) */}
      {selectedCategory === "all" && !search.trim() && specials.length > 0 && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="font-display flex items-center gap-1.5 text-lg font-semibold text-[#1f2937]">
              <Sparkles className="h-4 w-4 text-[#b93815]" />
              <span>Sunset Specials</span>
            </h2>
            <span className="text-xs font-medium text-[#b93815]">
              Fresh off the coals
            </span>
          </div>

          <DragCarousel className="-mx-4 gap-3 px-4 pb-2">
            {specials.slice(0, 5).map((item) => (
              <div
                key={`special-${item.id}`}
                className="char-ticket-card group w-56 hover:w-72 shrink-0 overflow-hidden rounded-2xl border border-[#fed7aa] bg-[#fff7ed] hover:border-[#b93815]/60 hover:shadow-md"
              >
                {item.image_url && (
                  <div className="relative h-32 w-full overflow-hidden bg-orange-100">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.image_url}
                      alt={item.name}
                      loading="lazy"
                      draggable={false}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <span className="absolute left-2.5 top-2.5 rounded-full bg-[#b93815]/95 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
                      Sunset Special
                    </span>
                  </div>
                )}
                <div className="p-3">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-semibold leading-snug text-[#1f2937] line-clamp-1">
                      {item.name}
                    </h3>
                    <span className="shrink-0 text-sm font-bold text-[#b93815]">
                      {formatInr(item.price_inr)}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#4b5563] line-clamp-2">
                    {item.description}
                  </p>
                </div>
              </div>
            ))}
          </DragCarousel>
        </section>
      )}

      {/* Full Categorized Menu List */}
      {grouped.length === 0 ? (
        <div className="rounded-2xl border border-[#fed7aa] bg-[#fff7ed] p-8 text-center">
          <p className="text-sm font-medium text-[#1f2937]">
            No dishes match your filter.
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedCategory("all");
              setDietFilter("all");
              setSearch("");
            }}
            className="mt-3 rounded-full bg-[#b93815] px-4 py-1.5 text-xs font-semibold text-white"
          >
            Show full menu
          </button>
        </div>
      ) : (
        grouped.map((section) => (
          <section key={section.title} className="space-y-3">
            <div className="flex items-baseline justify-between border-b border-[#fed7aa]/70 pb-1.5">
              <h2 className="font-display text-lg font-semibold text-[#1f2937]">
                {section.title}
              </h2>
              <span className="text-xs text-[#4b5563]">
                {section.items.length} items
              </span>
            </div>

            <div className="space-y-3">
              {section.items.map((item) => {
                const soldOut = !item.is_available;
                return (
                  <article
                    key={item.id}
                    className={`flex gap-3.5 rounded-2xl border p-3 ${
                      soldOut
                        ? "border-gray-200 bg-gray-50/80 opacity-75"
                        : "char-row-inset border-[#fed7aa]/80 bg-white hover:border-[#b93815]/40 hover:bg-[#fff7ed]/45"
                    }`}
                  >
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <DietaryBadge tag={item.dietary_tag} />
                        {item.is_special && !soldOut && (
                          <span className="rounded-full bg-[#fff7ed] px-2 py-0.5 text-[10px] font-semibold text-[#b93815] border border-[#fed7aa]">
                            Sunset Special
                          </span>
                        )}
                        {soldOut && (
                          <span className="rounded-full bg-gray-200 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-gray-700">
                            Sold Out
                          </span>
                        )}
                      </div>

                      <h3
                        className={`text-sm font-semibold leading-snug ${
                          soldOut ? "text-gray-500 line-through" : "text-[#1f2937]"
                        }`}
                      >
                        {item.name}
                      </h3>

                      {item.description && (
                        <p className="text-xs leading-relaxed text-[#4b5563] line-clamp-2">
                          {item.description}
                        </p>
                      )}

                      <p
                        className={`pt-0.5 text-sm font-bold ${
                          soldOut ? "text-gray-400" : "text-[#1f2937]"
                        }`}
                      >
                        {formatInr(item.price_inr)}
                      </p>
                    </div>

                    {item.image_url && (
                      <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-[#fff7ed] border border-[#fed7aa]/60">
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
                            <span className="rounded bg-white/90 px-1.5 py-0.5 text-[10px] font-bold uppercase text-gray-900">
                              Sold Out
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
