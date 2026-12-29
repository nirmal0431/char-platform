import bcrypt from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { query } from "@/db";
import { attachSessionCookie, signSessionToken } from "@/lib/auth";
import { enforceRateLimit } from "@/lib/rate-limit";

const staffLoginSchema = z.object({
  pin: z.string().trim().min(4).max(12).optional(),
  email: z.string().email().optional(),
  password: z.string().min(4).optional(),
});

export async function POST(req: NextRequest) {
  const limited = await enforceRateLimit(req, "staff-login", 10, 60);
  if (limited) return limited;

  try {
    const body = await req.json();
    const parsed = staffLoginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Enter your staff counter PIN or login credentials." },
        { status: 400 }
      );
    }

    const { pin, email, password } = parsed.data;
    let matchedUser: {
      id: string;
      name: string;
      email: string | null;
      role: "admin" | "staff";
    } | null = null;

    if (pin) {
      const staffRows = await query<{
        id: string;
        name: string;
        email: string | null;
        role: "admin" | "staff";
        pin_hash: string | null;
      }>(
        `SELECT id, name, email, role, pin_hash
         FROM users
         WHERE is_active = TRUE AND pin_hash IS NOT NULL AND role IN ('staff', 'admin')`
      );

      for (const row of staffRows.rows) {
        if (row.pin_hash && (await bcrypt.compare(pin, row.pin_hash))) {
          matchedUser = {
            id: row.id,
            name: row.name,
            email: row.email,
            role: row.role,
          };
          break;
        }
      }
    } else if (email && password) {
      const res = await query<{
        id: string;
        name: string;
        email: string | null;
        role: "admin" | "staff";
        password_hash: string | null;
      }>(
        `SELECT id, name, email, role, password_hash
         FROM users
         WHERE LOWER(email) = LOWER($1) AND is_active = TRUE AND role IN ('staff', 'admin')
         LIMIT 1`,
        [email]
      );
      const user = res.rows[0];
      if (user?.password_hash && (await bcrypt.compare(password, user.password_hash))) {
        matchedUser = {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
        };
      }
    } else {
      return NextResponse.json(
        { error: "Provide a staff PIN or email & password." },
        { status: 400 }
      );
    }

    if (!matchedUser) {
      return NextResponse.json(
        { error: "Invalid counter PIN or credentials." },
        { status: 401 }
      );
    }

    const token = await signSessionToken({
      userId: matchedUser.id,
      name: matchedUser.name,
      email: matchedUser.email,
      role: matchedUser.role,
    });

    const response = NextResponse.json({
      user: {
        userId: matchedUser.id,
        name: matchedUser.name,
        email: matchedUser.email,
        role: matchedUser.role,
      },
    });
    return attachSessionCookie(response, token);
  } catch (err) {
    console.error("[POST /api/staff/login]", err);
    return NextResponse.json(
      { error: "Unable to sign in right now." },
      { status: 500 }
    );
  }
}
