import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteHeader, SiteFooter } from "@/components/SiteHeader";
import { useCart } from "@/lib/cart";
import { formatFCFA, SHOP, PLACEHOLDER_IMAGE } from "@/lib/products";
import { buildPackages } from "@/lib/shipping";
import { Trash2 } from "lucide-react";

export const Route = createFileRoute("/cart")({
  head: () => ({ meta: [{ title: "Mon panier — BabiShop" }, { name: "description", content: "Votre panier BabiShop." }] }),
  component: CartPage,
});

function CartPage() {
  const { detailed, subtotal, setQty, remove, count } = useCart();
  const { packages, shippingTotal } = buildPackages(detailed, { fee: SHOP.shippingFee });
  const total = subtotal + (count > 0 ? shippingTotal : 0);

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <div className="mx-auto max-w-4xl px-4 py-10">
        <h1 className="text-3xl font-bold">Mon panier</h1>

        {detailed.length === 0 ? (
          <div className="mt-10 rounded-2xl border border-border bg-card p-10 text-center">
            <p className="text-muted-foreground">Votre panier est vide.</p>
            <Link to="/" className="mt-4 inline-block rounded-lg bg-primary px-6 py-3 font-semibold text-primary-foreground hover:opacity-90">
              Voir les produits
            </Link>
          </div>
        ) : (
          <div className="mt-8 grid gap-6 lg:grid-cols-3">
            <div className="space-y-3 lg:col-span-2">
              {detailed.map(({ key, product, qty, lineTotal }) => (
                <div key={key} className="flex items-center gap-4 rounded-xl border border-border bg-card p-3">
                  <img src={product.image || PLACEHOLDER_IMAGE} alt={product.name} className="h-20 w-20 rounded-lg object-cover" />
                  <div className="flex-1">
                    <Link to="/products/$slug" params={{ slug: product.slug }} className="font-semibold hover:text-accent">
                      {product.name}
                    </Link>
                    {product.options && Object.keys(product.options).length > 0 ? (
                      <p className="mt-0.5 text-xs font-semibold uppercase tracking-wide text-accent">
                        {Object.entries(product.options).map(([k, v]) => `${k}: ${v}`).join(" · ")}
                      </p>
                    ) : null}
                    <p className="text-sm text-muted-foreground">{formatFCFA(product.price)} l'unité</p>
                    <div className="mt-2 flex items-center gap-3">
                      <div className="flex items-center rounded-md border border-border">
                        <button onClick={() => setQty(key, qty - 1)} className="px-2 py-1">−</button>
                        <span className="w-8 text-center text-sm font-semibold">{qty}</span>
                        <button onClick={() => setQty(key, qty + 1)} className="px-2 py-1">+</button>
                      </div>
                      <button onClick={() => remove(key)} className="text-muted-foreground hover:text-destructive">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  <div className="text-right font-bold text-primary">{formatFCFA(lineTotal)}</div>
                </div>
              ))}
            </div>

            <aside className="h-fit rounded-2xl border border-border bg-card p-5">
              <h2 className="text-lg font-semibold">Récapitulatif</h2>
              <div className="mt-4 space-y-2 text-sm">
                <div className="flex justify-between"><span>Sous-total</span><span>{formatFCFA(subtotal)}</span></div>
                {packages.map((pkg, i) => (
                  <div key={pkg.key} className="rounded-lg border border-accent/30 bg-secondary/40 p-2">
                    <div className="flex justify-between">
                      <span className="text-xs font-semibold uppercase text-primary">
                        {packages.length > 1 ? `Colis ${i + 1}` : "Livraison"}
                      </span>
                      <span className="font-medium">
                        {pkg.cost === 0 ? (pkg.globalIncludedElsewhere ? "Inclus" : "Gratuite") : formatFCFA(pkg.cost)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground">{pkg.zones.join(", ")} — {pkg.eta}</p>
                  </div>
                ))}
                <div className="flex justify-between"><span>Total livraison</span><span>{formatFCFA(shippingTotal)}</span></div>
                <div className="mt-3 flex justify-between border-t border-border pt-3 text-base font-bold">
                  <span>Total</span><span className="text-primary">{formatFCFA(total)}</span>
                </div>
              </div>
              <Link
                to="/checkout"
                className="mt-5 block rounded-lg bg-accent py-3 text-center font-semibold text-accent-foreground hover:opacity-90"
              >
                Passer la commande →
              </Link>
              <p className="mt-3 text-center text-xs text-muted-foreground">Paiement à la livraison.</p>
            </aside>
          </div>
        )}
      </div>
      <SiteFooter />
    </div>
  );
}
