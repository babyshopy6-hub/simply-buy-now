import { createFileRoute } from "@tanstack/react-router";

/**
 * Adresse où Telegram transmet les messages et les clics du gérant à BABI.
 * Branchée automatiquement par le message d'essai (voir babi-soir.ts, ?test=1).
 * Telegram joint à chaque envoi l'en-tête X-Telegram-Bot-Api-Secret-Token = BABI_SECRET :
 * sans lui, on refuse. Ensuite babi.server.ts ignore toute personne qui n'est pas le gérant.
 */
const NO_STORE = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" };

export const Route = createFileRoute("/api/public/telegram")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { checkSecret, handleUpdate } = await import("@/lib/babi.server");
        if (!checkSecret(request.headers.get("x-telegram-bot-api-secret-token"))) {
          return new Response("Not found", { status: 404, headers: NO_STORE });
        }
        const raw = await request.text();
        if (raw.length > 100_000) return new Response("Too large", { status: 413, headers: NO_STORE });
        try {
          await handleUpdate(JSON.parse(raw), new URL(request.url).origin);
        } catch (e) {
          console.error("[BABI] traitement d'un message Telegram", e);
        }
        // Toujours 200 : sinon Telegram renvoie le même message en boucle.
        return new Response("OK", { status: 200, headers: NO_STORE });
      },
    },
  },
});
