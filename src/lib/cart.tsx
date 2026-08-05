import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { Product } from "./products";
import { trackCart } from "./tracking";
import { getLead, saveLead, type Lead } from "./lead";
import { LeadCaptureDialog } from "@/components/LeadCaptureDialog";



export type CartItem = {
  slug: string;
  name: string;
  price: number;
  image: string;
  qty: number;
};

type CartCtx = {
  items: CartItem[];
  add: (product: Product, qty?: number) => void;
  setQty: (slug: string, qty: number) => void;
  remove: (slug: string) => void;
  clear: () => void;
  count: number;
  subtotal: number;
  detailed: { product: CartItem; qty: number; lineTotal: number }[];
};

const Ctx = createContext<CartCtx | null>(null);
const KEY = "babishop_cart_v2";

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [lead, setLead] = useState<Lead | null>(null);
  const [askLead, setAskLead] = useState(false);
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


  const add: CartCtx["add"] = (product, qty = 1) => {
    setItems((prev) => {
      const found = prev.find((i) => i.slug === product.slug);
      if (found) return prev.map((i) => (i.slug === product.slug ? { ...i, qty: i.qty + qty } : i));
      return [
        ...prev,
        { slug: product.slug, name: product.name, price: product.price, image: product.image, qty },
      ];
    });
    if (!getLead()) setAskLead(true);
  };
  const setQty = (slug: string, qty: number) =>
    setItems((prev) => prev.map((i) => (i.slug === slug ? { ...i, qty: Math.max(1, qty) } : i)));
  const remove = (slug: string) => setItems((prev) => prev.filter((i) => i.slug !== slug));
  const clear = () => setItems([]);

  const detailed = items.map((i) => ({ product: i, qty: i.qty, lineTotal: i.price * i.qty }));
  const count = items.reduce((s, i) => s + i.qty, 0);
  const subtotal = detailed.reduce((s, l) => s + l.lineTotal, 0);

  return (
    <Ctx.Provider value={{ items, add, setQty, remove, clear, count, subtotal, detailed }}>
      {children}
      <LeadCaptureDialog
        open={askLead}
        onClose={() => setAskLead(false)}
        onSubmit={(l) => {
          saveLead(l);
          setLead(l);
          setAskLead(false);
          void trackCart(
            items.map((i) => ({ slug: i.slug, name: i.name, qty: i.qty, price: i.price })),
            items.reduce((s, i) => s + i.price * i.qty, 0),
            { name: l.name, email: l.email, phone: l.phone },
          );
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
