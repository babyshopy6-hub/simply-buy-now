import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Truck,
  BadgeCheck,
  RotateCcw,
  Handshake,
  Handbag,
  ShoppingBag,
  Sparkles,
  Droplets,
  Gift,
  MessageCircle,
  ShieldCheck,
} from "lucide-react";
import { useSiteSettings } from "@/lib/settings-context";
import { SHOP, formatFCFA, type Product } from "@/lib/products";
import { listProducts } from "@/lib/shop.functions";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { SmartImage } from "@/components/SmartImage";
import { ProductCard } from "@/components/ProductCard";
import { metaPixel } from "@/lib/meta-pixel";

/* ─────────────────────────── Reveal (fade-up au scroll) ─────────────────────────── */
export function Reveal({ children, className = "", delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.classList.add("is-visible");
      return;
    }
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          el.classList.add("is-visible");
          io.disconnect();
        }
      },
      { threshold: 0.1 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} className={`reveal ${className}`} style={delay ? { transitionDelay: `${delay}ms` } : undefined}>
      {children}
    </div>
  );
}

/* ─────────────────────────── Bandeau défilant (marquee) ─────────────────────────── */
const MARQUEE_ITEMS = [
  "Livraison 24h à Abidjan · 3-5 jours à l'intérieur du pays",
  "Paiement à la livraison — Orange Money · MTN MoMo · Wave",
  "Produits authentiques, vérifiés avant expédition",
  "Essayez devant le livreur, payez seulement si ça vous convient",
  "Retours & échanges offerts pendant 7 jours",
];

export function MarqueeStrip() {
  const line = MARQUEE_ITEMS.join("   ·   ");
  return (
    <div className="marquee-pause relative overflow-hidden bg-primary py-2 text-primary-foreground" aria-label="Informations boutique">
      <div className="animate-marquee flex w-max whitespace-nowrap text-[12px] font-semibold tracking-wide sm:text-[13px]">
        <span className="px-6">{line}</span>
        <span className="px-6" aria-hidden>{line}</span>
      </div>
    </div>
  );
}

/* ─────────────────────────── Barre de réassurance ─────────────────────────── */
const REASSURANCE = [
  { icon: Truck, title: "Livraison 24h", sub: "Abidjan · 3-5 jours intérieur" },
  { icon: Handshake, title: "Paiement à la livraison", sub: "Essayez avant de payer" },
  { icon: BadgeCheck, title: "100% authentiques", sub: "Vérifiés pièce par pièce" },
  { icon: RotateCcw, title: "Retour 7 jours", sub: "Échange taille & couleur" },
];

export function ReassuranceBar() {
  return (
    <section className="border-b border-border bg-card">
      <div className="mx-auto grid max-w-6xl grid-cols-2 gap-x-4 gap-y-5 px-4 py-6 sm:px-6 md:grid-cols-4">
        {REASSURANCE.map((r) => (
          <div key={r.title} className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
              <r.icon className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-[13px] font-bold text-foreground">{r.title}</p>
              <p className="truncate text-[11px] text-muted-foreground">{r.sub}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ─────────────────────────── Nos catégories (compteurs réels) ─────────────────────────── */
const CATEGORY_ICONS = [Handbag, ShoppingBag, Sparkles, Droplets, Gift];

export function CategoriesSection({
  items,
  onSelect,
}: {
  items: { name: string; count: number; image?: string }[];
  onSelect?: (name: string) => void;
}) {
  if (items.length === 0) return null;
  return (
    <section className="mx-auto max-w-6xl px-4 pt-14 sm:px-6">
      <Reveal className="mb-6 text-center">
        <h2 className="text-2xl font-extrabold sm:text-3xl">Acheter par catégorie</h2>
        <p className="mt-1 text-[13px] text-muted-foreground">Retrouvez nos gammes les plus populaires</p>
      </Reveal>
      <div className="flex flex-wrap justify-center gap-3 sm:gap-4">
        {items.slice(0, 5).map((u, i) => {
          const Icon = CATEGORY_ICONS[i % CATEGORY_ICONS.length];
          return (
            <Reveal key={u.name} delay={i * 80} className="w-[calc(50%-6px)] sm:w-[200px]">
              <a
                href="/#produits"
                onClick={() => onSelect?.(u.name)}
                className="group flex h-full flex-col overflow-hidden rounded-2xl border border-border/70 bg-card shadow-[0_2px_10px_-4px_rgba(20,43,38,0.12)] transition duration-300 hover:-translate-y-1 hover:shadow-[0_18px_40px_-16px_rgba(20,43,38,0.35)]"
              >
                <span className="relative block aspect-[4/3.4] overflow-hidden bg-[#F6F1E8]">
                  {u.image ? (
                    <img
                      src={u.image}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      width={300}
                      height={255}
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.07]"
                    />
                  ) : (
                    <span className="flex h-full w-full items-center justify-center text-primary">
                      <Icon className="h-10 w-10" />
                    </span>
                  )}
                </span>
                <span className="px-3 py-3 text-center">
                  <span className="block text-sm font-extrabold capitalize leading-tight">{u.name}</span>
                  <span className="mt-1 inline-flex items-center gap-1 text-[12px] font-semibold text-muted-foreground transition group-hover:text-accent">
                    {u.count} article{u.count > 1 ? "s" : ""} <span className="transition group-hover:translate-x-0.5">→</span>
                  </span>
                </span>
              </a>
            </Reveal>
          );
        })}
      </div>
    </section>
  );
}

/* ─────────────────────────── Bandeau « Testez avant de payer » ─────────────────────────── */
export function TestezBanner() {
  const s = useSiteSettings();
  const wa = (s.shop_whatsapp || SHOP.whatsapp).replace(/\D/g, "");
  return (
    <section className="mx-auto max-w-6xl px-4 pt-12 sm:px-6">
      <Reveal>
        <div className="overflow-hidden rounded-2xl bg-gradient-to-br from-[#1E3A34] to-[#142B26] px-6 py-8 text-white sm:px-10 sm:py-10">
          <div className="grid items-center gap-6 md:grid-cols-[1fr_auto]">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-[#E8B84B]">Notre engagement</p>
              <h2 className="mt-1 text-xl font-extrabold sm:text-2xl">Testez avant de payer, chez vous</h2>
              <p className="mt-2 max-w-xl text-sm text-white/75">
                Sac ouvert, parfum senti : notre livreur attend que vous validiez. Aucun paiement avant que le produit vous convienne.
              </p>
              <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-[12px] font-semibold text-white/85">
                <li className="flex items-center gap-1.5"><MessageCircle className="h-3.5 w-3.5 text-[#E8B84B]" /> Résa 7j/7 sur WhatsApp</li>
                <li className="flex items-center gap-1.5"><Truck className="h-3.5 w-3.5 text-[#E8B84B]" /> Abidjan 24h · intérieur 3-5 jours</li>
                <li className="flex items-center gap-1.5"><RotateCcw className="h-3.5 w-3.5 text-[#E8B84B]" /> Échange taille & couleur offert</li>
              </ul>
            </div>
            <a
              href={`https://wa.me/${wa}?text=${encodeURIComponent("Bonjour BabiShop, je souhaite commander")}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-full bg-[#C99A2E] px-6 py-3 text-sm font-extrabold uppercase tracking-wide text-[#142B26] shadow-lg transition hover:brightness-110"
            >
              <MessageCircle className="h-4 w-4" /> Commander sur WhatsApp
            </a>
          </div>
        </div>
      </Reveal>
    </section>
  );
}

/* ─────────────────────────── Moyens de paiement ─────────────────────────── */
const MOYENS = ["Orange Money", "MTN MoMo", "Wave", "Espèces à la livraison", "Carte bancaire"];

export function PaymentStrip() {
  return (
    <section className="mx-auto max-w-6xl px-4 pt-12 sm:px-6">
      <Reveal>
        <div className="rounded-2xl border border-border bg-secondary/50 px-5 py-5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h3 className="text-[15px] font-extrabold">Payez comme vous voulez</h3>
            <p className="text-xs text-muted-foreground">Paiement à la livraison accepté · Pas de frais cachés · Reçu fourni</p>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            {MOYENS.map((m) => (
              <span key={m} className="rounded-full border border-border bg-card px-3.5 py-1.5 text-[12px] font-semibold shadow-sm">
                {m}
              </span>
            ))}
            <span className="ml-auto hidden items-center gap-1.5 text-[12px] font-bold text-primary sm:flex">
              <ShieldCheck className="h-4 w-4" /> Commande protégée
            </span>
          </div>
        </div>
      </Reveal>
    </section>
  );
}

/* ─────────────────────────── Bouton WhatsApp flottant ─────────────────────────── */
export function WhatsAppFloat() {
  const s = useSiteSettings();
  const wa = (s.shop_whatsapp || SHOP.whatsapp).replace(/\D/g, "");
  const [show, setShow] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setShow(true), 800);
    return () => clearTimeout(t);
  }, []);
  if (!wa || !show) return null;
  return (
    <a
      href={`https://wa.me/${wa}?text=${encodeURIComponent("Bonjour BabiShop, je souhaite des informations")}`}
      target="_blank"
      rel="noreferrer"
      aria-label="Discuter sur WhatsApp"
      className="animate-wa-pulse fixed bottom-20 right-4 z-50 flex h-[52px] w-[52px] items-center justify-center rounded-full bg-[#25D366] text-white shadow-xl transition hover:scale-105 md:bottom-6 md:right-6"
    >
      <MessageCircle className="h-6 w-6" fill="currentColor" />
    </a>
  );
}

/* ─────────────────────────── Bandeau réassurance fiche produit ─────────────────────────── */
const REASSURANCE_PDP = [
  { icon: BadgeCheck, title: "Produit authentique", sub: "Vérifié avant expédition" },
  { icon: Handshake, title: "Testé devant vous", sub: "Le livreur attend votre validation" },
  { icon: MessageCircle, title: "SAV 7j/7", sub: "WhatsApp · 8h30-19h" },
  { icon: ShieldCheck, title: "Emballage sécurisé", sub: "Coffret & colis assuré" },
];

export function ReassuranceStrip({ unbranded = false }: { unbranded?: boolean }) {
  const items = unbranded
    ? [{ icon: BadgeCheck, title: "Produit vérifié", sub: "Avant expédition" }, ...REASSURANCE_PDP.slice(1)]
    : REASSURANCE_PDP;
  return (
    <section className="mt-10 border-y border-border bg-card">
      <div className="mx-auto grid max-w-6xl grid-cols-2 gap-x-4 gap-y-5 px-4 py-6 sm:px-6 md:grid-cols-4">
        {items.map((r) => (
          <div key={r.title} className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
              <r.icon className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-[13px] font-bold">{r.title}</p>
              <p className="truncate text-[11px] text-muted-foreground">{r.sub}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ─────────────────────────── Vous aimerez aussi ─────────────────────────── */
export function RelatedProducts({ current }: { current: Product }) {
  const listFn = useServerFn(listProducts);
  const { data: all = [] } = useQuery<Product[]>({
    queryKey: ["shop", "products"],
    queryFn: () => listFn(),
    staleTime: 60_000,
  });
  const related = all.filter((p) => p.slug !== current.slug);
  const items = [...related.filter((p) => p.category === current.category), ...related].slice(0, 4);
  if (items.length === 0) return null;
  return (
    <section className="mx-auto max-w-6xl px-4 pt-12 sm:px-6">
      <Reveal className="mb-4 flex items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold sm:text-2xl">Vous aimerez aussi</h2>
          <p className="mt-1 text-[13px] text-muted-foreground">Complétez votre univers</p>
        </div>
        <a href="/#produits" className="shrink-0 text-[13px] font-bold text-accent hover:underline">Tout voir →</a>
      </Reveal>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {items.map((p, i) => (
          <Reveal key={p.slug} delay={i * 120}>
            <ProductCard
              p={p}
              onAdded={(x) => metaPixel.addToCart({ slug: x.slug, name: x.name, price: x.price, qty: 1 })}
            />
          </Reveal>
        ))}
      </div>
    </section>
  );
}
