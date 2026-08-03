import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { requireAdminAccess } from "./tracking.server";

export const adminListLeads = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdminAccess(context.supabase, context.userId);
    const supabase = context.supabase;

    const [{ data: profiles, error: pErr }, { data: carts, error: cErr }, { data: orders, error: oErr }] =
      await Promise.all([
        supabase
          .from("profiles")
          .select("id, email, full_name, phone, created_at, contacted_at")
          .order("created_at", { ascending: false }),
        supabase
          .from("cart_sessions")
          .select(
            "id, session_key, user_id, customer_name, customer_email, customer_phone, items, total, last_activity_at, order_number, ordered_at, contacted_at, created_at",
          )
          .order("last_activity_at", { ascending: false })
          .limit(500),
        supabase.from("orders").select("id, user_id, customer_phone, created_at"),
      ]);

    if (pErr) throw new Error(pErr.message);
    if (cErr) throw new Error(cErr.message);
    if (oErr) throw new Error(oErr.message);

    const ordersByUser = new Map<string, number>();
    (orders ?? []).forEach((o: any) => {
      if (o.user_id) ordersByUser.set(o.user_id, (ordersByUser.get(o.user_id) ?? 0) + 1);
    });

    const accounts = (profiles ?? []).map((p: any) => ({
      id: p.id as string,
      email: (p.email ?? null) as string | null,
      full_name: (p.full_name ?? null) as string | null,
      phone: (p.phone ?? null) as string | null,
      created_at: p.created_at as string,
      contacted_at: (p.contacted_at ?? null) as string | null,
      orders_count: ordersByUser.get(p.id) ?? 0,
    }));

    return { accounts, carts: (carts ?? []) as any[] };
  });

export const adminMarkContacted = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        kind: z.enum(["account", "cart"]),
        id: z.string().uuid(),
        reset: z.boolean().optional().default(false),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    await requireAdminAccess(context.supabase, context.userId);
    const table = data.kind === "account" ? "profiles" : "cart_sessions";
    const value = data.reset ? null : new Date().toISOString();
    const { error } = await context.supabase
      .from(table as any)
      .update({ contacted_at: value } as any)
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true, contacted_at: value };
  });

export const adminDeleteCartSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await requireAdminAccess(context.supabase, context.userId);
    const { error } = await context.supabase.from("cart_sessions").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
