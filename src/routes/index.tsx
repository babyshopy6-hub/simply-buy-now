import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { SiteHeader, SiteFooter } from "@/components/SiteHeader";
import { formatFCFA, SHOP, PLACEHOLDER_IMAGE, type Product } from "@/lib/products";
import { listProducts } from "@/lib/shop.functions";
import { getHeroSettings, type HeroSettings } from "@/lib/hero.functions";
import { listCategoriesTree, type CategoryDTO } from "@/lib/attributes.functions";
import { ShoppingCart, Star, Truck, ShieldCheck, Phone, ArrowRight } from "lucide-react";
import { useState, useEffect } from "react";
import { useCart } from "@/lib/cart";
import { metaPixel } from "@/lib/meta-pixel";
import heroSecurity from "@/assets/hero-security.jpg.asset.json";
import catCamera from "@/assets/cat-camera.jpg.asset.json";
import catDoorbell from "@/assets/cat-doorbell.jpg.asset.json";
import catLock from "@/assets/cat-lock.jpg.asset.json";
import catSmartHome from "@/assets/cat-smarthome.jpg.asset.json";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "BabiShop — Sécurité connectée livrée à Abidjan | Paiement à la livraison" },
      { name: "description", content: "Caméras de surveillance, sonnettes connectées, serrures intelligentes et maison connectée. Livraison rapide en Côte d'Ivoire, paiement à la livraison." },
      { property: "og:title", content: "BabiShop — Sécurité connectée livrée à Abidjan | Paiement à la livraison" },
      { property: "og:description", content: "Caméras de surveillance, sonnettes connectées, serrures intelligentes et maison connectée. Livraison rapide en Côte d'Ivoire, paiement à la livraison." },
      { property: "og:type", content: "website" },
      { property: "og:image", content: heroSecurity.url },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: heroSecurity.url },
    ],
  }),
  component: Home,
});

const TABS = ["En vedette", "Meilleures ventes", "Nouveautés"] as const;

// Fallback visuals used when a category has no image set in the admin
const FALLBACK_CATEGORY_IMAGES: Record<string, string> = {
  "cameras-de-surveillance": catCamera.url,
  "sonnettes-connectees": catDoorbell.url,
  "serrures-intelligentes": catLock.url,
  "maison-connectee": catSmartHome.url,
};
const FALLBACK_IMAGE_LIST = [catCamera.url, catDoorbell.url, catLock.url, catSmartHome.url];

const DEFAULT_CATEGORIES: { id: string; name: string; slug: string; image_url: string | null }[] = [
  { id: "d1", name: "Caméras de surveillance", slug: "cameras-de-surveillance", image_url: catCamera.url },
  { id: "d2", name: "Sonnettes connectées", slug: "sonnettes-connectees", image_url: catDoorbell.url },
  { id: "d3", name: "Serrures intelligentes", slug: "serrures-intelligentes", image_url: catLock.url },
  { id: "d4", name: "Maison connectée", slug: "maison-connectee", image_url: catSmartHome.url },
];

/** Image with skeleton placeholder + graceful fallback */
function CategoryImage({ src, alt, fallback }: { src: string; alt: string; fallback: string }) {
  const [loaded, setLoaded] = useState(false);
  const [current, setCurrent] = useState(src);
  useEffect(() => {
    setCurrent(src);
    setLoaded(false);
  }, [src]);
  return (
    <>
      {!loaded && <div className="absolute inset-0 animate-pulse bg-muted" aria-hidden />}
      <img
        src={current}
        alt={alt}
        loading="lazy"
        onLoad={() => setLoaded(true)}
        onError={() => {
          if (current !== fallback) setCurrent(fallback);
          else setLoaded(true);
        }}
        className={`absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-110 ${loaded ? "opacity-100" : "opacity-0"}`}
      />
    </>
  );
}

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
  const listFn = useServerFn(listProducts);
  const heroFn = useServerFn(getHeroSettings);
  const catFn = useServerFn(listCategoriesTree);
  const { data: products = [] } = useQuery<Product[]>({ queryKey: ["shop", "products"], queryFn: () => listFn() });
  const { data: hero } = useQuery<HeroSettings | null>({ queryKey: ["hero", "settings"], queryFn: () => heroFn() });
  const { data: dbCategories, isLoading: catsLoading } = useQuery<CategoryDTO[]>({
    queryKey: ["shop", "categories"],
    queryFn: () => catFn(),
    staleTime: 30_000,
  });
  const categories = (dbCategories && dbCategories.length > 0 ? dbCategories : DEFAULT_CATEGORIES).map((c, i) => ({
    id: c.id,
    name: c.name,
    slug: c.slug,
    image: c.image_url || FALLBACK_CATEGORY_IMAGES[c.slug] || FALLBACK_IMAGE_LIST[i % FALLBACK_IMAGE_LIST.length],
    fallback: FALLBACK_CATEGORY_IMAGES[c.slug] || FALLBACK_IMAGE_LIST[i % FALLBACK_IMAGE_LIST.length],
  }));


  const heroBadge = hero?.badge_text ?? "PAIEMENT À LA LIVRAISON";
  const heroTitle1 = hero?.title_part1 ?? "Protégez votre maison avec les meilleures";
  const heroTitleHl = hero?.title_highlight ?? "solutions connectées";
  const heroDesc = hero?.description ??
    "Découvrez nos caméras de surveillance, sonnettes connectées, serrures intelligentes et accessoires de sécurité. Livraison rapide partout en Côte d'Ivoire.";
  const heroImg = hero?.background_image_url && hero.background_image_url.length > 0 ? hero.background_image_url : heroSecurity.url;
  const heroPrimaryTxt = hero?.primary_button_text ?? "Découvrir le catalogue";
  const heroPrimaryLink = hero?.primary_button_link ?? "#produits";
  const heroSecondaryTxt = hero?.secondary_button_text ?? "Nous contacter";
  const heroSecondaryLink = hero?.secondary_button_link ?? `tel:${SHOP.phoneRaw}`;
  const accent = hero?.primary_color ?? "#B88933";
  const overlay = hero?.background_overlay_color ?? "#0F1F1A";
  const saleItems = products.filter((p) => p.oldPrice).slice(0, 4);
  const filtered =
    tab === "Nouveautés" ? products.filter((p) => p.isNew) :
    tab === "En vedette" ? products.filter((p) => p.isFeatured || true) :
    products;

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />

      {/* Hero banner */}
      <section className="mx-auto max-w-6xl px-4 pt-6">
        <div className="relative overflow-hidden rounded-2xl" style={{ minHeight: "clamp(420px, 60vw, 620px)" }}>
          <img
            src={heroImg}
            alt="Bannière BabiShop"
            width={1920}
            height={1088}
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div
            aria-hidden
            className="absolute inset-0"
            style={{
              background: `linear-gradient(100deg, ${overlay} 0%, ${overlay}D9 45%, rgba(0,0,0,0.55) 100%)`,
            }}
          />
          <div className="relative flex min-h-[420px] flex-col justify-center gap-5 px-6 py-14 text-primary-foreground sm:px-12 sm:py-20 md:max-w-2xl">
            <span
              className="inline-flex w-fit items-center gap-2 rounded-full border px-3 py-1 text-[11px] font-bold uppercase tracking-widest"
              style={{ color: accent, borderColor: `${accent}80`, background: `${accent}1A` }}
            >
              <ShieldCheck className="h-3.5 w-3.5" /> {heroBadge}
            </span>
            <h1 className="text-3xl font-bold leading-[1.1] sm:text-5xl md:text-6xl">
              {heroTitle1} <span style={{ color: accent }}>{heroTitleHl}</span>
            </h1>
            <p className="max-w-xl text-sm text-primary-foreground/85 sm:text-base">
              {heroDesc}
            </p>
            <div className="mt-2 flex flex-wrap gap-3">
              <a
                href={heroPrimaryLink}
                className="inline-flex items-center gap-2 rounded-md px-6 py-3 text-sm font-bold uppercase tracking-wide shadow-lg transition hover:brightness-110"
                style={{ background: accent, color: "#111" }}
              >
                {heroPrimaryTxt} <ArrowRight className="h-4 w-4" />
              </a>
              <a
                href={heroSecondaryLink}
                className="inline-flex items-center gap-2 rounded-md border-2 border-primary-foreground/80 bg-transparent px-6 py-3 text-sm font-bold uppercase tracking-wide text-primary-foreground transition hover:bg-primary-foreground hover:text-primary"
              >
                <Phone className="h-4 w-4" /> {heroSecondaryTxt}
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Category tiles */}
      <section className="mx-auto max-w-6xl px-4 py-10">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {catsLoading && !dbCategories
            ? Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="aspect-[4/5] animate-pulse rounded-xl border border-border bg-muted" />
              ))
            : categories.map((c) => (
                <a
                  key={c.id}
                  href="#produits"
                  className="group relative flex aspect-[4/5] items-end overflow-hidden rounded-xl border border-border bg-primary"
                >
                  <CategoryImage src={c.image} alt={c.name} fallback={c.fallback} />
                  <div
                    aria-hidden
                    className="absolute inset-0"
                    style={{
                      background:
                        "linear-gradient(to top, oklch(0.318 0.036 172 / 0.92) 0%, oklch(0.318 0.036 172 / 0.4) 55%, transparent 100%)",
                    }}
                  />
                  <div className="relative w-full p-4 text-primary-foreground">
                    <h3 className="text-sm font-bold uppercase tracking-wide sm:text-base">{c.name}</h3>
                    <span className="mt-2 inline-flex translate-y-2 items-center gap-1.5 rounded bg-accent px-3 py-1.5 text-[11px] font-bold uppercase text-accent-foreground opacity-0 transition duration-300 group-hover:translate-y-0 group-hover:opacity-100">
                      Découvrir <ArrowRight className="h-3 w-3" />
                    </span>
                  </div>
                </a>
              ))}
        </div>

      </section>


      {/* Main: sidebar + grid */}
      <section id="produits" className="mx-auto max-w-6xl px-4 pb-12">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-[220px_1fr]">
          {/* Sidebar */}
          <aside className="hidden space-y-6 md:block">
            <div className="overflow-hidden rounded-lg border border-border">
              <h3 className="bg-accent px-4 py-2.5 text-sm font-bold uppercase tracking-wide text-accent-foreground">
                Catégories
              </h3>
              <ul className="divide-y divide-border bg-card">
                {categories.map((c) => (
                  <li key={c.id}>
                    <a href="#produits" className="flex items-center justify-between px-4 py-2.5 text-sm hover:bg-secondary">
                      <span>{c.name}</span>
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

            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              {filtered.map((p) => {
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
                        src={p.image || PLACEHOLDER_IMAGE}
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
                        onClick={() => {
                          add(p, 1);
                          metaPixel.addToCart({ slug: p.slug, name: p.name, price: p.price, qty: 1 });
                        }}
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
