import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { SiteHeader, SiteFooter } from "@/components/SiteHeader";
import { useCart } from "@/lib/cart";
import { formatFCFA, SHOP } from "@/lib/products";
import { createOrder } from "@/lib/shop.functions";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/lib/auth";
import { useState, type FormEvent } from "react";

export const Route = createFileRoute("/checkout")({
  head: () => ({ meta: [{ title: "Commande — BabiShop" }, { name: "description", content: "Finalisez votre commande avec paiement à la livraison." }] }),
  component: CheckoutPage,
});

function CheckoutPage() {
  const { detailed, subtotal, count, clear } = useCart();
  const navigate = useNavigate();
  const session = useSession();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = useServerFn(createOrder);
  const total = subtotal + (count > 0 ? SHOP.shippingFee : 0);
  const user = session?.user;
  const meta = (user?.user_metadata ?? {}) as { full_name?: string; name?: string; phone?: string };
  const defaultName = meta.full_name || meta.name || "";
  const defaultPhone = meta.phone || user?.phone || "";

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
    try {
      const result = await submit({
        data: {
          customer_name: String(form.get("name")),
          customer_phone: String(form.get("phone")),
          customer_address: `${form.get("city")} — ${form.get("address")}`,
          customer_notes: String(form.get("notes") || ""),
          items: detailed.map((d) => ({
            slug: d.product.slug,
            name: d.product.name,
            price: d.product.price,
            qty: d.qty,
            image: d.product.image,
          })),
          shipping_fee: SHOP.shippingFee,
        },
      });
      try {
        sessionStorage.setItem("babishop_last_order", JSON.stringify({
          orderNumber: result.orderNumber,
          name: form.get("name"),
          phone: form.get("phone"),
          items: detailed.map((d) => ({ name: d.product.name, qty: d.qty, price: d.product.price })),
          total: result.total,
        }));
      } catch {}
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
          <div className="space-y-4 lg:col-span-2">
            <div className="rounded-2xl border border-border bg-card p-5">
              <h2 className="font-semibold">Vos informations</h2>
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field name="name" label="Nom complet" required />
                <Field name="phone" label="Téléphone" type="tel" required placeholder="+225 ..." />
                <Field name="city" label="Ville" required defaultValue="Abidjan" />
                <Field name="address" label="Quartier / Adresse" required placeholder="Cocody, Riviera 3..." />
              </div>
              <div className="mt-4">
                <label className="text-sm font-medium">Instructions (optionnel)</label>
                <textarea name="notes" rows={3} className="mt-1 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-accent" placeholder="Points de repère pour le livreur..." />
              </div>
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
              <div className="flex justify-between"><span>Livraison</span><span>{formatFCFA(SHOP.shippingFee)}</span></div>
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
