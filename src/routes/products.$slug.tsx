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
import { Check, Phone } from "lucide-react";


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


  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
       <div className="mx-auto max-w-7xl px-4 py-6 md:px-6 md:py-8">
         <Link to="/" className="inline-flex items-center rounded-md border border-border bg-panel px-3 py-2 text-xs font-semibold text-muted-foreground hover:border-primary hover:text-primary">← Retour au catalogue</Link>

         <div className="mt-5 grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(420px,.95fr)]">
          <div className="lg:sticky lg:top-6 self-start">
            <ProductGallery images={[product.image, ...product.images]} alt={product.name} />
          </div>






           <div className="rounded-lg border border-border bg-panel p-4 sm:p-5">
            {product.badge && (
              <span className="inline-block rounded-full bg-accent px-3 py-1 text-xs font-bold text-accent-foreground">
                {product.badge}
              </span>
            )}
             <p className="mt-3 text-xs font-bold uppercase tracking-widest text-primary">{product.category}</p>
             <h1 className="mt-1 text-2xl font-bold leading-tight sm:text-3xl">{product.name}</h1>

            <ProductOrderBlock product={product} shippingFee={shippingFee} />




            <div
              className="product-description mt-5 text-base text-foreground/80"
              dangerouslySetInnerHTML={{ __html: product.description || "" }}
            />

            {product.highlights.length > 0 && (
              <ul className="mt-5 space-y-2">
                {product.highlights.map((h: string) => (
                  <li key={h} className="flex items-start gap-2 text-sm">
                    <Check className="mt-0.5 h-4 w-4 flex-shrink-0 text-accent" />
                    <span>{h}</span>
                  </li>
                ))}
              </ul>
            )}

            <p className="mt-6 text-xs text-muted-foreground">
              Paiement à la livraison. Vous ne payez qu'à la réception.
            </p>




            <a
              href={`tel:${SHOP.phoneRaw}`}
              className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-primary hover:text-accent"
            >
              <Phone className="h-4 w-4" /> Une question ? Appelez {SHOP.phone}
            </a>
          </div>
        </div>
      </div>
      <SiteFooter />
    </div>
  );
}
