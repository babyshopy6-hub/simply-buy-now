import { SHOP } from "@/lib/products";
import { Link } from "@tanstack/react-router";
import { ShoppingCart, Phone, Search, User, Home, LayoutGrid, MessageCircle, Tag, Sparkles, Truck } from "lucide-react";
import { useCart } from "@/lib/cart";
import { useSiteSettings } from "@/lib/settings-context";
import wordmark from "@/assets/babishop-wordmark.png";
import { MarqueeStrip, WhatsAppFloat } from "@/components/MarketingSections";
import { PendingPaymentBanner } from "@/components/PendingPaymentBanner";

const TABS = [
  { label: "Accueil", to: "/" as const },
  { label: "Boutique", to: "/" as const },
  { label: "Promos", to: "/promos" as const },
  { label: "Nouveautés", to: "/nouveautes" as const },
  { label: "Contact", to: "/contact" as const },
];

export function SiteHeader() {
  const { count } = useCart();
  const s = useSiteSettings();

  return (
    <>
      <PendingPaymentBanner />
      <MarqueeStrip />
      <header className="site-header sticky top-0 z-40 w-full border-b border-border bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/85">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-3 px-4 sm:px-6">
          <Link to="/" aria-label="Accueil BabiShop" className="shrink-0">
            {s.shop_logo ? (
              <img src={s.shop_logo} alt={s.shop_name || "BabiShop"} className="h-8 w-auto md:h-9" />
            ) : (
              <img src={s.shop_logo_dark || wordmark} alt={s.shop_name || "BabiShop"} className="h-8 w-auto md:h-9" />
            )}
          </Link>

          <nav aria-label="Navigation principale" className="hidden items-center gap-1 lg:flex">
            {TABS.map((t, i) => (
              <Link
                key={t.label + i}
                to={t.to}
                activeOptions={{ exact: t.to === "/" && i === 0 }}
                className="rounded-md px-3 py-2 text-sm font-semibold text-foreground/80 transition hover:bg-secondary hover:text-primary"
                activeProps={{ className: "rounded-md px-3 py-2 text-sm font-bold text-primary" }}
              >
                {t.label}
              </Link>
            ))}
          </nav>

          <form
            role="search"
            className="mx-auto hidden w-full max-w-xs items-center gap-2 rounded-full border border-border bg-secondary/60 px-3 md:flex lg:max-w-sm"
            onSubmit={(e) => e.preventDefault()}
          >
            <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
            <input
              type="search"
              placeholder="Rechercher un produit..."
              aria-label="Rechercher un produit"
              className="min-w-0 flex-1 bg-transparent px-1 py-2 text-sm outline-none placeholder:text-muted-foreground"
            />
          </form>

          <div className="ml-auto flex shrink-0 items-center gap-2 md:ml-0">
            <Link
              to="/compte"
              className="hidden items-center gap-1.5 rounded-md px-2.5 py-2 text-sm font-semibold text-foreground/80 transition hover:text-primary sm:inline-flex"
            >
              <User className="h-4 w-4" /> Mon compte
            </Link>
            <Link
              to="/cart"
              aria-label="Panier"
              data-cart-target
              className="relative inline-flex items-center gap-2 rounded-full bg-primary px-3.5 py-2 text-sm font-bold text-primary-foreground transition hover:brightness-110 md:px-4"
            >
              <ShoppingCart className="h-4 w-4" />
              <span className="hidden sm:inline">Panier</span>
              {count > 0 && (
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1.5 text-[11px] font-extrabold text-accent-foreground">
                  {count}
                </span>
              )}
            </Link>
          </div>
        </div>
      </header>

      {/* Mobile bottom nav */}
      <MobileBottomNav count={count} />
      <WhatsAppFloat />
    </>
  );
}

function MobileBottomNav({ count }: { count: number }) {
  const items = [
    { label: "Accueil", to: "/" as const, icon: Home, badge: undefined as number | undefined },
    { label: "Catalogue", to: "/" as const, icon: LayoutGrid, badge: undefined },
    { label: "Contact", to: "/contact" as const, icon: MessageCircle, badge: undefined },
    { label: "Panier", to: "/cart" as const, icon: ShoppingCart, badge: count || undefined },
    { label: "Compte", to: "/compte" as const, icon: User, badge: undefined },
  ];
  return (
    <nav
      aria-label="Navigation mobile"
      className="mobile-bottom-nav fixed bottom-0 left-0 right-0 z-40 border-t border-border bg-card md:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <ul className="grid grid-cols-5">
        {items.map((it) => (
          <li key={it.label}>
            <Link
              to={it.to}
              activeOptions={{ exact: true }}
              activeProps={{ className: "text-accent" }}
              className="flex flex-col items-center justify-center gap-1 py-2 text-[11px] font-medium text-muted-foreground"
            >
              <span className="relative" data-cart-target={it.to === "/cart" ? "" : undefined}>
                <it.icon className="h-5 w-5" />
                {it.badge ? (
                  <span className="absolute -right-2 -top-1.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-destructive-foreground">
                    {it.badge}
                  </span>
                ) : null}
              </span>
              {it.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function SiteFooter() {
  const s = useSiteSettings();
  const socials: [string, string][] = [
    ["Facebook", s.social_facebook],
    ["Instagram", s.social_instagram],
    ["TikTok", s.social_tiktok],
    ["YouTube", s.social_youtube],
    ["X", s.social_x],
    ["LinkedIn", s.social_linkedin],
  ].filter(([, u]) => !!u) as [string, string][];
  return (
    <footer className="mt-16 bg-[#142B26] pb-20 text-white/85 md:pb-0">
      <div className="mx-auto grid max-w-6xl grid-cols-2 gap-8 px-4 py-12 text-sm sm:px-6 md:grid-cols-4">
        <div className="col-span-2 md:col-span-1">
          <p className="text-lg font-extrabold text-white">
            Babi<span className="text-accent">Shop</span>
          </p>
          <p className="mt-3 max-w-xs text-[13px] leading-relaxed text-white/65">
            Sacs &amp; parfums authentiques à Abidjan. Livraison rapide, paiement à la livraison — essayez devant le livreur.
          </p>
        </div>
        <div>
          <h4 className="mb-3 text-xs font-bold uppercase tracking-widest text-white">Boutique</h4>
          <ul className="space-y-2 text-white/65">
            <li><a href="/#produits" className="transition hover:text-accent">Sacs à main</a></li>
            <li><a href="/#produits" className="transition hover:text-accent">Sacs bandoulières</a></li>
            <li><a href="/#produits" className="transition hover:text-accent">Parfums Femme</a></li>
            <li><Link to="/promos" className="transition hover:text-accent">Promos</Link></li>
          </ul>
        </div>
        <div>
          <h4 className="mb-3 text-xs font-bold uppercase tracking-widest text-white">Services</h4>
          <ul className="space-y-2 text-white/65">
            <li><Link to="/livraison" className="transition hover:text-accent">Livraison</Link></li>
            <li><Link to="/compte" className="transition hover:text-accent">Suivi de commande</Link></li>
            <li><Link to="/contact" className="transition hover:text-accent">Garantie &amp; SAV</Link></li>
            <li><Link to="/contact" className="transition hover:text-accent">Retours</Link></li>
          </ul>
        </div>
        <div>
          <h4 className="mb-3 text-xs font-bold uppercase tracking-widest text-white">Contact</h4>
          <ul className="space-y-2 text-white/65">
            <li className="flex items-center gap-2">
              <Phone className="h-3.5 w-3.5 shrink-0 text-accent" />
              <a href={`tel:${s.shop_phone_raw || SHOP.phoneRaw}`} className="hover:text-accent">{s.shop_phone}</a>
            </li>
            <li className="flex items-center gap-2"><Truck className="h-3.5 w-3.5 shrink-0 text-accent" /> {s.shop_address || "Abidjan, Côte d'Ivoire"}</li>
            <li className="flex items-center gap-2"><MessageCircle className="h-3.5 w-3.5 shrink-0 text-accent" /> SAV WhatsApp 7j/7</li>
          </ul>
          {socials.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs">
              {socials.map(([label, url]) => (
                <a key={label} href={url} target="_blank" rel="noreferrer" className="text-white/55 hover:text-accent">
                  {label}
                </a>
              ))}
            </div>
          )}
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-4 text-xs text-white/55 sm:flex-row sm:px-6">
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center sm:justify-start">
            <span>© {new Date().getFullYear()} {s.shop_name || "BabiShop"} — Tous droits réservés</span>
            <Link to="/conditions" className="font-semibold text-white/75 transition hover:text-accent">Conditions d'utilisation</Link>
            <Link to="/privacy" className="font-semibold text-white/75 transition hover:text-accent">Politique de confidentialité</Link>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {["Orange Money", "MTN MoMo", "Wave", "COD"].map((m) => (
              <span key={m} className="rounded-md bg-white/10 px-2.5 py-1 font-semibold text-white/80">{m}</span>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
