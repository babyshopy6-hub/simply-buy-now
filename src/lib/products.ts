// Types and helpers only. Products are loaded from Supabase; see shop.functions.ts.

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
};

export function formatFCFA(n: number): string {
  return new Intl.NumberFormat("fr-FR").format(n) + " FCFA";
}

// Static fallback used while settings load (and by the header/footer at SSR).
export const SHOP = {
  name: "BabiShop",
  tagline: "Électronique livrée chez vous à Abidjan",
  phone: "+225 07 57 70 59 86",
  phoneRaw: "+2250757705986",
  email: "babyshopy6@gmail.com",
  address: "Abidjan, Côte d'Ivoire",
  shippingFee: 2000,
};

export const PLACEHOLDER_IMAGE =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 400'><rect width='400' height='400' fill='#F8F5F0'/><g fill='#B88933' font-family='sans-serif' text-anchor='middle'><text x='200' y='210' font-size='24' font-weight='700'>BabiShop</text></g></svg>`,
  );
