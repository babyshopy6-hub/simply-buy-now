import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";
import { ShoppingCart } from "lucide-react";
import { createOrder } from "@/lib/shop.functions";
import { formatFCFA, resolveShipping, type Product } from "@/lib/products";
import { metaPixel } from "@/lib/meta-pixel";
import { markCartOrdered, trackCart } from "@/lib/tracking";
import { saveLead } from "@/lib/lead";
import { getLead } from "@/lib/lead";

/**
 * Formulaire de commande intégré directement sur la fiche produit.
 * Commande en tant qu'invité — aucune connexion requise, aucune redirection
 * vers une page "Finaliser la commande".
 */
export function InlineOrderForm({
  product,
  qty,
  shippingFee,
}: {
  product: Product;
  qty: number;
  shippingFee: number;
}) {
  const submit = useServerFn(createOrder);
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lead = typeof window !== "undefined" ? getLead() : null;

  const ship = resolveShipping(product, { fee: shippingFee, zones: undefined, eta: undefined });
  const subtotal = product.price * qty;
  const total = subtotal + ship.cost;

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
          customer_notes: "Commande directe depuis la fiche produit | Mode: Livraison à domicile",
          items: [
            { slug: product.slug, name: product.name, price: product.price, qty, image: product.image },
          ],
          shipping_fee: ship.free ? 0 : ship.cost,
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
      metaPixel.purchase({
        orderNumber: result.orderNumber,
        total: result.total,
        items: [{ slug: product.slug, name: product.name, price: product.price, qty }],
      });
      navigate({ to: "/order-confirmation", search: { n: result.orderNumber } });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur lors de la commande");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div id="commander" className="mt-4 rounded-2xl border-2 border-accent bg-card p-5">
      <h2 className="text-lg font-bold text-foreground">Commandez maintenant</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Paiement à la livraison — pas besoin de compte. Remplissez simplement vos coordonnées.
      </p>

      <form onSubmit={onSubmit} className="mt-4 space-y-3">
        {/* Honeypot anti-spam */}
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
            Nom et prénoms <span className="text-destructive">*</span>
          </label>
          <input
            name="name"
            required
            minLength={2}
            defaultValue={lead?.name ?? ""}
            placeholder="Votre nom complet"
            className="mt-1 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-accent"
          />
        </div>
        <div>
          <label className="text-sm font-medium">
            Téléphone <span className="text-destructive">*</span>
          </label>
          <input
            name="phone"
            type="tel"
            required
            defaultValue={lead?.phone ?? ""}
            placeholder="+225 07 00 00 00 00"
            className="mt-1 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-accent"
          />
        </div>
        <div>
          <label className="text-sm font-medium">
            Ville ou commune <span className="text-destructive">*</span>
          </label>
          <input
            name="city"
            required
            defaultValue=""
            placeholder="Abidjan, Cocody..."
            className="mt-1 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-accent"
          />
        </div>

        <div className="space-y-1 rounded-xl border border-accent/30 bg-secondary/40 p-3 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">{product.name} × {qty}</span>
            <span className="font-medium">{formatFCFA(subtotal)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Livraison</span>
            <span className="font-medium">{ship.free ? "Gratuite" : formatFCFA(ship.cost)}</span>
          </div>
          <div className="flex justify-between border-t border-border pt-1 text-base font-bold">
            <span>Total à payer</span>
            <span className="text-primary">{formatFCFA(total)}</span>
          </div>
        </div>

        {error && <p className="text-sm text-destructive">{error}</p>}

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-60 sm:text-base"
        >
          <ShoppingCart className="h-5 w-5" />
          {submitting ? "Envoi..." : "Commandez & payer à la livraison"}
        </button>
        <p className="text-center text-xs text-muted-foreground">
          Vous ne payez qu'à la réception de votre colis.
        </p>
      </form>
    </div>
  );
}
