import { supabase } from "@/integrations/supabase/client";

const KEY = "babishop_session_key";

export function getSessionKey(): string | null {
  if (typeof window === "undefined") return null;
  try {
    let k = localStorage.getItem(KEY);
    if (!k) {
      k = (crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`).replace(/-/g, "");
      localStorage.setItem(KEY, k);
    }
    return k;
  } catch {
    return null;
  }
}

export type TrackedItem = { slug: string; name: string; qty: number; price: number; option?: string | null };

export async function trackCart(
  items: TrackedItem[],
  total: number,
  customer?: { name?: string | null; email?: string | null; phone?: string | null },
) {
  const key = getSessionKey();
  if (!key) return;
  try {
    await supabase.rpc("track_cart", {
      p_session_key: key,
      p_items: items as never,
      p_total: Math.max(0, Math.round(total)),
      p_name: customer?.name?.slice(0, 120) || undefined,
      p_email: customer?.email?.slice(0, 160) || undefined,
      p_phone: customer?.phone?.slice(0, 40) || undefined,
    });
  } catch {
    /* tracking must never break the shop */
  }
}

export async function markCartOrdered(orderNumber: string) {
  const key = getSessionKey();
  if (!key) return;
  try {
    await supabase.rpc("mark_cart_ordered", { p_session_key: key, p_order_number: orderNumber });
  } catch {
    /* ignore */
  }
}
