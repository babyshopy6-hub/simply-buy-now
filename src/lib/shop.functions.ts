import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";
import type { Product } from "./products";
import { cached, PUBLIC_TTL } from "@/lib/server-cache";

function serverClient() {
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

type Row = Database["public"]["Tables"]["products"]["Row"];
function toProduct(r: Row): Product {
  return {
    id: r.id,
    slug: r.slug,
    name: r.name,
    category: r.category,
    description: r.description ?? "",
    price: r.price,
    oldPrice: r.old_price,
    image: r.image_url ?? "",
    images: r.images ?? [],
    stock: r.stock ?? 0,
    badge: r.badge,
    highlights: r.highlights ?? [],
    isNew: r.is_new ?? false,
    isFeatured: r.is_featured ?? false,
    shippingType: (r.shipping_type as Product["shippingType"]) ?? "calcule",
    shippingCost: r.shipping_cost ?? null,
    weight: r.weight ?? null,
    deliveryZones: Array.isArray(r.delivery_zones) ? (r.delivery_zones as string[]) : [],
    estimatedDeliveryTime: r.estimated_delivery_time ?? null,
    freeShipping: r.free_shipping ?? false,
  };
}


// Colonnes strictement nécessaires aux listes (on évite la description HTML,
// souvent très lourde : la réponse réseau est bien plus légère sur mobile).
const LIST_COLUMNS =
  "id, slug, name, category, price, old_price, image_url, stock, badge, is_new, is_featured, " +
  "shipping_type, shipping_cost, weight, delivery_zones, estimated_delivery_time, free_shipping, created_at";

export const listProducts = createServerFn({ method: "GET" }).handler(() => cached("listProducts", PUBLIC_TTL, async () => {
  const sb = serverClient();
  const { data, error } = await sb
    .from("products")
    .select(LIST_COLUMNS)
    .eq("is_active", true)
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return ((data ?? []) as unknown as Row[]).map((r) => toProduct({ ...r, description: "", images: [], highlights: [] }));
}));

export const getProductBySlug = createServerFn({ method: "GET" })
  .inputValidator((input) => z.object({ slug: z.string().min(1).max(200) }).parse(input))
  .handler(async ({ data }) => cached(`product:${data.slug}`, PUBLIC_TTL, async () => {
    const sb = serverClient();
    const { data: row, error } = await sb
      .from("products")
      .select("*")
      .eq("slug", data.slug)
      .eq("is_active", true)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!row) return null;

    const product = toProduct(row);
    product.options = await loadProductOptions(sb, row as any);
    product.videos = await loadProductVideos(sb, row.id);
    return product;
  }));

async function loadProductVideos(sb: ReturnType<typeof serverClient>, productId: string) {
  const { data: rows } = await (sb as any)
    .from("product_videos")
    .select("storage_path, sort_order")
    .eq("product_id", productId)
    .order("sort_order", { ascending: true });
  const paths = ((rows ?? []) as { storage_path: string | null }[])
    .map((r) => r.storage_path)
    .filter((p): p is string => !!p);
  if (paths.length === 0) return [];
  const { data } = await sb.storage.from("product-gallery-videos").createSignedUrls(paths, 60 * 60 * 12);
  return (data ?? []).map((d) => d.signedUrl).filter((u): u is string => !!u);
}

/**
 * Construit les options client (Taille, Couleur…) : attributs de la catégorie
 * du produit, restreints aux valeurs cochées par l'admin sur ce produit.
 */
async function loadProductOptions(sb: ReturnType<typeof serverClient>, row: any) {
  const enabled = Array.isArray(row.enabled_attributes) ? (row.enabled_attributes as any[]) : [];
  if (!row.category_id || enabled.length === 0) return [];

  const { data: attrs } = await sb
    .from("product_attributes")
    .select("id, name, slug, input_type, sort_order")
    .eq("category_id", row.category_id)
    .order("sort_order", { ascending: true });
  if (!attrs || attrs.length === 0) return [];

  const { data: vals } = await sb
    .from("product_attribute_values")
    .select("attribute_id, value, meta, sort_order")
    .in("attribute_id", attrs.map((a: any) => a.id))
    .order("sort_order", { ascending: true });

  const options = [] as NonNullable<Product["options"]>;
  for (const attr of attrs as any[]) {
    const picked = enabled.find((e: any) => e?.attribute_slug === attr.slug);
    const selected: string[] = Array.isArray(picked?.values) ? picked.values : [];
    if (selected.length === 0) continue;
    const known = (vals ?? []).filter((v: any) => v.attribute_id === attr.id);
    const values = selected.map((value) => {
      const meta = (known.find((v: any) => v.value === value)?.meta ?? {}) as Record<string, any>;
      return { value, hex: (meta.hex as string | undefined) ?? null };
    });
    options.push({ slug: attr.slug, name: attr.name, inputType: attr.input_type, values });
  }
  return options;
}


export const getSiteSettings = createServerFn({ method: "GET" }).handler(() => cached("siteSettings", PUBLIC_TTL, async () => {
  const sb = serverClient();
  const { data, error } = await sb.from("site_settings").select("key, value");
  if (error) throw new Error(error.message);
  const out: Record<string, string> = {};
  for (const row of data ?? []) {
    const v = row.value as unknown;
    out[row.key] = typeof v === "string" ? v : JSON.stringify(v);
  }
  // Moyens de paiement : on n'envoie JAMAIS la valeur (lien / numéro) au navigateur,
  // seulement son type (« link », « number » ou vide). Le lien est révélé au clic par /api/public/pay.
  const { PAY_METHODS, payKind, readPaymentValue } = await import("./payment.server");
  for (const k of Object.keys(out)) if (k.startsWith("pay_")) delete out[k];
  const kinds = await Promise.all(PAY_METHODS.map((m) => readPaymentValue(m).then(payKind).catch(() => "" as const)));
  PAY_METHODS.forEach((m, i) => {
    out[`pay_${m}`] = kinds[i];
  });
  // Paiement avec preuve disponible seulement quand la base a reçu la migration correspondante.
  const { paymentProofReady } = await import("./payment.server");
  out.payments_ready = (await paymentProofReady().catch(() => false)) ? "1" : "";
  return out;
}));

const orderInput = z.object({
  // Limites de taille : bloquent les envois géants (attaques par saturation de la base).
  customer_name: z.string().trim().min(2).max(120),
  customer_phone: z.string().trim().min(6).max(30),
  customer_address: z.string().trim().min(2).max(300),
  customer_notes: z.string().max(1000).optional(),
  items: z.array(z.object({
    slug: z.string().max(200),
    name: z.string().max(300),
    price: z.number().int().nonnegative(),
    qty: z.number().int().positive().max(50),
    image: z.string().max(2000).optional(),
    options: z.record(z.string().max(60), z.string().max(120)).optional(),
  })).min(1).max(30),
  shipping_fee: z.number().int().nonnegative().max(1_000_000),
  zone_slug: z.string().max(60).optional(),
  hp: z.string().max(200).optional(),
});


export const createOrder = createServerFn({ method: "POST" })
  .inputValidator((d) => orderInput.parse(d))
  .handler(async ({ data }) => {
    // Extract client IP from request headers (Cloudflare / standard proxies).
    let clientIp: string | null = null;
    try {
      const req = getRequest();
      const h = req?.headers;
      if (h) {
        const cf = h.get("cf-connecting-ip");
        const xff = h.get("x-forwarded-for");
        const real = h.get("x-real-ip");
        clientIp = cf || (xff ? xff.split(",")[0]?.trim() ?? null : null) || real || null;
      }
    } catch { /* ignore */ }

    const sb = serverClient();
    const { data: rows, error } = await sb.rpc("place_order", {
      p_customer_name: data.customer_name,
      p_customer_phone: data.customer_phone,
      p_customer_address: data.customer_address,
      p_customer_notes: data.customer_notes ?? "",
      p_shipping_fee: data.shipping_fee,
      p_items: data.items as unknown as never,
      p_honeypot: data.hp ?? null,
      p_client_ip: clientIp,
      p_zone_slug: data.zone_slug ?? null,
    } as never);

    if (error) throw new Error(error.message);
    const row = Array.isArray(rows) ? rows[0] : rows;
    if (!row) throw new Error("Order creation failed");

    // BABI : prévient le gérant sur Telegram. Jamais bloquant pour le client (6 s maximum, erreurs ignorées).
    try {
      const origin = new URL(getRequest().url).origin;
      const { notifyNewOrder } = await import("./babi.server");
      await Promise.race([
        notifyNewOrder(row.order_number as string, origin),
        new Promise((resolve) => setTimeout(resolve, 6000)),
      ]);
    } catch (e) {
      console.error("[BABI] alerte nouvelle commande", e);
    }

    return { orderNumber: row.order_number as string, total: row.total as number };
  });

