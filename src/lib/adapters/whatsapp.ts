import crypto from "node:crypto";

export interface DispatchResult {
  ok: boolean;
  mode: "whatsapp_cloud" | "mock";
  messageId: string;
  channel: "whatsapp" | "email";
  detail?: string;
}

export async function sendWhatsAppTextMessage(params: {
  toE164: string;
  body: string;
}): Promise<DispatchResult> {
  const token = process.env.WHATSAPP_API_TOKEN?.trim();
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  const cleanTo = params.toE164.replace(/\D+/g, "");

  if (token && phoneNumberId) {
    try {
      const res = await fetch(
        `https://graph.facebook.com/v21.0/${encodeURIComponent(phoneNumberId)}/messages`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            messaging_product: "whatsapp",
            to: cleanTo,
            type: "text",
            text: { body: params.body },
          }),
        }
      );
      const data = (await res.json().catch(() => ({}))) as {
        messages?: Array<{ id?: string }>;
        error?: { message?: string };
      };
      if (res.ok) {
        return {
          ok: true,
          mode: "whatsapp_cloud",
          messageId: data.messages?.[0]?.id || `wa-${Date.now()}`,
          channel: "whatsapp",
        };
      }
      return {
        ok: false,
        mode: "whatsapp_cloud",
        messageId: "",
        channel: "whatsapp",
        detail: data.error?.message || `HTTP ${res.status}`,
      };
    } catch (err) {
      return {
        ok: false,
        mode: "whatsapp_cloud",
        messageId: "",
        channel: "whatsapp",
        detail: err instanceof Error ? err.message : "WhatsApp API error",
      };
    }
  }

  const mockId = `mock-wa-${crypto.randomBytes(4).toString("hex")}`;
  console.info(`[whatsapp:mock] -> +${cleanTo}: ${params.body}`);
  return {
    ok: true,
    mode: "mock",
    messageId: mockId,
    channel: "whatsapp",
    detail: "WhatsApp Cloud API credentials unset; dispatched via local mock.",
  };
}

export async function sendManagerEmailAlert(params: {
  subject: string;
  body: string;
}): Promise<DispatchResult> {
  const email = process.env.MANAGER_ALERT_EMAIL || "manager@charchennai.in";
  const mockId = `mock-email-${crypto.randomBytes(4).toString("hex")}`;
  console.info(`[email:mock] -> ${email} | ${params.subject} | ${params.body}`);
  return {
    ok: true,
    mode: "mock",
    messageId: mockId,
    channel: "email",
    detail: `Alert logged for ${email}`,
  };
}
