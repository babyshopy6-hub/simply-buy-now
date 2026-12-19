import { createFileRoute } from "@tanstack/react-router";
import { extractPayLink, extractPayNumber, isPayMethod, readPaymentValue } from "@/lib/payment.server";

/**
 * Moyen de paiement révélé au moment du clic seulement.
 * GET /api/public/pay?m=wave            → redirection 302 vers le lien de paiement enregistré dans l'admin
 * GET /api/public/pay?m=orange&f=json   → { number } ou { link } : demandé seulement par la page de paiement
 *   d'une commande, pour ouvrir directement l'application (Wave…) au lieu de passer par une redirection.
 * Le lien n'apparaît ni dans le code des pages, ni dans les réglages publics.
 */
const NO_STORE = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" };

export const Route = createFileRoute("/api/public/pay")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const m = url.searchParams.get("m") ?? "";
        if (!isPayMethod(m)) return new Response("Moyen de paiement inconnu", { status: 400, headers: NO_STORE });

        const value = await readPaymentValue(m).catch(() => "");
        const link = extractPayLink(value);
        const number = link ? null : extractPayNumber(value);

        if (url.searchParams.get("f") === "json") {
          return Response.json(number ? { number } : link ? { link } : { none: true }, { headers: NO_STORE });
        }
        if (link) return new Response(null, { status: 302, headers: { ...NO_STORE, Location: link } });
        return new Response("Paiement indisponible pour le moment.", { status: 404, headers: NO_STORE });
      },
    },
  },
});
