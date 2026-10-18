import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { SiteHeader, SiteFooter } from "@/components/SiteHeader";
import { formatFCFA, SHOP, type Product } from "@/lib/products";
import { listProducts } from "@/lib/shop.functions";
import { getHeroSettings, type HeroSettings } from "@/lib/hero.functions";
import { listCategoriesTree, type CategoryDTO } from "@/lib/attributes.functions";
import { ShoppingCart, Star, Sparkles, Phone, ArrowRight, Heart, MessageCircle } from "lucide-react";
import { useState } from "react";
import { useCart } from "@/lib/cart";
import { metaPixel } from "@/lib/meta-pixel";
import { SmartImage, ProductCardSkeleton } from "@/components/SmartImage";
import { ReassuranceBar, CategoriesSection, TestezBanner, PaymentStrip, Reveal } from "@/components/MarketingSections";
import { useSiteSettings } from "@/lib/settings-context";


function Stars({ n = 5 }: { n?: number }) {
  return (
    <div className="flex items-center gap-0.5 text-accent">
      {Array.from({ length: 5 }).map((_, i) => (
        <Star key={i} className={`h-3.5 w-3.5 ${i < n ? "fill-current" : "opacity-30"}`} />
      ))}
    </div>
  );
}


function BestCard({ p, onAdd }: { p: Product; onAdd: (p: Product) => void }) {
  const [fav, setFav] = useState(false);
  const off = p.oldPrice ? Math.round(100 - (p.price / p.oldPrice) * 100) : 0;
  const out = p.stock <= 0;
  return (
    <div className="group flex h-full flex-col overflow-hidden rounded-xl border border-border bg-card shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg">
      <div className="relative aspect-square overflow-hidden bg-secondary">
        <Link to="/products/$slug" params={{ slug: p.slug }} className="block h-full w-full">
          <SmartImage
            src={p.image}
            alt={p.name}
            width={400}
            height={400}
            sizes="(max-width: 640px) 50vw, 25vw"
            className={`h-full w-full object-cover transition duration-300 group-hover:scale-105 ${out ? "opacity-60 grayscale" : ""}`}
          />
        </Link>
        {off > 0 && <span className="absolute left-2 top-2 rounded-md bg-destructive px-2 py-0.5 text-[10px] font-extrabold text-white">-{off}%</span>}
        <button
          type="button"
          aria-label={fav ? "Retirer des favoris" : "Ajouter aux favoris"}
          onClick={() => setFav((v) => !v)}
          className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 shadow transition hover:scale-110"
        >
          <Heart className={`h-4 w-4 ${fav ? "fill-destructive text-destructive" : "text-gray-400"}`} />
        </button>
        {out && (
          <span className="absolute inset-x-0 top-1/2 -translate-y-1/2 text-center text-sm font-extrabold uppercase tracking-widest text-destructive">
            Rupture
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col p-3.5">
        <Link to="/products/$slug" params={{ slug: p.slug }} className="line-clamp-2 text-[13px] font-bold leading-snug transition hover:text-primary">
          {p.name}
        </Link>
        <div className="mt-1.5 flex items-center gap-1.5">
          <Stars n={5} />
          <span className="truncate text-[11px] text-muted-foreground">{p.category}</span>
        </div>
        <div className="mt-2 flex flex-wrap items-baseline gap-x-2">
          <span className="whitespace-nowrap text-[17px] font-extrabold text-primary">{formatFCFA(p.price)}</span>
          {p.oldPrice && <span className="whitespace-nowrap text-xs text-muted-foreground line-through">{formatFCFA(p.oldPrice)}</span>}
        </div>
        <p className="mt-1 text-[11px] font-semibold">
          {out ? (
            <span className="text-muted-foreground">✕ Rupture de stock</span>
          ) : p.stock < 10 ? (
            <span className="text-[#16A34A]">● Plus que {p.stock} en stock</span>
          ) : (
            <span className="text-[#16A34A]">● En stock</span>
          )}
        </p>
        <button
          type="button"
          disabled={out}
          onClick={() => onAdd(p)}
          className="mt-3 w-full rounded-lg bg-primary px-3 py-2.5 text-xs font-bold uppercase text-primary-foreground transition hover:brightness-110 disabled:cursor-not-allowed disabled:bg-secondary disabled:text-muted-foreground"
        >
          {out ? "Indisponible" : "+ Ajouter au panier"}
        </button>
      </div>
    </div>
  );
}

const TABS = ["Tous les produits", "En vedette", "Nouveautés"] as const;

const PER_PAGE = 12;

function Home() {
  const [tab, setTab] = useState<(typeof TABS)[number]>("Tous les produits");
  const [cat, setCat] = useState<string>("Toutes");
  const [page, setPage] = useState(1);
  const { addWithLead } = useCart();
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



  const heroBadge = hero?.badge_text || "SACS & PARFUMS AUTHENTIQUES · ABIDJAN";
  const heroTitle1 = hero?.title_part1 || "L'élégance signée";
  const heroTitleHl = hero?.title_highlight || "BabiShop";
  const heroDesc = hero?.description ||
    "Sacs en cuir, parfums de marque et coffrets cadeaux, vérifiés 100% authentiques. Essayez devant le livreur et payez à la réception. Livraison 24h à Abidjan, 2-3 jours partout en Côte d'Ivoire.";
  const heroPrimaryTxt = hero?.primary_button_text || "Voir les sacs";
  const heroPrimaryLink = hero?.primary_button_link || "#produits";
  const wa = (settings.shop_whatsapp || SHOP.whatsapp).replace(/\D/g, "");
  const heroSecondaryTxt = hero?.secondary_button_text || "Commander sur WhatsApp";
  const heroSecondaryLink = hero?.secondary_button_link || `https://wa.me/${wa}?text=${encodeURIComponent("Bonjour BabiShop, je souhaite commander")}`;
  const accent = hero?.primary_color || "#B88933";
  const saleItems = products.filter((p) => p.oldPrice).slice(0, 4);
  const heroProduct = products.find((p) => p.oldPrice) ?? products.find((p) => p.isFeatured) ?? products[0];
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
    return names.map((n) => ({ name: n, count: counts.get(n.toLowerCase()) || 0 })).sort((a, b) => b.count - a.count);
  })();
  const bestsellers = Array.from(new Set([...products.filter((p) => p.isFeatured), ...products.filter((p) => p.oldPrice), ...products])).slice(0, 4);
  const selectTab = (t: (typeof TABS)[number]) => { setTab(t); setPage(1); };
  const selectCat = (c: string) => { setCat(c); setPage(1); };

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />

      {/* Hero — fond vert profond, carte produit à droite (maquette Sacs & Parfums) */}
      <section className="bg-gradient-to-br from-[#1E3A34] via-[#16302B] to-[#142B26] text-white">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[1.1fr_0.9fr] lg:py-16">
          <div>
            <span
              className="inline-flex w-fit items-center gap-2 rounded-full border px-3.5 py-1.5 text-[10px] font-bold uppercase tracking-widest sm:text-[11px]"
              style={{ color: "#E8B84B", borderColor: "#C99A2E66", background: "#C99A2E1A" }}
            >
              <Sparkles className="h-3.5 w-3.5" /> {heroBadge}
            </span>
            <h1 className="mt-5 text-3xl font-extrabold leading-tight text-[#E8B84B] sm:text-4xl lg:text-5xl">
              {heroTitle1} {heroTitleHl}.
            </h1>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-white/75 sm:text-[15px]">{heroDesc}</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <a
                href={heroPrimaryLink}
                className="inline-flex items-center gap-2 rounded-full bg-[#C99A2E] px-6 py-3 text-sm font-extrabold text-[#142B26] shadow-lg transition hover:brightness-110"
              >
                {heroPrimaryTxt} <ArrowRight className="h-4 w-4" />
              </a>
              <a
                href={heroSecondaryLink}
                target={heroSecondaryLink.startsWith("http") ? "_blank" : undefined}
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-full border-2 border-white/70 px-6 py-3 text-sm font-bold text-white transition hover:bg-white hover:text-[#142B26]"
              >
                <Phone className="h-4 w-4" /> {heroSecondaryTxt}
              </a>
            </div>
          </div>
          {heroProduct && (
            <div className="relative mx-auto w-full max-w-sm rounded-2xl border border-white/15 bg-white/[0.06] p-4 shadow-2xl">
              <div className="relative overflow-hidden rounded-xl bg-white">
                <SmartImage src={heroProduct.image} alt={heroProduct.name} width={420} height={260} className="h-52 w-full object-cover sm:h-56" />
                {heroProduct.stock > 0 && (
                  <span className="absolute left-3 top-3 rounded-full bg-[#16A34A] px-2.5 py-1 text-[10px] font-bold text-white shadow">
                    ● En stock — {heroProduct.stock} pièces
                  </span>
                )}
              </div>
              <p className="mt-3 text-[11px] font-bold uppercase tracking-wide text-white/60">Offre du week-end</p>
              <Link to="/products/$slug" params={{ slug: heroProduct.slug }} className="mt-0.5 line-clamp-1 block text-sm font-bold text-white transition hover:text-[#E8B84B]">
                {heroProduct.name}
              </Link>
              <div className="mt-1.5 flex items-baseline gap-2">
                <span className="whitespace-nowrap text-xl font-extrabold text-[#E8B84B]">{formatFCFA(heroProduct.price)}</span>
                {heroProduct.oldPrice && <span className="whitespace-nowrap text-xs text-white/45 line-through">{formatFCFA(heroProduct.oldPrice)}</span>}
              </div>
              <a
                href={`https://wa.me/${wa}?text=${encodeURIComponent(`Bonjour BabiShop, je souhaite commander : ${heroProduct.name} (${formatFCFA(heroProduct.price)})`)}`}
                target="_blank"
                rel="noreferrer"
                className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#25D366] px-4 py-2.5 text-[13px] font-extrabold text-white shadow-lg transition hover:brightness-110"
              >
                <MessageCircle className="h-4 w-4" /> Commander sur WhatsApp
              </a>
            </div>
          )}
        </div>
      </section>

      <ReassuranceBar />

      <CategoriesSection items={categoryItems} />

      {/* Meilleures ventes */}
      {bestsellers.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 pt-12 sm:px-6">
          <Reveal className="mb-4 flex items-end justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold sm:text-2xl">Meilleures ventes</h2>
              <p className="mt-1 text-[13px] text-muted-foreground">Le choix de nos clients à Abidjan</p>
            </div>
            <a href="#produits" className="shrink-0 text-[13px] font-bold text-accent hover:underline">Tout voir →</a>
          </Reveal>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {bestsellers.map((p, i) => (
              <Reveal key={p.slug} delay={i * 70}>
                <BestCard
                  p={p}
                  onAdd={(prod) => {
                    addWithLead(prod, 1);
                    metaPixel.addToCart({ slug: prod.slug, name: prod.name, price: prod.price, qty: 1 });
                  }}
                />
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
                  className={`px-4 py-2.5 text-xs font-bold uppercase tracking-wide transition sm:text-sm ${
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
              {pageItems.map((p, i) => {
                const off = p.oldPrice ? Math.round(100 - (p.price / p.oldPrice) * 100) : 0;
                return (
                  <div
                    key={p.slug}
                     className="group flex flex-col overflow-hidden rounded-lg border border-border bg-card transition hover:border-primary/60 hover:shadow-[0_12px_30px_color-mix(in_oklab,var(--background)_65%,transparent)]"
                  >
                    <Link
                      to="/products/$slug"
                      params={{ slug: p.slug }}
                       className="relative block aspect-square overflow-hidden bg-panel-strong"
                    >
                      <SmartImage
                        src={p.image}
                        alt={p.name}
                        width={400}
                        height={400}
                        priority={i < 2}
                        sizes="(max-width: 640px) 50vw, 25vw"
                        className="h-full w-full object-cover md:transition-transform md:duration-200 md:group-hover:scale-105"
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
                      <div className="mt-2 flex flex-wrap items-baseline gap-x-2">
                        <span className="whitespace-nowrap text-lg font-bold text-primary">{formatFCFA(p.price)}</span>
                        {p.oldPrice && (
                          <span className="whitespace-nowrap text-xs text-muted-foreground line-through">{formatFCFA(p.oldPrice)}</span>
                        )}
                      </div>
                      {p.stock <= 0 ? (
                        <p className="mt-1 text-[11px] font-semibold text-destructive">Rupture de stock</p>
                      ) : p.stock < 10 ? (
                        <p className="mt-1 text-[11px] font-medium text-accent">
                          Plus que {p.stock} en stock
                        </p>
                      ) : null}
                      <button
                        type="button"
                        disabled={p.stock <= 0}
                        onClick={() => {
                          addWithLead(p, 1);
                          metaPixel.addToCart({ slug: p.slug, name: p.name, price: p.price, qty: 1 });
                        }}
                        className="mt-3 inline-flex items-center justify-center gap-2 rounded bg-primary px-3 py-2 text-xs font-bold uppercase text-primary-foreground transition hover:bg-accent hover:text-accent-foreground disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <ShoppingCart className="h-3.5 w-3.5" /> {p.stock <= 0 ? "Indisponible" : "Ajouter au panier"}
                      </button>
                    </div>
                  </div>
                );
              })}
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
