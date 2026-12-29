import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { query } from "@/db";
import { requireRole } from "@/lib/auth";

const createQrSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2)
    .max(24)
    .regex(/^[A-Za-z0-9-]+$/, "Code may only contain letters, digits, and hyphens"),
  zone: z.enum(["Beach Cushions", "Dining Tables", "Truck Counter"]),
  label: z.string().trim().min(2).max(80),
  is_active: z.boolean().default(true),
});

export async function GET() {
  const { errorResponse } = await requireRole(["admin"]);
  if (errorResponse) return errorResponse;

  const res = await query(
    `SELECT qr.id, qr.code, qr.zone, qr.label, qr.is_active, qr.created_at,
            COUNT(ae.id) FILTER (WHERE ae.event_type = 'qr_scan')::int AS total_scans
     FROM qr_codes qr
     LEFT JOIN analytics_events ae ON ae.qr_code_id = qr.id
     GROUP BY qr.id
     ORDER BY qr.zone ASC, qr.code ASC`
  );
  return NextResponse.json({ qr_codes: res.rows });
}

export async function POST(req: NextRequest) {
  const { errorResponse } = await requireRole(["admin"]);
  if (errorResponse) return errorResponse;

  try {
    const parsed = createQrSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid QR code payload." },
        { status: 400 }
      );
    }

    const code = parsed.data.code.toUpperCase();
    const res = await query(
      `INSERT INTO qr_codes (code, zone, label, is_active)
       VALUES ($1, $2, $3, $4)
       RETURNING id, code, zone, label, is_active, created_at`,
      [code, parsed.data.zone, parsed.data.label, parsed.data.is_active]
    );
    return NextResponse.json({ qr_code: res.rows[0] }, { status: 201 });
  } catch (err) {
    const pgCode = (err as { code?: string })?.code;
    if (pgCode === "23505") {
      return NextResponse.json(
        { error: "That table/zone QR code already exists." },
        { status: 409 }
      );
    }
    console.error("[POST /api/admin/qr-codes]", err);
    return NextResponse.json(
      { error: "Unable to create QR code." },
      { status: 500 }
    );
  }
}
