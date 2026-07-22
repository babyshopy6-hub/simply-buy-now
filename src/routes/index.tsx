import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteHeader, SiteFooter } from "@/components/SiteHeader";
import { products, formatFCFA, SHOP } from "@/lib/products";
import { Truck, ShieldCheck, Phone } from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "BabiShop — Électronique livrée à Abidjan avec paiement à la livraison" },
      { name: "description", content: "Smartphones, écouteurs, montres, ordinateurs. Commandez et payez à la livraison partout à Abidjan." },
    ],
  }),
  component: Home,
});

function Home() {
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      {/* Hero */}
      <section className="border-b border-border bg-primary text-primary-foreground">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:py-20">
          <p className="text-sm font-semibold uppercase tracking-widest text-accent">
            Paiement à la livraison
          </p>
          <h1 className="mt-3 text-4xl font-bold sm:text-6xl">
            L'électronique, <span className="text-accent">livrée chez vous</span>.
          </h1>
          <p className="mt-4 max-w-xl text-lg text-primary-foreground/80">
            {SHOP.tagline}. Vous ne payez qu'à la réception.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a
              href="#produits"
              className="inline-flex items-center rounded-lg bg-accent px-6 py-3 text-base font-semibold text-accent-foreground transition hover:opacity-90"
            >
              Voir les produits
            </a>
            <a
              href={`tel:${SHOP.phoneRaw}`}
              className="inline-flex items-center gap-2 rounded-lg border border-primary-foreground/30 px-6 py-3 text-base font-semibold text-primary-foreground hover:bg-primary-foreground/10"
            >
              <Phone className="h-4 w-4" /> Commander par appel
            </a>
          </div>
        </div>
      </section>

      {/* Reassurance */}
      <section className="border-b border-border bg-secondary">
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-4 px-4 py-6 sm:grid-cols-3">
          {[
            { icon: Truck, title: "Livraison rapide", desc: "Partout à Abidjan sous 24-48h" },
            { icon: ShieldCheck, title: "Paiement sécurisé", desc: "Payez cash à la livraison" },
            { icon: Phone, title: "Un vrai humain", desc: `Appelez-nous : ${SHOP.phone}` },
          ].map((f) => (
            <div key={f.title} className="flex items-start gap-3">
              <f.icon className="mt-1 h-5 w-5 text-accent" />
              <div>
                <p className="font-semibold">{f.title}</p>
                <p className="text-sm text-muted-foreground">{f.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Products */}
      <section id="produits" className="mx-auto max-w-6xl px-4 py-12">
        <div className="mb-8 flex items-end justify-between">
          <div>
            <h2 className="text-3xl font-bold">Nos produits</h2>
            <p className="mt-1 text-muted-foreground">Cliquez sur un produit pour voir les détails et commander.</p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((p) => (
            <Link
              key={p.slug}
              to="/products/$slug"
              params={{ slug: p.slug }}
              className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card transition hover:-translate-y-1 hover:shadow-lg"
            >
              <div className="relative aspect-square overflow-hidden bg-secondary">
                <img
                  src={p.image}
                  alt={p.name}
                  loading="lazy"
                  width={1024}
                  height={1024}
                  className="h-full w-full object-cover transition group-hover:scale-105"
                />
                {p.badge && (
                  <span className="absolute left-3 top-3 rounded-full bg-accent px-3 py-1 text-xs font-bold text-accent-foreground">
                    {p.badge}
                  </span>
                )}
              </div>
              <div className="flex flex-1 flex-col p-4">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">{p.category}</p>
                <h3 className="mt-1 text-lg font-semibold">{p.name}</h3>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="text-xl font-bold text-primary">{formatFCFA(p.price)}</span>
                  {p.oldPrice && (
                    <span className="text-sm text-muted-foreground line-through">{formatFCFA(p.oldPrice)}</span>
                  )}
                </div>
                <span className="mt-4 inline-flex w-fit items-center rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground group-hover:bg-accent group-hover:text-accent-foreground">
                  Voir le produit →
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}
