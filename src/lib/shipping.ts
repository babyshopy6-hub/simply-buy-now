import type { CartItem } from "./cart";
import { resolveShipping, type ResolvedShipping } from "./products";

export type ShippingPackage = {
  /** Clé de regroupement (zones identiques). */
  key: string;
  items: { item: CartItem; qty: number }[];
  zones: string[];
  eta: string;
  /** Frais de livraison de ce colis. */
  cost: number;
  /** true si le colis utilise les frais globaux du site. */
  usesGlobal: boolean;
};

/**
 * Construit les colis : chaque produit garde son propre coût de livraison,
 * et les produits ayant des zones différentes forment des colis distincts.
 */
export function buildPackages(
  items: { product: CartItem; qty: number }[],
  fallback: { fee: number; zones?: string[]; eta?: string },
): { packages: ShippingPackage[]; shippingTotal: number } {
  const map = new Map<string, ShippingPackage>();

  for (const { product, qty } of items) {
    const r: ResolvedShipping = resolveShipping(
      {
        shippingType: product.shippingType ?? "calcule",
        shippingCost: product.shippingCost ?? null,
        freeShipping: product.freeShipping ?? false,
        deliveryZones: product.deliveryZones ?? [],
        estimatedDeliveryTime: product.estimatedDeliveryTime ?? null,
      },
      fallback,
    );
    const key = [...r.zones].sort().join("|") + "::" + r.eta;
    const existing = map.get(key);
    if (existing) {
      existing.items.push({ item: product, qty });
      existing.cost += r.usesGlobal ? (existing.usesGlobal ? 0 : r.cost) : r.cost;
      existing.usesGlobal = existing.usesGlobal || r.usesGlobal;
    } else {
      map.set(key, {
        key,
        items: [{ item: product, qty }],
        zones: r.zones,
        eta: r.eta,
        cost: r.cost,
        usesGlobal: r.usesGlobal,
      });
    }
  }

  const packages = [...map.values()];
  const shippingTotal = packages.reduce((s, p) => s + p.cost, 0);
  return { packages, shippingTotal };
}
