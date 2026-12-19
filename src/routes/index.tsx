import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { SiteHeader, SiteFooter } from "@/components/SiteHeader";
import { formatFCFA, SHOP, type Product } from "@/lib/products";
import { listProducts } from "@/lib/shop.functions";
import { getHeroSettings, type HeroSettings } from "@/lib/hero.functions";
import { listCategoriesTree, type CategoryDTO } from "@/lib/attributes.functions";
import { Phone, ArrowRight, BadgeCheck, ShieldCheck, Truck } from "lucide-react";
import { useState } from "react";
import { metaPixel } from "@/lib/meta-pixel";
import { SmartImage, ProductCardSkeleton } from "@/components/SmartImage";
import { ReassuranceBar, CategoriesSection, TestezBanner, PaymentStrip, Reveal } from "@/components/MarketingSections";
import { useSiteSettings } from "@/lib/settings-context";
import { HeroShowcase } from "@/components/HeroShowcase";
import { ProductCard } from "@/components/ProductCard";
import { DealOfTheDay, pickDealOfTheDay } from "@/components/DealOfTheDay";

/** Suivi publicitaire d'un ajout au panier (inchangé : même événement qu'avant). */
const trackAdd = (p: Product) => metaPixel.addToCart({ slug: p.slug, name: p.name, price: p.price, qty: 1 });

const HERO_PERKS = [
  { icon: BadgeCheck, title: "100% authentiques", sub: "Produits vérifiés" },
  { icon: ShieldCheck, title: "Payez à la livraison", sub: "Essayez d'abord" },
  { icon: Truck, title: "Livraison 24h", sub: "À Abidjan" },
];


const TABS = ["Tous les produits", "En vedette", "Nouveautés"] as const;

const PER_PAGE = 12;

function Home() {
  const [tab, setTab] = useState<(typeof TABS)[number]>("Tous les produits");
  const [cat, setCat] = useState<string>("Toutes");
  const [page, setPage] = useState(1);
  const settings = useSiteSettings();
  const listFn = useServerFn(listProducts);
  const heroFn = useServerFn(getHeroSettings);
  const catFn = useServerFn(listCategoriesTree);
  const { data: products = [], isPending: productsLoading } = useQuery<Product[]>({
    queryKey: ["shop", "products"],
    queryFn: () => listFn(),
    staleTime: 60_000,
  });
  // Les données du hero viennent du loader (SSR) : le rendu serveur et le
  // rendu client partent de la même image, sinon React relance toute la page.
  const { hero: heroInitial } = Route.useLoaderData();
  const { data: hero } = useQuery<HeroSettings | null>({
    queryKey: ["hero", "settings"],
    queryFn: () => heroFn(),
    staleTime: 5 * 60_000,
    initialData: heroInitial,
  });
  const { data: dbCategories } = useQuery<CategoryDTO[]>({
    queryKey: ["shop", "categories"],
    queryFn: () => catFn(),
    staleTime: 5 * 60_000,
  });
  const categories = dbCategories ?? [];



  const heroTitle1 = hero?.title_part1 || "L'élégance signée";
  const heroTitleHl = hero?.title_highlight || "BabiShop";
  const heroDesc = hero?.description ||
    "Sacs en cuir, parfums de marque et coffrets cadeaux, vérifiés 100% authentiques. Essayez devant le livreur et payez à la réception. Livraison 24h à Abidjan, 2-3 jours partout en Côte d'Ivoire.";
  const heroPrimaryTxt = hero?.primary_button_text || "Voir les sacs";
  const heroPrimaryLink = hero?.primary_button_link || "#produits";
  const wa = (settings.shop_whatsapp || SHOP.whatsapp).replace(/\D/g, "");
  const heroSecondaryTxt = hero?.secondary_button_text || "Commander sur WhatsApp";
  const heroSecondaryLink = hero?.secondary_button_link || `https://wa.me/${wa}?text=${encodeURIComponent("Bonjour BabiShop, je souhaite commander")}`;
  const saleItems = products.filter((p) => p.oldPrice).slice(0, 4);
  // Vitrine animée de la bannière : vedettes, puis promos, puis le reste (en stock).
  const showcase = Array.from(
    new Set([...products.filter((p) => p.isFeatured), ...products.filter((p) => p.oldPrice), ...products]),
  ).filter((p) => p.stock > 0 && p.image).slice(0, 6);
  const deal = pickDealOfTheDay(products);
  const byTab =
    tab === "Nouveautés" ? (products.some((p) => p.isNew) ? products.filter((p) => p.isNew) : products) :
    tab === "En vedette" ? (products.some((p) => p.isFeatured) ? products.filter((p) => p.isFeatured) : products) :
    products;
  const filtered = cat === "Toutes" ? byTab : byTab.filter((p) => p.category === cat);
  const totalPages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const current = Math.min(page, totalPages);
  const pageItems = filtered.slice((current - 1) * PER_PAGE, current * PER_PAGE);
  const catNames = ["Toutes", ...Array.from(new Set([...categories.map((c) => c.name), ...products.map((p) => p.category)]))];
  const categoryItems = (() => {
    const names = Array.from(new Set([...categories.map((c) => c.name), ...products.map((p) => p.category)].filter(Boolean)));
    const counts = new Map<string, number>();
    for (const pr of products) counts.set(pr.category.toLowerCase(), (counts.get(pr.category.toLowerCase()) || 0) + 1);
    const imageOf = (n: string) => products.find((pr) => pr.category.toLowerCase() === n.toLowerCase() && pr.image)?.image;
    return names
      .map((n) => ({ name: n, count: counts.get(n.toLowerCase()) || 0, image: imageOf(n) }))
      .sort((a, b) => b.count - a.count);
  })();
  const bestsellers = Array.from(new Set([...products.filter((p) => p.isFeatured), ...products.filter((p) => p.oldPrice), ...products])).slice(0, 4);
  const selectTab = (t: (typeof TABS)[number]) => { setTab(t); setPage(1); };
  const selectCat = (c: string) => { setCat(c); setPage(1); };

  return (
    <div className="min-h-screen overflow-x-clip bg-background">
      <SiteHeader />

      {/* Hero — maquette : fond vert profond, titre fort, vitrine animée à droite */}
      <section className="px-3 pt-3 sm:px-5 sm:pt-5">
        <div className="relative mx-auto max-w-6xl overflow-hidden rounded-[28px] bg-gradient-to-br from-[#1E3A34] via-[#16302B] to-[#10231F] text-white">
          {/* Points décoratifs, comme sur la maquette */}
          <div className="pointer-events-none absolute right-6 top-6 hidden h-16 w-24 bg-[radial-gradient(circle,rgba(255,255,255,0.18)_1.2px,transparent_1.5px)] [background-size:12px_12px] sm:block" />
          <div className="grid items-center gap-8 px-6 py-10 sm:px-10 lg:grid-cols-[1.05fr_0.95fr] lg:py-14">
            <div className="showcase-title">
              <h1 className="text-4xl font-extrabold leading-[1.02] text-[#F8F5F0] sm:text-5xl lg:text-6xl">
                {heroTitle1}
                <br />
                <span className="text-[#E8B84B]">{heroTitleHl}</span>
              </h1>
              <p className="mt-4 max-w-md text-sm leading-relaxed text-white/75 sm:text-[15px]">{heroDesc}</p>
              <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-3">
                {HERO_PERKS.map((k) => (
                  <li key={k.title} className="flex items-center gap-2.5">
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#142B26]">
                      <k.icon className="h-4 w-4" />
                    </span>
                    <span className="leading-tight">
                      <span className="block text-[12px] font-bold">{k.title}</span>
                      <span className="block text-[11px] text-white/60">{k.sub}</span>
                    </span>
                  </li>
                ))}
              </ul>
              <div className="mt-8 flex flex-wrap gap-3">
                <a
                  href={heroPrimaryLink}
                  className="inline-flex items-center gap-2 rounded-full bg-[#C99A2E] px-6 py-3 text-sm font-extrabold uppercase tracking-wide text-[#142B26] shadow-lg transition hover:-translate-y-0.5 hover:brightness-110"
                >
                  {heroPrimaryTxt} <ArrowRight className="h-4 w-4" />
                </a>
                <a
                  href={heroSecondaryLink}
                  target={heroSecondaryLink.startsWith("http") ? "_blank" : undefined}
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-full border-2 border-white/60 px-6 py-3 text-sm font-bold text-white transition hover:bg-white hover:text-[#142B26]"
                >
                  <Phone className="h-4 w-4" /> {heroSecondaryTxt}
                </a>
              </div>
            </div>
            <HeroShowcase products={showcase} />
          </div>
        </div>
      </section>

      <div className="mx-auto mt-5 max-w-6xl overflow-hidden rounded-2xl px-3 sm:px-5">
        <div className="overflow-hidden rounded-2xl bg-[#FBF3E4]">
          <ReassuranceBar />
        </div>
      </div>

      <CategoriesSection items={categoryItems} onSelect={selectCat} />

      {deal && <DealOfTheDay product={deal} onAdded={trackAdd} />}

      {/* Meilleures ventes */}
      {bestsellers.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 pt-14 sm:px-6">
          <Reveal className="mb-5 flex items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-extrabold sm:text-3xl">Meilleures ventes</h2>
              <p className="mt-1 text-[13px] text-muted-foreground">Le choix de nos clients à Abidjan</p>
            </div>
            <a href="#produits" className="shrink-0 text-[13px] font-bold text-accent hover:underline">Tout voir →</a>
          </Reveal>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {bestsellers.map((p, i) => (
              <Reveal key={p.slug} delay={i * 120}>
                <ProductCard p={p} onAdded={trackAdd} />
              </Reveal>
            ))}
          </div>
        </section>
      )}

      {/* Main: sidebar + grid */}

      <section id="produits" className="mx-auto max-w-7xl px-4 py-6 md:px-6">
        <div className="grid grid-cols-1 gap-5 md:grid-cols-[240px_1fr]">
          {/* Sidebar */}
          <aside className="hidden space-y-6 md:block">
            <div className="overflow-hidden rounded-lg border border-border bg-panel">
              <h3 className="border-b border-border px-4 py-3 text-xs font-bold uppercase tracking-widest text-muted-foreground">
                Catégories
              </h3>
              <ul className="p-2">
                {catNames.map((c) => (
                  <li key={c}>
                    <button
                      type="button"
                      onClick={() => selectCat(c)}
                       className={`flex w-full items-center justify-between rounded-md px-3 py-2.5 text-left text-sm hover:bg-secondary ${cat === c ? "bg-primary/15 font-semibold text-primary" : "text-muted-foreground"}`}
                    >
                      <span>{c}</span>
                      <span className="text-muted-foreground">›</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div className="overflow-hidden rounded-lg border border-border bg-panel">
              <h3 className="border-b border-border px-4 py-3 text-xs font-bold uppercase tracking-widest text-muted-foreground">
                Promos
              </h3>
              <ul className="divide-y divide-border">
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
                          <SmartImage src={p.image} alt={p.name} width={56} height={56} className="h-full w-full object-cover" />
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
            <div className="mb-3 flex items-center justify-between"><div><p className="text-xs font-bold uppercase tracking-widest text-primary">Catalogue</p><h2 className="text-xl font-bold sm:text-2xl">Tout le catalogue</h2></div><span className="rounded-md bg-primary/15 px-2 py-1 text-xs font-semibold text-primary">{filtered.length} article{filtered.length > 1 ? "s" : ""}</span></div>
            {/* Tabs */}
             <div className="mb-3 flex flex-wrap items-center gap-1 rounded-lg border border-border bg-panel p-1">
              {TABS.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => selectTab(t)}
                  className={`px-4 py-2.5 text-xs font-semibold transition sm:text-sm ${
                    tab === t
                       ? "rounded-md bg-primary/15 text-primary"
                      : "text-muted-foreground hover:text-primary"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            {/* Filtres catégories (mobile + desktop) */}
            <div className="mb-4 flex flex-wrap items-center gap-2">
              {catNames.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => selectCat(c)}
                  className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                    cat === c
                      ? "border-accent bg-accent text-accent-foreground"
                      : "border-border bg-card text-muted-foreground hover:text-primary"
                  }`}
                >
                  {c}
                </button>
              ))}
              <span className="ml-auto text-xs text-muted-foreground">
                {filtered.length} produit{filtered.length > 1 ? "s" : ""}
              </span>
            </div>

             <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
              {pageItems.map((p, i) => (
                <Reveal key={p.slug} delay={(i % 4) * 120}>
                  <ProductCard p={p} onAdded={trackAdd} priority={i < 2} />
                </Reveal>
              ))}
            </div>

            {productsLoading && products.length === 0 && (
              <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
                {Array.from({ length: 8 }).map((_, i) => (
                  <ProductCardSkeleton key={i} />
                ))}
              </div>
            )}

            {!productsLoading && filtered.length === 0 && (
              <p className="py-10 text-center text-sm text-muted-foreground">Aucun produit dans cette sélection.</p>
            )}

            {totalPages > 1 && (
              <nav className="mt-6 flex items-center justify-center gap-2" aria-label="Pagination des produits">
                <button
                  type="button"
                  onClick={() => setPage(current - 1)}
                  disabled={current === 1}
                  className="rounded border border-border bg-card px-3 py-1.5 text-xs font-semibold disabled:opacity-40"
                >
                  Précédent
                </button>
                {Array.from({ length: totalPages }).map((_, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setPage(i + 1)}
                    aria-current={current === i + 1 ? "page" : undefined}
                    className={`h-8 w-8 rounded text-xs font-bold transition ${
                      current === i + 1
                        ? "bg-primary text-primary-foreground"
                        : "border border-border bg-card text-muted-foreground hover:text-primary"
                    }`}
                  >
                    {i + 1}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setPage(current + 1)}
                  disabled={current === totalPages}
                  className="rounded border border-border bg-card px-3 py-1.5 text-xs font-semibold disabled:opacity-40"
                >
                  Suivant
                </button>
              </nav>
            )}
          </div>
        </div>
      </section>

      <TestezBanner />

      <PaymentStrip />

      <SiteFooter />
    </div>
  );
}

export const Route = createFileRoute("/")({
  // Précharge les données côté serveur : le contenu est rendu directement
  // (plus de page vide + cascade de requêtes au chargement).
  loader: async ({ context }) => {
    const [, hero] = await Promise.all([
      context.queryClient.prefetchQuery({
        queryKey: ["shop", "products"],
        queryFn: () => listProducts(),
        staleTime: 60_000,
      }),
      context.queryClient.ensureQueryData({
        queryKey: ["hero", "settings"],
        queryFn: () => getHeroSettings(),
        staleTime: 5 * 60_000,
      }),
      context.queryClient.prefetchQuery({
        queryKey: ["shop", "categories"],
        queryFn: () => listCategoriesTree(),
        staleTime: 5 * 60_000,
      }),
    ]);
    return { hero: (hero ?? null) as HeroSettings | null };
  },
  component: Home,
  pendingMs: 200,
  pendingComponent: () => (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <div className="h-[280px] w-full animate-pulse rounded-lg bg-secondary" />
      <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <ProductCardSkeleton key={i} />
        ))}
      </div>
    </div>
  ),
  errorComponent: () => (
    <div className="p-10 text-center text-sm text-muted-foreground">
      Impossible de charger la boutique. Rechargez la page.
    </div>
  ),
  head: () => ({
    meta: [
      { title: "BabiShop — Sacs & parfums authentiques à Abidjan | Paiement à la livraison" },
      {
        name: "description",
        content:
          "Sacs en cuir, parfums de marque et coffrets cadeaux livrés à Abidjan en 24h. Produits vérifiés authentiques, paiement à la livraison partout en Côte d'Ivoire.",
      },
      { property: "og:title", content: "BabiShop — Sacs & parfums authentiques à Abidjan" },
      {
        property: "og:description",
        content: "Sacs & parfums vérifiés authentiques, livrés en 24h à Abidjan. Payez à la réception, essayez devant le livreur.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});
