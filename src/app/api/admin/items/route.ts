import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { query } from "@/db";
import { purgeMenuEdgeCache } from "@/lib/adapters/cloudflare";
import { requireRole } from "@/lib/auth";

const createItemSchema = z.object({
  category_id: z.string().uuid(),
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(400).optional().nullable(),
  price_inr: z.coerce.number().min(0).max(50_000),
  image_url: z.string().trim().max(500).optional().nullable(),
  dietary_tag: z.enum(["veg", "non_veg", "vegan", "egg"]).optional().nullable(),
  is_special: z.boolean().default(false),
  is_available: z.boolean().default(true),
  sort_order: z.coerce.number().int().default(0),
});

export async function GET() {
  const { errorResponse } = await requireRole(["admin"]);
  if (errorResponse) return errorResponse;

  const res = await query(
    `SELECT mi.id, mi.category_id, mc.name AS category_name,
            mi.name, mi.description, mi.price_inr::float AS price_inr,
            mi.image_url, mi.dietary_tag, mi.is_special, mi.is_available,
            mi.sort_order, mi.updated_at
     FROM menu_items mi
     JOIN menu_categories mc ON mc.id = mi.category_id
     ORDER BY mc.sort_order ASC, mi.sort_order ASC, mi.name ASC`
  );
  return NextResponse.json({ items: res.rows });
}

export async function POST(req: NextRequest) {
  const { errorResponse } = await requireRole(["admin"]);
  if (errorResponse) return errorResponse;

  try {
    const parsed = createItemSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid menu item data." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const res = await query(
      `INSERT INTO menu_items (
        category_id, name, description, price_inr, image_url,
        dietary_tag, is_special, is_available, sort_order, updated_at
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,NOW())
      RETURNING id, category_id, name, description, price_inr::float AS price_inr,
                image_url, dietary_tag, is_special, is_available, sort_order, updated_at`,
      [
        d.category_id,
        d.name,
        d.description ?? null,
        d.price_inr,
        d.image_url || null,
        d.dietary_tag ?? null,
        d.is_special,
        d.is_available,
        d.sort_order,
      ]
    );

    const cachePurge = await purgeMenuEdgeCache();
    return NextResponse.json(
      { item: res.rows[0], cache_purge: cachePurge },
      { status: 201 }
    );
  } catch (err) {
    console.error("[POST /api/admin/items]", err);
    return NextResponse.json(
      { error: "Unable to create menu item." },
      { status: 500 }
    );
  }
}
