import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { SiteHeader, SiteFooter } from "@/components/SiteHeader";
import { ProductGallery } from "@/components/ProductGallery";
import { formatFCFA, SHOP, PLACEHOLDER_IMAGE, resolveShipping, type Product } from "@/lib/products";
import { getProductBySlug } from "@/lib/shop.functions";
import { useCart } from "@/lib/cart";
import { InlineOrderForm } from "@/components/InlineOrderForm";
import { useSiteSettings } from "@/lib/settings-context";

import { metaPixel } from "@/lib/meta-pixel";
import { useEffect, useState } from "react";
import { Check, Phone, ShoppingCart, Truck, Zap } from "lucide-react";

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
  const { add } = useCart();
  const settings = useSiteSettings();
  const shippingFee = Number(settings.shipping_fee) || SHOP.shippingFee;
  const [qty, setQty] = useState(1);
  const [showOrderForm, setShowOrderForm] = useState(false);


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

  const revealOrderForm = () => {
    setShowOrderForm(true);
    setTimeout(() => {
      document.getElementById("commander")?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 60);
  };

  const handleBuyNow = () => {
    metaPixel.addToCart({ slug: product.slug, name: product.name, price: product.price, qty });
    revealOrderForm();
  };

  const handleAddToCart = () => {
    add(product, qty);
    metaPixel.addToCart({ slug: product.slug, name: product.name, price: product.price, qty });
    revealOrderForm();
  };

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <div className="mx-auto max-w-6xl px-4 py-8">
        <Link to="/" className="text-sm text-muted-foreground hover:text-primary">← Retour aux produits</Link>

        <div className="mt-6 grid grid-cols-1 items-start gap-10 lg:grid-cols-2">
          <div className="lg:sticky lg:top-6 self-start">
            <ProductGallery images={[product.image, ...product.images]} alt={product.name} />

            <div className="mt-4 grid grid-cols-2 gap-3">
              <button
                onClick={handleAddToCart}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg border-2 border-primary bg-background px-3 py-3 text-sm font-semibold text-primary transition hover:bg-primary/5 sm:text-base"
              >
                <ShoppingCart className="h-5 w-5" /> Ajouter au panier
              </button>
              <button
                onClick={handleBuyNow}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-3 py-3 text-sm font-semibold text-primary-foreground transition hover:opacity-90 sm:text-base"
              >
                <Zap className="h-5 w-5" /> Acheter maintenant
              </button>
            </div>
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
            {(() => {
              const ship = resolveShipping(product, {
                fee: shippingFee,
                zones: undefined,
                eta: undefined,
              });
              return (
                <>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {ship.free
                      ? "Livraison gratuite — paiement à la livraison"
                      : `+ ${formatFCFA(ship.cost)} de livraison — paiement à la livraison`}
                  </p>

                  <div className="mt-4 rounded-2xl border border-accent/30 bg-secondary/40 p-4">
                    <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-primary">
                      <Truck className="h-4 w-4 text-accent" /> Informations de livraison
                    </h2>
                    <dl className="mt-3 space-y-2 text-sm">
                      <div className="flex justify-between gap-4">
                        <dt className="text-muted-foreground">Frais de livraison</dt>
                        <dd className="font-semibold text-primary">
                          {ship.free ? "Gratuite" : formatFCFA(ship.cost)}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-4">
                        <dt className="text-muted-foreground">Délai estimé</dt>
                        <dd className="text-right font-medium">{ship.eta}</dd>
                      </div>
                      <div className="flex justify-between gap-4">
                        <dt className="text-muted-foreground">Zones couvertes</dt>
                        <dd className="text-right font-medium">{ship.zones.join(", ")}</dd>
                      </div>
                    </dl>
                  </div>
                </>
              );
            })()}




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

            <div className="mt-8 rounded-2xl border border-border bg-card p-5">
              <div className="flex items-center gap-4">
                <span className="text-sm font-medium">Quantité</span>
                <div className="flex items-center rounded-lg border border-border">
                  <button onClick={() => setQty((q) => Math.max(1, q - 1))} className="px-3 py-2 text-lg">−</button>
                  <span className="w-10 text-center font-semibold">{qty}</span>
                  <button onClick={() => setQty((q) => q + 1)} className="px-3 py-2 text-lg">+</button>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <button
                  onClick={handleAddToCart}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg border-2 border-accent bg-background px-3 py-3 text-sm font-semibold text-foreground transition hover:bg-accent/10 sm:text-base"
                >
                  <ShoppingCart className="h-5 w-5" /> Ajouter au panier
                </button>
                <button
                  onClick={handleBuyNow}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-accent px-3 py-3 text-sm font-semibold text-accent-foreground transition hover:opacity-90 sm:text-base"
                >
                  <Zap className="h-5 w-5" /> Acheter maintenant
                </button>
              </div>

              <p className="mt-3 text-center text-xs text-muted-foreground">
                Paiement à la livraison. Vous ne payez qu'à la réception.
              </p>
            </div>

            {showOrderForm && (
              <InlineOrderForm product={product} qty={qty} shippingFee={shippingFee} />
            )}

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
