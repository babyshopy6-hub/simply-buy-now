import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { Product, ShippingType } from "./products";
import { trackCart } from "./tracking";
import { getLead, saveLead, type Lead } from "./lead";
import { LeadCaptureDialog } from "@/components/LeadCaptureDialog";



export type SelectedOptions = Record<string, string>;

export type CartItem = {
  slug: string;
  name: string;
  price: number;
  image: string;
  qty: number;
  /** Options choisies par le client (ex. { taille: "M", couleur: "Noir" }). */
  options?: SelectedOptions;
  shippingType?: ShippingType;
  shippingCost?: number | null;
  freeShipping?: boolean;
  deliveryZones?: string[];
  estimatedDeliveryTime?: string | null;
};

/** Clé de ligne : un même produit avec des options différentes = 2 lignes. */
export function lineKey(item: { slug: string; options?: SelectedOptions }) {
  const opts = item.options ?? {};
  const parts = Object.keys(opts)
    .sort()
    .map((k) => `${k}=${opts[k]}`)
    .join(",");
  return parts ? `${item.slug}::${parts}` : item.slug;
}

export function formatOptions(options?: SelectedOptions) {
  if (!options) return "";
  return Object.entries(options)
    .map(([, v]) => v)
    .join(" · ");
}

function toCartItem(product: Product, qty: number, options?: SelectedOptions): CartItem {
  return {
    slug: product.slug,
    name: product.name,
    price: product.price,
    image: product.image,
    qty,
    options: options && Object.keys(options).length > 0 ? options : undefined,
    shippingType: product.shippingType ?? "calcule",
    shippingCost: product.shippingCost ?? null,
    freeShipping: product.freeShipping ?? false,
    deliveryZones: product.deliveryZones ?? [],
    estimatedDeliveryTime: product.estimatedDeliveryTime ?? null,
  };
}

type CartCtx = {
  items: CartItem[];
  add: (product: Product, qty?: number, options?: SelectedOptions) => void;
  /** Ajout au panier avec collecte préalable des coordonnées (popup si inconnues). */
  addWithLead: (product: Product, qty?: number, options?: SelectedOptions) => void;
  setQty: (key: string, qty: number) => void;
  remove: (key: string) => void;
  clear: () => void;
  count: number;
  subtotal: number;
  detailed: { key: string; product: CartItem; qty: number; lineTotal: number }[];
};


const Ctx = createContext<CartCtx | null>(null);
const KEY = "babishop_cart_v2";

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [lead, setLead] = useState<Lead | null>(null);
  const [pending, setPending] = useState<{ product: Product; qty: number; options?: SelectedOptions } | null>(null);
  const hydrated = useRef(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) setItems(JSON.parse(raw));
    } catch {}
    setLead(getLead());
    hydrated.current = true;
  }, []);

  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(items)); } catch {}
  }, [items]);

  // Suivi des paniers (remarketing) — enregistré côté base, avec anti-rafale.
  useEffect(() => {
    if (!hydrated.current) return;
    const t = setTimeout(() => {
      void trackCart(
        items.map((i) => ({ slug: i.slug, name: i.name, qty: i.qty, price: i.price })),
        items.reduce((s, i) => s + i.price * i.qty, 0),
        lead ? { name: lead.name, email: lead.email, phone: lead.phone } : undefined,
      );
    }, 1200);
    return () => clearTimeout(t);
  }, [items, lead]);


  const add: CartCtx["add"] = (product, qty = 1, options) => {
    const key = lineKey({ slug: product.slug, options });
    setItems((prev) => {
      const found = prev.find((i) => lineKey(i) === key);
      if (found) return prev.map((i) => (lineKey(i) === key ? { ...i, qty: i.qty + qty } : i));
      return [...prev, toCartItem(product, qty, options)];
    });
  };

  const addWithLead: CartCtx["addWithLead"] = (product, qty = 1, options) => {
    const existing = getLead();
    if (existing) {
      add(product, qty, options);
      return;
    }
    setPending({ product, qty, options });
  };

  const setQty = (key: string, qty: number) =>
    setItems((prev) => prev.map((i) => (lineKey(i) === key ? { ...i, qty: Math.max(1, qty) } : i)));
  const remove = (key: string) => setItems((prev) => prev.filter((i) => lineKey(i) !== key));
  const clear = () => setItems([]);

  const detailed = items.map((i) => ({ key: lineKey(i), product: i, qty: i.qty, lineTotal: i.price * i.qty }));

  const count = items.reduce((s, i) => s + i.qty, 0);
  const subtotal = detailed.reduce((s, l) => s + l.lineTotal, 0);

  return (
    <Ctx.Provider value={{ items, add, addWithLead, setQty, remove, clear, count, subtotal, detailed }}>
      {children}
      <LeadCaptureDialog
        open={!!pending}
        onClose={() => setPending(null)}
        onSubmit={(l) => {
          saveLead(l);
          setLead(l);
          const p = pending;
          setPending(null);
          if (p) {
            add(p.product, p.qty, p.options);
            const k = lineKey({ slug: p.product.slug, options: p.options });
            const next = [
              ...items.filter((i) => lineKey(i) !== k),
              toCartItem(p.product, (items.find((i) => lineKey(i) === k)?.qty ?? 0) + p.qty, p.options),
            ];
            void trackCart(
              next.map((i) => ({ slug: i.slug, name: i.name, qty: i.qty, price: i.price })),
              next.reduce((s, i) => s + i.price * i.qty, 0),
              { name: l.name, email: l.email, phone: l.phone },
            );
          }
        }}
      />
    </Ctx.Provider>
  );

}

export const useCart = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error("useCart must be used within CartProvider");
  return c;
};
