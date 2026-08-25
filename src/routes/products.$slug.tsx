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
          ...(loaderData.product.image
            ? [
                { property: "og:image", content: loaderData.product.image },
                { name: "twitter:image", content: loaderData.product.image },
                { name: "twitter:card", content: "summary_large_image" },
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
      <div className="mx-auto max-w-6xl px-4 py-8">
        <Link to="/" className="text-sm text-muted-foreground hover:text-primary">← Retour aux produits</Link>

        <div className="mt-6 grid grid-cols-1 items-start gap-10 lg:grid-cols-2">
          <div className="lg:sticky lg:top-6 self-start">
            <ProductGallery images={[product.image, ...product.images]} alt={product.name} />
          </div>






          <div>
            {product.badge && (
              <span className="inline-block rounded-full bg-accent px-3 py-1 text-xs font-bold text-accent-foreground">
                {product.badge}
              </span>
            )}
            <p className="mt-3 text-xs uppercase tracking-wide text-muted-foreground">{product.category}</p>
            <h1 className="mt-1 text-3xl font-bold sm:text-4xl">{product.name}</h1>

            <div className="mt-4 flex items-baseline gap-3">
              <span className="text-3xl font-bold text-primary">{formatFCFA(product.price)}</span>
              {product.oldPrice && (
                <span className="text-lg text-muted-foreground line-through">{formatFCFA(product.oldPrice)}</span>
              )}
            </div>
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
