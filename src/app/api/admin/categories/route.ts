import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { query } from "@/db";
import { purgeMenuEdgeCache } from "@/lib/adapters/cloudflare";
import { requireRole } from "@/lib/auth";

const createCategorySchema = z.object({
  name: z.string().trim().min(1).max(80),
  sort_order: z.coerce.number().int().default(0),
  is_active: z.boolean().default(true),
});

export async function GET() {
  const { errorResponse } = await requireRole(["admin"]);
  if (errorResponse) return errorResponse;

  const res = await query(
    `SELECT id, name, sort_order, is_active FROM menu_categories ORDER BY sort_order ASC, name ASC`
  );
  return NextResponse.json({ categories: res.rows });
}

export async function POST(req: NextRequest) {
  const { errorResponse } = await requireRole(["admin"]);
  if (errorResponse) return errorResponse;

  try {
    const parsed = createCategorySchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid category data." },
        { status: 400 }
      );
    }

    const res = await query(
      `INSERT INTO menu_categories (name, sort_order, is_active)
       VALUES ($1, $2, $3)
       RETURNING id, name, sort_order, is_active`,
      [parsed.data.name, parsed.data.sort_order, parsed.data.is_active]
    );

    const cachePurge = await purgeMenuEdgeCache();
    return NextResponse.json(
      { category: res.rows[0], cache_purge: cachePurge },
      { status: 201 }
    );
  } catch (err) {
    console.error("[POST /api/admin/categories]", err);
    return NextResponse.json(
      { error: "Unable to create category." },
      { status: 500 }
    );
  }
}
