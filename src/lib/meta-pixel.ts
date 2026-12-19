// Meta (Facebook) Pixel helper — BabiShop
// Pixel ID configuré dans Events Manager Meta.
export const META_PIXEL_ID = "1806384164048043";

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
    _fbq?: unknown;
  }
}

/** Base pixel loader script, injecté dans <head>. */
export const META_PIXEL_SCRIPT = `!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${META_PIXEL_ID}');fbq('track','PageView');`;

export const META_PIXEL_NOSCRIPT = `<img height="1" width="1" style="display:none" src="https://www.facebook.com/tr?id=${META_PIXEL_ID}&ev=PageView&noscript=1" alt="" />`;

function fbq(...args: unknown[]) {
  if (typeof window === "undefined") return;
  if (typeof window.fbq !== "function") return;
  try {
    window.fbq(...args);
  } catch {
    /* noop */
  }
}

/** Identifiant unique d'événement, partagé entre le Pixel et la Conversions API (déduplication). */
export function newEventId() {
  const rnd = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Math.random()).slice(2);
  return `${Date.now()}-${rnd}`;
}

/** Cookies _fbp / _fbc requis par la Conversions API pour rattacher l'événement au navigateur. */
export function getFbCookies(): { fbp?: string; fbc?: string } {
  if (typeof document === "undefined") return {};
  const read = (name: string) =>
    document.cookie.split("; ").find((c) => c.startsWith(`${name}=`))?.split("=").slice(1).join("=");
  const fbp = read("_fbp");
  let fbc = read("_fbc");
  if (!fbc && typeof window !== "undefined") {
    const fbclid = new URLSearchParams(window.location.search).get("fbclid");
    if (fbclid) fbc = `fb.1.${Date.now()}.${fbclid}`;
  }
  return { ...(fbp ? { fbp } : {}), ...(fbc ? { fbc } : {}) };
}

export const metaPixel = {
  /** Le client valide sa commande avec un moyen de paiement (Wave, Orange Money, MTN, carte ou à la livraison). */
  addPaymentInfo(p: { method: string; value: number; items?: { slug: string; qty: number; price: number }[]; eventId?: string }) {
    fbq("track", "AddPaymentInfo", {
      value: p.value,
      currency: "XOF",
      payment_method: p.method,
      ...(p.items?.length
        ? {
            content_type: "product",
            content_ids: p.items.map((i) => i.slug),
            contents: p.items.map((i) => ({ id: i.slug, quantity: i.qty, item_price: i.price })),
          }
        : {}),
    }, p.eventId ? { eventID: p.eventId } : undefined);
  },
  /** Le client nous écrit (WhatsApp). */
  contact(source: string, eventId?: string) {
    fbq("track", "Contact", { content_name: source }, eventId ? { eventID: eventId } : undefined);
  },
  /**
   * Étapes propres à BabiShop, visibles dans le Gestionnaire d'événements (événements personnalisés) :
   * ChoixPaiement (clic sur Wave, Orange Money… ou « à la livraison »), ClicPayer (ouvre le paiement),
   * PreuvePaiement (référence ou reçu WhatsApp envoyé).
   */
  custom(name: "ChoixPaiement" | "ClicPayer" | "PreuvePaiement", params: Record<string, unknown>) {
    fbq("trackCustom", name, { currency: "XOF", ...params });
  },
  pageView() {
    fbq("track", "PageView");
  },
  viewContent(p: { slug: string; name: string; price: number; category?: string; eventId?: string }) {
    fbq("track", "ViewContent", {
      content_ids: [p.slug],
      content_name: p.name,
      content_type: "product",
      content_category: p.category,
      value: p.price,
      currency: "XOF",
    }, p.eventId ? { eventID: p.eventId } : undefined);
  },
  addToCart(p: { slug: string; name: string; price: number; qty: number; eventId?: string }) {
    fbq("track", "AddToCart", {
      content_ids: [p.slug],
      content_name: p.name,
      content_type: "product",
      value: p.price * p.qty,
      currency: "XOF",
      contents: [{ id: p.slug, quantity: p.qty, item_price: p.price }],
    }, p.eventId ? { eventID: p.eventId } : undefined);
  },
  initiateCheckout(items: { slug: string; qty: number; price: number }[], total: number, eventId?: string) {
    fbq("track", "InitiateCheckout", {
      content_ids: items.map((i) => i.slug),
      contents: items.map((i) => ({ id: i.slug, quantity: i.qty, item_price: i.price })),
      num_items: items.reduce((s, i) => s + i.qty, 0),
      value: total,
      currency: "XOF",
    }, eventId ? { eventID: eventId } : undefined);
  },
  purchase(params: {
    orderNumber: string;
    total: number;
    items: { slug: string; qty: number; price: number; name?: string }[];
    eventId?: string;
    /** Moyen de paiement choisi : livraison, wave, orange, mtn ou card. */
    paymentMethod?: string;
  }) {
    const value = Number(params.total);
    fbq("track", "Purchase", {
      value: Number.isFinite(value) ? value : 0,
      currency: "XOF",
      content_type: "product",
      content_ids: params.items.map((i) => String(i.slug)),
      contents: params.items.map((i) => ({
        id: String(i.slug),
        quantity: Number(i.qty) || 1,
        item_price: Number(i.price) || 0,
      })),
      num_items: params.items.reduce((s, i) => s + (Number(i.qty) || 0), 0),
      order_id: String(params.orderNumber),
      ...(params.paymentMethod ? { payment_method: params.paymentMethod } : {}),
    }, params.eventId ? { eventID: params.eventId } : undefined);
  },
};
