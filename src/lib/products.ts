import phone from "@/assets/product-phone.jpg";
import earbuds from "@/assets/product-earbuds.jpg";
import watch from "@/assets/product-watch.jpg";
import laptop from "@/assets/product-laptop.jpg";
import headphones from "@/assets/product-headphones.jpg";
import speaker from "@/assets/product-speaker.jpg";

export type Product = {
  slug: string;
  name: string;
  category: string;
  price: number;      // in FCFA
  oldPrice?: number;
  image: string;
  stock: number;
  badge?: string;
  highlights: string[];
  description: string;
};

export const products: Product[] = [
  {
    slug: "smartphone-x-pro",
    name: "Smartphone X Pro",
    category: "Téléphones",
    price: 185000,
    oldPrice: 220000,
    image: phone,
    stock: 12,
    badge: "PROMO",
    highlights: ["Écran 6.7\" AMOLED", "128 Go / 8 Go RAM", "Triple caméra 108 MP", "Batterie 5000 mAh"],
    description: "Un smartphone puissant avec un écran immersif, un appareil photo pro et une autonomie longue durée. Idéal pour le quotidien et la photo.",
  },
  {
    slug: "ecouteurs-sans-fil",
    name: "Écouteurs sans fil",
    category: "Audio",
    price: 22000,
    oldPrice: 30000,
    image: earbuds,
    stock: 40,
    badge: "BEST-SELLER",
    highlights: ["Bluetooth 5.3", "Réduction de bruit", "Autonomie 24h avec boîtier", "Résistants à l'eau"],
    description: "Des écouteurs true wireless avec un son clair, une bonne isolation et une autonomie longue durée.",
  },
  {
    slug: "montre-connectee",
    name: "Montre connectée",
    category: "Accessoires",
    price: 35000,
    image: watch,
    stock: 18,
    highlights: ["Écran AMOLED", "Cardio + SpO2", "GPS intégré", "Étanche 5 ATM"],
    description: "Une montre élégante qui suit votre santé et vos entraînements au quotidien.",
  },
  {
    slug: "ordinateur-portable",
    name: "Ordinateur portable 14\"",
    category: "Ordinateurs",
    price: 425000,
    oldPrice: 480000,
    image: laptop,
    stock: 5,
    badge: "STOCK LIMITÉ",
    highlights: ["Intel Core i5", "16 Go RAM / 512 Go SSD", "Écran Full HD 14\"", "Léger 1.3 kg"],
    description: "Un ordinateur fin et léger, parfait pour travailler et étudier partout.",
  },
  {
    slug: "casque-audio",
    name: "Casque audio Pro",
    category: "Audio",
    price: 45000,
    image: headphones,
    stock: 22,
    highlights: ["Réduction active du bruit", "Autonomie 40h", "Bluetooth + jack 3.5mm", "Coussinets confort"],
    description: "Casque circum-aural avec réduction de bruit pour une immersion totale.",
  },
  {
    slug: "enceinte-bluetooth",
    name: "Enceinte Bluetooth",
    category: "Audio",
    price: 18000,
    image: speaker,
    stock: 30,
    highlights: ["Son 360°", "Autonomie 12h", "Étanche IPX7", "Compacte et portable"],
    description: "Une enceinte compacte au son puissant pour la maison ou en extérieur.",
  },
];

export const getProduct = (slug: string) => products.find((p) => p.slug === slug);

export const formatFCFA = (n: number) =>
  new Intl.NumberFormat("fr-FR").format(n) + " FCFA";

export const SHOP = {
  name: "BabiShop",
  phone: "+225 07 57 70 59 86",
  phoneRaw: "+2250757705986",
  tagline: "Électronique livrée chez vous à Abidjan",
  shippingFee: 2000,
};
