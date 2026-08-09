import type { CartItem } from "./cart";
import { resolveShipping, type ResolvedShipping } from "./products";

export type ShippingPackage = {
  /** Clé de regroupement (zones + délai identiques). */
  key: string;
  items: { item: CartItem; qty: number }[];
  zones: string[];
  eta: string;
  /** Frais de livraison facturés pour ce colis. */
  cost: number;
  /** true si ce colis utilise les frais globaux du site. */
  usesGlobal: boolean;
  /** true si les frais globaux sont déjà comptés sur un autre colis. */
  globalIncludedElsewhere: boolean;
};

/**
 * Construit les colis : chaque produit garde son propre coût de livraison,
 * et les produits ayant des zones différentes forment des colis distincts.
 * Les produits en mode « calculé » utilisent les frais globaux du site,
 * comptés une seule fois sur la commande (comme le calcul serveur).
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
    let pkg = map.get(key);
    if (!pkg) {
      pkg = {
        key,
        items: [],
        zones: r.zones,
        eta: r.eta,
        cost: 0,
        usesGlobal: false,
        globalIncludedElsewhere: false,
      };
      map.set(key, pkg);
    }
    pkg.items.push({ item: product, qty });
    if (r.usesGlobal) pkg.usesGlobal = true;
    else pkg.cost += r.cost;
  }

  const packages = [...map.values()];
  let globalCharged = false;
  for (const pkg of packages) {
    if (!pkg.usesGlobal) continue;
    if (globalCharged) {
      pkg.globalIncludedElsewhere = true;
    } else {
      pkg.cost += fallback.fee;
      globalCharged = true;
    }
  }

  const shippingTotal = packages.reduce((s, p) => s + p.cost, 0);
  return { packages, shippingTotal };
}
