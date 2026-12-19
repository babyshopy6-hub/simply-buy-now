import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { formatFCFA, type Product } from "@/lib/products";
import { discountOf } from "@/components/ProductCard";

/**
 * Animation 1 (vidéo SSENSE) : le produit vedette flotte au centre en grand,
 * ses voisins attendent sur les côtés, plus petits et flous, puis la vitrine
 * tourne toute seule. Le nom du produit apparaît en grand dessous.
 */
export function HeroShowcase({ products, interval = 3800 }: { products: Product[]; interval?: number }) {
  const items = products.slice(0, 6);
  const n = items.length;
  const [index, setIndex] = useState(0);
  const paused = useRef(false);

  useEffect(() => {
    if (n < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => {
      if (!paused.current && document.visibilityState === "visible") setIndex((i) => (i + 1) % n);
    }, interval);
    return () => clearInterval(t);
  }, [n, interval]);

  if (n === 0) return null;
  const current = items[index % n];
  const off = discountOf(current);

  const styleFor = (i: number) => {
    let d = i - index;
    if (d > n / 2) d -= n;
    if (d < -n / 2) d += n;
    if (d === 0) return { transform: "translate(-50%, -50%) scale(1)", opacity: 1, filter: "none", zIndex: 3 };
    if (Math.abs(d) === 1)
      return {
        transform: `translate(calc(-50% + ${d * 68}%), -58%) scale(0.5) rotate(${d * 10}deg)`,
        opacity: 0.75,
        filter: "blur(5px)",
        zIndex: 2,
      };
    return { transform: `translate(calc(-50% + ${Math.sign(d) * 110}%), -60%) scale(0.3)`, opacity: 0, filter: "blur(8px)", zIndex: 1 };
  };

  return (
    <div
      className="relative mx-auto w-full max-w-[460px] select-none"
      onMouseEnter={() => (paused.current = true)}
      onMouseLeave={() => (paused.current = false)}
    >
      {/* Halo doré derrière le produit */}
      <div className="pointer-events-none absolute left-1/2 top-[42%] h-[70%] w-[70%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(232,184,75,0.35)_0%,rgba(232,184,75,0)_70%)]" />

      <div className="relative aspect-[1/0.86] w-full">
        {items.map((p, i) => {
          const active = i === index % n;
          return (
            <div key={p.slug} className="showcase-item" style={styleFor(i)} aria-hidden={!active}>
              <div className={active ? "showcase-float h-full w-full" : "h-full w-full"}>
                <Link
                  to="/products/$slug"
                  params={{ slug: p.slug }}
                  tabIndex={active ? 0 : -1}
                  className="block h-full w-full overflow-hidden rounded-[28px] bg-white shadow-[0_30px_60px_-20px_rgba(0,0,0,0.55)] ring-4 ring-white/10"
                >
                  <img
                    src={p.image}
                    alt={p.name}
                    width={480}
                    height={480}
                    loading={i < 2 ? "eager" : "lazy"}
                    fetchPriority={i === 0 ? "high" : "low"}
                    decoding="async"
                    className="h-full w-full object-cover"
                  />
                </Link>
              </div>
            </div>
          );
        })}
        {/* Ombre au sol qui respire avec le flottement */}
        <div className="showcase-shadow pointer-events-none absolute bottom-[2%] left-1/2 h-5 w-[46%] rounded-[50%] bg-black/50 blur-md" />

        {off > 0 && (
          <div
            key={`off-${current.slug}`}
            className="showcase-title absolute right-[4%] top-[2%] z-10 flex h-20 w-20 flex-col items-center justify-center rounded-full bg-accent text-center leading-none text-accent-foreground shadow-xl sm:h-24 sm:w-24"
          >
            <span className="text-[10px] font-bold uppercase">Jusqu'à</span>
            <span className="text-2xl font-extrabold sm:text-3xl">-{off}%</span>
          </div>
        )}
      </div>

      <div className="relative mt-2 text-center">
        <p key={current.slug} className="showcase-title line-clamp-1 px-8 text-2xl font-extrabold uppercase tracking-tight text-white sm:text-3xl">
          {current.name}
        </p>
        <p key={`p-${current.slug}`} className="showcase-title mt-1 text-sm text-white/70" style={{ animationDelay: "120ms" }}>
          <span className="font-extrabold text-[#E8B84B]">{formatFCFA(current.price)}</span>
          {off > 0 && <span className="ml-2 line-through">{formatFCFA(current.oldPrice!)}</span>}
        </p>
        {n > 1 && (
          <div className="mt-3 flex items-center justify-center gap-3">
            <button
              type="button"
              aria-label="Produit précédent"
              onClick={() => setIndex((i) => (i - 1 + n) % n)}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-white/30 text-white transition hover:bg-white hover:text-[#142B26]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <div className="flex gap-1.5">
              {items.map((p, i) => (
                <button
                  key={p.slug}
                  type="button"
                  aria-label={`Voir ${p.name}`}
                  onClick={() => setIndex(i)}
                  className={`h-1.5 rounded-full transition-all duration-500 ${i === index % n ? "w-6 bg-[#E8B84B]" : "w-1.5 bg-white/35"}`}
                />
              ))}
            </div>
            <button
              type="button"
              aria-label="Produit suivant"
              onClick={() => setIndex((i) => (i + 1) % n)}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-white/30 text-white transition hover:bg-white hover:text-[#142B26]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
