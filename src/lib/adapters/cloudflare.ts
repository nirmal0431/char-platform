export interface CachePurgeResult {
  ok: boolean;
  mode: "cloudflare" | "mock";
  purgedUrls: string[];
  detail?: string;
}

/**
 * Purges Cloudflare edge cache for /menu and /api/menu whenever admin saves menu updates.
 * Automatically runs in local mock mode when CLOUDFLARE_ZONE_ID or CLOUDFLARE_API_TOKEN are unset.
 */
export async function purgeMenuEdgeCache(): Promise<CachePurgeResult> {
  const zoneId = process.env.CLOUDFLARE_ZONE_ID?.trim();
  const token = process.env.CLOUDFLARE_API_TOKEN?.trim();
  const baseUrl = (
    process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"
  ).replace(/\/$/, "");

  const purgedUrls = [`${baseUrl}/menu`, `${baseUrl}/api/menu`];

  if (!zoneId || !token) {
    console.info(
      `[cloudflare:mock] Edge cache purge simulated for ${purgedUrls.join(", ")}`
    );
    return {
      ok: true,
      mode: "mock",
      purgedUrls,
      detail: "Cloudflare env vars not configured; local mock purge succeeded.",
    };
  }

  try {
    const res = await fetch(
      `https://api.cloudflare.com/client/v4/zones/${encodeURIComponent(zoneId)}/purge_cache`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ files: purgedUrls }),
      }
    );

    const payload = (await res.json().catch(() => ({}))) as {
      success?: boolean;
      errors?: Array<{ message?: string }>;
    };

    if (!res.ok || !payload.success) {
      const msg =
        payload.errors?.map((e) => e.message).join("; ") ||
        `HTTP ${res.status}`;
      console.warn(`[cloudflare] Cache purge failed: ${msg}`);
      return { ok: false, mode: "cloudflare", purgedUrls, detail: msg };
    }

    return { ok: true, mode: "cloudflare", purgedUrls };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unknown network error";
    console.warn(`[cloudflare] Cache purge error: ${msg}`);
    return { ok: false, mode: "cloudflare", purgedUrls, detail: msg };
  }
}
