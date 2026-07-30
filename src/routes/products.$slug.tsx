import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { SiteHeader, SiteFooter } from "@/components/SiteHeader";
import { formatFCFA, SHOP, PLACEHOLDER_IMAGE, type Product } from "@/lib/products";
import { getProductBySlug } from "@/lib/shop.functions";
import { useCart } from "@/lib/cart";
import { metaPixel } from "@/lib/meta-pixel";
import { useEffect, useState } from "react";
import { Check, Phone, ShoppingCart, Zap } from "lucide-react";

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
  const navigate = useNavigate();
  const [qty, setQty] = useState(1);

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

  const handleAdd = () => {
    add(product, qty);
    metaPixel.addToCart({ slug: product.slug, name: product.name, price: product.price, qty });
  };
  const handleBuyNow = () => {
    add(product, qty);
    metaPixel.addToCart({ slug: product.slug, name: product.name, price: product.price, qty });
    navigate({ to: "/checkout" });
  };

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <div className="mx-auto max-w-6xl px-4 py-8">
        <Link to="/" className="text-sm text-muted-foreground hover:text-primary">← Retour aux produits</Link>

        <div className="mt-6 grid grid-cols-1 gap-10 lg:grid-cols-2">
          <div className="self-start overflow-hidden rounded-2xl border border-border bg-secondary">
            <div className="aspect-square w-full">
              <img
                src={product.image || PLACEHOLDER_IMAGE}
                alt={product.name}
                width={800}
                height={800}
                className="h-full w-full object-contain"
              />
            </div>
            {product.images.length > 0 && (
              <div className="grid grid-cols-4 gap-2 border-t border-border p-2">
                {[product.image, ...product.images].filter(Boolean).slice(0, 8).map((u: string) => (
                  <div key={u} className="aspect-square overflow-hidden rounded-lg bg-background">
                    <img src={u} alt={product.name} loading="lazy" className="h-full w-full object-cover" />
                  </div>
                ))}
              </div>
            )}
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

            <p className="mt-1 text-sm font-medium text-primary">
              {product.stock > 0 ? `En stock (${product.stock} disponibles)` : "Rupture"}
            </p>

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

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <button
                  onClick={handleBuyNow}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-accent px-4 py-3 text-base font-semibold text-accent-foreground transition hover:opacity-90"
                >
                  <Zap className="h-5 w-5" /> Acheter maintenant
                </button>
                <button
                  onClick={handleAdd}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-3 text-base font-semibold text-primary-foreground transition hover:opacity-90"
                >
                  <ShoppingCart className="h-5 w-5" /> Ajouter au panier
                </button>
              </div>

              <p className="mt-3 text-center text-xs text-muted-foreground">
                Paiement à la livraison. Vous ne payez qu'à la réception.
              </p>
            </div>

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
