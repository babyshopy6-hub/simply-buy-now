import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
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

export type HeroSettings = Database["public"]["Tables"]["hero_settings"]["Row"];

export const getHeroSettings = createServerFn({ method: "GET" }).handler(() => cached("heroSettings", PUBLIC_TTL, async () => {
  const sb = serverClient();
  const { data, error } = await sb
    .from("hero_settings")
    .select("*")
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}));

const heroInput = z.object({
  id: z.string().uuid().optional(),
  badge_text: z.string().max(120),
  title_part1: z.string().max(300),
  title_highlight: z.string().max(200),
  description: z.string().max(1000),
  background_image_url: z.string().max(2000),
  primary_button_text: z.string().max(80),
  primary_button_link: z.string().max(500),
  secondary_button_text: z.string().max(80),
  secondary_button_link: z.string().max(500),
  primary_color: z.string().max(30),
  background_overlay_color: z.string().max(30),
  slides: z.array(z.string().max(2000)).max(12).default([]),
});

async function requireAdmin(supabase: any, userId: string) {
  await (await import("./admin-gate.server")).assertAdminGate(); // lien secret obligatoire
  const { data, error } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Forbidden: admin only");
}

export const adminGetHeroSettings = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdmin(context.supabase, context.userId);
    const { data, error } = await context.supabase
      .from("hero_settings")
      .select("*")
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data;
  });

export const adminUpsertHeroSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => heroInput.parse(d))
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    const patch = { ...data, updated_at: new Date().toISOString() };
    if (data.id) {
      const { data: row, error } = await context.supabase
        .from("hero_settings")
        .update(patch)
        .eq("id", data.id)
        .select("*")
        .single();
      if (error) throw new Error(error.message);
      return row;
    }
    const { data: row, error } = await context.supabase
      .from("hero_settings")
      .insert(patch)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return row;
  });
