import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { sendMetaEvent } from "./capi.server";

const input = z.object({
  event_name: z.enum(["PageView", "ViewContent", "AddToCart", "InitiateCheckout", "Purchase", "Lead", "AddPaymentInfo", "Contact"]),
  event_id: z.string().min(1).max(120),
  event_source_url: z.string().max(500).optional(),
  value: z.number().nonnegative().optional(),
  contents: z
    .array(z.object({ id: z.string().max(200), quantity: z.number().int().positive(), item_price: z.number().nonnegative() }))
    .max(50)
    .optional(),
  order_id: z.string().max(120).optional(),
  payment_method: z.enum(["livraison", "wave", "orange", "mtn", "card"]).optional(),
  user: z
    .object({
      phone: z.string().max(40).optional(),
      email: z.string().max(200).optional(),
      name: z.string().max(200).optional(),
    })
    .optional(),
  fbp: z.string().max(200).optional(),
  fbc: z.string().max(300).optional(),
});

/** Envoie un événement à la Conversions API Meta (no-op si le token n'est pas configuré). */
export const trackMetaEvent = createServerFn({ method: "POST" })
  .inputValidator((data) => input.parse(data))
  .handler(async ({ data }) => sendMetaEvent(data));
