import { useEffect, useRef, useState } from "react";
import { PLACEHOLDER_IMAGE } from "@/lib/products";

type Props = {
  src?: string | null;
  alt: string;
  width: number;
  height: number;
  className?: string;
  /** true seulement pour l'image la plus haute de la page (LCP). */
  priority?: boolean;
  sizes?: string;
};

/**
 * Image de liste : chargement différé par défaut, dimensions réservées
 * (pas de saut de mise en page), fond discret pendant le chargement et
 * repli sur le visuel BabiShop si l'URL est cassée.
 */
export function SmartImage({ src, alt, width, height, className = "", priority = false, sizes }: Props) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const url = !src || failed ? PLACEHOLDER_IMAGE : src;
  const ref = useRef<HTMLImageElement>(null);

  // Une image déjà arrivée avant que React prenne la main (rendu serveur ou
  // cache) ne redéclenche pas onLoad : on vérifie donc son état au montage,
  // sinon elle resterait invisible pour toujours.
  useEffect(() => {
    const img = ref.current;
    if (!img || !img.complete) return;
    if (img.naturalWidth > 0) setLoaded(true);
    else setFailed(true);
  }, [url]);

  return (
    <img
      ref={ref}
      src={url}
      alt={alt}
      width={width}
      height={height}
      sizes={sizes}
      loading={priority ? "eager" : "lazy"}
      decoding={priority ? "sync" : "async"}
      fetchPriority={priority ? "high" : "low"}
      onLoad={() => setLoaded(true)}
      onError={() => setFailed(true)}
      className={`${className} ${loaded || priority ? "opacity-100" : "opacity-0"} transition-opacity duration-200`}
    />
  );
}

/** Bloc gris clair affiché à la place d'une carte produit pendant le chargement. */
export function ProductCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-lg border border-border bg-card">
      <div className="aspect-square w-full animate-pulse bg-secondary" />
      <div className="space-y-2 p-3">
        <div className="h-2 w-1/3 animate-pulse rounded bg-secondary" />
        <div className="h-3 w-4/5 animate-pulse rounded bg-secondary" />
        <div className="h-4 w-1/2 animate-pulse rounded bg-secondary" />
        <div className="h-8 w-full animate-pulse rounded bg-secondary" />
      </div>
    </div>
  );
}
