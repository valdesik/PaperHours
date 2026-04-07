export interface WebhookConfig {
  enabled: boolean;
  url: string;
  events: string[]; // "entry.created", "entry.updated", "entry.deleted", "timesheet.created"
  secret: string;
}

export function loadWebhookConfig(): WebhookConfig {
  try {
    const stored = localStorage.getItem("webhookConfig");
    if (stored) return JSON.parse(stored);
  } catch {}
  return { enabled: false, url: "", events: ["entry.created"], secret: "" };
}

export function saveWebhookConfig(config: WebhookConfig) {
  localStorage.setItem("webhookConfig", JSON.stringify(config));
}

export async function fireWebhook(
  event: string,
  payload: Record<string, unknown>
): Promise<boolean> {
  const config = loadWebhookConfig();
  if (!config.enabled || !config.url || !config.events.includes(event)) return false;

  try {
    const body = JSON.stringify({
      event,
      timestamp: new Date().toISOString(),
      data: payload,
    });

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };

    if (config.secret) {
      // Simple HMAC-like signature using the secret
      const encoder = new TextEncoder();
      const key = await crypto.subtle.importKey(
        "raw",
        encoder.encode(config.secret),
        { name: "HMAC", hash: "SHA-256" },
        false,
        ["sign"]
      );
      const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(body));
      headers["X-PaperHours-Signature"] = Array.from(new Uint8Array(sig))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
    }

    const resp = await fetch(config.url, {
      method: "POST",
      headers,
      body,
    });

    return resp.ok;
  } catch {
    return false;
  }
}
