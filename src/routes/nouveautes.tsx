import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { PageShell } from "@/components/PageShell";
import { formatFCFA, PLACEHOLDER_IMAGE, type Product } from "@/lib/products";
import { listProducts } from "@/lib/shop.functions";
import { SmartImage } from "@/components/SmartImage";
import { ShoppingCart } from "lucide-react";
import { useCart } from "@/lib/cart";

export const Route = createFileRoute("/nouveautes")({
  head: () => ({
    meta: [
      { title: "Nouveautés — BabiShop" },
      { name: "description", content: "Découvrez les derniers produits ajoutés au catalogue BabiShop." },
      { property: "og:title", content: "Nouveautés — BabiShop" },
      { property: "og:description", content: "Les dernières arrivées sécurité connectée chez BabiShop." },
    ],
  }),
  component: NouveautesPage,
});

function NouveautesPage() {
  const { addWithLead } = useCart();
  const listFn = useServerFn(listProducts);
  const { data: products = [] } = useQuery<Product[]>({ queryKey: ["shop", "products"], queryFn: () => listFn() });
  const items = products.filter((p) => p.isNew).length > 0 ? products.filter((p) => p.isNew) : products.slice(0, 8);

  return (
    <PageShell
      eyebrow="Fraîchement arrivés"
      title="Nouveautés"
      subtitle="Les tout derniers produits ajoutés à notre catalogue."
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {items.map((p) => (
          <div key={p.slug} className="group flex flex-col overflow-hidden rounded-lg border border-border bg-card">
            <Link to="/products/$slug" params={{ slug: p.slug }} className="relative block aspect-square overflow-hidden bg-secondary">
              <SmartImage src={p.image} alt={p.name} width={400} height={400} sizes="(max-width: 640px) 50vw, 25vw" className="h-full w-full object-cover md:transition-transform md:duration-200 md:group-hover:scale-105" />
              <span className="absolute left-2 top-2 rounded bg-primary px-2 py-0.5 text-[10px] font-bold uppercase text-primary-foreground">Nouveau</span>
            </Link>
            <div className="flex flex-1 flex-col p-3">
              <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{p.category}</p>
              <Link to="/products/$slug" params={{ slug: p.slug }} className="mt-0.5 line-clamp-2 text-sm font-semibold hover:text-accent">
                {p.name}
              </Link>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-lg font-bold text-primary">{formatFCFA(p.price)}</span>
              </div>
              <button
                type="button"
                onClick={() => addWithLead(p, 1)}
                className="mt-3 inline-flex items-center justify-center gap-2 rounded bg-primary px-3 py-2 text-xs font-bold uppercase text-primary-foreground transition hover:bg-accent hover:text-accent-foreground"
              >
                <ShoppingCart className="h-3.5 w-3.5" /> Ajouter au panier
              </button>
            </div>
          </div>
        ))}
      </div>
    </PageShell>
  );
}
