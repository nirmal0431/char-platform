import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { query } from "@/db";
import { purgeMenuEdgeCache } from "@/lib/adapters/cloudflare";
import { requireRole } from "@/lib/auth";

const updateCategorySchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  sort_order: z.coerce.number().int().optional(),
  is_active: z.boolean().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await requireRole(["admin"]);
  if (errorResponse) return errorResponse;

  try {
    const { id } = await context.params;
    const parsed = updateCategorySchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid category update." }, { status: 400 });
    }

    const res = await query(
      `UPDATE menu_categories
       SET name = COALESCE($2, name),
           sort_order = COALESCE($3, sort_order),
           is_active = COALESCE($4, is_active)
       WHERE id = $1
       RETURNING id, name, sort_order, is_active`,
      [
        id,
        parsed.data.name ?? null,
        parsed.data.sort_order ?? null,
        parsed.data.is_active ?? null,
      ]
    );
    if (!res.rows[0]) {
      return NextResponse.json({ error: "Category not found." }, { status: 404 });
    }

    const cachePurge = await purgeMenuEdgeCache();
    return NextResponse.json({ category: res.rows[0], cache_purge: cachePurge });
  } catch (err) {
    console.error("[PATCH /api/admin/categories/:id]", err);
    return NextResponse.json({ error: "Update failed." }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await requireRole(["admin"]);
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const res = await query(
    `DELETE FROM menu_categories WHERE id = $1 RETURNING id`,
    [id]
  );
  if (!res.rows[0]) {
    return NextResponse.json({ error: "Category not found." }, { status: 404 });
  }
  const cachePurge = await purgeMenuEdgeCache();
  return NextResponse.json({ deleted: id, cache_purge: cachePurge });
}
