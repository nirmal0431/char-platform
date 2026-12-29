"use client";

const SESSION_KEY = "char_session_id";

export function getOrCreateSessionId(): string {
  if (typeof window === "undefined") return "ssr";
  try {
    let id = window.sessionStorage.getItem(SESSION_KEY);
    if (!id) {
      id =
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `s-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      window.sessionStorage.setItem(SESSION_KEY, id);
    }
    return id;
  } catch {
    return `s-${Date.now()}`;
  }
}

/**
 * Sends guest analytics asynchronously via navigator.sendBeacon so menu rendering
 * and user interactions are never blocked.
 */
export function trackGuestEvent(
  eventType: string,
  options?: {
    qrCode?: string | null;
    metadata?: Record<string, unknown>;
  }
): void {
  if (typeof window === "undefined") return;
  const payload = JSON.stringify({
    event_type: eventType,
    qr_code: options?.qrCode ?? null,
    session_id: getOrCreateSessionId(),
    metadata: options?.metadata ?? {},
  });

  try {
    if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
      const blob = new Blob([payload], { type: "application/json" });
      const sent = navigator.sendBeacon("/api/events", blob);
      if (sent) return;
    }
  } catch {
    // Fall back to keepalive fetch
  }

  void fetch("/api/events", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: payload,
    keepalive: true,
  }).catch(() => {});
}
