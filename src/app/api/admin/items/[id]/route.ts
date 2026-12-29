import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { query } from "@/db";
import { purgeMenuEdgeCache } from "@/lib/adapters/cloudflare";
import { requireRole } from "@/lib/auth";

const updateItemSchema = z.object({
  category_id: z.string().uuid().optional(),
  name: z.string().trim().min(1).max(120).optional(),
  description: z.string().trim().max(400).optional().nullable(),
  price_inr: z.coerce.number().min(0).max(50_000).optional(),
  image_url: z.string().trim().max(500).optional().nullable(),
  dietary_tag: z.enum(["veg", "non_veg", "vegan", "egg"]).optional().nullable(),
  is_special: z.boolean().optional(),
  is_available: z.boolean().optional(),
  sort_order: z.coerce.number().int().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await requireRole(["admin"]);
  if (errorResponse) return errorResponse;

  try {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = updateItemSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid item update." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const fields: string[] = [];
    const params: unknown[] = [id];
    const pushField = (col: string, val: unknown) => {
      params.push(val);
      fields.push(`${col} = $${params.length}`);
    };

    if (d.category_id !== undefined) pushField("category_id", d.category_id);
    if (d.name !== undefined) pushField("name", d.name);
    if (d.description !== undefined) pushField("description", d.description);
    if (d.price_inr !== undefined) pushField("price_inr", d.price_inr);
    if (d.image_url !== undefined) pushField("image_url", d.image_url);
    if (d.dietary_tag !== undefined) pushField("dietary_tag", d.dietary_tag);
    if (d.is_special !== undefined) pushField("is_special", d.is_special);
    if (d.is_available !== undefined) pushField("is_available", d.is_available);
    if (d.sort_order !== undefined) pushField("sort_order", d.sort_order);

    if (fields.length === 0) {
      return NextResponse.json({ error: "No fields to update." }, { status: 400 });
    }
    fields.push("updated_at = NOW()");

    const res = await query(
      `UPDATE menu_items
       SET ${fields.join(", ")}
       WHERE id = $1
       RETURNING id, category_id, name, description, price_inr::float AS price_inr,
                 image_url, dietary_tag, is_special, is_available, sort_order, updated_at`,
      params
    );

    if (!res.rows[0]) {
      return NextResponse.json({ error: "Menu item not found." }, { status: 404 });
    }

    const cachePurge = await purgeMenuEdgeCache();
    return NextResponse.json({ item: res.rows[0], cache_purge: cachePurge });
  } catch (err) {
    console.error("[PATCH /api/admin/items/:id]", err);
    return NextResponse.json({ error: "Unable to update item." }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await requireRole(["admin"]);
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const res = await query(`DELETE FROM menu_items WHERE id = $1 RETURNING id`, [
    id,
  ]);
  if (!res.rows[0]) {
    return NextResponse.json({ error: "Menu item not found." }, { status: 404 });
  }
  const cachePurge = await purgeMenuEdgeCache();
  return NextResponse.json({ deleted: id, cache_purge: cachePurge });
}
