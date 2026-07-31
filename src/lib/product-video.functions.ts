import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

async function requireAdmin(supabase: any, userId: string) {
  const { data, error } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Forbidden: admin only");
}

const OPENROUTER_BASE = "https://openrouter.ai/api/v1";

/** Vérifie que la clé OpenRouter est bien présente côté serveur et valide. */
export const getVideoApiKeyStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdmin(context.supabase, context.userId);
    const apiKey = process.env.OPENROUTER_API_KEY;
    if (!apiKey) {
      return { configured: false, valid: false, message: "Aucune clé enregistrée côté serveur." };
    }
    try {
      const resp = await fetch(`${OPENROUTER_BASE}/key`, {
        headers: { Authorization: `Bearer ${apiKey}` },
      });
      if (resp.status === 401 || resp.status === 403) {
        return { configured: true, valid: false, message: "Clé enregistrée mais refusée par OpenRouter (invalide ou révoquée)." };
      }
      if (!resp.ok) {
        return { configured: true, valid: false, message: `OpenRouter a répondu HTTP ${resp.status}.` };
      }
      return { configured: true, valid: true, message: "Clé enregistrée et validée par OpenRouter." };
    } catch {
      return { configured: true, valid: false, message: "Impossible de contacter OpenRouter pour vérifier la clé." };
    }
  });

export const generateProductVideo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({
      productId: z.string().uuid(),
      prompt: z.string().min(3),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    const apiKey = process.env.OPENROUTER_API_KEY;
    if (!apiKey) throw new Error("MISSING_OPENROUTER_KEY: la clé OPENROUTER_API_KEY n'est pas configurée sur le serveur. Ajoute-la dans les secrets du projet (Paramètres → Secrets) puis réessaie.");

    const resp = await fetch(`${OPENROUTER_BASE}/videos`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ model: "google/veo-3.1-lite", prompt: data.prompt }),
    });

    const text = await resp.text();
    let json: any = null;
    try { json = text ? JSON.parse(text) : null; } catch {}

    if (resp.status !== 202 && resp.status !== 200) {
      const msg = json?.error?.message || json?.message || text || `HTTP ${resp.status}`;
      throw new Error(`OpenRouter: ${msg}`);
    }

    const generationId: string | undefined = json?.id ?? json?.generation_id ?? json?.data?.id;
    if (!generationId) throw new Error("Réponse OpenRouter invalide (id manquant)");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error: upErr } = await supabaseAdmin
      .from("products")
      .update({
        video_status: "pending",
        video_generation_id: generationId,
        video_url: null,
      })
      .eq("id", data.productId);
    if (upErr) throw new Error(upErr.message);

    return { status: "pending" as const, generationId };
  });

export const checkProductVideoStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ productId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    const apiKey = process.env.OPENROUTER_API_KEY;
    if (!apiKey) throw new Error("MISSING_OPENROUTER_KEY: la clé OPENROUTER_API_KEY n'est pas configurée sur le serveur. Ajoute-la dans les secrets du projet (Paramètres → Secrets) puis réessaie.");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: prod, error } = await supabaseAdmin
      .from("products")
      .select("id, video_generation_id, video_status, video_url")
      .eq("id", data.productId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!prod) throw new Error("Produit introuvable");
    if (prod.video_status === "completed" && prod.video_url) {
      return { status: "completed" as const, video_url: prod.video_url };
    }
    if (!prod.video_generation_id) throw new Error("Aucune génération en cours");

    const resp = await fetch(`${OPENROUTER_BASE}/videos/${prod.video_generation_id}`, {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    const text = await resp.text();
    let json: any = null;
    try { json = text ? JSON.parse(text) : null; } catch {}
    if (!resp.ok) {
      const msg = json?.error?.message || json?.message || text || `HTTP ${resp.status}`;
      await supabaseAdmin.from("products").update({ video_status: "failed" }).eq("id", data.productId);
      throw new Error(`OpenRouter: ${msg}`);
    }

    const status: string = json?.status ?? json?.state ?? "processing";

    if (status === "completed" || status === "succeeded") {
      const videoUrl: string | undefined =
        json?.video_url || json?.output?.video_url || json?.output?.url || json?.result?.url || (Array.isArray(json?.output) ? json.output[0] : undefined);
      if (!videoUrl) {
        await supabaseAdmin.from("products").update({ video_status: "failed" }).eq("id", data.productId);
        throw new Error("URL de vidéo introuvable dans la réponse OpenRouter");
      }
      // Download the video
      const vRes = await fetch(videoUrl);
      if (!vRes.ok) throw new Error(`Téléchargement vidéo échoué: HTTP ${vRes.status}`);
      const buf = new Uint8Array(await vRes.arrayBuffer());
      const contentType = vRes.headers.get("content-type") || "video/mp4";
      const ext = contentType.includes("webm") ? "webm" : "mp4";
      const path = `${data.productId}.${ext}`;
      const { error: upErr } = await supabaseAdmin.storage
        .from("product-videos")
        .upload(path, buf, { contentType, upsert: true });
      if (upErr) throw new Error(`Upload storage: ${upErr.message}`);

      // Signed URL valid for 7 days for admin download
      const { data: signed, error: signErr } = await supabaseAdmin.storage
        .from("product-videos")
        .createSignedUrl(path, 60 * 60 * 24 * 7);
      if (signErr) throw new Error(signErr.message);

      const finalUrl = signed.signedUrl;
      const { error: updErr } = await supabaseAdmin
        .from("products")
        .update({ video_status: "completed", video_url: finalUrl })
        .eq("id", data.productId);
      if (updErr) throw new Error(updErr.message);
      return { status: "completed" as const, video_url: finalUrl };
    }

    if (status === "failed" || status === "error") {
      await supabaseAdmin.from("products").update({ video_status: "failed" }).eq("id", data.productId);
      return { status: "failed" as const, error: json?.error?.message || "Génération échouée" };
    }

    await supabaseAdmin.from("products").update({ video_status: "processing" }).eq("id", data.productId);
    return { status: "processing" as const };
  });

export const getProductVideoState = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ productId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    const { data: row, error } = await context.supabase
      .from("products")
      .select("video_status, video_url, video_generation_id")
      .eq("id", data.productId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return row ?? { video_status: null, video_url: null, video_generation_id: null };
  });
