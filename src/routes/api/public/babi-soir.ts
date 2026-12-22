import { createFileRoute } from "@tanstack/react-router";

/**
 * Réveil de BABI, appelé par GitHub Actions (.github/workflows/babi-soir.yml).
 * POST /api/public/babi-soir   avec l'en-tête  Authorization: Bearer <BABI_SECRET>
 *   sans paramètre → résumé du soir envoyé au gérant sur Telegram
 *   ?test=1        → branche Telegram sur le site et envoie un message d'essai
 * Sans la bonne clé : 404, comme si l'adresse n'existait pas.
 */
const NO_STORE = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" };

export const Route = createFileRoute("/api/public/babi-soir")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { checkSecret, botConfig, sendDailySummary, sendTestMessage } = await import("@/lib/babi.server");
        const given = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
        if (!checkSecret(given)) return new Response("Not found", { status: 404, headers: NO_STORE });

        const cfg = botConfig();
        if (!cfg) return Response.json({ ok: false, reason: "TELEGRAM_BOT_TOKEN manquant" }, { status: 503, headers: NO_STORE });

        const url = new URL(request.url);
        if (url.searchParams.get("test") === "1") {
          const r = await sendTestMessage(url.origin);
          return Response.json(
            { ok: r.webhook, webhook: r.webhook, gerants: r.owners, conseil: r.owners ? "Regarde ton Telegram" : "Écris /start à BABI pour obtenir ton identifiant, puis mets-le dans TELEGRAM_OWNER_CHAT_IDS" },
            { headers: NO_STORE },
          );
        }
        if (!cfg.owners.length) return Response.json({ ok: false, reason: "TELEGRAM_OWNER_CHAT_IDS manquant" }, { status: 503, headers: NO_STORE });
        return Response.json({ ok: await sendDailySummary() }, { headers: NO_STORE });
      },
    },
  },
});
