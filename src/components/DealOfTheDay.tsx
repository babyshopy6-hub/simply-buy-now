import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Flame } from "lucide-react";
import { formatFCFA, type Product } from "@/lib/products";
import { AddToCartStepper, discountOf } from "@/components/ProductCard";
import { SmartImage } from "@/components/SmartImage";

/** Choisit l'offre du jour : change vraiment à minuit, parmi les produits en promo. */
export function pickDealOfTheDay(products: Product[]): Product | undefined {
  const pool = products.filter((p) => p.stock > 0 && discountOf(p) > 0);
  const list = pool.length ? pool : products.filter((p) => p.stock > 0 && p.isFeatured);
  if (!list.length) return undefined;
  const day = Math.floor(Date.now() / 86_400_000);
  return list[day % list.length];
}

function useCountdownToMidnight() {
  // Rien côté serveur : on n'affiche les chiffres qu'une fois la page ouverte,
  // sinon le rendu serveur et le navigateur ne donnent pas la même heure.
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => {
      const now = new Date();
      const end = new Date(now);
      end.setHours(24, 0, 0, 0);
      setLeft(end.getTime() - now.getTime());
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, []);
  return left;
}

export function DealOfTheDay({ product, onAdded }: { product: Product; onAdded?: (p: Product) => void }) {
  const left = useCountdownToMidnight();
  const off = discountOf(product);
  const parts =
    left === null
      ? ["--", "--", "--"]
      : [Math.floor(left / 3_600_000), Math.floor((left / 60_000) % 60), Math.floor((left / 1000) % 60)].map((v) =>
          String(v).padStart(2, "0"),
        );
  const stockPct = Math.max(8, Math.min(100, (product.stock / 30) * 100));

  return (
    <section className="mx-auto max-w-6xl px-4 pt-14 sm:px-6">
      <div className="grid items-center gap-6 overflow-hidden rounded-3xl bg-gradient-to-br from-[#FBF3E4] via-[#FDF8EF] to-[#F6EAD3] p-6 sm:p-8 lg:grid-cols-[0.9fr_1.1fr] lg:gap-10 lg:p-10">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-[0.18em] text-accent">
            <Flame className="h-4 w-4" /> Offre du jour
          </p>
          <h2 className="mt-3 text-3xl font-extrabold leading-[1.05] text-[#142B26] sm:text-4xl">
            Profitez-en
            <br />
            avant minuit.
          </h2>
          <p className="mt-3 text-sm text-[#142B26]/70">Une nouvelle offre chaque jour. Stock limité.</p>
          <Link
            to="/products/$slug"
            params={{ slug: product.slug }}
            className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#142B26] px-6 py-3 text-sm font-extrabold text-white shadow-lg transition hover:-translate-y-0.5 hover:shadow-xl"
          >
            Voir l'offre <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div data-fly-root className="grid items-center gap-5 rounded-2xl bg-white p-4 shadow-[0_20px_50px_-24px_rgba(20,43,38,0.35)] sm:grid-cols-[180px_1fr] sm:p-5">
          <Link to="/products/$slug" params={{ slug: product.slug }} className="relative block aspect-square overflow-hidden rounded-xl bg-[#F6F1E8]">
            <SmartImage src={product.image} alt={product.name} width={360} height={360} sizes="180px" className="h-full w-full object-cover" />
            {off > 0 && (
              <span className="absolute left-2 top-2 rounded-md bg-accent px-2 py-0.5 text-[11px] font-extrabold text-accent-foreground">-{off}%</span>
            )}
          </Link>
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">{product.category}</p>
            <Link to="/products/$slug" params={{ slug: product.slug }} className="mt-1 line-clamp-2 text-lg font-extrabold leading-snug text-[#142B26] hover:text-primary">
              {product.name}
            </Link>
            <div className="mt-2 flex flex-wrap items-baseline gap-x-2">
              <span className="text-2xl font-extrabold text-accent">{formatFCFA(product.price)}</span>
              {off > 0 && <span className="text-sm text-muted-foreground line-through">{formatFCFA(product.oldPrice!)}</span>}
            </div>
            {product.stock < 30 && (
              <>
                <p className="mt-3 text-xs font-semibold text-[#142B26]">Plus que {product.stock} en stock</p>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-secondary">
                  <div className="h-full rounded-full bg-accent" style={{ width: `${stockPct}%` }} />
                </div>
              </>
            )}
            <div className="mt-4 flex gap-2" aria-label="Temps restant avant la fin de l'offre">
              {parts.map((v, i) => (
                <div key={i} className="w-14 rounded-lg border border-border bg-panel py-1.5 text-center">
                  <span className="block text-lg font-extrabold tabular-nums leading-none text-[#142B26]">{v}</span>
                  <span className="text-[9px] font-semibold uppercase text-muted-foreground">{["h", "min", "s"][i]}</span>
                </div>
              ))}
            </div>
            <div className="mt-4 max-w-[220px]">
              <AddToCartStepper product={product} onAdded={onAdded} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
