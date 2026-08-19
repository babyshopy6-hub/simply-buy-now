import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState, type FormEvent } from "react";
import { AlertTriangle, MapPin, Phone, ShoppingCart, User } from "lucide-react";
import { createOrder } from "@/lib/shop.functions";
import { formatFCFA, resolveShipping, PLACEHOLDER_IMAGE, type Product } from "@/lib/products";
import { metaPixel, newEventId, getFbCookies } from "@/lib/meta-pixel";
import { trackMetaEvent } from "@/lib/capi.functions";
import { markCartOrdered, trackCart } from "@/lib/tracking";
import { getLead, saveLead } from "@/lib/lead";

type Pack = { qty: number; label: string };

const PACKS: Pack[] = [
  { qty: 1, label: "1 unité" },
  { qty: 2, label: "2 Unités" },
  { qty: 3, label: "3 Unités" },
];

/**
 * Bloc de commande complet affiché sur la fiche produit :
 * prix/promo, sélecteur de pack, option de livraison, avertissement et formulaire.
 */
export function ProductOrderBlock({
  product,
  shippingFee,
}: {
  product: Product;
  shippingFee: number;
}) {
  const submit = useServerFn(createOrder);
  const capi = useServerFn(trackMetaEvent);
  const navigate = useNavigate();
  const [qty, setQty] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [addToCartSent, setAddToCartSent] = useState(false);
  // Tant que le JavaScript n'est pas prêt, un clic sur « Commandez » rechargeait
  // la page et la commande était perdue : on bloque le bouton jusque-là.
  const [ready, setReady] = useState(false);
  const [lead, setLead] = useState<{ name?: string | null; phone?: string | null } | null>(null);
  useEffect(() => {
    setReady(true);
    setLead(getLead());
  }, []);

  // Meta AddToCart : déclenché une seule fois dès que le visiteur choisit un pack.
  const trackAddToCart = (nextQty: number) => {
    if (addToCartSent) return;
    setAddToCartSent(true);
    const eventId = newEventId();
    metaPixel.addToCart({ slug: product.slug, name: product.name, price: product.price, qty: nextQty, eventId });
    void capi({
      data: {
        event_name: "AddToCart",
        event_id: eventId,
        event_source_url: typeof window !== "undefined" ? window.location.href : undefined,
        value: product.price * nextQty,
        contents: [{ id: product.slug, quantity: nextQty, item_price: product.price }],
        ...getFbCookies(),
      },
    }).catch(() => {});
  };


  const ship = resolveShipping(product, { fee: shippingFee, zones: undefined, eta: undefined });
  const INTERIOR_FEE = 3000;
  const OPTIONS = [
    { id: "abidjan" as const, label: "Livraison à Abidjan", eta: "24-48h", cost: ship.free ? 0 : ship.cost, zones: "Abidjan" },
    { id: "interieur" as const, label: "Livraison à l'intérieur du pays", eta: "3-5 jours", cost: ship.free ? 0 : INTERIOR_FEE, zones: "Intérieur du pays" },
  ];
  const [delivery, setDelivery] = useState<"abidjan" | "interieur">("abidjan");
  const selected = OPTIONS.find((o) => o.id === delivery)!;
  const shipCost = selected.cost;
  const ref = product.oldPrice && product.oldPrice > product.price ? product.oldPrice : null;
  const discount = ref ? Math.round(((ref - product.price) / ref) * 100) : 0;
  const subtotal = product.price * qty;
  const total = subtotal + shipCost;
  const image = product.image || PLACEHOLDER_IMAGE;


  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    const form = new FormData(e.currentTarget);
    const get = (k: string) => String(form.get(k) ?? "").trim();
    const customer_name = get("name");
    const customer_phone = get("phone");
    const customer_address = get("city");
    try {
      trackAddToCart(qty);
      const checkoutId = newEventId();
      metaPixel.initiateCheckout([{ slug: product.slug, qty, price: product.price }], total, checkoutId);
      void capi({
        data: {
          event_name: "InitiateCheckout",
          event_id: checkoutId,
          event_source_url: typeof window !== "undefined" ? window.location.href : undefined,
          value: total,
          contents: [{ id: product.slug, quantity: qty, item_price: product.price }],
          user: { phone: customer_phone, name: customer_name },
          ...getFbCookies(),
        },
      }).catch(() => {});
      saveLead({ name: customer_name, phone: customer_phone, email: null });

      void trackCart(
        [{ slug: product.slug, name: product.name, qty, price: product.price }],
        subtotal,
        { name: customer_name, phone: customer_phone, email: null },
      );
      const result = await submit({
        data: {
          customer_name,
          customer_phone,
          customer_address,
          customer_notes: `Commande directe depuis la fiche produit | Pack: ${qty} unité(s) | Mode: ${selected.label} (${selected.eta})`,
          items: [
            { slug: product.slug, name: product.name, price: product.price, qty, image: product.image },
          ],
          shipping_fee: shipCost,

          hp: get("website"),
        },
      });
      try {
        sessionStorage.setItem(
          "babishop_last_order",
          JSON.stringify({
            orderNumber: result.orderNumber,
            name: customer_name,
            phone: customer_phone,
            address: customer_address,
            mode: "livraison",
            items: [{ name: product.name, qty, price: product.price }],
            total: result.total,
          }),
        );
      } catch {}
      void markCartOrdered(result.orderNumber);
      const purchaseId = `order-${result.orderNumber}`;
      metaPixel.purchase({
        orderNumber: result.orderNumber,
        total: result.total,
        items: [{ slug: product.slug, name: product.name, price: product.price, qty }],
        eventId: purchaseId,
      });
      void capi({
        data: {
          event_name: "Purchase",
          event_id: purchaseId,
          event_source_url: typeof window !== "undefined" ? window.location.href : undefined,
          value: Number(result.total) || total,
          contents: [{ id: product.slug, quantity: qty, item_price: product.price }],
          order_id: String(result.orderNumber),
          user: { phone: customer_phone, name: customer_name },
          ...getFbCookies(),
        },
      }).catch(() => {});
      navigate({ to: "/order-confirmation", search: { n: result.orderNumber } });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur lors de la commande");
    } finally {
      setSubmitting(false);
    }
  };

  const fieldClass =
    "w-full rounded-lg border border-input bg-background py-2 pl-9 pr-3 text-sm outline-none focus:border-accent";

  return (
    <div id="commander" className="mt-4 rounded-2xl border border-accent/50 bg-secondary/50 p-4 sm:p-5">
      {/* a) Prix et promotion */}
      <div className="flex flex-wrap items-baseline gap-2">
        {ref && <span className="text-lg text-muted-foreground line-through">{formatFCFA(ref)}</span>}
        <span className="text-3xl font-bold text-primary">{formatFCFA(product.price)}</span>
        {discount > 0 && (
          <span className="rounded-full bg-accent px-2.5 py-1 text-xs font-bold text-accent-foreground">
            Promotion −{discount}%
          </span>
        )}
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        Frais d'expédition calculés à l'étape de paiement
      </p>

      {/* b) Sélecteur de pack */}
      <div className="mt-4 space-y-2">
        {PACKS.map((p) => {
          const active = qty === p.qty;
          const packPrice = product.price * p.qty;
          const packRef = (ref ?? product.price) * p.qty;
          return (
            <button
              key={p.qty}
              type="button"
              onClick={() => {
                setQty(p.qty);
                trackAddToCart(p.qty);
              }}

              className={`flex w-full items-center gap-3 rounded-xl border-2 bg-card p-2.5 text-left transition ${
                active ? "border-accent ring-2 ring-accent/25" : "border-border hover:border-accent/50"
              }`}
            >
              <img
                src={image}
                alt={product.name}
                loading="lazy"
                className="h-12 w-12 flex-shrink-0 rounded-lg object-cover"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold">{p.label}</span>
                  {discount > 0 && (
                    <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[11px] font-bold text-accent">
                      −{discount}%
                    </span>
                  )}
                </div>
                <div className="mt-0.5 flex items-baseline gap-2">
                  {packRef > packPrice && (
                    <span className="text-xs text-muted-foreground line-through">{formatFCFA(packRef)}</span>
                  )}
                  <span className="text-sm font-bold text-primary">{formatFCFA(packPrice)}</span>
                </div>
              </div>
              <span
                className={`h-4 w-4 flex-shrink-0 rounded-full border-2 ${
                  active ? "border-accent bg-accent" : "border-muted-foreground/40"
                }`}
              />
            </button>
          );
        })}
      </div>

      {/* c) Options de livraison */}
      <div className="mt-4 space-y-2">
        {OPTIONS.map((o) => {
          const active = delivery === o.id;
          return (
            <button
              key={o.id}
              type="button"
              aria-pressed={active}
              onClick={() => setDelivery(o.id)}
              className={`flex w-full items-center justify-between gap-3 rounded-xl border-2 bg-secondary/60 p-3 text-left transition ${
                active ? "border-accent ring-2 ring-accent/25" : "border-border hover:border-accent/50"
              }`}
            >
              <span className="flex items-center gap-2 text-sm font-medium">
                <span
                  className={`h-4 w-4 flex-shrink-0 rounded-full border-2 ${
                    active ? "border-accent bg-accent" : "border-muted-foreground/40"
                  }`}
                />
                <span>
                  {o.label}
                  <span className="ml-1 text-xs text-muted-foreground">({o.eta})</span>
                </span>
              </span>
              <span className="text-sm font-bold text-primary">
                {o.cost === 0 ? "Gratuit" : formatFCFA(o.cost)}
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        Zone choisie : {selected.zones} — délai estimé {selected.eta}
      </p>


      {/* d) Avertissement */}
      <div className="mt-4 rounded-xl border border-warning/40 bg-warning/10 p-3">
        <p className="flex items-center gap-2 text-sm font-bold text-warning-foreground">
          <AlertTriangle className="h-4 w-4" /> IMPORTANT AVANT DE COMMANDER
        </p>
        <p className="mt-2 text-sm text-foreground/80">
          Commandez uniquement si vous êtes prêt(e) à recevoir votre colis dès que le livreur vous contacte.
        </p>
        <ul className="mt-2 space-y-1 text-sm text-foreground/80">
          <li>📞 Numéro de téléphone joignable</li>
          <li>📍 Adresse de livraison correcte</li>
          <li>📦 Disponibilité pour recevoir le colis</li>
        </ul>
        <p className="mt-2 text-sm font-semibold text-warning-foreground">
          Si vous n'êtes pas prêt(e) à recevoir votre colis, merci de ne pas passer commande.
        </p>
      </div>

      {/* e) Formulaire */}
      <form key={lead?.phone ?? "guest"} onSubmit={onSubmit} className="mt-4 space-y-3">
        <div
          aria-hidden="true"
          style={{ position: "absolute", left: "-10000px", top: "auto", width: 1, height: 1, overflow: "hidden" }}
        >
          <label>
            Ne pas remplir
            <input type="text" name="website" tabIndex={-1} autoComplete="off" defaultValue="" />
          </label>
        </div>

        <div>
          <label className="text-sm font-medium">
            Nom et Prénoms <span className="text-destructive">*</span>
          </label>
          <div className="relative mt-1">
            <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-accent" />
            <input
              name="name"
              required
              minLength={2}
              defaultValue={lead?.name ?? ""}
              placeholder="Votre nom complet"
              className={fieldClass}
            />
          </div>
        </div>
        <div>
          <label className="text-sm font-medium">
            Téléphone <span className="text-destructive">*</span>
          </label>
          <div className="relative mt-1">
            <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-accent" />
            <input
              name="phone"
              type="tel"
              required
              defaultValue={lead?.phone ?? ""}
              placeholder="+225 07 00 00 00 00"
              className={fieldClass}
            />
          </div>
        </div>
        <div>
          <label className="text-sm font-medium">
            Ville ou Commune <span className="text-destructive">*</span>
          </label>
          <div className="relative mt-1">
            <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-accent" />
            <input name="city" required placeholder="Abidjan, Cocody..." className={fieldClass} />
          </div>
        </div>

        <div className="flex items-center justify-between rounded-xl border border-accent/30 bg-card p-3 text-base font-bold">
          <span>Total à payer</span>
          <span className="text-primary">{formatFCFA(total)}</span>
        </div>

        {error && <p className="text-sm text-destructive">{error}</p>}

        <button
          type="submit"
          disabled={submitting || !ready}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-3 text-sm font-bold uppercase tracking-wide text-primary-foreground transition hover:bg-accent disabled:opacity-60 sm:text-base"
        >
          <ShoppingCart className="h-5 w-5" />
          {!ready ? "Préparation du formulaire..." : submitting ? "Envoi..." : "Commandez & payer à la livraison"}
        </button>
        <p className="text-center text-xs text-muted-foreground">
          Vous ne payez qu'à la réception de votre colis.
        </p>
      </form>
    </div>
  );
}
