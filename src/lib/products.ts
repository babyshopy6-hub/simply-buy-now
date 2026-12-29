// Types and helpers only. Products are loaded from Supabase; see shop.functions.ts.

export type ShippingType = "gratuit" | "fixe" | "calcule";

/** Attribut de catégorie proposé au client sur la fiche produit (Taille, Couleur…). */
export type ProductOption = {
  slug: string;
  name: string;
  inputType: "select" | "color" | "text";
  values: { value: string; hex?: string | null }[];
};

export type Product = {
  id: string;
  slug: string;
  name: string;
  category: string;
  description: string;
  price: number;
  oldPrice: number | null;
  image: string;
  images: string[];
  stock: number;
  badge: string | null;
  highlights: string[];
  isNew: boolean;
  isFeatured: boolean;
  shippingType: ShippingType;
  shippingCost: number | null;
  weight: number | null;
  deliveryZones: string[];
  estimatedDeliveryTime: string | null;
  freeShipping: boolean;
  /** Options sélectionnables par le client (vide si la catégorie n'en a pas). */
  options?: ProductOption[];
  /** Vidéos de présentation (URLs signées, ordre d'affichage). */
  videos?: string[];
};


export function formatFCFA(n: number): string {
  return new Intl.NumberFormat("fr-FR").format(n) + " FCFA";
}

/** Livraison résolue pour un produit (avec repli sur les réglages globaux du site). */
export type ResolvedShipping = {
  free: boolean;
  /** Coût pour ce produit (0 si gratuit). */
  cost: number;
  /** true si le coût vient des réglages globaux (mutualisé sur la commande). */
  usesGlobal: boolean;
  zones: string[];
  eta: string;
};

export function resolveShipping(
  p: {
    shippingType?: ShippingType | string | null;
    shippingCost?: number | null;
    freeShipping?: boolean | null;
    deliveryZones?: string[] | null;
    estimatedDeliveryTime?: string | null;
  },
  fallback: { fee: number; zones?: string[]; eta?: string } = { fee: SHOP.shippingFee },
): ResolvedShipping {
  const zones = p.deliveryZones && p.deliveryZones.length > 0 ? p.deliveryZones : fallback.zones ?? DEFAULT_ZONES;
  const eta = p.estimatedDeliveryTime || fallback.eta || DEFAULT_ETA;
  if (p.freeShipping || p.shippingType === "gratuit") {
    return { free: true, cost: 0, usesGlobal: false, zones, eta };
  }
  if (p.shippingType === "fixe") {
    return { free: false, cost: Math.max(0, p.shippingCost ?? 0), usesGlobal: false, zones, eta };
  }
  return { free: false, cost: fallback.fee, usesGlobal: true, zones, eta };
}

export const DEFAULT_ZONES = ["Abidjan"];
// Articles sans marque : la fiche dit « vérifié » au lieu de « authentique ».
const UNBRANDED_SLUGS = new Set(["sac-a-main-2-en-1-pochette-assortie"]);
export const isUnbranded = (slug: string) => UNBRANDED_SLUGS.has(slug);

export const DEFAULT_ETA = "24h à Abidjan, 3-5 jours à l'intérieur du pays";


// Static fallback used while settings load (and by the header/footer at SSR).
/**
 * Produits dont les photos sont rangées dans le même ordre que les couleurs
 * (photo 1 = 1re couleur, etc.) : choisir une couleur affiche alors sa photo.
 */
const PHOTOS_PAR_COULEUR = new Set(["sac-a-main-2-en-1-pochette-assortie"]);

export function photoDeLaCouleur(product: Product, couleur: string | undefined): string | undefined {
  if (!couleur || !PHOTOS_PAR_COULEUR.has(product.slug)) return undefined;
  const values = product.options?.find((o) => o.values.some((v) => v.value === couleur))?.values ?? [];
  const photos = Array.from(new Set([product.image, ...product.images].filter(Boolean)));
  if (photos.length !== values.length) return undefined;
  return photos[values.findIndex((v) => v.value === couleur)];
}

export const SHOP = {
  name: "BabiShop",
  tagline: "Sacs & parfums authentiques livrés à Abidjan",
  phone: "+225 07 57 70 59 86",
  phoneRaw: "+2250757705986",
  whatsapp: "2250564945806",
  email: "babyshopy6@gmail.com",
  address: "Abidjan, Côte d'Ivoire",
  shippingFee: 2000,
};

export const PLACEHOLDER_IMAGE =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 400'><rect width='400' height='400' fill='#F8F5F0'/><g fill='#B88933' font-family='sans-serif' text-anchor='middle'><text x='200' y='210' font-size='24' font-weight='700'>BabiShop</text></g></svg>`,
  );
