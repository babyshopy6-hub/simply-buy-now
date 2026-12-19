import { useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Heart, Minus, Plus } from "lucide-react";
import { formatFCFA, type Product } from "@/lib/products";
import { lineKey, useCart } from "@/lib/cart";
import { SmartImage } from "@/components/SmartImage";
import { useFlyOnAdd } from "@/lib/fly-to-cart";

/**
 * Animation 2 (vidéo Gromuse) : le bouton « + Ajouter » se transforme en
 * compteur « − 1 + » dès que le produit est dans le panier.
 * L'état vient du panier lui-même : il reste juste après un rechargement.
 */
export function AddToCartStepper({
  product,
  onAdded,
  size = "md",
}: {
  product: Product;
  /** Appelé à chaque ajout d'une unité (ex. suivi publicitaire existant). */
  onAdded?: (p: Product) => void;
  size?: "md" | "lg";
}) {
  const { items, addWithLead, setQty, remove } = useCart();
  const key = lineKey({ slug: product.slug });
  const qty = items.find((i) => lineKey(i) === key)?.qty ?? 0;
  const out = product.stock <= 0;
  const h = size === "lg" ? "h-12 text-sm" : "h-10 text-[13px]";
  const root = useRef<HTMLDivElement>(null);
  // Animation 3 (vidéo Gromuse) : la photo de la carte s’envole vers le panier.
  const armFly = useFlyOnAdd(qty, () =>
    root.current?.closest("[data-fly-root]")?.querySelector("img"),
  );
  const addOne = () => {
    armFly();
    addWithLead(product, 1);
    onAdded?.(product);
  };

  if (out) {
    return (
      <button
        type="button"
        disabled
        className={`${h} w-full cursor-not-allowed rounded-full bg-secondary font-bold text-muted-foreground`}
      >
        Indisponible
      </button>
    );
  }

  if (qty === 0) {
    return (
      <div ref={root}>
        <button
          type="button"
          onClick={addOne}
          className={`${h} group/add inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-primary font-bold text-primary-foreground shadow-sm transition hover:-translate-y-0.5 hover:shadow-md active:scale-95`}
        >
          <Plus className="h-4 w-4 transition group-hover/add:rotate-90" /> Ajouter
        </button>
      </div>
    );
  }

  return (
    <div
      ref={root}
      className={`${h} stepper-in flex w-full items-center justify-between rounded-full bg-accent px-1.5 font-extrabold text-accent-foreground shadow-md`}
      role="group"
      aria-label={`Quantité de ${product.name} dans le panier`}
    >
      <button
        type="button"
        aria-label="Retirer un"
        onClick={() => (qty <= 1 ? remove(key) : setQty(key, qty - 1))}
        className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-current transition hover:bg-white/20 active:scale-90"
      >
        <Minus className="h-3.5 w-3.5" />
      </button>
      <span key={qty} className="qty-pop min-w-6 text-center text-base tabular-nums">
        {qty}
      </span>
      <button
        type="button"
        aria-label="Ajouter un"
        disabled={qty >= product.stock}
        onClick={addOne}
        className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-current transition hover:bg-white/20 active:scale-90 disabled:opacity-40"
      >
        <Plus className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

export function discountOf(p: Product) {
  return p.oldPrice && p.oldPrice > p.price ? Math.round(100 - (p.price / p.oldPrice) * 100) : 0;
}

/** Carte produit façon maquette : image claire, badge, cœur, nom, prix, bouton animé. */
export function ProductCard({
  p,
  onAdded,
  priority = false,
}: {
  p: Product;
  onAdded?: (p: Product) => void;
  priority?: boolean;
}) {
  const [fav, setFav] = useState(false);
  const off = discountOf(p);
  const out = p.stock <= 0;
  return (
    <div
      data-fly-root
      className="group flex h-full flex-col overflow-hidden rounded-2xl border border-border/70 bg-card shadow-[0_2px_10px_-4px_rgba(20,43,38,0.12)] transition duration-300 hover:-translate-y-1 hover:shadow-[0_18px_40px_-16px_rgba(20,43,38,0.35)]"
    >
      <div className="relative aspect-square overflow-hidden bg-[#F6F1E8]">
        <Link
          to="/products/$slug"
          params={{ slug: p.slug }}
          className="block h-full w-full"
          aria-label={p.name}
        >
          <SmartImage
            src={p.image}
            alt={p.name}
            width={400}
            height={400}
            priority={priority}
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
            className={`h-full w-full object-cover transition duration-500 group-hover:scale-[1.06] ${out ? "opacity-60 grayscale" : ""}`}
          />
        </Link>
        <div className="pointer-events-none absolute left-2.5 top-2.5 flex flex-col items-start gap-1">
          {p.isNew && (
            <span className="rounded-md bg-[#142B26] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-white">
              Nouveau
            </span>
          )}
          {off > 0 && (
            <span className="rounded-md bg-accent px-2 py-0.5 text-[10px] font-extrabold text-accent-foreground">
              -{off}%
            </span>
          )}
          {p.badge && !p.isNew && (
            <span className="rounded-md bg-white/90 px-2 py-0.5 text-[10px] font-bold uppercase text-[#142B26]">
              {p.badge}
            </span>
          )}
        </div>
        <button
          type="button"
          aria-label={fav ? "Retirer des favoris" : "Ajouter aux favoris"}
          aria-pressed={fav}
          onClick={() => setFav((v) => !v)}
          className="absolute right-2.5 top-2.5 flex h-8 w-8 items-center justify-center rounded-full bg-white/95 shadow transition hover:scale-110 active:scale-90"
        >
          <Heart
            className={`h-4 w-4 transition ${fav ? "scale-110 fill-destructive text-destructive" : "text-gray-500"}`}
          />
        </button>
        {out && (
          <span className="absolute inset-x-0 top-1/2 -translate-y-1/2 bg-white/80 py-1 text-center text-xs font-extrabold uppercase tracking-widest text-destructive">
            Rupture
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col p-3 sm:p-4">
        <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
          {p.category}
        </p>
        <Link
          to="/products/$slug"
          params={{ slug: p.slug }}
          className="mt-1 line-clamp-2 text-[13px] font-bold leading-snug text-foreground transition hover:text-primary sm:text-sm"
        >
          {p.name}
        </Link>
        <div className="mt-auto flex flex-wrap items-baseline gap-x-2 pt-2">
          <span className="whitespace-nowrap text-base font-extrabold text-[#142B26] sm:text-[17px]">
            {formatFCFA(p.price)}
          </span>
          {off > 0 && (
            <span className="whitespace-nowrap text-xs text-muted-foreground line-through">
              {formatFCFA(p.oldPrice!)}
            </span>
          )}
        </div>
        {!out && p.stock < 10 && (
          <p className="mt-1 text-[11px] font-semibold text-accent">Plus que {p.stock} en stock</p>
        )}
        <div className="mt-3">
          <AddToCartStepper product={p} onAdded={onAdded} />
        </div>
      </div>
    </div>
  );
}
