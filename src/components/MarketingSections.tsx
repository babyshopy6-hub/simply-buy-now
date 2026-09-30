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
import { Heart } from "lucide-react";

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
  "🚚 Livraison 24h à Abidjan · 2-3 jours partout en Côte d'Ivoire",
  "💵 Paiement à la livraison — Orange Money · MTN MoMo · Wave",
  "✨ 100% authentiques, vérifiés avant expédition",
  "✅ Essayez devant le livreur, payez seulement si ça vous convient",
  "🎁 Retours & échanges offerts pendant 7 jours",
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
  { icon: Truck, title: "Livraison 24h", sub: "Abidjan · 2-3 jours intérieur" },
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

export function CategoriesSection({ items }: { items: { name: string; count: number }[] }) {
  if (items.length === 0) return null;
  return (
    <section className="mx-auto max-w-6xl px-4 pt-12 sm:px-6">
      <Reveal className="mb-4 flex items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold sm:text-2xl">Nos catégories</h2>
          <p className="mt-1 text-[13px] text-muted-foreground">Retrouvez nos gammes les plus populaires</p>
        </div>
        <a href="/#produits" className="shrink-0 text-[13px] font-bold text-accent hover:underline">Tout voir →</a>
      </Reveal>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {items.slice(0, 5).map((u, i) => {
          const Icon = CATEGORY_ICONS[i % CATEGORY_ICONS.length];
          return (
            <Reveal key={u.name} delay={i * 70}>
              <a
                href="/#produits"
                className="group flex h-full flex-col items-start gap-2 rounded-xl border border-border bg-card p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-lg"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary/10 text-primary transition group-hover:bg-primary group-hover:text-primary-foreground">
                  <Icon className="h-5 w-5" />
                </span>
                <span className="text-sm font-bold leading-tight">
                  {u.name}
                  <span className="ml-1 font-medium text-muted-foreground">{u.count} article{u.count > 1 ? "s" : ""}</span>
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
                <li className="flex items-center gap-1.5"><Truck className="h-3.5 w-3.5 text-[#E8B84B]" /> Abidjan 24h · intérieur 2-3 jours</li>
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
            <h3 className="text-[15px] font-extrabold">Payez comme vous voulez 🇨🇮</h3>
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

export function ReassuranceStrip() {
  return (
    <section className="mt-10 border-y border-border bg-card">
      <div className="mx-auto grid max-w-6xl grid-cols-2 gap-x-4 gap-y-5 px-4 py-6 sm:px-6 md:grid-cols-4">
        {REASSURANCE_PDP.map((r) => (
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
    initialData: [],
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
        {items.map((p, i) => {
          const off = p.oldPrice ? Math.round(100 - (p.price / p.oldPrice) * 100) : 0;
          return (
            <Reveal key={p.slug} delay={i * 70}>
              <Link
                to="/products/$slug"
                params={{ slug: p.slug }}
                className="group flex h-full flex-col overflow-hidden rounded-xl border border-border bg-card shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg"
              >
                <div className="relative aspect-square overflow-hidden bg-secondary">
                  <SmartImage src={p.image} alt={p.name} width={400} height={400} sizes="(max-width:640px) 50vw, 25vw" className="h-full w-full object-cover transition duration-300 group-hover:scale-105" />
                  {off > 0 && <span className="absolute left-2 top-2 rounded-md bg-destructive px-2 py-0.5 text-[10px] font-extrabold text-white">-{off}%</span>}
                  <span className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 shadow">
                    <Heart className="h-4 w-4 text-gray-400" />
                  </span>
                </div>
                <div className="flex flex-1 flex-col p-3.5">
                  <p className="line-clamp-2 text-[13px] font-bold leading-snug transition group-hover:text-primary">{p.name}</p>
                  <div className="mt-auto pt-2 flex flex-wrap items-baseline gap-x-2">
                    <span className="whitespace-nowrap text-[16px] font-extrabold text-primary">{formatFCFA(p.price)}</span>
                    {p.oldPrice && <span className="whitespace-nowrap text-xs text-muted-foreground line-through">{formatFCFA(p.oldPrice)}</span>}
                  </div>
                  <span className="mt-2.5 inline-flex w-full items-center justify-center rounded-lg bg-[#1E3A34] px-3 py-2 text-[11px] font-bold uppercase text-white transition group-hover:brightness-125">
                    Voir le produit
                  </span>
                </div>
              </Link>
            </Reveal>
          );
        })}
      </div>
    </section>
  );
}
