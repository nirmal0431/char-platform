import { NextRequest, NextResponse } from "next/server";
import { getRedisAdapter } from "./adapters/redis";

export function getClientIp(req: NextRequest): string {
  const cfIp = req.headers.get("cf-connecting-ip");
  if (cfIp) return cfIp.trim();
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  const realIp = req.headers.get("x-real-ip");
  if (realIp) return realIp.trim();
  return "127.0.0.1";
}

/**
 * Enforces IP rate limiting using Upstash Redis (or local memory fallback).
 * Default: max 10 requests per 60 seconds on public write endpoints.
 */
export async function enforceRateLimit(
  req: NextRequest,
  bucket: string,
  limit = 10,
  windowSeconds = 60
): Promise<NextResponse | null> {
  const ip = getClientIp(req);
  const key = `${bucket}:${ip}`;
  const redis = getRedisAdapter();
  const count = await redis.incrementRateLimit(key, windowSeconds);

  if (count > limit) {
    return NextResponse.json(
      {
        error: "Too many requests. Please wait a moment and try again.",
        retryAfterSeconds: windowSeconds,
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(windowSeconds),
        },
      }
    );
  }
  return null;
}
