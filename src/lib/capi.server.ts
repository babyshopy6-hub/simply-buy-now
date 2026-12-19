import { createHash } from "crypto";
import { META_PIXEL_ID } from "./meta-pixel";

type Contents = { id: string; quantity: number; item_price: number }[];

export type MetaEventInput = {
  event_name: string;
  event_id: string;
  event_source_url?: string;
  value?: number;
  contents?: Contents;
  order_id?: string;
  payment_method?: string;
  user?: { phone?: string; email?: string; name?: string };
  fbp?: string;
  fbc?: string;
};

const sha = (v: string) => createHash("sha256").update(v).digest("hex");

function normalizePhone(raw: string) {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return null;
  // Côte d'Ivoire : ajoute l'indicatif si absent
  return digits.startsWith("225") ? digits : `225${digits.replace(/^0+/, "")}`;
}

/**
 * Envoie un événement serveur-à-serveur à la Conversions API Meta.
 * Reste silencieux (no-op) si META_CAPI_ACCESS_TOKEN n'est pas configuré.
 */
export async function sendMetaEvent(data: MetaEventInput) {
  const token = process.env["META_CAPI_ACCESS_TOKEN"];
  if (!token) return { sent: false, reason: "missing_token" as const };

  const user_data: Record<string, unknown> = {};
  const phone = data.user?.phone ? normalizePhone(data.user.phone) : null;
  if (phone) user_data["ph"] = [sha(phone)];
  if (data.user?.email) user_data["em"] = [sha(data.user.email.trim().toLowerCase())];
  if (data.user?.name) {
    const parts = data.user.name.trim().toLowerCase().split(/\s+/);
    if (parts[0]) user_data["fn"] = [sha(parts[0])];
    if (parts.length > 1) user_data["ln"] = [sha(parts[parts.length - 1]!)];
  }
  if (data.fbp) user_data["fbp"] = data.fbp;
  if (data.fbc) user_data["fbc"] = data.fbc;
  user_data["country"] = [sha("ci")];

  const custom_data: Record<string, unknown> = { currency: "XOF" };
  if (typeof data.value === "number") custom_data["value"] = data.value;
  if (data.contents?.length) {
    custom_data["contents"] = data.contents;
    custom_data["content_ids"] = data.contents.map((c) => c.id);
    custom_data["content_type"] = "product";
    custom_data["num_items"] = data.contents.reduce((s, c) => s + c.quantity, 0);
  }
  if (data.order_id) custom_data["order_id"] = data.order_id;
  if (data.payment_method) custom_data["payment_method"] = data.payment_method;

  const body = {
    data: [
      {
        event_name: data.event_name,
        event_time: Math.floor(Date.now() / 1000),
        event_id: data.event_id,
        event_source_url: data.event_source_url,
        action_source: "website",
        user_data,
        custom_data,
      },
    ],
  };

  try {
    const res = await fetch(
      `https://graph.facebook.com/v21.0/${META_PIXEL_ID}/events?access_token=${encodeURIComponent(token)}`,
      { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) },
    );
    if (!res.ok) {
      console.error("Meta CAPI error", res.status, await res.text());
      return { sent: false, reason: "api_error" as const };
    }
    return { sent: true as const };
  } catch (e) {
    console.error("Meta CAPI failed", e);
    return { sent: false, reason: "network" as const };
  }
}
