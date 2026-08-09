import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { SiteHeader, SiteFooter } from "@/components/SiteHeader";
import { useCart } from "@/lib/cart";
import { formatFCFA, SHOP } from "@/lib/products";
import { createOrder } from "@/lib/shop.functions";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/lib/auth";
import { metaPixel } from "@/lib/meta-pixel";
import { markCartOrdered, trackCart } from "@/lib/tracking";
import { getLead, type Lead } from "@/lib/lead";
import { buildPackages } from "@/lib/shipping";
import { Truck, Package } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";

export const Route = createFileRoute("/checkout")({
  head: () => ({ meta: [{ title: "Commande — BabiShop" }, { name: "description", content: "Finalisez votre commande avec paiement à la livraison." }] }),
  component: CheckoutPage,
});

type Mode = "livraison" | "expedition";
const EXPEDITION_FEE = 3500;

function CheckoutPage() {
  const { detailed, subtotal, count, clear } = useCart();
  const navigate = useNavigate();
  const session = useSession();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>("livraison");
  const submit = useServerFn(createOrder);
  const shippingFee = mode === "livraison" ? SHOP.shippingFee : EXPEDITION_FEE;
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
        customer_address = `${get("city")} — ${get("address")}`;
        notesParts.push("Mode: Livraison à domicile");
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
          })),
          shipping_fee: shippingFee,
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
      metaPixel.purchase({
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
            {!user && (
              <div className="rounded-2xl border border-border bg-card p-5">
                <h2 className="font-semibold">Aller plus vite avec Google</h2>
                <p className="mt-1 text-sm text-muted-foreground">Connectez-vous en 1 clic pour pré-remplir vos infos et retrouver vos commandes.</p>
                <button
                  type="button"
                  onClick={async () => {
                    await supabase.auth.signInWithOAuth({
                      provider: "google",
                      options: { redirectTo: window.location.origin + "/checkout" },
                    });
                  }}
                  className="mt-3 flex w-full items-center justify-center gap-3 rounded-lg border border-input bg-background py-3 font-semibold hover:bg-muted"
                >
                  <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
                    <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.4 29.3 35.5 24 35.5c-6.4 0-11.5-5.1-11.5-11.5S17.6 12.5 24 12.5c2.9 0 5.6 1.1 7.6 2.9l5.7-5.7C33.9 6.4 29.2 4.5 24 4.5 13.2 4.5 4.5 13.2 4.5 24S13.2 43.5 24 43.5 43.5 34.8 43.5 24c0-1.2-.1-2.4-.4-3.5z"/>
                    <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.5 19 12.5 24 12.5c2.9 0 5.6 1.1 7.6 2.9l5.7-5.7C33.9 6.4 29.2 4.5 24 4.5 16.3 4.5 9.7 8.9 6.3 14.7z"/>
                    <path fill="#4CAF50" d="M24 43.5c5.1 0 9.8-1.9 13.3-5l-6.1-5.1c-2 1.5-4.5 2.4-7.2 2.4-5.3 0-9.7-3.1-11.3-7.4l-6.5 5C9.6 39 16.2 43.5 24 43.5z"/>
                    <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.3-2.3 4.2-4.1 5.5l6.1 5.1c-.4.4 6.7-4.9 6.7-14.6 0-1.2-.1-2.4-.4-3.5z"/>
                  </svg>
                  Continuer avec Google
                </button>
                <p className="mt-2 text-xs text-muted-foreground">Vous pouvez aussi commander directement sans compte ci-dessous.</p>
              </div>
            )}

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
                  fee={SHOP.shippingFee}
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
                  {user && (
                    <p className="mt-1 text-xs text-muted-foreground">Connecté en tant que {user.email}</p>
                  )}
                  <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Field key={`name-${prefillKey}`} name="name" label="Nom complet" required defaultValue={defaultName} />
                    <Field key={`phone-${prefillKey}`} name="phone" label="Téléphone" type="tel" required placeholder="+225 ..." defaultValue={defaultPhone} />
                    <Field name="city" label="Ville" required defaultValue="Abidjan" />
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
              <p className="mt-1 text-lg font-semibold">💵 Paiement à la livraison</p>
              <p className="mt-1 text-sm text-muted-foreground">Vous payez en espèces au livreur à la réception. Aucun paiement en ligne.</p>
            </div>

            {error && <p className="text-sm text-destructive">{error}</p>}
          </div>

          <aside className="h-fit rounded-2xl border border-border bg-card p-5">
            <h2 className="font-semibold">Votre commande</h2>
            <div className="mt-4 space-y-2 text-sm">
              {detailed.map(({ product, qty, lineTotal }) => (
                <div key={product.slug} className="flex justify-between gap-2">
                  <span className="truncate">{product.name} × {qty}</span>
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
