import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { SiteHeader, SiteFooter } from "@/components/SiteHeader";
import { ProductGallery } from "@/components/ProductGallery";
import { isUnbranded, formatFCFA, photoDeLaCouleur, SHOP, type Product } from "@/lib/products";
import { getProductBySlug } from "@/lib/shop.functions";
import { ProductOrderBlock } from "@/components/ProductOrderBlock";
import { useSiteSettings } from "@/lib/settings-context";

import { metaPixel } from "@/lib/meta-pixel";
import { useEffect, useMemo, useState } from "react";
import { BadgeCheck, Check, RotateCcw, ShieldCheck, Truck } from "lucide-react";
import { ReassuranceStrip, RelatedProducts } from "@/components/MarketingSections";
import { sanitizeHtml } from "@/lib/sanitize-html";


export const Route = createFileRoute("/products/$slug")({
  loader: async ({ params }) => {
    const product = await getProductBySlug({ data: { slug: params.slug } });
    if (!product) throw notFound();
    return { product };
  },
  head: ({ loaderData }) => ({
    meta: loaderData
      ? [
          { title: `${loaderData.product.name} — BabiShop` },
          { name: "description", content: loaderData.product.description },
          { property: "og:title", content: `${loaderData.product.name} — BabiShop` },
          { property: "og:description", content: loaderData.product.description },
           { property: "og:type", content: "product" },
           { name: "twitter:card", content: "summary_large_image" },
           ...(loaderData.product.image?.startsWith("https://")
            ? [
                { property: "og:image", content: loaderData.product.image },
                { name: "twitter:image", content: loaderData.product.image },
              ]
            : []),
        ]
      : [],
  }),
  component: ProductPage,
  pendingMs: 200,
  pendingComponent: () => (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-2">
        <div className="aspect-square w-full animate-pulse rounded-2xl bg-secondary" />
        <div className="space-y-4">
          <div className="h-6 w-3/4 animate-pulse rounded bg-secondary" />
          <div className="h-8 w-1/3 animate-pulse rounded bg-secondary" />
          <div className="h-40 w-full animate-pulse rounded-xl bg-secondary" />
        </div>
      </div>
    </div>
  ),
  errorComponent: () => (
    <div className="p-10 text-center">
      Une erreur est survenue. <Link to="/" className="underline">Retour</Link>
    </div>
  ),
  notFoundComponent: () => (
    <div className="p-10 text-center">
      Produit introuvable. <Link to="/" className="underline">Retour</Link>
    </div>
  ),
});

function ProductPage() {
  const { slug } = Route.useParams();
  const initial = Route.useLoaderData().product;
  const getFn = useServerFn(getProductBySlug);
  // Keep fresh via query; loader primes the value.
  const { data: product = initial } = useQuery<Product | null>({
    queryKey: ["shop", "product", slug],
    queryFn: () => getFn({ data: { slug } }),
    initialData: initial,
  });
  const [couleur, setCouleur] = useState<string>();
  const photos = useMemo(() => (product ? [product.image, ...product.images] : []), [product]);
  const photoCouleur = product ? photoDeLaCouleur(product, couleur) : undefined;
  const settings = useSiteSettings();
  const shippingFee = Number(settings.shipping_fee) || SHOP.shippingFee;

  useEffect(() => {
    if (product) {
      metaPixel.viewContent({
        slug: product.slug,
        name: product.name,
        price: product.price,
        category: (product as { category?: string }).category,
      });
    }
  }, [product?.slug]);

  if (!product) return null;


  const ref = product.oldPrice && product.oldPrice > product.price ? product.oldPrice : null;
  const save = ref ? ref - product.price : 0;
  const out = product.stock <= 0;

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6">
        {/* Fil d'Ariane */}
        <nav aria-label="Fil d'Ariane" className="flex flex-wrap items-center gap-1.5 text-[12px] text-muted-foreground">
          <Link to="/" className="hover:text-primary">Accueil</Link>
          <span>/</span>
          <Link to="/" className="hover:text-primary">Boutique</Link>
          <span>/</span>
          <a href="/#produits" className="hover:text-primary">{product.category}</a>
          <span>/</span>
          <span className="line-clamp-1 font-semibold text-foreground">{product.name}</span>
        </nav>

        <div className="mt-4 grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(420px,.95fr)]">
          {/* Galerie */}
          <div className="lg:sticky lg:top-24 self-start">
            <ProductGallery
              images={photos}
              focus={photoCouleur}
              videos={product.videos ?? []}
              alt={product.name}
              discount={ref ? Math.round(100 - (product.price / ref) * 100) : 0}
            />
          </div>

          {/* Colonne achat */}
          <div>
            <span className="pp-in inline-flex rounded-full bg-accent/12 px-3 py-1 text-[11px] font-extrabold uppercase tracking-widest text-accent" style={{ animationDelay: "80ms" }}>
              {product.category}
            </span>
            <h1 className="pp-in mt-3 text-[28px] font-extrabold leading-[1.08] text-[#142B26] sm:text-[36px]" style={{ animationDelay: "160ms" }}>
              {product.name}
            </h1>

            <div className="pp-in mt-5 rounded-2xl bg-[#FBF3E4] p-4 sm:p-5" style={{ animationDelay: "240ms" }}>
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="whitespace-nowrap text-[34px] font-extrabold leading-none text-[#142B26]">{formatFCFA(product.price)}</span>
                {ref && <span className="whitespace-nowrap text-[15px] text-muted-foreground line-through">{formatFCFA(ref)}</span>}
                {save > 0 && (
                  <span className="rounded-full bg-accent px-2.5 py-1 text-[12px] font-extrabold text-accent-foreground">Économisez {formatFCFA(save)}</span>
                )}
              </div>
              <p className="mt-2 text-[13px] font-bold">
              {out ? (
                <span className="text-muted-foreground">Rupture de stock — recontactez-nous pour le réassort</span>
              ) : product.stock < 10 ? (
                <span className="text-[#16A34A]">● En stock — il reste {product.stock} pièces · expédié aujourd'hui</span>
              ) : (
                <span className="text-[#16A34A]">● En stock · expédié aujourd'hui</span>
              )}
              </p>
            </div>

            <ul className="pp-in mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4" style={{ animationDelay: "320ms" }}>
              {[
                { icon: ShieldCheck, label: "Paiement à la livraison" },
                { icon: BadgeCheck, label: isUnbranded(product.slug) ? "Vérifié avant expédition" : "100% authentique" },
                { icon: Truck, label: "Livraison 24h Abidjan" },
                { icon: RotateCcw, label: "Retour 7 jours" },
              ].map((t) => (
                <li key={t.label} className="flex flex-col items-center gap-1.5 rounded-xl border border-border/70 bg-card px-2 py-3 text-center">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary">
                    <t.icon className="h-4 w-4" />
                  </span>
                  <span className="text-[11px] font-bold leading-tight">{t.label}</span>
                </li>
              ))}
            </ul>

            <ProductOrderBlock product={product} shippingFee={shippingFee} onOption={setCouleur} optionPhoto={photoCouleur} />
          </div>
        </div>

        {/* Description & points forts */}
        <div className="mx-auto mt-14 max-w-3xl rounded-3xl border border-border/70 bg-card p-6 shadow-[0_2px_10px_-4px_rgba(20,43,38,0.12)] sm:p-8">
          <h2 className="text-xl font-extrabold sm:text-2xl">Description</h2>
          <div
            className="product-description mt-3 text-base text-foreground/80"
            dangerouslySetInnerHTML={{ __html: sanitizeHtml(product.description || "") }}
          />
          {product.highlights.length > 0 && (
            <ul className="mt-6 grid gap-2.5 sm:grid-cols-2">
              {product.highlights.map((hs: string) => (
                <li key={hs} className="flex items-start gap-2.5 rounded-xl bg-[#FBF3E4] px-3.5 py-2.5 text-sm font-medium">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#16A34A]" />
                  <span>{hs}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <ReassuranceStrip unbranded={isUnbranded(product.slug)} />

      <RelatedProducts current={product} />

      <SiteFooter />
    </div>
  );
}
