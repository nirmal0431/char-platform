import bcrypt from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { query } from "@/db";
import { attachSessionCookie, signSessionToken } from "@/lib/auth";
import { enforceRateLimit } from "@/lib/rate-limit";

const adminLoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

export async function POST(req: NextRequest) {
  const limited = await enforceRateLimit(req, "admin-login", 10, 60);
  if (limited) return limited;

  try {
    const body = await req.json();
    const parsed = adminLoginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Enter a valid owner email and password." },
        { status: 400 }
      );
    }

    const res = await query<{
      id: string;
      name: string;
      email: string;
      role: "admin";
      password_hash: string | null;
    }>(
      `SELECT id, name, email, role, password_hash
       FROM users
       WHERE LOWER(email) = LOWER($1) AND role = 'admin' AND is_active = TRUE
       LIMIT 1`,
      [parsed.data.email]
    );

    const admin = res.rows[0];
    if (
      !admin?.password_hash ||
      !(await bcrypt.compare(parsed.data.password, admin.password_hash))
    ) {
      return NextResponse.json(
        { error: "Invalid owner email or password." },
        { status: 401 }
      );
    }

    const token = await signSessionToken({
      userId: admin.id,
      name: admin.name,
      email: admin.email,
      role: "admin",
    });

    const response = NextResponse.json({
      user: {
        userId: admin.id,
        name: admin.name,
        email: admin.email,
        role: "admin",
      },
    });
    return attachSessionCookie(response, token);
  } catch (err) {
    console.error("[POST /api/admin/login]", err);
    return NextResponse.json(
      { error: "Unable to sign in right now." },
      { status: 500 }
    );
  }
}
