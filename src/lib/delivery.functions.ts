import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type DeliveryCity = { id: string; name: string; sort_order: number };
export type DeliveryZone = {
  id: string;
  name: string;
  slug: string;
  carrier_name: string;
  fee: number;
  eta: string;
  sort_order: number;
  is_active: boolean;
  cities: DeliveryCity[];
};

function publicClient() {
  const url = process.env.SUPABASE_URL!;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY!;
  return createClient(url, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input: any, init: any) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
}

async function requireAdmin(supabase: any, userId: string) {
  const { data, error } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Forbidden: admin only");
}

/** Zones de livraison (avec villes) — lecture publique pour le tunnel de commande. */
export const listDeliveryZones = createServerFn({ method: "GET" }).handler(async () => {
  const sb = publicClient();
  const { data: zones, error } = await sb
    .from("delivery_zones")
    .select("id, name, slug, carrier_name, fee, eta, sort_order, is_active")
    .eq("is_active", true)
    .order("sort_order", { ascending: true });
  if (error) throw new Error(error.message);
  const { data: cities, error: e2 } = await sb
    .from("delivery_cities")
    .select("id, zone_id, name, sort_order")
    .order("sort_order", { ascending: true });
  if (e2) throw new Error(e2.message);

  return (zones ?? []).map((z: any) => ({
    ...z,
    cities: (cities ?? [])
      .filter((c: any) => c.zone_id === z.id)
      .map((c: any) => ({ id: c.id, name: c.name, sort_order: c.sort_order })),
  })) as DeliveryZone[];
});

/**
 * Le client peut saisir une ville absente de la liste : elle est ajoutée
 * automatiquement à la zone choisie (dédoublonnée, insensible à la casse).
 */
export const suggestDeliveryCity = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        zone_slug: z.string().min(1).max(60),
        name: z
          .string()
          .trim()
          .min(2, "Ville trop courte")
          .max(60, "Ville trop longue")
          .regex(/^[\p{L}\p{M}0-9 '’\-.]+$/u, "Caractères non autorisés"),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: zone, error: ze } = await supabaseAdmin
      .from("delivery_zones")
      .select("id")
      .eq("slug", data.zone_slug)
      .eq("is_active", true)
      .maybeSingle();
    if (ze) throw new Error(ze.message);
    if (!zone) throw new Error("Zone de livraison inconnue");

    const name = data.name.replace(/\s+/g, " ").trim();
    const { data: existing } = await supabaseAdmin
      .from("delivery_cities")
      .select("id, name")
      .eq("zone_id", zone.id)
      .ilike("name", name)
      .maybeSingle();
    if (existing) return { id: existing.id, name: existing.name, created: false };

    const { count } = await supabaseAdmin
      .from("delivery_cities")
      .select("id", { count: "exact", head: true })
      .eq("zone_id", zone.id);

    const { data: row, error } = await supabaseAdmin
      .from("delivery_cities")
      .insert({ zone_id: zone.id, name, sort_order: (count ?? 0) + 100 })
      .select("id, name")
      .single();
    if (error) throw new Error(error.message);
    return { id: row.id, name: row.name, created: true };
  });

/** Admin : toutes les zones, actives ou non. */
export const adminListDeliveryZones = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdmin(context.supabase, context.userId);
    const { data: zones, error } = await context.supabase
      .from("delivery_zones" as any)
      .select("id, name, slug, carrier_name, fee, eta, sort_order, is_active")
      .order("sort_order", { ascending: true });
    if (error) throw new Error(error.message);
    const { data: cities, error: e2 } = await context.supabase
      .from("delivery_cities" as any)
      .select("id, zone_id, name, sort_order")
      .order("sort_order", { ascending: true });
    if (e2) throw new Error(e2.message);
    return (zones ?? []).map((z: any) => ({
      ...z,
      cities: (cities ?? [])
        .filter((c: any) => c.zone_id === z.id)
        .map((c: any) => ({ id: c.id, name: c.name, sort_order: c.sort_order })),
    })) as DeliveryZone[];
  });

const zoneInput = z.object({
  id: z.string().uuid().optional(),
  name: z.string().min(1),
  slug: z.string().min(1).regex(/^[a-z0-9-]+$/, "slug: minuscules, chiffres, tirets"),
  carrier_name: z.string().default(""),
  fee: z.number().int().nonnegative().default(0),
  eta: z.string().default(""),
  sort_order: z.number().int().default(0),
  is_active: z.boolean().default(true),
});

export const adminUpsertDeliveryZone = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => zoneInput.parse(d))
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    const table = context.supabase.from("delivery_zones" as any);
    const payload = {
      name: data.name,
      slug: data.slug,
      carrier_name: data.carrier_name,
      fee: data.fee,
      eta: data.eta,
      sort_order: data.sort_order,
      is_active: data.is_active,
    };
    if (data.id) {
      const { data: row, error } = await table.update(payload).eq("id", data.id).select("*").single();
      if (error) throw new Error(error.message);
      return row;
    }
    const { data: row, error } = await table.insert(payload).select("*").single();
    if (error) throw new Error(error.message);
    return row;
  });

export const adminDeleteDeliveryZone = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    const { error } = await context.supabase.from("delivery_zones" as any).delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminAddDeliveryCity = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ zone_id: z.string().uuid(), name: z.string().min(1), sort_order: z.number().int().default(0) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    const { data: row, error } = await context.supabase
      .from("delivery_cities" as any)
      .insert(data)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return row;
  });

export const adminDeleteDeliveryCity = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    const { error } = await context.supabase.from("delivery_cities" as any).delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
