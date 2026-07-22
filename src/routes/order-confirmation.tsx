import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";
import { SiteFooter } from "@/components/SiteHeader";
import { SHOP, formatFCFA } from "@/lib/products";
import wordmark from "@/assets/babishop-wordmark.png";
import { CheckCircle2, Phone } from "lucide-react";

const searchSchema = z.object({ n: z.string().optional() });

type Order = {
  orderNumber: string;
  name: string;
  phone: string;
  city: string;
  address: string;
  notes?: string;
  items: { name: string; qty: number; price: number }[];
  total: number;
};

export const Route = createFileRoute("/order-confirmation")({
  validateSearch: (s) => searchSchema.parse(s),
  head: () => ({ meta: [{ title: "Commande confirmée — BabiShop" }, { name: "description", content: "Votre commande a bien été enregistrée." }] }),
  component: ConfirmationPage,
});

function ConfirmationPage() {
  const { n } = Route.useSearch();
  const [order, setOrder] = useState<Order | null>(null);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem("babishop_last_order");
      if (raw) setOrder(JSON.parse(raw));
    } catch {}
  }, []);

  return (
    <div className="min-h-screen bg-background">
      {/* Header spécifique avec logo + tel */}
      <header className="border-b border-border bg-primary text-primary-foreground">
        <div className="mx-auto flex max-w-3xl flex-col items-center gap-2 px-4 py-6 text-center">
          <img src={wordmark} alt="BabiShop" className="h-10 w-auto brightness-0 invert" />
          <a href={`tel:${SHOP.phoneRaw}`} className="inline-flex items-center gap-2 text-sm font-medium hover:text-accent">
            <Phone className="h-4 w-4" /> {SHOP.phone}
          </a>
        </div>
      </header>

      <div className="mx-auto max-w-3xl px-4 py-10">
        <div className="rounded-2xl border border-border bg-card p-8 text-center">
          <CheckCircle2 className="mx-auto h-16 w-16 text-accent" />
          <h1 className="mt-4 text-3xl font-bold">Commande confirmée !</h1>
          <p className="mt-2 text-muted-foreground">Merci pour votre confiance. Nous vous appelons pour confirmer la livraison.</p>
          <p className="mt-4 inline-block rounded-lg bg-secondary px-4 py-2 font-mono text-lg font-bold text-primary">
            N° {n || order?.orderNumber || "—"}
          </p>
        </div>

        {order && (
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-border bg-card p-5">
              <h2 className="font-semibold">Livraison</h2>
              <p className="mt-2 text-sm">{order.name}</p>
              <p className="text-sm text-muted-foreground">{order.address}, {order.city}</p>
              <p className="mt-1 text-sm">{order.phone}</p>
              {order.notes && <p className="mt-2 text-xs italic text-muted-foreground">« {order.notes} »</p>}
            </div>
            <div className="rounded-2xl border border-border bg-card p-5">
              <h2 className="font-semibold">Paiement</h2>
              <p className="mt-2 text-sm">💵 À la livraison</p>
              <p className="mt-1 text-sm text-muted-foreground">Montant à régler au livreur :</p>
              <p className="mt-1 text-2xl font-bold text-primary">{formatFCFA(order.total)}</p>
            </div>
            <div className="rounded-2xl border border-border bg-card p-5 sm:col-span-2">
              <h2 className="font-semibold">Récapitulatif</h2>
              <div className="mt-3 space-y-1 text-sm">
                {order.items.map((it, i) => (
                  <div key={i} className="flex justify-between">
                    <span>{it.name} × {it.qty}</span>
                    <span className="font-medium">{formatFCFA(it.price * it.qty)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        <div className="mt-6 rounded-2xl border-2 border-accent bg-accent/10 p-5 text-center">
          <p className="text-sm">Une question sur votre commande ?</p>
          <a href={`tel:${SHOP.phoneRaw}`} className="mt-2 inline-flex items-center gap-2 text-lg font-bold text-primary hover:text-accent">
            <Phone className="h-5 w-5" /> {SHOP.phone}
          </a>
        </div>

        <div className="mt-8 text-center">
          <Link to="/" className="inline-block rounded-lg bg-primary px-6 py-3 font-semibold text-primary-foreground hover:opacity-90">
            Retour à la boutique
          </Link>
        </div>
      </div>
      <SiteFooter />
    </div>
  );
}
