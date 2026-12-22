// Paiement avec preuve : fonctions appelées par le client (commande + téléphone obligatoires).
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const METHODS = ["livraison", "wave", "orange", "mtn", "card"] as const;

export type PaymentStatus = "a_la_livraison" | "en_attente_paiement" | "a_verifier" | "paye" | "non_recu";
export type OrderPayment = {
  order_number: string;
  total: number;
  payment_method: (typeof METHODS)[number];
  payment_status: PaymentStatus;
  payment_txn_id: string | null;
  payment_submitted_at: string | null;
  payment_verified_at: string | null;
};

async function rpc(fn: string, args: Record<string, string>) {
  const { anonClient } = await import("./payment.server");
  const sb = anonClient();
  const res = await (sb.rpc as unknown as (f: string, a: Record<string, string>) => Promise<{ data: unknown; error: { message: string } | null }>)(fn, args);
  if (res.error) throw new Error(cleanError(res.error.message));
  return res.data;
}

/** Garde le message lisible pour le client (pas de détails techniques). */
function cleanError(msg: string) {
  const known = [
    "Commande introuvable",
    "Référence de transaction invalide",
    "Numéro invalide",
    "Aucun paiement en attente pour cette commande",
    "Trop d'essais : contactez la boutique sur WhatsApp",
    "Cette référence a déjà été utilisée pour une autre commande",
    "Paiement déjà envoyé pour cette commande",
    "Moyen de paiement inconnu",
  ];
  return known.find((k) => msg.includes(k)) ?? "Service momentanément indisponible, réessayez dans un instant.";
}

const base = { order_number: z.string().trim().min(3).max(40), phone: z.string().trim().min(8).max(30) };

export const getOrderPayment = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object(base).parse(d))
  .handler(async ({ data }) => {
    const rows = (await rpc("order_payment_status", { p_order_number: data.order_number, p_phone: data.phone })) as OrderPayment[] | null;
    return (Array.isArray(rows) ? rows[0] : null) ?? null;
  });

export const chooseOrderPayment = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ ...base, method: z.enum(METHODS) }).parse(d))
  .handler(async ({ data }) => {
    const status = await rpc("order_choose_payment", { p_order_number: data.order_number, p_phone: data.phone, p_method: data.method });
    return { status: status as PaymentStatus };
  });

export const submitOrderPayment = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        ...base,
        txn_id: z.string().trim().min(4, "Référence trop courte").max(64).regex(/^[A-Za-z0-9_.-]+$/, "Lettres, chiffres, _ . - seulement"),
        payer_phone: z.string().trim().max(30).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const status = await rpc("order_submit_payment", {
      p_order_number: data.order_number,
      p_phone: data.phone,
      p_txn_id: data.txn_id,
      p_payer_phone: data.payer_phone ?? "",
    });

    // BABI : « paiement à vérifier » sur le Telegram du gérant. Jamais bloquant pour le client.
    if (status === "a_verifier") {
      try {
        const { getRequest } = await import("@tanstack/react-start/server");
        const origin = new URL(getRequest().url).origin;
        const { notifyPaymentToCheck } = await import("./babi.server");
        await Promise.race([
          notifyPaymentToCheck(data.order_number, origin),
          new Promise((resolve) => setTimeout(resolve, 6000)),
        ]);
      } catch (e) {
        console.error("[BABI] alerte paiement", e);
      }
    }

    return { status: status as PaymentStatus };
  });
