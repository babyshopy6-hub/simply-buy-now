import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState, type CSSProperties, type FormEvent } from "react";
import { AlertTriangle, Bus, Check, CreditCard, MapPin, MessageCircle, Minus, Phone, Plus, ShieldCheck, ShoppingCart, Store, Truck, User } from "lucide-react";
import { createOrder } from "@/lib/shop.functions";
import { listDeliveryZones, suggestDeliveryCity } from "@/lib/delivery.functions";
import { formatFCFA, isUnbranded, resolveShipping, PLACEHOLDER_IMAGE, type Product } from "@/lib/products";
import { SHOP } from "@/lib/products";
import { metaPixel, newEventId, getFbCookies } from "@/lib/meta-pixel";
import { trackMetaEvent } from "@/lib/capi.functions";
import { markCartOrdered, trackCart } from "@/lib/tracking";
import { getLead, saveLead } from "@/lib/lead";
import { useCart } from "@/lib/cart";
import { useFlyOnAdd } from "@/lib/fly-to-cart";
import { useSiteSettings } from "@/lib/settings-context";
import { chooseOrderPayment } from "@/lib/payment.functions";
import { rememberOrder } from "@/lib/order-memory";
import { toast } from "sonner";

const OTHER_CITY = "__other__";

export type PayChoice = "livraison" | "wave" | "orange" | "mtn" | "card";
type PayOption = { key: PayChoice; label: string; sub: string; color: string; fg?: string };

/** Les moyens de paiement en ligne réglés dans l'admin (seulement si le paiement avec preuve est actif). */
export function onlinePayOptions(settings: { pay_wave: string; pay_orange: string; pay_mtn: string; pay_card: string; payments_ready: string }): PayOption[] {
  if (settings.payments_ready !== "1") return [];
  const all: (PayOption & { kind: string })[] = [
    { key: "wave", label: "Wave", sub: "Payez maintenant avec Wave", color: "#1DC8F2", kind: settings.pay_wave },
    { key: "orange", label: "Orange Money", sub: "Payez maintenant par Orange Money", color: "#FF7900", kind: settings.pay_orange },
    { key: "mtn", label: "MTN MoMo", sub: "Payez maintenant par MTN MoMo", color: "#FFCC00", fg: "#1A1A1A", kind: settings.pay_mtn },
    { key: "card", label: "Carte bancaire", sub: "Visa / Mastercard", color: "#1E3A34", kind: settings.pay_card },
  ];
  return all.filter((o) => o.kind === "link" || o.kind === "number");
}

/**
 * Choix du mode de paiement : boutons aux couleurs de chaque service (Wave bleu, Orange Money orange…).
 * Un clic choisit le paiement en ligne, un second clic revient au paiement à la livraison.
 */
function PaymentChoice({ options, value, onChange }: { options: PayOption[]; value: PayChoice; onChange: (v: PayChoice) => void }) {
  if (!options.length) return null;
  const pill =
    "relative inline-flex items-center justify-center gap-1.5 rounded-full px-3 py-2.5 text-[12px] font-extrabold shadow-sm transition hover:-translate-y-0.5 hover:brightness-105 active:scale-[0.98]";
  const onDelivery = value === "livraison";
  return (
    <div className="rounded-lg border border-border bg-muted/40 p-3" role="radiogroup" aria-label="Mode de paiement">
      <p className="flex items-center gap-2 text-[13px] font-extrabold">
        <CreditCard className="h-4 w-4 text-primary" /> Payer maintenant <span className="font-normal text-muted-foreground">(facultatif)</span>
      </p>
      <p className="mt-1 text-[11px] text-muted-foreground">Choisissez votre moyen de paiement, ou payez à la livraison.</p>
      <div className="mt-2.5 grid grid-cols-2 gap-2">
        {options.map((o) => {
          const on = value === o.key;
          return (
            <button
              key={o.key}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onChange(on ? "livraison" : o.key)}
              className={`${pill} ${on ? "ring-2 ring-offset-2 ring-offset-background" : value !== "livraison" ? "opacity-55" : ""}`}
              style={{ background: o.color, color: o.fg || "#FFFFFF", ...(on ? ({ "--tw-ring-color": o.color } as CSSProperties) : {}) }}
            >
              {on && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
              {o.label}
            </button>
          );
        })}
      </div>
      <button
        type="button"
        role="radio"
        aria-checked={onDelivery}
        onClick={() => onChange("livraison")}
        className={`mt-2 flex w-full items-center justify-center gap-1.5 rounded-full border-2 px-3 py-2 text-[12px] font-bold transition ${
          onDelivery ? "border-[#1E3A34] bg-[#1E3A34]/5 text-[#1E3A34]" : "border-border bg-background text-muted-foreground hover:border-[#1E3A34]/50"
        }`}
      >
        {onDelivery ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : <Truck className="h-3.5 w-3.5" />} Payer à la livraison
      </button>
      {!onDelivery && (
        <p className="mt-2 flex items-start gap-1.5 text-[11px] leading-relaxed text-muted-foreground">
          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
          Après la commande, vous payez sur la page suivante puis vous envoyez la référence de votre reçu. Nous vérifions et confirmons votre paiement avant la livraison.
        </p>
      )}
    </div>
  );
}

/** Date estimée de livraison selon la zone + cutoff 15h. */
function etaInfo(etaText: string | null | undefined) {
  const now = new Date();
  const after15 = now.getHours() >= 15;
  const nums = (etaText || "").match(/\d+/g)?.map(Number) ?? [];
  let days = nums.length ? Math.max(...nums) : 2;
  days = Math.min(days, 7);
  if (after15) days += 1;
  const d = new Date(now);
  d.setDate(d.getDate() + days);
  return {
    label: d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }),
    after15,
  };
}

function zoneIcon(slug: string) {
  const s = (slug || "").toLowerCase();
  if (s.includes("retrait") || s.includes("boutique")) return Store;
  if (s.includes("abidjan")) return MapPin;
  return Truck;
}

/**
 * Bloc de commande complet affiché sur la fiche produit :
 * prix/promo, options du produit, quantité, zone de livraison (transporteur + ville),
 * récapitulatif, CTA et formulaire de commande.
 */
export function ProductOrderBlock({
  product,
  shippingFee,
  onOption,
  optionPhoto,
}: {
  product: Product;
  shippingFee: number;
  /** Prévient la page de l'option choisie (pour changer la photo). */
  onOption?: (value: string) => void;
  /** Photo de la couleur choisie : sur téléphone, la grande photo est plus haut, hors de l'écran. */
  optionPhoto?: string;
}) {
  const submit = useServerFn(createOrder);
  const capi = useServerFn(trackMetaEvent);
  const fetchZones = useServerFn(listDeliveryZones);
  const navigate = useNavigate();
  const { addWithLead, items: cartItems } = useCart();
  const settings = useSiteSettings();
  // Envol de la grande photo vers le panier (vidéo Gromuse), y compris après la fenêtre « Vos coordonnées ».
  const inCart = cartItems.filter((i) => i.slug === product.slug).reduce((s, i) => s + i.qty, 0);
  const armFly = useFlyOnAdd(inCart, () => document.querySelector<HTMLImageElement>("[data-gallery-main] img[data-active]"));
  const [qty, setQty] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const choosePayment = useServerFn(chooseOrderPayment);
  const payOptions = onlinePayOptions(settings);
  const [payMethod, setPayMethod] = useState<PayChoice>("livraison");
  const payLabel = payOptions.find((o) => o.key === payMethod)?.label;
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
  /** Miroirs de lecture pour le message WhatsApp (les inputs restent non contrôlés). */
  const [waName, setWaName] = useState("");
  const [waPhone, setWaPhone] = useState("");
  const [waCarrier, setWaCarrier] = useState("");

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
  const out = product.stock <= 0;
  const maxQty = Math.max(1, product.stock);
  const eta = etaInfo(zone?.eta);
  const wa = (settings.shop_whatsapp || SHOP.whatsapp).replace(/\D/g, "");

  const resolvedCity = city === OTHER_CITY ? customCity.trim() : city.trim();
  const waMessage = [
    `Bonjour BabiShop, je souhaite commander :`,
    `• ${product.name}${optionsLabel && !options.every((o) => !selectedOptions[o.slug]) ? ` (${optionsLabel})` : ""}`,
    `• Quantité : ${qty}`,
    zone ? `• Zone : ${zone.name}` : null,
    resolvedCity ? `• Ville : ${resolvedCity}` : null,
    showCarrierField && waCarrier.trim() ? `• Compagnie de transport : ${waCarrier.trim()}` : null,
    `• Total à la réception : ${formatFCFA(total)}`,
    waName.trim() || waPhone.trim() ? `— Mes coordonnées : ${[waName.trim(), waPhone.trim()].filter(Boolean).join(" / ")}` : null,
  ]
    .filter(Boolean)
    .join("\n");

  const onAddToCart = () => {
    if (missingOption) {
      toast.error(`Veuillez choisir : ${missingOption.name}`);
      return;
    }
    trackAddToCart(qty);
    armFly();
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
      // Le client a choisi comment payer : Wave, Orange Money, MTN, carte ou à la livraison
      const payInfoId = newEventId();
      const lineItems = [{ slug: product.slug, qty, price: product.price }];
      metaPixel.addPaymentInfo({ method: payMethod, value: total, items: lineItems, eventId: payInfoId });
      void capi({
        data: {
          event_name: "AddPaymentInfo",
          event_id: payInfoId,
          event_source_url: typeof window !== "undefined" ? window.location.href : undefined,
          value: total,
          contents: [{ id: product.slug, quantity: qty, item_price: product.price }],
          payment_method: payMethod,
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
            mode: payMethod,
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
        paymentMethod: payMethod,
      });
      void capi({
        data: {
          event_name: "Purchase",
          event_id: purchaseId,
          event_source_url: typeof window !== "undefined" ? window.location.href : undefined,
          value: Number(result.total) || total,
          contents: [{ id: product.slug, quantity: qty, item_price: product.price }],
          order_id: String(result.orderNumber),
          payment_method: payMethod,
          user: { phone: customer_phone, name: customer_name },
          ...getFbCookies(),
        },
      }).catch(() => {});
      rememberOrder(result.orderNumber, customer_phone);
      if (payMethod !== "livraison") {
        // La commande existe déjà : si l'enregistrement du choix échoue, elle reste payable à la livraison.
        await choosePayment({ data: { order_number: result.orderNumber, phone: customer_phone, method: payMethod } }).catch(() => {});
      }
      navigate({ to: "/order-confirmation", search: { n: result.orderNumber } });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur lors de la commande");
    } finally {
      setSubmitting(false);
    }
  };

  const fieldClass =
    "w-full rounded-lg border border-input bg-background py-2.5 pl-9 pr-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15";

  return (
    <div id="commander" className="mt-5 rounded-xl border border-border bg-card p-4 shadow-sm sm:p-5">
      {/* 1) Options du produit */}
      {options.length > 0 && (
        <div className="space-y-4">
          {options.map((opt) => (
            <div key={opt.slug}>
              <p className="text-sm font-bold">
                {opt.name} <span className="text-destructive">*</span>
                {selectedOptions[opt.slug] ? (
                  <span className="ml-1 font-normal text-muted-foreground">— {selectedOptions[opt.slug]}</span>
                ) : null}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {opt.values.map((v) => {
                  const active = selectedOptions[opt.slug] === v.value;
                  return (
                    <button
                      key={v.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        setSelectedOptions((s) => ({ ...s, [opt.slug]: v.value }));
                        onOption?.(v.value);
                      }}
                      className={`flex items-center gap-2 rounded-lg border-2 bg-card px-3.5 py-2 text-sm font-semibold transition ${
                        active ? "border-primary bg-primary/5 ring-2 ring-primary/20" : "border-border hover:border-primary/50"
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
          {optionPhoto && (
            <img src={optionPhoto} alt={`${product.name} — couleur choisie`} className="h-44 w-full rounded-xl bg-[#F6F1E8] object-contain lg:hidden" />
          )}
        </div>
      )}

      {/* 2) Zone de livraison — cartes */}
      {zoneList.length > 0 && (
        <div className="mt-5">
          <p className="text-sm font-bold">
            Zone de livraison <span className="text-destructive">*</span>
          </p>
          <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
            {zoneList.map((z) => {
              const active = zone?.slug === z.slug;
              const cost = ship.free ? 0 : ship.usesGlobal ? z.fee : ship.cost;
              const Icon = zoneIcon(z.slug);
              return (
                <button
                  key={z.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setZoneSlug(z.slug)}
                  className={`rounded-lg border-2 p-3 text-left transition ${
                    active ? "border-primary bg-primary/5 ring-2 ring-primary/20" : "border-border bg-card hover:border-primary/50"
                  }`}
                >
                  <span className="flex items-center gap-1.5 text-[13px] font-bold">
                    <Icon className={`h-4 w-4 ${active ? "text-primary" : "text-muted-foreground"}`} />
                    <span className="line-clamp-1">{z.name}</span>
                  </span>
                  <span className="mt-1 block text-[11px] leading-snug text-muted-foreground">
                    {z.eta ? `${z.eta} · ` : ""}
                    {cost === 0 ? "Gratuit" : formatFCFA(cost)}
                  </span>
                </button>
              );
            })}
          </div>
          {zone?.carrier_name ? (
            <p className="mt-1.5 flex items-center gap-1.5 text-xs text-muted-foreground">
              <Truck className="h-3.5 w-3.5 text-primary" /> Transporteur : <strong>{zone.carrier_name}</strong>
            </p>
          ) : null}
          {/* Date estimée */}
          {!out && zone && (
            <div
              className={`mt-3 rounded-lg border px-3 py-2.5 text-[12px] font-semibold ${
                eta.after15
                  ? "border-warning/40 bg-warning/10 text-warning-foreground"
                  : "border-[#16A34A]/30 bg-[#16A34A]/10 text-[#16A34A]"
              }`}
            >
              <Truck className="mr-1 inline h-3.5 w-3.5" /> Livraison estimée <span className="capitalize">{eta.label}</span>
              {eta.after15 ? " — commandé après 15h, départ demain matin" : " — commandé avant 15h, départ aujourd'hui"}
            </div>
          )}
        </div>
      )}

      {/* 3) Quantité */}
      <div className="mt-5 flex items-center justify-between">
        <p className="text-sm font-bold">Quantité</p>
        <div className="flex items-center gap-1 rounded-lg border border-border bg-background p-1">
          <button
            type="button"
            aria-label="Diminuer"
            disabled={qty <= 1}
            onClick={() => setQty((q) => Math.max(1, q - 1))}
            className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition hover:bg-secondary disabled:opacity-40"
          >
            <Minus className="h-4 w-4" />
          </button>
          <span className="w-10 text-center text-sm font-extrabold">{qty}</span>
          <button
            type="button"
            aria-label="Augmenter"
            disabled={qty >= maxQty}
            onClick={() => {
              const n = Math.min(maxQty, qty + 1);
              setQty(n);
              trackAddToCart(n);
            }}
            className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition hover:bg-secondary disabled:opacity-40"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* 4) Récapitulatif */}
      <div className="mt-4 rounded-lg bg-secondary/70 p-3.5 text-sm">
        <div className="flex items-center justify-between text-muted-foreground">
          <span>
            Sous-total ({qty} × {formatFCFA(product.price)})
          </span>
          <span className="font-semibold text-foreground">{formatFCFA(subtotal)}</span>
        </div>
        <div className="mt-1.5 flex items-center justify-between text-muted-foreground">
          <span>Livraison {zone ? `— ${zone.name}` : ""}</span>
          <span className="font-semibold text-foreground">{shipCost === 0 ? "Gratuit" : formatFCFA(shipCost)}</span>
        </div>
        <div className="mt-2.5 flex items-center justify-between border-t border-border pt-2.5 text-base font-extrabold">
          <span>Total à la réception</span>
          <span className="whitespace-nowrap text-[17px] text-[#16A34A]">{formatFCFA(total)}</span>
        </div>
      </div>
      {discount > 0 && (
        <p className="mt-2 text-center text-[12px] font-bold text-[#16A34A]">
          Vous économisez {formatFCFA((ref! - product.price) * qty)}
        </p>
      )}

      <p className="mt-4 text-center text-[11px] leading-relaxed text-muted-foreground">
        Vous ne payez qu'à la réception du colis · Retour gratuit 7 jours
        <br />
        <a href={`tel:${settings.shop_phone_raw || SHOP.phoneRaw}`} className="mt-1 inline-flex items-center gap-1.5 font-semibold text-foreground hover:text-primary">
          <Phone className="h-3 w-3" /> Une question ? Appelez le {settings.shop_phone || SHOP.phone}
        </a>
      </p>


      {/* 6) Mini réassurance */}
      <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-border pt-4 text-[11px] font-semibold text-muted-foreground">
        <span className="flex items-center gap-1.5"><Truck className="h-3.5 w-3.5 text-primary" /> Livraison 24h à Abidjan</span>
        <span className="flex items-center gap-1.5"><ShieldCheck className="h-3.5 w-3.5 text-primary" /> {isUnbranded(product.slug) ? "Vérifié avant expédition" : "Produit authentique"}</span>
        <span className="flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5 text-primary" /> Retrait possible en boutique</span>
        <span className="flex items-center gap-1.5"><MessageCircle className="h-3.5 w-3.5 text-primary" /> SAV WhatsApp 7j/7</span>
      </div>

      {/* 7) Formulaire de commande */}
      <form key={lead?.phone ?? "guest"} id="cod-form" onSubmit={onSubmit} className="mt-5 space-y-3 border-t border-border pt-5">
        <p className="text-sm font-extrabold">Vos coordonnées <span className="font-normal text-muted-foreground">— paiement à la réception</span></p>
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
            <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-primary" />
            <input
              name="name"
              required
              minLength={2}
              defaultValue={lead?.name ?? ""}
              placeholder="Votre nom complet"
              onChange={(e) => setWaName(e.target.value)}
              className={fieldClass}
            />
          </div>
        </div>
        <div>
          <label className="text-sm font-medium">
            Téléphone <span className="text-destructive">*</span>
          </label>
          <div className="relative mt-1">
            <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-primary" />
            <input
              name="phone"
              type="tel"
              required
              defaultValue={lead?.phone ?? ""}
              placeholder="+225 07 00 00 00 00"
              onChange={(e) => setWaPhone(e.target.value)}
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
            className="mt-1 w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm outline-none focus:border-primary"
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
              <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-primary" />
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
              <Bus className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-primary" />
              <input
                name="preferred_carrier"
                required
                maxLength={80}
                placeholder="Ex : UTB, Sonef, MTV..."
                onChange={(e) => setWaCarrier(e.target.value)}
                className={fieldClass}
              />
            </div>
          </div>
        )}

        <div className="rounded-lg border border-warning/40 bg-warning/10 p-3">
          <p className="flex items-center gap-2 text-[13px] font-bold text-warning-foreground">
            <AlertTriangle className="h-4 w-4" /> Avant de commander
          </p>
          <p className="mt-1.5 text-xs leading-relaxed text-foreground/80">
            Commandez uniquement si vous êtes prêt(e) à recevoir votre colis dès que le livreur vous contacte :
            numéro joignable, adresse correcte, disponibilité pour essayer le produit devant lui.
          </p>
        </div>

        <PaymentChoice
          options={payOptions}
          value={payMethod}
          onChange={(v) => {
            setPayMethod(v);
            metaPixel.custom("ChoixPaiement", { payment_method: v, value: total, content_ids: [product.slug] });
          }}
        />

        {error && <p className="text-sm font-semibold text-destructive">{error}</p>}

        <button
          type="submit"
          disabled={submitting || !ready || out}
          className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#1E3A34] px-4 py-4 text-sm font-extrabold text-white shadow-[0_14px_30px_-12px_rgba(20,43,38,0.6)] transition hover:-translate-y-0.5 hover:brightness-125 active:scale-[0.98] disabled:opacity-60 sm:text-[15px]"
        >
          <ShoppingCart className="h-4 w-4" />
          {out ? "Produit indisponible" : !ready ? "Préparation..." : submitting ? "Envoi..." : payLabel ? `Commander et payer par ${payLabel}` : "Commander — Paiement à la livraison"}
        </button>
        <a
          href={`https://wa.me/${wa}?text=${encodeURIComponent(waMessage)}`}
          onClick={() => {
            const id = newEventId();
            metaPixel.contact("commande_whatsapp_fiche", id);
            void capi({ data: { event_name: "Contact", event_id: id, event_source_url: window.location.href, value: total, ...getFbCookies() } }).catch(() => {});
          }}
          target="_blank"
          rel="noreferrer"
          className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#25D366] px-4 py-3.5 text-[13px] font-extrabold text-white shadow-lg transition hover:-translate-y-0.5 hover:brightness-110 active:scale-[0.98] sm:text-sm"
        >
          <MessageCircle className="h-4 w-4" /> Commander sur WhatsApp (réponse en 10 min)
        </a>
        <button
          type="button"
          onClick={onAddToCart}
          disabled={!ready || out}
          className="group/add inline-flex w-full items-center justify-center gap-2 rounded-full border-2 border-[#1E3A34] px-4 py-3 text-sm font-bold text-[#1E3A34] transition hover:-translate-y-0.5 hover:bg-[#1E3A34] hover:text-white active:scale-[0.98] disabled:opacity-50"
        >
          <Plus className="h-4 w-4 transition group-hover/add:rotate-90" /> Ajouter au panier
        </button>
        <p className="text-center text-[11px] text-muted-foreground">
          Via WhatsApp : votre message inclut automatiquement ville, compagnie et coordonnées saisies ici.
        </p>
      </form>
    </div>
  );
}
