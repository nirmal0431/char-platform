"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  CloudLightning,
  Flame,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import { formatInr } from "@/lib/time";
import type { DietaryTag, MenuCategoryDTO, MenuItemDTO } from "@/lib/types";

export function MenuManager() {
  const [categories, setCategories] = useState<MenuCategoryDTO[]>([]);
  const [items, setItems] = useState<MenuItemDTO[]>([]);
  const [purgeBanner, setPurgeBanner] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // New Category form
  const [newCatName, setNewCatName] = useState("");

  // New Item form
  const [catId, setCatId] = useState("");
  const [itemName, setItemName] = useState("");
  const [description, setDescription] = useState("");
  const [priceInr, setPriceInr] = useState("");
  const [dietaryTag, setDietaryTag] = useState<DietaryTag>("non_veg");
  const [isSpecial, setIsSpecial] = useState(false);
  const [imageUrl, setImageUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadMenu = useCallback(async () => {
    const [cRes, iRes] = await Promise.all([
      fetch("/api/admin/categories", { cache: "no-store" }),
      fetch("/api/admin/items", { cache: "no-store" }),
    ]);
    if (cRes.ok) {
      const cData = (await cRes.json()) as { categories: MenuCategoryDTO[] };
      setCategories(cData.categories);
      if (!catId && cData.categories[0]) {
        setCatId(cData.categories[0].id);
      }
    }
    if (iRes.ok) {
      const iData = (await iRes.json()) as { items: MenuItemDTO[] };
      setItems(iData.items);
    }
  }, [catId]);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/admin/categories", { cache: "no-store" }).then((r) =>
        r.ok ? r.json() : null
      ),
      fetch("/api/admin/items", { cache: "no-store" }).then((r) =>
        r.ok ? r.json() : null
      ),
    ]).then(([cData, iData]) => {
      if (!active) return;
      if (cData?.categories) {
        const cats = cData.categories as MenuCategoryDTO[];
        setCategories(cats);
        setCatId((prev) => prev || cats[0]?.id || "");
      }
      if (iData?.items) {
        setItems(iData.items as MenuItemDTO[]);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  function showPurge(cachePurge?: { mode?: string; ok?: boolean }) {
    if (!cachePurge) return;
    setPurgeBanner(
      `Cloudflare Edge Cache purged (${cachePurge.mode || "mock"}) — live /menu updated.`
    );
  }

  async function handleAddCategory(e: React.FormEvent) {
    e.preventDefault();
    if (!newCatName.trim()) return;
    setError(null);
    const res = await fetch("/api/admin/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: newCatName.trim(),
        sort_order: categories.length + 1,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Failed to add category.");
      return;
    }
    setNewCatName("");
    showPurge(data.cache_purge);
    await loadMenu();
  }

  async function handleUploadImage(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/admin/upload", {
        method: "POST",
        body: fd,
      });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        setError(data.error || "WebP upload failed.");
        return;
      }
      setImageUrl(data.url);
    } finally {
      setUploading(false);
    }
  }

  async function handleCreateItem(e: React.FormEvent) {
    e.preventDefault();
    if (!catId || !itemName.trim() || !priceInr) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category_id: catId,
          name: itemName.trim(),
          description: description.trim() || null,
          price_inr: Number(priceInr),
          image_url: imageUrl.trim() || null,
          dietary_tag: dietaryTag,
          is_special: isSpecial,
          is_available: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save item.");
        return;
      }
      setItemName("");
      setDescription("");
      setPriceInr("");
      setImageUrl("");
      setIsSpecial(false);
      showPurge(data.cache_purge);
      await loadMenu();
    } finally {
      setSaving(false);
    }
  }

  async function toggleSoldOut(item: MenuItemDTO) {
    const res = await fetch(`/api/admin/items/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_available: !item.is_available }),
    });
    const data = await res.json();
    if (res.ok) {
      showPurge(data.cache_purge);
      await loadMenu();
    }
  }

  async function toggleSpecial(item: MenuItemDTO) {
    const res = await fetch(`/api/admin/items/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_special: !item.is_special }),
    });
    const data = await res.json();
    if (res.ok) {
      showPurge(data.cache_purge);
      await loadMenu();
    }
  }

  async function deleteItem(id: string) {
    const res = await fetch(`/api/admin/items/${id}`, { method: "DELETE" });
    const data = await res.json();
    if (res.ok) {
      showPurge(data.cache_purge);
      await loadMenu();
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-2xl font-semibold text-[#1f2937]">
            Live Menu CMS
          </h2>
          <p className="text-xs text-[#4b5563]">
            Every save or 1-tap Sold Out toggle automatically purges the
            Cloudflare Edge Cache for /menu.
          </p>
        </div>
      </div>

      {purgeBanner && (
        <div className="flex items-center gap-2 rounded-2xl border border-[#99f6e4] bg-[#f0fdfa] px-4 py-2.5 text-xs font-semibold text-[#0f766e]">
          <CloudLightning className="h-4 w-4 shrink-0" />
          <span>{purgeBanner}</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-700"
        >
          {error}
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-3">
        {/* Add Item + Add Category Forms */}
        <div className="space-y-5 lg:col-span-1">
          <form
            onSubmit={handleCreateItem}
            className="space-y-3 rounded-2xl border border-[#fed7aa] bg-[#fff7ed]/60 p-4"
          >
            <h3 className="font-display text-base font-semibold text-[#1f2937]">
              Add Menu Dish
            </h3>

            <select
              value={catId}
              onChange={(e) => setCatId(e.target.value)}
              required
              className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs font-medium text-[#1f2937]"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <input
              type="text"
              required
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              placeholder="Dish name (e.g. Charred Garlic Squid)"
              className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs text-[#1f2937]"
            />

            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short appetizing coastal description"
              className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs text-[#1f2937]"
            />

            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                required
                min={0}
                step="1"
                value={priceInr}
                onChange={(e) => setPriceInr(e.target.value)}
                placeholder="Price (₹)"
                className="rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs text-[#1f2937]"
              />
              <select
                value={dietaryTag}
                onChange={(e) => setDietaryTag(e.target.value as DietaryTag)}
                className="rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs text-[#1f2937]"
              >
                <option value="non_veg">Non-Veg</option>
                <option value="veg">Veg</option>
                <option value="vegan">Vegan</option>
                <option value="egg">Egg</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[#b93815]/50 bg-white px-3 py-2 text-xs font-semibold text-[#b93815] hover:bg-[#fff7ed]">
                <Upload className="h-3.5 w-3.5" />
                <span>
                  {uploading ? "Converting to WebP..." : "Upload Photo (Auto WebP)"}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleUploadImage}
                  className="hidden"
                />
              </label>
              {imageUrl && (
                <p className="truncate font-mono text-[10px] text-[#0f766e]">
                  Uploaded: {imageUrl}
                </p>
              )}
            </div>

            <label className="flex items-center gap-2 text-xs font-medium text-[#1f2937]">
              <input
                type="checkbox"
                checked={isSpecial}
                onChange={(e) => setIsSpecial(e.target.checked)}
                className="accent-[#b93815]"
              />
              Highlight as Sunset Special
            </label>

            <button
              type="submit"
              disabled={saving}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#b93815] py-2.5 text-xs font-semibold text-white hover:bg-[#9a2d10] disabled:opacity-60"
            >
              <Plus className="h-4 w-4" />
              {saving ? "Saving & Purging Cache..." : "Save Dish to Live Menu"}
            </button>
          </form>

          <form
            onSubmit={handleAddCategory}
            className="space-y-2.5 rounded-2xl border border-gray-200 bg-white p-4"
          >
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#4b5563]">
              Add Category
            </h3>
            <div className="flex gap-2">
              <input
                type="text"
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="e.g. Weekend Specials"
                className="flex-1 rounded-xl border border-gray-300 px-3 py-2 text-xs text-[#1f2937]"
              />
              <button
                type="submit"
                className="rounded-xl bg-[#0f766e] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0d5e58]"
              >
                Add
              </button>
            </div>
          </form>
        </div>

        {/* Live Menu Items Table with 1-Tap Sold Out Toggle */}
        <div className="space-y-3 lg:col-span-2">
          {items.map((item) => (
            <div
              key={item.id}
              className="char-row-inset flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gray-200 bg-white p-3.5 hover:border-[#fed7aa]"
            >
              <div className="flex min-w-0 flex-1 items-center gap-3">
                {item.image_url && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={item.image_url}
                    alt={item.name}
                    className={`h-14 w-14 shrink-0 rounded-xl object-cover border border-[#fed7aa] ${
                      item.is_available ? "" : "grayscale opacity-60"
                    }`}
                  />
                )}
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="truncate text-sm font-bold text-[#1f2937]">
                      {item.name}
                    </p>
                    <span className="rounded-full bg-[#fff7ed] px-2 py-0.5 text-[10px] font-semibold text-[#b93815]">
                      {item.category_name}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-[#4b5563]">
                    {formatInr(item.price_inr)} · {item.dietary_tag || "—"}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void toggleSpecial(item)}
                  title="Toggle Sunset Special"
                  className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-semibold border transition ${
                    item.is_special
                      ? "border-[#fed7aa] bg-[#fff7ed] text-[#b93815]"
                      : "border-gray-200 bg-white text-gray-500"
                  }`}
                >
                  <Flame className="h-3.5 w-3.5" />
                  Special
                </button>

                <button
                  type="button"
                  onClick={() => void toggleSoldOut(item)}
                  className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                    item.is_available
                      ? "bg-[#f0fdfa] text-[#0f766e] border border-[#99f6e4] hover:bg-[#ccfbf1]"
                      : "bg-red-50 text-red-700 border border-red-200 hover:bg-red-100"
                  }`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {item.is_available ? "Available" : "Sold Out"}
                </button>

                <button
                  type="button"
                  onClick={() => void deleteItem(item.id)}
                  aria-label={`Delete ${item.name}`}
                  className="rounded-xl p-1.5 text-gray-400 hover:bg-red-50 hover:text-red-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
