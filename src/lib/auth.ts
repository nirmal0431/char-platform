import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import type { AuthSession, UserRole } from "./types";

export const SESSION_COOKIE_NAME = "char_session";
const SESSION_TTL_SECONDS = 60 * 60 * 12; // 12-hour shift-scoped JWT

function getSecretKey(): Uint8Array {
  const secret =
    process.env.AUTH_SECRET ||
    "char-dev-fallback-secret-replace-in-production-2026";
  return new TextEncoder().encode(secret);
}

export async function signSessionToken(session: AuthSession): Promise<string> {
  return new SignJWT({
    sub: session.userId,
    name: session.name,
    email: session.email,
    role: session.role,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(getSecretKey());
}

export async function verifySessionToken(
  token: string
): Promise<AuthSession | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    const role = payload.role;
    if (role !== "admin" && role !== "staff") return null;
    if (!payload.sub || typeof payload.name !== "string") return null;

    return {
      userId: String(payload.sub),
      name: payload.name,
      email: typeof payload.email === "string" ? payload.email : null,
      role,
    };
  } catch {
    return null;
  }
}

export async function getSessionFromCookies(): Promise<AuthSession | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

export function attachSessionCookie(
  response: NextResponse,
  token: string
): NextResponse {
  const isProd = process.env.NODE_ENV === "production";
  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: isProd,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
  return response;
}

export function clearSessionCookie(response: NextResponse): NextResponse {
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return response;
}

/**
 * Enforces server-side RBAC on protected API routes.
 * Returns either { session } or { errorResponse } (401 / 403).
 */
export async function requireRole(
  allowedRoles: UserRole[]
): Promise<
  | { session: AuthSession; errorResponse: null }
  | { session: null; errorResponse: NextResponse }
> {
  const session = await getSessionFromCookies();
  if (!session) {
    return {
      session: null,
      errorResponse: NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      ),
    };
  }
  if (!allowedRoles.includes(session.role)) {
    return {
      session: null,
      errorResponse: NextResponse.json(
        { error: "Forbidden: insufficient role permissions" },
        { status: 403 }
      ),
    };
  }
  return { session, errorResponse: null };
}
