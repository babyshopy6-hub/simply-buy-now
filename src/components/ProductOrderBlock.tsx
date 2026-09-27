import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { AlertTriangle, Bus, MapPin, Phone, ShoppingCart, Truck, User } from "lucide-react";
import { createOrder } from "@/lib/shop.functions";
import { listDeliveryZones, suggestDeliveryCity } from "@/lib/delivery.functions";
import { formatFCFA, resolveShipping, PLACEHOLDER_IMAGE, type Product } from "@/lib/products";
import { metaPixel, newEventId, getFbCookies } from "@/lib/meta-pixel";
import { trackMetaEvent } from "@/lib/capi.functions";
import { markCartOrdered, trackCart } from "@/lib/tracking";
import { getLead, saveLead } from "@/lib/lead";
import { useCart } from "@/lib/cart";
import { toast } from "sonner";

type Pack = { qty: number; label: string };

const OTHER_CITY = "__other__";

const PACKS: Pack[] = [
  { qty: 1, label: "1 unité" },
  { qty: 2, label: "2 Unités" },
  { qty: 3, label: "3 Unités" },
];

/**
 * Bloc de commande complet affiché sur la fiche produit :
 * prix/promo, options du produit, pack, zone de livraison (transporteur + ville),
 * avertissement et formulaire de commande.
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
  const fetchZones = useServerFn(listDeliveryZones);
  const navigate = useNavigate();
  const { addWithLead } = useCart();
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

  // ---- Options du produit (Taille, Couleur…) ----
  const options = product.options ?? [];
  const [selectedOptions, setSelectedOptions] = useState<Record<string, string>>({});
  const missingOption = options.find((o) => !selectedOptions[o.slug]);
  const optionsLabel = options
    .map((o) => `${o.name}: ${selectedOptions[o.slug] ?? "—"}`)
    .join(" | ");

  // ---- Zones de livraison (gérées depuis l'admin) ----
  const { data: zones } = useQuery({
    queryKey: ["delivery-zones"],
    queryFn: () => fetchZones(),
    staleTime: 5 * 60 * 1000,
  });
  const zoneList = zones ?? [];
  const [zoneSlug, setZoneSlug] = useState<string>("");
  const zone = zoneList.find((z) => z.slug === zoneSlug) ?? zoneList[0];
  const [city, setCity] = useState("");
  const [customCity, setCustomCity] = useState("");
  const qc = useQueryClient();
  const addCity = useServerFn(suggestDeliveryCity);
  useEffect(() => {
    if (!zoneSlug && zoneList.length > 0) setZoneSlug(zoneList[0]!.slug);
  }, [zoneList, zoneSlug]);
  useEffect(() => {
    setCity("");
    setCustomCity("");
  }, [zone?.id]);
  /** Ville retenue : liste ou saisie libre (enregistrée dans la zone). */
  const resolveCity = async () => {
    if (city !== OTHER_CITY) return city;
    const name = customCity.replace(/\s+/g, " ").trim();
    if (name.length < 2) throw new Error("Veuillez saisir votre ville");
    if (zone) {
      try {
        await addCity({ data: { zone_slug: zone.slug, name } });
        void qc.invalidateQueries({ queryKey: ["delivery-zones"] });
      } catch (e: any) {
        // la commande continue même si l'enregistrement de la ville échoue
        console.warn("[delivery] ville non enregistrée:", e?.message);
      }
    }
    return name;
  };
  // Champ « compagnie de transport » : uniquement pour l'intérieur du pays
  const showCarrierField = !!zone && zone.slug !== "abidjan";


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
  const shipCost = useMemo(() => {
    if (ship.free) return 0;
    if (ship.usesGlobal) return zone?.fee ?? shippingFee;
    return ship.cost;
  }, [ship.free, ship.usesGlobal, ship.cost, zone?.fee, shippingFee]);

  const ref = product.oldPrice && product.oldPrice > product.price ? product.oldPrice : null;
  const discount = ref ? Math.round(((ref - product.price) / ref) * 100) : 0;
  const subtotal = product.price * qty;
  const total = subtotal + shipCost;
  const image = product.image || PLACEHOLDER_IMAGE;

  const onAddToCart = () => {
    if (missingOption) {
      toast.error(`Veuillez choisir : ${missingOption.name}`);
      return;
    }
    trackAddToCart(qty);
    addWithLead(product, qty, selectedOptions);
    toast.success("Produit ajouté au panier");
  };

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (missingOption) {
      setError(`Veuillez choisir : ${missingOption.name}`);
      return;
    }
    setSubmitting(true);
    setError(null);
    const form = new FormData(e.currentTarget);
    const get = (k: string) => String(form.get(k) ?? "").trim();
    const customer_name = get("name");
    const customer_phone = get("phone");
    let customer_address = zone?.name || "";
    try {
      customer_address = (await resolveCity()) || customer_address;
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
      const notes = [
        "Commande directe depuis la fiche produit",
        `Pack: ${qty} unité(s)`,
        optionsLabel ? `Options: ${optionsLabel}` : null,
        zone ? `Livraison: ${zone.name} — ${zone.carrier_name} (${zone.eta})` : null,
        showCarrierField && get("preferred_carrier")
          ? `Compagnie de transport préférée: ${get("preferred_carrier")}`
          : null,
      ]
        .filter(Boolean)
        .join(" | ");
      const result = await submit({
        data: {
          customer_name,
          customer_phone,
          customer_address,
          customer_notes: notes,
          items: [
            {
              slug: product.slug,
              name: product.name,
              price: product.price,
              qty,
              image: product.image,
              options: Object.keys(selectedOptions).length > 0 ? selectedOptions : undefined,
            },
          ],
          shipping_fee: shipCost,
          zone_slug: zone?.slug,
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
    "w-full rounded-md border border-input bg-background py-2.5 pl-9 pr-3 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-accent/15";

  return (
    <div id="commander" className="mt-4 rounded-lg border border-border bg-background p-4 sm:p-5">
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
        Frais de livraison ajoutés selon la zone choisie ci-dessous
      </p>

      {/* a-bis) Options du produit */}
      {options.length > 0 && (
        <div className="mt-4 space-y-3">
          {options.map((opt) => (
            <div key={opt.slug}>
              <p className="text-sm font-semibold">
                {opt.name} <span className="text-destructive">*</span>
                {selectedOptions[opt.slug] ? (
                  <span className="ml-1 font-normal text-muted-foreground">— {selectedOptions[opt.slug]}</span>
                ) : null}
              </p>
              <div className="mt-1.5 flex flex-wrap gap-2">
                {opt.values.map((v) => {
                  const active = selectedOptions[opt.slug] === v.value;
                  return (
                    <button
                      key={v.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setSelectedOptions((s) => ({ ...s, [opt.slug]: v.value }))}
                      className={`flex items-center gap-2 rounded-lg border-2 bg-card px-3 py-1.5 text-sm transition ${
                        active ? "border-accent ring-2 ring-accent/25" : "border-border hover:border-accent/50"
                      }`}
                    >
                      {v.hex ? (
                        <span
                          className="h-4 w-4 rounded-full border border-border"
                          style={{ backgroundColor: v.hex }}
                        />
                      ) : null}
                      {v.value}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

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
             className={`flex w-full items-center gap-3 rounded-lg border bg-card p-2.5 text-left transition ${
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

      {/* c) Zones de livraison */}
      <div className="mt-4 space-y-2">
        {zoneList.map((z) => {
          const active = zone?.slug === z.slug;
          const cost = ship.free ? 0 : ship.usesGlobal ? z.fee : ship.cost;
          return (
            <button
              key={z.id}
              type="button"
              aria-pressed={active}
              onClick={() => setZoneSlug(z.slug)}
               className={`flex w-full items-center justify-between gap-3 rounded-lg border bg-secondary/60 p-3 text-left transition ${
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
                  Livraison — {z.name}
                  {z.eta ? <span className="ml-1 text-xs text-muted-foreground">({z.eta})</span> : null}
                </span>
              </span>
              <span className="text-sm font-bold text-primary">{cost === 0 ? "Gratuit" : formatFCFA(cost)}</span>
            </button>
          );
        })}
      </div>
      {zone?.carrier_name ? (
        <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
          <Truck className="h-3.5 w-3.5 text-accent" /> Transporteur : <strong>{zone.carrier_name}</strong>
        </p>
      ) : null}

      {/* d) Avertissement */}
       <div className="mt-4 rounded-lg border border-warning/40 bg-warning/10 p-3">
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
          <select
            required
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="mt-1 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-accent"
          >
            <option value="">
              {zone ? `Choisir une ville (${zone.name})` : "Chargement des villes..."}
            </option>
            {(zone?.cities ?? []).map((c) => (
              <option key={c.id} value={c.name}>
                {c.name}
              </option>
            ))}
            <option value={OTHER_CITY}>Autre ville (saisir)</option>
          </select>
          {city === OTHER_CITY && (
            <div className="relative mt-2">
              <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-accent" />
              <input
                value={customCity}
                onChange={(e) => setCustomCity(e.target.value)}
                required
                minLength={2}
                maxLength={60}
                placeholder="Saisissez votre ville..."
                className={fieldClass}
              />
            </div>
          )}
        </div>

        {showCarrierField && (
          <div>
            <label className="text-sm font-medium">
              Compagnie de transport préférée <span className="text-destructive">*</span>
            </label>
            <div className="relative mt-1">
              <Bus className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-accent" />
              <input
                name="preferred_carrier"
                required
                maxLength={80}
                placeholder="Ex : UTB, Sonef, MTV..."
                className={fieldClass}
              />
            </div>
          </div>
        )}


         <div className="rounded-lg border border-accent/30 bg-card p-3 text-sm">
          <div className="flex items-center justify-between">
            <span>Sous-total</span>
            <span className="font-semibold">{formatFCFA(subtotal)}</span>
          </div>
          <div className="mt-1 flex items-center justify-between">
            <span>Livraison {zone ? `(${zone.name})` : ""}</span>
            <span className="font-semibold">{shipCost === 0 ? "Gratuit" : formatFCFA(shipCost)}</span>
          </div>
          <div className="mt-2 flex items-center justify-between border-t border-border pt-2 text-base font-bold">
            <span>Total à payer</span>
            <span className="text-primary">{formatFCFA(total)}</span>
          </div>
        </div>

        {error && <p className="text-sm text-destructive">{error}</p>}

        <button
          type="submit"
          disabled={submitting || !ready}
           className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-primary px-4 py-3 text-sm font-bold uppercase tracking-wide text-primary-foreground transition hover:brightness-110 disabled:opacity-60 sm:text-base"
        >
          <ShoppingCart className="h-5 w-5" />
          {!ready ? "Préparation du formulaire..." : submitting ? "Envoi..." : "Commandez & payer à la livraison"}
        </button>
        <button
          type="button"
          onClick={onAddToCart}
          disabled={!ready}
           className="inline-flex w-full items-center justify-center gap-2 rounded-md border border-accent px-4 py-2.5 text-sm font-bold uppercase tracking-wide text-accent transition hover:bg-accent hover:text-accent-foreground disabled:opacity-60"
        >
          Ajouter au panier
        </button>
        <p className="text-center text-xs text-muted-foreground">
          Vous ne payez qu'à la réception de votre colis.
        </p>
      </form>
    </div>
  );
}
