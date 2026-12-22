import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { cached, PUBLIC_TTL } from "@/lib/server-cache";

async function requireAdmin(supabase: any, userId: string) {
  await (await import("./admin-gate.server")).assertAdminGate(); // lien secret obligatoire
  const { data, error } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Forbidden: admin only");
}

export type AttributeValueDTO = {
  id: string;
  value: string;
  meta: Record<string, any>;
  sort_order: number;
};
export type AttributeDTO = {
  id: string;
  category_id: string;
  name: string;
  slug: string;
  input_type: "select" | "color" | "text";
  affects_variants: boolean;
  sort_order: number;
  values: AttributeValueDTO[];
};
export type CategoryDTO = {
  id: string;
  name: string;
  slug: string;
  sort_order: number;
  image_url: string | null;
  attributes: AttributeDTO[];
};


// Public: list all categories with their attributes and values (used by product form & shop)
export const listCategoriesTree = createServerFn({ method: "GET" }).handler(() => cached("categoriesTree", PUBLIC_TTL, async () => {
  const url = process.env.SUPABASE_URL!;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY!;
  const sb = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input: any, init: any) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
  const { data: cats, error: e1 } = await sb
    .from("product_categories")
    .select("id, name, slug, sort_order, image_url")
    .order("sort_order", { ascending: true });
  if (e1) throw new Error(e1.message);
  const { data: attrs, error: e2 } = await sb
    .from("product_attributes")
    .select("id, category_id, name, slug, input_type, affects_variants, sort_order")
    .order("sort_order", { ascending: true });
  if (e2) throw new Error(e2.message);
  const { data: vals, error: e3 } = await sb
    .from("product_attribute_values")
    .select("id, attribute_id, value, meta, sort_order")
    .order("sort_order", { ascending: true });
  if (e3) throw new Error(e3.message);

  const byAttr = new Map<string, AttributeValueDTO[]>();
  (vals ?? []).forEach((v: any) => {
    const arr = byAttr.get(v.attribute_id) ?? [];
    arr.push({ id: v.id, value: v.value, meta: v.meta ?? {}, sort_order: v.sort_order });
    byAttr.set(v.attribute_id, arr);
  });

  const attrsByCat = new Map<string, AttributeDTO[]>();
  (attrs ?? []).forEach((a: any) => {
    const arr = attrsByCat.get(a.category_id) ?? [];
    arr.push({
      id: a.id,
      category_id: a.category_id,
      name: a.name,
      slug: a.slug,
      input_type: a.input_type,
      affects_variants: a.affects_variants,
      sort_order: a.sort_order,
      values: byAttr.get(a.id) ?? [],
    });
    attrsByCat.set(a.category_id, arr);
  });

  const tree: CategoryDTO[] = (cats ?? []).map((c: any) => ({
    id: c.id,
    name: c.name,
    slug: c.slug,
    sort_order: c.sort_order,
    image_url: c.image_url ?? null,
    attributes: attrsByCat.get(c.id) ?? [],
  }));
  return tree;
}));

// Admin: Category CRUD
const categoryInput = z.object({
  id: z.string().uuid().optional(),
  name: z.string().min(1),
  slug: z
    .string()
    .min(1)
    .regex(/^[a-z0-9-]+$/, "slug: lowercase, digits, dashes"),
  sort_order: z.number().int().default(0),
  image_url: z.string().nullable().optional(),
});

export const adminUpsertCategory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => categoryInput.parse(d))
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    const table = context.supabase.from("product_categories" as any);
    if (data.id) {
      const { data: row, error } = await table.update({ name: data.name, slug: data.slug, sort_order: data.sort_order, image_url: data.image_url ?? null }).eq("id", data.id).select("*").single();
      if (error) throw new Error(error.message);
      return row;
    }
    const { data: row, error } = await table.insert({ name: data.name, slug: data.slug, sort_order: data.sort_order, image_url: data.image_url ?? null }).select("*").single();
    if (error) throw new Error(error.message);
    return row;
  });

export const adminDeleteCategory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    const { error } = await context.supabase.from("product_categories" as any).delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// Admin: Attribute CRUD
const attributeInput = z.object({
  id: z.string().uuid().optional(),
  category_id: z.string().uuid(),
  name: z.string().min(1),
  slug: z
    .string()
    .min(1)
    .regex(/^[a-z0-9-]+$/, "slug: lowercase, digits, dashes"),
  input_type: z.enum(["select", "color", "text"]).default("select"),
  affects_variants: z.boolean().default(true),
  sort_order: z.number().int().default(0),
});

export const adminUpsertAttribute = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => attributeInput.parse(d))
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    const table = context.supabase.from("product_attributes" as any);
    const payload = {
      category_id: data.category_id,
      name: data.name,
      slug: data.slug,
      input_type: data.input_type,
      affects_variants: data.affects_variants,
      sort_order: data.sort_order,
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

export const adminDeleteAttribute = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    const { error } = await context.supabase.from("product_attributes" as any).delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// Admin: Attribute value CRUD
const valueInput = z.object({
  attribute_id: z.string().uuid(),
  value: z.string().min(1),
  meta: z.record(z.string(), z.any()).default({}),
  sort_order: z.number().int().default(0),
});

export const adminAddAttributeValue = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => valueInput.parse(d))
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    const { data: row, error } = await context.supabase
      .from("product_attribute_values" as any)
      .insert(data)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return row;
  });

export const adminDeleteAttributeValue = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    const { error } = await context.supabase.from("product_attribute_values" as any).delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// Admin: replace all variants for a product in one shot
const variantInput = z.object({
  sku: z.string().nullable().optional(),
  price: z.number().int().nonnegative().nullable().optional(),
  stock: z.number().int().nonnegative().default(0),
  options: z.record(z.string(), z.string()),
  image_url: z.string().nullable().optional(),
});

export const adminReplaceVariants = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ product_id: z.string().uuid(), variants: z.array(variantInput) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    const { error: delErr } = await context.supabase.from("product_variants" as any).delete().eq("product_id", data.product_id);
    if (delErr) throw new Error(delErr.message);
    if (data.variants.length > 0) {
      const rows = data.variants.map((v) => ({
        product_id: data.product_id,
        sku: v.sku ?? null,
        price: v.price ?? null,
        stock: v.stock,
        options: v.options,
        image_url: v.image_url ?? null,
      }));
      const { error: insErr } = await context.supabase.from("product_variants" as any).insert(rows);
      if (insErr) throw new Error(insErr.message);
    }
    return { ok: true, count: data.variants.length };
  });

export const adminListVariants = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ product_id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    const { data: rows, error } = await context.supabase
      .from("product_variants" as any)
      .select("*")
      .eq("product_id", data.product_id);
    if (error) throw new Error(error.message);
    return (rows ?? []) as any[];
  });
