import { useEffect, useRef } from "react";

/**
 * Animation (vidéo Gromuse) : une copie de la photo du produit s'envole en
 * arc jusqu'à l'icône du panier, rétrécit, puis le panier fait un petit rebond.
 * Les cibles possibles portent l'attribut data-cart-target (en-tête, barre mobile).
 */
export function flyToCart(source: HTMLImageElement | null | undefined) {
  if (!source || typeof window === "undefined") return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const targets = Array.from(document.querySelectorAll<HTMLElement>("[data-cart-target]")).filter((el) => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  });
  // On vise un panier visible à l'écran (sinon le premier trouvé).
  const target =
    targets.find((el) => {
      const r = el.getBoundingClientRect();
      return r.top >= 0 && r.bottom <= window.innerHeight;
    }) ?? targets[0];
  if (!target) return;

  const a = source.getBoundingClientRect();
  const b = target.getBoundingClientRect();
  if (a.width === 0 || a.height === 0) return;

  const size = Math.min(a.width, a.height, 170);
  const left = a.left + (a.width - size) / 2;
  const top = a.top + (a.height - size) / 2;
  const dx = b.left + b.width / 2 - (left + size / 2);
  const dy = b.top + b.height / 2 - (top + size / 2);

  const clone = document.createElement("img");
  clone.src = source.currentSrc || source.src;
  clone.alt = "";
  clone.setAttribute("aria-hidden", "true");
  Object.assign(clone.style, {
    position: "fixed",
    left: `${left}px`,
    top: `${top}px`,
    width: `${size}px`,
    height: `${size}px`,
    objectFit: "cover",
    borderRadius: "20px",
    zIndex: "9999",
    pointerEvents: "none",
    boxShadow: "0 18px 40px -12px rgba(20,43,38,0.45)",
    willChange: "transform, opacity",
  } satisfies Partial<CSSStyleDeclaration>);
  document.body.appendChild(clone);

  // Arc : le produit monte d'abord un peu, puis plonge vers le panier.
  const lift = Math.min(120, Math.abs(dy) * 0.35 + 40);
  const anim = clone.animate(
    [
      { transform: "translate(0, 0) scale(1) rotate(0deg)", opacity: 1, borderRadius: "20px" },
      { transform: `translate(${dx * 0.25}px, ${dy * 0.2 - lift}px) scale(0.75) rotate(-8deg)`, opacity: 1, offset: 0.35 },
      { transform: `translate(${dx}px, ${dy}px) scale(0.1) rotate(12deg)`, opacity: 0.4, borderRadius: "50%" },
    ],
    { duration: 850, easing: "cubic-bezier(0.55, 0, 0.45, 1)", fill: "forwards" },
  );
  const done = () => {
    clone.remove();
    target.animate(
      [
        { transform: "scale(1)" },
        { transform: "scale(1.22) rotate(-6deg)", offset: 0.35 },
        { transform: "scale(0.94) rotate(3deg)", offset: 0.65 },
        { transform: "scale(1)" },
      ],
      { duration: 480, easing: "ease-out" },
    );
  };
  anim.onfinish = done;
  anim.oncancel = () => clone.remove();
}

/**
 * Déclenche l'envol quand la quantité d'un produit augmente vraiment dans le
 * panier, et seulement si c'est CE bouton qui a été cliqué (arm()). Ça marche
 * aussi quand l'ajout attend la fenêtre « Vos coordonnées ».
 */
export function useFlyOnAdd(qty: number, getSource: () => HTMLImageElement | null | undefined) {
  const armedAt = useRef(0);
  const prev = useRef(qty);
  const getSourceRef = useRef(getSource);
  getSourceRef.current = getSource;

  useEffect(() => {
    if (qty > prev.current && armedAt.current && Date.now() - armedAt.current < 120_000) {
      armedAt.current = 0;
      flyToCart(getSourceRef.current());
    }
    prev.current = qty;
  }, [qty]);

  return () => {
    armedAt.current = Date.now();
  };
}
