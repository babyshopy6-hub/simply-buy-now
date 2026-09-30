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
import { SHOP } from "@/lib/products";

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

/* ─────────────────────────── Nos univers (catégories) ─────────────────────────── */
const UNIVERS = [
  { label: "Sacs à main", sub: "Cuir & cabas", icon: Handbag },
  { label: "Sacs bandoulières", sub: "Élégance pratique", icon: ShoppingBag },
  { label: "Parfums Femme", sub: "Fleuris & ambrés", icon: Sparkles },
  { label: "Parfums Homme", sub: "Boisés & frais", icon: Droplets },
  { label: "Coffrets cadeaux", sub: "Prêts à offrir", icon: Gift },
];

export function UniversSection() {
  return (
    <section className="mx-auto max-w-6xl px-4 pt-10 sm:px-6">
      <Reveal className="mb-4">
        <p className="text-xs font-bold uppercase tracking-widest text-accent">Boutique</p>
        <h2 className="text-xl font-bold sm:text-2xl">Nos univers</h2>
      </Reveal>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {UNIVERS.map((u, i) => (
          <Reveal key={u.label} delay={i * 70}>
            <a
              href="/#produits"
              className="group flex h-full flex-col items-start gap-2 rounded-xl border border-border bg-card p-4 transition hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-lg"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-primary/10 text-primary transition group-hover:bg-primary group-hover:text-primary-foreground">
                <u.icon className="h-5 w-5" />
              </span>
              <span className="text-sm font-bold leading-tight">{u.label}</span>
              <span className="text-[11px] text-muted-foreground">{u.sub}</span>
            </a>
          </Reveal>
        ))}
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
        <div className="overflow-hidden rounded-2xl bg-gradient-to-br from-primary to-[#0C2B26] px-6 py-8 text-primary-foreground sm:px-10 sm:py-10">
          <div className="grid items-center gap-6 md:grid-cols-[1fr_auto]">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-accent">Notre engagement</p>
              <h2 className="mt-1 text-xl font-extrabold sm:text-2xl">Testez avant de payer, chez vous</h2>
              <p className="mt-2 max-w-xl text-sm text-primary-foreground/85">
                Sac ouvert, parfum senti : notre livreur attend que vous validiez. Aucun paiement avant que le produit vous convienne.
              </p>
              <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-[12px] font-semibold text-primary-foreground/90">
                <li className="flex items-center gap-1.5"><MessageCircle className="h-3.5 w-3.5 text-accent" /> Résa 7j/7 sur WhatsApp</li>
                <li className="flex items-center gap-1.5"><Truck className="h-3.5 w-3.5 text-accent" /> Abidjan 24h · intérieur 2-3 jours</li>
                <li className="flex items-center gap-1.5"><RotateCcw className="h-3.5 w-3.5 text-accent" /> Échange taille & couleur offert</li>
              </ul>
            </div>
            <a
              href={`https://wa.me/${wa}?text=${encodeURIComponent("Bonjour BabiShop, je souhaite commander")}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-full bg-accent px-6 py-3 text-sm font-extrabold uppercase tracking-wide text-[#1A1A1A] shadow-lg transition hover:brightness-110"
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
    <section className="mx-auto max-w-6xl px-4 pt-10 sm:px-6">
      <Reveal>
        <div className="flex flex-wrap items-center justify-center gap-2.5 rounded-xl border border-border bg-card px-4 py-4">
          <span className="flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-wide text-muted-foreground">
            <ShieldCheck className="h-4 w-4 text-primary" /> Paiement 100% sécurisé
          </span>
          {MOYENS.map((m) => (
            <span key={m} className="rounded-full border border-border bg-secondary px-3 py-1 text-[12px] font-semibold text-secondary-foreground">
              {m}
            </span>
          ))}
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
