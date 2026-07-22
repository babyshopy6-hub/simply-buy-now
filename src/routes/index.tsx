import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteHeader, SiteFooter } from "@/components/SiteHeader";
import { products, formatFCFA, SHOP } from "@/lib/products";
import { ShoppingCart, Star, Truck, ShieldCheck, Phone } from "lucide-react";
import { useState } from "react";
import { useCart } from "@/lib/cart";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "BabiShop — Électronique livrée à Abidjan | Paiement à la livraison" },
      { name: "description", content: "Smartphones, écouteurs, montres, ordinateurs. Commandez en ligne et payez cash à la livraison partout à Abidjan." },
      { property: "og:title", content: "BabiShop — Électronique livrée à Abidjan" },
      { property: "og:description", content: "Commandez et payez à la livraison partout à Abidjan." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Home,
});

const CATEGORIES = ["Téléphones", "Audio", "Ordinateurs", "Accessoires"];
const TABS = ["En vedette", "Meilleures ventes", "Nouveautés"] as const;

function Stars({ n = 5 }: { n?: number }) {
  return (
    <div className="flex items-center gap-0.5 text-accent">
      {Array.from({ length: 5 }).map((_, i) => (
        <Star key={i} className={`h-3.5 w-3.5 ${i < n ? "fill-current" : "opacity-30"}`} />
      ))}
    </div>
  );
}

function Home() {
  const [tab, setTab] = useState<(typeof TABS)[number]>("En vedette");
  const { add } = useCart();

  const saleItems = products.filter((p) => p.oldPrice).slice(0, 4);

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />

      {/* Hero band */}
      <section className="relative overflow-hidden border-b border-border">
        <div
          aria-hidden
          className="absolute inset-0 bg-primary"
          style={{
            backgroundImage:
              "radial-gradient(ellipse at 30% 40%, oklch(0.72 0.15 65 / 0.35), transparent 60%), radial-gradient(ellipse at 75% 60%, oklch(0.72 0.15 65 / 0.25), transparent 55%)",
          }}
        />
        <div className="relative mx-auto flex max-w-6xl flex-col items-start gap-3 px-4 py-10 text-primary-foreground sm:py-14">
          <p className="text-xs font-bold uppercase tracking-widest text-accent">Paiement à la livraison</p>
          <h1 className="max-w-2xl text-3xl font-bold leading-tight sm:text-5xl">
            L'électronique, <span className="text-accent">livrée chez vous</span>.
          </h1>
          <p className="max-w-xl text-primary-foreground/80">{SHOP.tagline}. Vous ne payez qu'à la réception.</p>
        </div>
      </section>

      {/* Category tiles */}
      <section className="mx-auto max-w-6xl px-4 py-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {[
            { label: "Téléphones", img: products[0].image },
            { label: "Audio", img: products[1].image },
            { label: "Ordinateurs", img: products[3].image },
          ].map((c) => (
            <a
              key={c.label}
              href="#produits"
              className="group relative flex h-32 items-center justify-center overflow-hidden rounded-lg border border-border bg-primary sm:h-40"
            >
              <img src={c.img} alt="" className="absolute inset-0 h-full w-full object-cover opacity-40 transition group-hover:opacity-50" />
              <span className="relative rounded border-2 border-primary-foreground/80 px-6 py-2 text-lg font-bold uppercase tracking-wider text-primary-foreground">
                {c.label}
              </span>
            </a>
          ))}
        </div>
      </section>

      {/* Main: sidebar + grid */}
      <section id="produits" className="mx-auto max-w-6xl px-4 pb-12">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-[220px_1fr]">
          {/* Sidebar */}
          <aside className="space-y-6">
            <div className="overflow-hidden rounded-lg border border-border">
              <h3 className="bg-accent px-4 py-2.5 text-sm font-bold uppercase tracking-wide text-accent-foreground">
                Catégories
              </h3>
              <ul className="divide-y divide-border bg-card">
                {CATEGORIES.map((c) => (
                  <li key={c}>
                    <a href="#produits" className="flex items-center justify-between px-4 py-2.5 text-sm hover:bg-secondary">
                      <span>{c}</span>
                      <span className="text-muted-foreground">›</span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            <div className="overflow-hidden rounded-lg border border-border">
              <h3 className="bg-accent px-4 py-2.5 text-sm font-bold uppercase tracking-wide text-accent-foreground">
                Promos
              </h3>
              <ul className="divide-y divide-border bg-card">
                {saleItems.map((p) => {
                  const off = p.oldPrice ? Math.round(100 - (p.price / p.oldPrice) * 100) : 0;
                  return (
                    <li key={p.slug}>
                      <Link
                        to="/products/$slug"
                        params={{ slug: p.slug }}
                        className="flex items-start gap-3 p-3 hover:bg-secondary"
                      >
                        <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded bg-secondary">
                          <img src={p.image} alt={p.name} className="h-full w-full object-cover" />
                          {off > 0 && (
                            <span className="absolute bottom-0 left-0 right-0 bg-primary py-0.5 text-center text-[10px] font-bold text-primary-foreground">
                              -{off}%
                            </span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-medium">{p.name}</p>
                          <p className="text-sm font-bold text-primary">{formatFCFA(p.price)}</p>
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          </aside>

          {/* Products area */}
          <div>
            {/* Tabs */}
            <div className="mb-4 flex flex-wrap items-center gap-0 border-b border-border bg-secondary">
              {TABS.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTab(t)}
                  className={`px-4 py-2.5 text-xs font-bold uppercase tracking-wide transition sm:text-sm ${
                    tab === t
                      ? "border-b-2 border-accent bg-card text-primary"
                      : "text-muted-foreground hover:text-primary"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {products.map((p) => {
                const off = p.oldPrice ? Math.round(100 - (p.price / p.oldPrice) * 100) : 0;
                return (
                  <div
                    key={p.slug}
                    className="group flex flex-col overflow-hidden rounded-lg border border-border bg-card transition hover:shadow-md"
                  >
                    <Link
                      to="/products/$slug"
                      params={{ slug: p.slug }}
                      className="relative block aspect-square overflow-hidden bg-secondary"
                    >
                      <img
                        src={p.image}
                        alt={p.name}
                        loading="lazy"
                        className="h-full w-full object-cover transition group-hover:scale-105"
                      />
                      {p.badge && (
                        <span className="absolute left-2 top-2 rounded bg-accent px-2 py-0.5 text-[10px] font-bold uppercase text-accent-foreground">
                          {p.badge}
                        </span>
                      )}
                      {off > 0 && (
                        <span className="absolute bottom-2 left-2 rounded bg-primary px-2 py-0.5 text-[10px] font-bold text-primary-foreground">
                          -{off}%
                        </span>
                      )}
                    </Link>
                    <div className="flex flex-1 flex-col p-3">
                      <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{p.category}</p>
                      <Link
                        to="/products/$slug"
                        params={{ slug: p.slug }}
                        className="mt-0.5 line-clamp-2 text-sm font-semibold hover:text-accent"
                      >
                        {p.name}
                      </Link>
                      <div className="mt-1"><Stars n={5} /></div>
                      <div className="mt-2 flex items-baseline gap-2">
                        <span className="text-lg font-bold text-primary">{formatFCFA(p.price)}</span>
                        {p.oldPrice && (
                          <span className="text-xs text-muted-foreground line-through">{formatFCFA(p.oldPrice)}</span>
                        )}
                      </div>
                      {p.stock < 10 && (
                        <p className="mt-1 text-[11px] font-medium text-accent">
                          Plus que {p.stock} en stock
                        </p>
                      )}
                      <button
                        type="button"
                        onClick={() => add(p.slug, 1)}
                        className="mt-3 inline-flex items-center justify-center gap-2 rounded bg-primary px-3 py-2 text-xs font-bold uppercase text-primary-foreground transition hover:bg-accent hover:text-accent-foreground"
                      >
                        <ShoppingCart className="h-3.5 w-3.5" /> Ajouter au panier
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Reassurance */}
      <section className="border-t border-border bg-secondary">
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

      <SiteFooter />
    </div>
  );
}
