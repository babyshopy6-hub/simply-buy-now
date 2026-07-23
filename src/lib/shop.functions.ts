import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";
import type { Product } from "./products";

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
  };
}

export const listProducts = createServerFn({ method: "GET" }).handler(async () => {
  const sb = serverClient();
  const { data, error } = await sb
    .from("products")
    .select("*")
    .eq("is_active", true)
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []).map(toProduct);
});

export const getProductBySlug = createServerFn({ method: "GET" })
  .inputValidator((input) => z.object({ slug: z.string() }).parse(input))
  .handler(async ({ data }) => {
    const sb = serverClient();
    const { data: row, error } = await sb
      .from("products")
      .select("*")
      .eq("slug", data.slug)
      .eq("is_active", true)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return row ? toProduct(row) : null;
  });

export const getSiteSettings = createServerFn({ method: "GET" }).handler(async () => {
  const sb = serverClient();
  const { data, error } = await sb.from("site_settings").select("key, value");
  if (error) throw new Error(error.message);
  const out: Record<string, string> = {};
  for (const row of data ?? []) {
    const v = row.value as unknown;
    out[row.key] = typeof v === "string" ? v : JSON.stringify(v);
  }
  return out;
});

const orderInput = z.object({
  customer_name: z.string().min(2),
  customer_phone: z.string().min(6),
  customer_address: z.string().min(2),
  customer_notes: z.string().optional(),
  items: z.array(z.object({
    slug: z.string(),
    name: z.string(),
    price: z.number().int().nonnegative(),
    qty: z.number().int().positive(),
    image: z.string().optional(),
  })).min(1),
  shipping_fee: z.number().int().nonnegative(),
});

export const createOrder = createServerFn({ method: "POST" })
  .inputValidator((d) => orderInput.parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const subtotal = data.items.reduce((s, i) => s + i.price * i.qty, 0);
    const total = subtotal + data.shipping_fee;
    const orderNumber = "BS-" + Date.now().toString().slice(-8);

    const { data: order, error: e1 } = await supabaseAdmin
      .from("orders")
      .insert({
        order_number: orderNumber,
        customer_name: data.customer_name,
        customer_phone: data.customer_phone,
        customer_address: data.customer_address,
        customer_notes: data.customer_notes ?? null,
        subtotal,
        shipping_fee: data.shipping_fee,
        total,
        status: "nouvelle",
      })
      .select("id, order_number")
      .single();
    if (e1) throw new Error(e1.message);

    const { error: e2 } = await supabaseAdmin.from("order_items").insert(
      data.items.map((i) => ({
        order_id: order.id,
        product_slug: i.slug,
        product_name: i.name,
        unit_price: i.price,
        quantity: i.qty,
        image_url: i.image ?? null,
      })),
    );
    if (e2) throw new Error(e2.message);

    return { orderNumber: order.order_number, total };
  });

