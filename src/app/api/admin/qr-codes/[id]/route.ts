import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { query } from "@/db";
import { requireRole } from "@/lib/auth";

const updateQrSchema = z.object({
  zone: z.enum(["Beach Cushions", "Dining Tables", "Truck Counter"]).optional(),
  label: z.string().trim().min(2).max(80).optional(),
  is_active: z.boolean().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await requireRole(["admin"]);
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const parsed = updateQrSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid QR update." }, { status: 400 });
  }

  const res = await query(
    `UPDATE qr_codes
     SET zone = COALESCE($2, zone),
         label = COALESCE($3, label),
         is_active = COALESCE($4, is_active)
     WHERE id = $1
     RETURNING id, code, zone, label, is_active, created_at`,
    [
      id,
      parsed.data.zone ?? null,
      parsed.data.label ?? null,
      parsed.data.is_active ?? null,
    ]
  );
  if (!res.rows[0]) {
    return NextResponse.json({ error: "QR code not found." }, { status: 404 });
  }
  return NextResponse.json({ qr_code: res.rows[0] });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await requireRole(["admin"]);
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const res = await query(`DELETE FROM qr_codes WHERE id = $1 RETURNING id`, [
    id,
  ]);
  if (!res.rows[0]) {
    return NextResponse.json({ error: "QR code not found." }, { status: 404 });
  }
  return NextResponse.json({ deleted: id });
}
