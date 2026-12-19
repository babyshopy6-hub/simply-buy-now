// Lecture côté serveur uniquement des moyens de paiement (pay_wave, pay_orange, pay_mtn, pay_card).
// Ces valeurs ne sont jamais envoyées avec les réglages publics : le navigateur ne reçoit
// que le « type » (lien ou numéro), et le lien n'est révélé qu'au moment du clic, par redirection.
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

export const PAY_METHODS = ["wave", "orange", "mtn", "card"] as const;
export type PayMethodKey = (typeof PAY_METHODS)[number];

export function isPayMethod(m: string): m is PayMethodKey {
  return (PAY_METHODS as readonly string[]).includes(m);
}

/** Trouve le lien dans un texte collé (ex. tout le SMS Wave). Uniquement https. */
export function extractPayLink(value: string): string | null {
  const m = (value ?? "").match(/https:\/\/[^\s"'<>]+/i);
  return m ? m[0].replace(/[.,;:!?)\]]+$/, "") : null;
}

/** Numéro de téléphone lisible (chiffres, espaces, +), sinon null. */
export function extractPayNumber(value: string): string | null {
  const v = (value ?? "").trim();
  return /^\+?[\d\s.-]{8,20}$/.test(v) ? v : null;
}

export function payKind(value: string): "link" | "number" | "" {
  if (extractPayLink(value)) return "link";
  if (extractPayNumber(value)) return "number";
  return "";
}

export function anonClient() {
  const url = process.env.SUPABASE_URL!;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY!;
  return createClient<Database>(url, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
}

function asText(v: unknown): string {
  if (typeof v === "string") {
    if (v.startsWith('"') && v.endsWith('"')) {
      try {
        return String(JSON.parse(v));
      } catch {
        return v;
      }
    }
    return v;
  }
  return v == null ? "" : String(v);
}

/**
 * Valeur brute d'un moyen de paiement.
 * 1) Fonction SQL get_payment_value (après la migration qui masque les lignes pay_* au public).
 * 2) Sinon, lecture directe (avant la migration).
 */
export async function readPaymentValue(method: PayMethodKey): Promise<string> {
  const sb = anonClient();
  const rpc = await (sb.rpc as unknown as (fn: string, args: Record<string, string>) => Promise<{ data: unknown; error: unknown }>)(
    "get_payment_value",
    { _method: method },
  );
  if (!rpc.error) return asText(rpc.data);
  const { data } = await sb.from("site_settings").select("value").eq("key", `pay_${method}`).maybeSingle();
  return asText(data?.value);
}

/** Vrai quand la base contient les fonctions du paiement avec preuve (migration 20261219130000). */
export async function paymentProofReady(): Promise<boolean> {
  const sb = anonClient();
  const res = await (sb.rpc as unknown as (f: string, a: Record<string, string>) => Promise<{ error: unknown }>)(
    "order_payment_status",
    { p_order_number: "-", p_phone: "00000000" },
  );
  return !res.error;
}
