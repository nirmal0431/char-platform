import bcrypt from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { query } from "@/db";
import { requireRole } from "@/lib/auth";

const rotatePinSchema = z.object({
  user_id: z.string().uuid().optional(),
  name: z.string().trim().min(2).max(80).optional(),
  pin: z
    .string()
    .trim()
    .regex(/^\d{4,8}$/, "PIN must be 4 to 8 digits."),
  is_active: z.boolean().optional(),
});

export async function GET() {
  const { errorResponse } = await requireRole(["admin"]);
  if (errorResponse) return errorResponse;

  const res = await query(
    `SELECT id, name, email, role, is_active, created_at
     FROM users
     WHERE role = 'staff'
     ORDER BY created_at ASC`
  );
  return NextResponse.json({ staff: res.rows });
}

export async function POST(req: NextRequest) {
  const { errorResponse } = await requireRole(["admin"]);
  if (errorResponse) return errorResponse;

  try {
    const parsed = rotatePinSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid staff PIN request." },
        { status: 400 }
      );
    }

    const pinHash = await bcrypt.hash(parsed.data.pin, 10);

    if (parsed.data.user_id) {
      const updated = await query(
        `UPDATE users
         SET pin_hash = $2,
             name = COALESCE($3, name),
             is_active = COALESCE($4, is_active)
         WHERE id = $1 AND role = 'staff'
         RETURNING id, name, email, role, is_active, created_at`,
        [
          parsed.data.user_id,
          pinHash,
          parsed.data.name ?? null,
          parsed.data.is_active ?? null,
        ]
      );
      if (!updated.rows[0]) {
        return NextResponse.json({ error: "Staff account not found." }, { status: 404 });
      }
      return NextResponse.json({ staff: updated.rows[0], rotated: true });
    }

    const created = await query(
      `INSERT INTO users (name, role, pin_hash, is_active)
       VALUES ($1, 'staff', $2, TRUE)
       RETURNING id, name, email, role, is_active, created_at`,
      [parsed.data.name || "Counter Cashier", pinHash]
    );
    return NextResponse.json({ staff: created.rows[0], created: true }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/admin/staff-pin]", err);
    return NextResponse.json(
      { error: "Unable to rotate staff PIN." },
      { status: 500 }
    );
  }
}
