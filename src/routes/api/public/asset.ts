import { createFileRoute } from "@tanstack/react-router";

/**
 * Sert les visuels de marque (logo, favicon, bannières) stockés dans le bucket
 * privé « branding ». Les réglages publics ne contiennent plus qu'un chemin :
 * le jeton de signature est généré ici, à durée courte, et n'est jamais stocké
 * dans une table lisible par tout le monde.
 */
export const Route = createFileRoute("/api/public/asset")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const path = url.searchParams.get("path") ?? "";

        // Chemin strictement limité au bucket branding, sans remontée de dossier.
        if (!path || path.includes("..") || path.startsWith("/") || !/^[A-Za-z0-9._\-/]+$/.test(path)) {
          return new Response("Invalid path", { status: 400 });
        }

        // Cache edge (Cloudflare) : les fichiers ont des noms uniques, donc immuables.
        const edgeCache = (globalThis as unknown as { caches?: { default?: Cache } }).caches?.default;
        const cacheKey = new Request(url.toString(), { method: "GET" });
        if (edgeCache) {
          const hit = await edgeCache.match(cacheKey).catch(() => undefined);
          if (hit) return hit;
        }

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data, error } = await supabaseAdmin.storage
          .from("branding")
          .createSignedUrl(path, 60 * 60);

        if (error || !data?.signedUrl) {
          return new Response("Not found", { status: 404 });
        }

        const upstream = await fetch(data.signedUrl);
        if (!upstream.ok || !upstream.body) {
          return new Response("Not found", { status: 404 });
        }

        const response = new Response(upstream.body, {
          status: 200,
          headers: {
            "content-type": upstream.headers.get("content-type") ?? "application/octet-stream",
            "cache-control": "public, max-age=31536000, s-maxage=31536000, immutable",
          },
        });
        if (edgeCache) {
          try {
            await edgeCache.put(cacheKey, response.clone());
          } catch {
            /* cache indisponible : on sert quand même */
          }
        }
        return response;
      },
    },
  },
});
