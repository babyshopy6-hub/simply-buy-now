import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { SiteHeader, SiteFooter } from "@/components/SiteHeader";
import { ProductGallery } from "@/components/ProductGallery";
import { formatFCFA, SHOP, type Product } from "@/lib/products";
import { getProductBySlug } from "@/lib/shop.functions";
import { ProductOrderBlock } from "@/components/ProductOrderBlock";
import { useSiteSettings } from "@/lib/settings-context";

import { metaPixel } from "@/lib/meta-pixel";
import { useEffect } from "react";
import { Check } from "lucide-react";
import { ReassuranceStrip, RelatedProducts } from "@/components/MarketingSections";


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
            <ProductGallery images={[product.image, ...product.images]} videos={product.videos ?? []} alt={product.name} />
          </div>

          {/* Colonne achat */}
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-widest text-accent">{product.category}</p>
            <h1 className="mt-1.5 text-[22px] font-extrabold leading-tight sm:text-[26px]">{product.name}</h1>

            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <span className="text-[11px] font-bold text-muted-foreground">Paiement à la livraison</span>
              <span className="text-muted-foreground/50">·</span>
              <span className="text-[11px] font-bold text-muted-foreground">Essayez devant le livreur</span>
              <span className="text-muted-foreground/50">·</span>
              <span className="text-[11px] font-bold text-muted-foreground">Retour 7 jours</span>
            </div>

            <div className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="whitespace-nowrap text-[30px] font-extrabold leading-none text-[#1E3A34]">{formatFCFA(product.price)}</span>
              {ref && <span className="whitespace-nowrap text-[15px] text-muted-foreground line-through">{formatFCFA(ref)}</span>}
              {save > 0 && (
                <span className="rounded-md bg-destructive/10 px-2 py-1 text-[12px] font-extrabold text-destructive">−{formatFCFA(save)}</span>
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

            <ProductOrderBlock product={product} shippingFee={shippingFee} />
          </div>
        </div>

        {/* Description & points forts */}
        <div className="mx-auto mt-12 max-w-3xl">
          <h2 className="text-lg font-extrabold sm:text-xl">Description</h2>
          <div
            className="product-description mt-3 text-base text-foreground/80"
            dangerouslySetInnerHTML={{ __html: product.description || "" }}
          />
          {product.highlights.length > 0 && (
            <ul className="mt-5 space-y-2">
              {product.highlights.map((hs: string) => (
                <li key={hs} className="flex items-start gap-2 text-sm">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#16A34A]" />
                  <span>{hs}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <ReassuranceStrip />

      <RelatedProducts current={product} />

      <SiteFooter />
    </div>
  );
}
