import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { SiteHeader, SiteFooter } from "@/components/SiteHeader";
import { useCart } from "@/lib/cart";
import { formatFCFA, SHOP } from "@/lib/products";
import { createOrder } from "@/lib/shop.functions";
import { listDeliveryZones, suggestDeliveryCity } from "@/lib/delivery.functions";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { useSession } from "@/lib/auth";
import { metaPixel } from "@/lib/meta-pixel";
import { markCartOrdered, trackCart } from "@/lib/tracking";
import { getLead, type Lead } from "@/lib/lead";
import { buildPackages } from "@/lib/shipping";
import { Truck, Package, Bus } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";

export const Route = createFileRoute("/checkout")({
  head: () => ({ meta: [{ title: "Commande — BabiShop" }, { name: "description", content: "Finalisez votre commande avec paiement à la livraison." }] }),
  component: CheckoutPage,
});

type Mode = "livraison" | "expedition";
const EXPEDITION_FEE = 3500;
const OTHER_CITY = "__other__";

function CheckoutPage() {
  const { detailed, subtotal, count, clear } = useCart();
  const navigate = useNavigate();
  const session = useSession();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>("livraison");
  const submit = useServerFn(createOrder);
  const fetchZones = useServerFn(listDeliveryZones);

  // Zones de livraison gérées depuis l'admin (transporteur, frais, villes)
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
  /** Ville retenue : liste ou saisie libre (ajoutée automatiquement à la zone). */
  const resolveCity = async () => {
    if (city !== OTHER_CITY) return city;
    const name = customCity.replace(/\s+/g, " ").trim();
    if (name.length < 2) throw new Error("Veuillez saisir votre ville");
    if (zone) {
      try {
        await addCity({ data: { zone_slug: zone.slug, name } });
        void qc.invalidateQueries({ queryKey: ["delivery-zones"] });
      } catch {
        /* la commande continue même si l'enregistrement échoue */
      }
    }
    return name;
  };
  // Champ « compagnie de transport » : uniquement pour l'intérieur du pays
  const showCarrierField = mode === "livraison" && !!zone && zone.slug !== "abidjan";


  const shippingFee = mode === "livraison" ? zone?.fee ?? SHOP.shippingFee : EXPEDITION_FEE;
  const { packages, shippingTotal } = buildPackages(detailed, { fee: shippingFee });
  const total = subtotal + (count > 0 ? shippingTotal : 0);
  const user = session?.user;
  const meta = (user?.user_metadata ?? {}) as { full_name?: string; name?: string; phone?: string };
  const [lead, setLead] = useState<Lead | null>(null);
  useEffect(() => { setLead(getLead()); }, []);
  const defaultName = meta.full_name || meta.name || lead?.name || "";
  const defaultPhone = meta.phone || user?.phone || lead?.phone || "";
  const prefillKey = `${defaultName}|${defaultPhone}`;
  const icFired = useRef(false);
  useEffect(() => {
    if (icFired.current || count === 0) return;
    icFired.current = true;
    metaPixel.initiateCheckout(
      detailed.map((d) => ({ slug: d.product.slug, qty: d.qty, price: d.product.price })),
      total,
    );
  }, [count, detailed, total]);


  if (count === 0) {
    return (
      <div className="min-h-screen bg-background">
        <SiteHeader />
        <div className="mx-auto max-w-2xl px-4 py-16 text-center">
          <p className="text-muted-foreground">Votre panier est vide.</p>
          <Link to="/" className="mt-4 inline-block rounded-lg bg-primary px-6 py-3 font-semibold text-primary-foreground">
            Voir les produits
          </Link>
        </div>
        <SiteFooter />
      </div>
    );
  }

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    const form = new FormData(e.currentTarget);
    const get = (k: string) => String(form.get(k) ?? "").trim();
    try {
      let customer_name: string;
      let customer_phone: string;
      let customer_address: string;
      const notesParts: string[] = [];

      if (mode === "livraison") {
        customer_name = get("name");
        customer_phone = get("phone");
        customer_address = `${await resolveCity()} — ${get("address")}`;
        notesParts.push("Mode: Livraison à domicile");
        if (zone) notesParts.push(`Zone: ${zone.name}`);
        if (showCarrierField && get("preferred_carrier"))
          notesParts.push(`Compagnie de transport préférée: ${get("preferred_carrier")}`);
        if (get("notes")) notesParts.push(`Instructions: ${get("notes")}`);
      } else {
        customer_name = get("exp_name");
        customer_phone = get("exp_phone");
        const country = get("exp_country");
        const city = get("exp_city");
        const region = get("exp_region");
        const addr = get("exp_address");
        const postal = get("exp_postal");
        customer_address = `${country} — ${city} — ${region} — ${addr}${postal ? ` (${postal})` : ""}`;
        notesParts.push("Mode: Expédition");
        if (get("exp_email")) notesParts.push(`Email: ${get("exp_email")}`);
        if (get("exp_carrier")) notesParts.push(`Transporteur: ${get("exp_carrier")}`);
        if (get("exp_notes")) notesParts.push(`Instructions: ${get("exp_notes")}`);
      }

      void trackCart(
        detailed.map((d) => ({ slug: d.product.slug, name: d.product.name, qty: d.qty, price: d.product.price })),
        subtotal,
        { name: customer_name, phone: customer_phone, email: user?.email ?? null },
      );
      const result = await submit({
        data: {
          customer_name,
          customer_phone,
          customer_address,
          customer_notes: notesParts.join(" | "),
          items: detailed.map((d) => ({
            slug: d.product.slug,
            name: d.product.name,
            price: d.product.price,
            qty: d.qty,
            image: d.product.image,
            options: d.product.options,
          })),
          shipping_fee: shippingFee,
          zone_slug: mode === "livraison" ? zone?.slug : undefined,
          hp: get("website"),
        },
      });
      try {
        sessionStorage.setItem("babishop_last_order", JSON.stringify({
          orderNumber: result.orderNumber,
          name: customer_name,
          phone: customer_phone,
          address: customer_address,
          mode,
          items: detailed.map((d) => ({ name: d.product.name, qty: d.qty, price: d.product.price })),
          total: result.total,
        }));
      } catch {}
      void markCartOrdered(result.orderNumber);
      metaPixel.addPaymentInfo({
        method: "livraison",
        value: Number(result.total) || 0,
        items: detailed.map((d) => ({ slug: d.product.slug, qty: d.qty, price: d.product.price })),
      });
      metaPixel.purchase({
        paymentMethod: "livraison",
        orderNumber: result.orderNumber,
        total: result.total,
        items: detailed.map((d) => ({
          slug: d.product.slug,
          name: d.product.name,
          price: d.product.price,
          qty: d.qty,
        })),
      });
      clear();
      navigate({ to: "/order-confirmation", search: { n: result.orderNumber } });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur lors de la commande");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <div className="mx-auto max-w-5xl px-4 py-10">
        <h1 className="text-3xl font-bold">Finaliser la commande</h1>
        <p className="mt-1 text-muted-foreground">Paiement à la livraison — vous payez à la réception.</p>

        <form onSubmit={onSubmit} className="mt-8 grid gap-6 lg:grid-cols-3">
          {/* Honeypot anti-spam — hidden from humans, filled only by bots */}
          <div aria-hidden="true" style={{ position: "absolute", left: "-10000px", top: "auto", width: 1, height: 1, overflow: "hidden" }}>
            <label>Ne pas remplir<input type="text" name="website" tabIndex={-1} autoComplete="off" defaultValue="" /></label>
          </div>
          <div className="space-y-4 lg:col-span-2">

            {/* Mode de réception */}
            <div className="rounded-2xl border border-border bg-card p-5">
              <h2 className="font-semibold">Mode de réception</h2>
              <p className="mt-1 text-sm text-muted-foreground">Choisissez comment recevoir votre commande.</p>
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <ModeCard
                  active={mode === "livraison"}
                  onClick={() => setMode("livraison")}
                  icon={<Truck className="h-6 w-6" />}
                  title="Livraison à domicile"
                  desc="Livré chez vous à Abidjan"
                  fee={zone?.fee ?? SHOP.shippingFee}
                />
                <ModeCard
                  active={mode === "expedition"}
                  onClick={() => setMode("expedition")}
                  icon={<Package className="h-6 w-6" />}
                  title="Expédition"
                  desc="Envoi vers une autre ville ou pays"
                  fee={EXPEDITION_FEE}
                />
              </div>
            </div>

            {/* Formulaire selon mode */}
            <div key={mode} className="animate-in fade-in slide-in-from-top-1 duration-200">
              {mode === "livraison" ? (
                <div className="rounded-2xl border border-border bg-card p-5">
                  <h2 className="font-semibold">Vos informations</h2>
                  <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Field key={`name-${prefillKey}`} name="name" label="Nom complet" required defaultValue={defaultName} />
                    <Field key={`phone-${prefillKey}`} name="phone" label="Téléphone" type="tel" required placeholder="+225 ..." defaultValue={defaultPhone} />
                    <div className="sm:col-span-2">
                      <label className="text-sm font-medium">Zone de livraison <span className="text-destructive">*</span></label>
                      <div className="mt-1 grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {zoneList.map((z) => {
                          const active = zone?.slug === z.slug;
                          return (
                            <button
                              key={z.id}
                              type="button"
                              aria-pressed={active}
                              onClick={() => setZoneSlug(z.slug)}
                              className={`rounded-xl border-2 bg-secondary/50 p-3 text-left transition ${active ? "border-accent ring-2 ring-accent/25" : "border-border hover:border-accent/50"}`}
                            >
                              <span className="block text-sm font-semibold">{z.name}</span>
                              <span className="block text-xs text-muted-foreground">{z.eta}</span>
                              <span className="mt-1 block text-sm font-bold text-primary">{formatFCFA(z.fee)}</span>
                            </button>
                          );
                        })}
                      </div>
                      {zone?.carrier_name ? (
                        <p className="mt-1.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                          <Truck className="h-3.5 w-3.5 text-accent" /> Transporteur : <strong>{zone.carrier_name}</strong>
                        </p>
                      ) : null}
                    </div>
                    <div>
                      <label className="text-sm font-medium">Ville <span className="text-destructive">*</span></label>
                      <select
                        required
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-accent"
                      >
                        <option value="">{zone ? `Choisir une ville (${zone.name})` : "Chargement..."}</option>
                        {(zone?.cities ?? []).map((c) => (
                          <option key={c.id} value={c.name}>{c.name}</option>
                        ))}
                        <option value={OTHER_CITY}>Autre ville (saisir)</option>
                      </select>
                      {city === OTHER_CITY && (
                        <input
                          value={customCity}
                          onChange={(e) => setCustomCity(e.target.value)}
                          required
                          minLength={2}
                          maxLength={60}
                          placeholder="Saisissez votre ville..."
                          className="mt-2 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-accent"
                        />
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
                            className="w-full rounded-lg border border-input bg-background py-2 pl-9 pr-3 text-sm outline-none focus:border-accent"
                          />
                        </div>
                      </div>
                    )}
                    <Field name="address" label="Quartier / Adresse" required placeholder="Cocody, Riviera 3..." />
                  </div>


                  <div className="mt-4">
                    <label className="text-sm font-medium">Instructions pour le livreur (optionnel)</label>
                    <textarea name="notes" rows={3} className="mt-1 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-accent" placeholder="Points de repère pour le livreur..." />
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="rounded-2xl border border-border bg-card p-5">
                    <h2 className="font-semibold">Informations du destinataire</h2>
                    <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <Field key={`exp-name-${prefillKey}`} name="exp_name" label="Nom complet" required defaultValue={defaultName} />
                      <Field key={`exp-phone-${prefillKey}`} name="exp_phone" label="Téléphone" type="tel" required placeholder="+225 ..." defaultValue={defaultPhone} />

                      <div className="sm:col-span-2">
                        <Field name="exp_email" label="E-mail (optionnel)" type="email" defaultValue={user?.email ?? ""} />
                      </div>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-border bg-card p-5">
                    <h2 className="font-semibold">Adresse d'expédition</h2>
                    <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <Field name="exp_country" label="Pays" required defaultValue="Côte d'Ivoire" />
                      <Field name="exp_city" label="Ville" required />
                      <Field name="exp_region" label="Commune / Région" required />
                      <Field name="exp_postal" label="Code postal (optionnel)" />
                      <div className="sm:col-span-2">
                        <Field name="exp_address" label="Adresse complète" required placeholder="Rue, immeuble, numéro..." />
                      </div>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-border bg-card p-5">
                    <h2 className="font-semibold">Informations complémentaires</h2>
                    <div className="mt-4 grid grid-cols-1 gap-4">
                      <Field name="exp_carrier" label="Nom du transporteur (optionnel)" placeholder="DHL, La Poste, Chronopost..." />
                      <div>
                        <label className="text-sm font-medium">Instructions de livraison (optionnel)</label>
                        <textarea name="exp_notes" rows={3} className="mt-1 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-accent" placeholder="Précisions pour l'expédition..." />
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="rounded-2xl border-2 border-accent bg-accent/10 p-5">
              <p className="text-sm font-bold uppercase tracking-wide text-accent-foreground/80">Mode de paiement</p>
              <p className="mt-1 text-lg font-semibold">Paiement à la livraison</p>
              <p className="mt-1 text-sm text-muted-foreground">Vous payez en espèces au livreur à la réception. Aucun paiement en ligne.</p>
            </div>

            {error && <p className="text-sm text-destructive">{error}</p>}
          </div>

          <aside className="h-fit rounded-2xl border border-border bg-card p-5">
            <h2 className="font-semibold">Votre commande</h2>
            <div className="mt-4 space-y-2 text-sm">
              {detailed.map(({ key, product, qty, lineTotal }) => (
                <div key={key} className="flex justify-between gap-2">
                  <span className="truncate">
                    {product.name} × {qty}
                    {product.options && Object.keys(product.options).length > 0 ? (
                      <span className="block text-xs text-accent">
                        {Object.entries(product.options).map(([k, v]) => `${k}: ${v}`).join(" · ")}
                      </span>
                    ) : null}
                  </span>
                  <span className="font-medium">{formatFCFA(lineTotal)}</span>
                </div>
              ))}
              <div className="border-t border-border pt-2 flex justify-between"><span>Sous-total</span><span>{formatFCFA(subtotal)}</span></div>

              <div className="space-y-3 border-t border-border pt-3">
                {packages.map((pkg, i) => (
                  <div key={pkg.key} className="rounded-xl border border-accent/30 bg-secondary/40 p-3">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold uppercase tracking-wide text-primary">
                        {packages.length > 1 ? `Colis ${i + 1}` : mode === "livraison" ? "Livraison" : "Expédition"}
                      </p>
                      <span className="text-sm font-semibold text-primary">
                        {pkg.cost === 0
                          ? pkg.globalIncludedElsewhere ? "Inclus" : "Gratuite"
                          : formatFCFA(pkg.cost)}
                      </span>
                    </div>
                    <ul className="mt-1 space-y-0.5 text-xs text-muted-foreground">
                      {pkg.items.map(({ item, qty }) => (
                        <li key={item.slug} className="truncate">• {item.name} × {qty}</li>
                      ))}
                    </ul>
                    <p className="mt-1 text-xs text-muted-foreground">Zone : {pkg.zones.join(", ")}</p>
                    <p className="text-xs text-muted-foreground">Délai : {pkg.eta}</p>
                  </div>
                ))}
                <div className="flex justify-between">
                  <span>Total livraison</span>
                  <span>{formatFCFA(shippingTotal)}</span>
                </div>
              </div>
              <div className="mt-2 flex justify-between border-t border-border pt-2 text-base font-bold">
                <span>Total à payer</span><span className="text-primary">{formatFCFA(total)}</span>
              </div>
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="mt-5 w-full rounded-lg bg-primary py-3 font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-60"
            >
              {submitting ? "Envoi..." : "Confirmer la commande"}
            </button>
          </aside>
        </form>
      </div>
      <SiteFooter />
    </div>
  );
}

function ModeCard({ active, onClick, icon, title, desc, fee }: {
  active: boolean; onClick: () => void; icon: React.ReactNode; title: string; desc: string; fee: number;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`group relative flex items-start gap-3 rounded-xl border-2 p-4 text-left transition-all ${
        active
          ? "border-primary bg-primary/5 shadow-sm"
          : "border-border bg-background hover:border-primary/40"
      }`}
    >
      <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${active ? "bg-primary text-primary-foreground" : "bg-muted text-foreground"}`}>
        {icon}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="font-semibold">{title}</p>
          {active && <span className="inline-block h-2 w-2 rounded-full bg-accent" />}
        </div>
        <p className="mt-0.5 text-xs text-muted-foreground">{desc}</p>
        <p className="mt-1 text-sm font-medium text-primary">{formatFCFA(fee)}</p>
      </div>
    </button>
  );
}

function Field({ name, label, type = "text", required, defaultValue, placeholder }: {
  name: string; label: string; type?: string; required?: boolean; defaultValue?: string; placeholder?: string;
}) {
  return (
    <div>
      <label className="text-sm font-medium">{label}{required && <span className="text-accent"> *</span>}</label>
      <input
        name={name}
        type={type}
        required={required}
        defaultValue={defaultValue}
        placeholder={placeholder}
        className="mt-1 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-accent"
      />
    </div>
  );
}
