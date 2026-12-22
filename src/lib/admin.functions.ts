import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";


async function requireAdmin(supabase: any, userId: string) {
  await (await import("./admin-gate.server")).assertAdminGate(); // lien secret obligatoire
  const { data, error } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Forbidden: admin only");
}

export const amIAdmin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    // Sans le laissez-passer du lien secret, on ne dit même pas qu'une admin existe.
    const { getRequest } = await import("@tanstack/react-start/server");
    const { requestHasAdminGate } = await import("./admin-gate.server");
    if (!(await requestHasAdminGate(getRequest()))) {
      return { isAdmin: false, gate: false, userId: context.userId };
    }
    const { data } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    return { isAdmin: !!data, gate: true, userId: context.userId };
  });

// ---- Products ----

const urlish = z.string().refine((s) => /^https?:\/\//.test(s) || s.startsWith("/"), {
  message: "URL invalide (doit commencer par http(s):// ou /)",
});

const productDocument = z.object({
  name: z.string().min(1),
  url: urlish,
  size: z.number().int().nonnegative(),
  type: z.string().min(1),
});

const enabledAttribute = z.object({
  attribute_slug: z.string().min(1),
  values: z.array(z.string()),
});

const productInput = z.object({
  slug: z.string().min(1).regex(/^[a-z0-9-]+$/, "slug: lowercase, digits, dashes only"),
  name: z.string().min(1),
  category: z.string().min(1),
  category_id: z.string().uuid().nullable().optional(),
  enabled_attributes: z.array(enabledAttribute).default([]),
  description: z.string().optional().default(""),
  price: z.number().int().nonnegative(),
  old_price: z.number().int().nonnegative().nullable().optional(),
  image_url: urlish.nullable().optional(),
  images: z.array(urlish).default([]),
  documents: z.array(productDocument).default([]),
  stock: z.number().int().nonnegative().default(0),
  badge: z.string().nullable().optional(),
  highlights: z.array(z.string()).default([]),
  is_new: z.boolean().default(false),
  is_featured: z.boolean().default(false),
  is_active: z.boolean().default(true),
  shipping_type: z.enum(["gratuit", "fixe", "calcule"]).default("calcule"),
  shipping_cost: z.number().int().nonnegative().nullable().optional(),
  weight: z.number().nonnegative().nullable().optional(),
  delivery_zones: z.array(z.string().min(1)).default([]),
  estimated_delivery_time: z.string().nullable().optional(),
  free_shipping: z.boolean().default(false),
});



export const adminListProducts = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdmin(context.supabase, context.userId);
    const supabaseAdmin = context.supabase;
    const { data, error } = await supabaseAdmin
      .from("products")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const adminGetProduct = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    const supabaseAdmin = context.supabase;
    const { data: row, error } = await supabaseAdmin.from("products").select("*").eq("id", data.id).maybeSingle();
    if (error) throw new Error(error.message);
    return row;
  });

export const adminCreateProduct = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => productInput.parse(d))
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    const supabaseAdmin = context.supabase;
    const { data: row, error } = await supabaseAdmin.from("products").insert(data).select("*").single();
    if (error) throw new Error(error.message);
    return row;
  });

export const adminUpdateProduct = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid(), patch: productInput.partial() }).parse(d))
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    const supabaseAdmin = context.supabase;
    const { data: row, error } = await supabaseAdmin
      .from("products")
      .update(data.patch)
      .eq("id", data.id)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return row;
  });

export const adminDeleteProduct = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    const supabaseAdmin = context.supabase;
    const { error } = await supabaseAdmin.from("products").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ---- Orders ----

export const adminListOrders = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdmin(context.supabase, context.userId);
    const supabaseAdmin = context.supabase;
    const cols = "id, order_number, user_id, customer_name, customer_phone, customer_address, customer_notes, subtotal, shipping_fee, total, status, admin_notes, created_at, updated_at, order_items(*)";
    const payCols = ", payment_method, payment_status, payment_txn_id, payment_payer_phone, payment_submitted_at, payment_verified_at";
    const withPay = await supabaseAdmin.from("orders").select(cols + payCols).order("created_at", { ascending: false });
    if (!withPay.error) return withPay.data ?? [];
    // Base pas encore migrée (colonnes de paiement absentes) : liste classique.
    const { data, error } = await supabaseAdmin.from("orders").select(cols).order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return data ?? [];
  });

/** Admin : résultat de la vérification d'un paiement (reçu / non reçu / à revérifier). */
export const adminSetPaymentStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ id: z.string().uuid(), payment_status: z.enum(["paye", "non_recu", "a_verifier"]) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    const patch: Record<string, unknown> = {
      payment_status: data.payment_status,
      payment_verified_at: data.payment_status === "paye" ? new Date().toISOString() : null,
    };
    const { data: current, error: e1 } = await context.supabase.from("orders").select("status").eq("id", data.id).single();
    if (e1) throw new Error(e1.message);
    // Paiement reçu sur une commande nouvelle : elle passe directement « confirmée ».
    if (data.payment_status === "paye" && current?.status === "nouvelle") patch.status = "confirmee";
    const { error } = await context.supabase.from("orders").update(patch as never).eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

const statusEnum = z.enum(["nouvelle", "confirmee", "expediee", "livree", "annulee"]);

export const adminUpdateOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({
      id: z.string().uuid(),
      status: statusEnum.optional(),
      admin_notes: z.string().optional(),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    const supabaseAdmin = context.supabase;
    const patch: { status?: z.infer<typeof statusEnum>; admin_notes?: string } = {};
    if (data.status) patch.status = data.status;
    if (typeof data.admin_notes === "string") patch.admin_notes = data.admin_notes;
    const { data: row, error } = await supabaseAdmin.from("orders").update(patch).eq("id", data.id).select("id, order_number, user_id, customer_name, customer_phone, customer_address, customer_notes, subtotal, shipping_fee, total, status, admin_notes, created_at, updated_at").single();
    if (error) throw new Error(error.message);
    return row;
  });

export const adminDeleteOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    const { error: itemsErr } = await context.supabase.from("order_items").delete().eq("order_id", data.id);
    if (itemsErr) throw new Error(itemsErr.message);
    const { error } = await context.supabase.from("orders").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ---- Settings ----

export const adminListSettings = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdmin(context.supabase, context.userId);
    const supabaseAdmin = context.supabase;
    const { data, error } = await supabaseAdmin.from("site_settings").select("*").order("key");
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const adminUpdateSetting = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ key: z.string().min(1), value: z.string() }).parse(d))
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    const supabaseAdmin = context.supabase;
    const { error } = await supabaseAdmin
      .from("site_settings")
      .upsert({ key: data.key, value: data.value, updated_at: new Date().toISOString() }, { onConflict: "key" });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ---- Users ----

export const adminListUsers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdmin(context.supabase, context.userId);
    const { data: profiles, error } = await context.supabase
      .from("profiles")
      .select("id, email, full_name, phone, created_at")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    const { data: roles, error: rErr } = await context.supabase
      .from("user_roles")
      .select("user_id, role");
    if (rErr) throw new Error(rErr.message);
    const roleMap = new Map<string, string[]>();
    (roles ?? []).forEach((r: any) => {
      const arr = roleMap.get(r.user_id) ?? [];
      arr.push(r.role);
      roleMap.set(r.user_id, arr);
    });
    return (profiles ?? []).map((p: any) => ({ ...p, roles: roleMap.get(p.id) ?? [] }));
  });
