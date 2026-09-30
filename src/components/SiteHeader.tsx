import { Link } from "@tanstack/react-router";
import { ShoppingCart, Phone, Search, User, Home, LayoutGrid, MessageCircle, Tag, Sparkles, Truck, LogIn } from "lucide-react";
import { useCart } from "@/lib/cart";
import { useSiteSettings } from "@/lib/settings-context";
import wordmark from "@/assets/babishop-wordmark.png";
import { MarqueeStrip, WhatsAppFloat } from "@/components/MarketingSections";

const TABS = [
  { label: "Accueil", to: "/" as const },
  { label: "Boutique", to: "/" as const },
  { label: "Promos", to: "/promos" as const },
  { label: "Nouveautés", to: "/nouveautes" as const },
  { label: "Livraison", to: "/livraison" as const },
  { label: "Bientôt", to: "/bientot" as const },
  { label: "Contact", to: "/contact" as const },
  { label: "Mon compte", to: "/compte" as const },
];

export function SiteHeader() {
  const { count } = useCart();
  const s = useSiteSettings();

  return (
    <>
      <MarqueeStrip />
      <header className="site-header w-full border-b border-border bg-panel md:ml-[72px] md:w-[calc(100%-72px)]">
        <aside className="fixed inset-y-0 left-0 z-50 hidden w-[72px] flex-col items-center border-r border-border bg-background py-3 md:flex">
          <Link to="/" aria-label="Accueil BabiShop" className="mb-5 flex h-11 w-11 items-center justify-center rounded-lg bg-primary text-lg font-black text-primary-foreground shadow-[0_0_24px_color-mix(in_oklab,var(--primary)_30%,transparent)]">B</Link>
          {[
            { label: "Accueil", to: "/" as const, icon: Home },
            { label: "Promos", to: "/promos" as const, icon: Tag },
            { label: "Nouveautés", to: "/nouveautes" as const, icon: Sparkles },
            { label: "Livraison", to: "/livraison" as const, icon: Truck },
            { label: "Contact", to: "/contact" as const, icon: MessageCircle },
          ].map((item) => (
            <Link key={item.label} to={item.to} aria-label={item.label} title={item.label} activeProps={{ className: "bg-primary/15 text-primary" }} className="mb-1 flex h-11 w-11 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-secondary hover:text-foreground">
              <item.icon className="h-5 w-5" />
            </Link>
          ))}
          <Link to="/compte" aria-label="Mon compte" title="Mon compte" className="mt-auto flex h-10 w-10 items-center justify-center rounded-full border border-border bg-panel-strong text-muted-foreground hover:text-primary"><User className="h-5 w-5" /></Link>
        </aside>
        <div className="mx-auto w-full max-w-7xl">
          <div className="flex items-center justify-between gap-4 px-4 py-3 md:px-6">
            <Link to="/" className="flex items-center gap-2">
              {s.shop_logo ? (
                <img src={s.shop_logo} alt={s.shop_name} className="h-8 w-auto md:h-9" />
              ) : (
                <img src={s.shop_logo_dark || wordmark} alt={s.shop_name} className="h-8 w-auto md:h-9" />
              )}
            </Link>
             <div className="flex items-center gap-2 md:gap-3">
              <a
                href={`tel:${s.shop_phone_raw}`}
                className="hidden items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-primary sm:inline-flex md:text-sm"
              >
                <Phone className="h-3.5 w-3.5 md:h-4 md:w-4" /> {s.shop_phone}
              </a>
              <Link
                to="/cart"
                className="inline-flex items-center gap-2 rounded-lg bg-primary px-3 py-2 text-sm font-bold text-primary-foreground hover:brightness-110 md:px-4"
              >
                <ShoppingCart className="h-4 w-4" />
                Panier
                {count > 0 && (
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1.5 text-xs text-accent-foreground">
                    {count}
                  </span>
                )}
              </Link>
            </div>
          </div>

           <div className="flex items-center gap-5 overflow-x-auto border-t border-border px-4 py-2 text-sm font-semibold no-scrollbar md:px-6">
            {TABS.map((t, i) => (
              <Link
                key={t.label + i}
                to={t.to}
                activeOptions={{ exact: true }}
                activeProps={{ className: "text-foreground" }}
                inactiveProps={{ className: "text-muted-foreground" }}
                className="relative shrink-0 py-1.5"
              >
                {({ isActive }) => (
                  <>
                    {t.label}
                    {isActive && (
                      <span className="absolute bottom-0 left-0 h-0.5 w-full bg-accent" />
                    )}
                  </>
                )}
              </Link>
            ))}
          </div>

           <div className="border-t border-border px-4 py-3 md:px-6">
             <form className="mx-auto flex max-w-4xl items-center gap-2 rounded-lg border border-border bg-background px-3 focus-within:border-primary">
               <Search className="h-4 w-4 text-primary" />
              <input
                type="search"
                placeholder="Rechercher un produit..."
                 className="min-w-0 flex-1 bg-transparent px-1 py-2.5 text-sm outline-none placeholder:text-muted-foreground"
              />
              <button
                type="submit"
                 className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground"
                aria-label="Rechercher"
              >
                 <Search className="h-4 w-4" />
              </button>
            </form>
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
    { label: "Accueil", to: "/" as const, icon: Home },
    { label: "Catalogue", to: "/" as const, icon: LayoutGrid },
    { label: "Contact", to: "/contact" as const, icon: MessageCircle, badge: undefined as number | undefined },
    { label: "Panier", to: "/cart" as const, icon: ShoppingCart, badge: count || undefined },
    { label: "Compte", to: "/compte" as const, icon: User },
  ];
  return (
    <nav
       className="mobile-bottom-nav fixed bottom-0 left-0 right-0 z-40 border-t border-border bg-panel md:hidden"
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
              <span className="relative">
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
    <footer className="mt-16 border-t border-border bg-panel text-foreground pb-20 md:pb-0">
      <div className="mx-auto grid max-w-6xl grid-cols-2 gap-8 px-4 py-10 text-sm sm:grid-cols-3 md:grid-cols-5">
        <div className="col-span-2 sm:col-span-1">
          <h4 className="mb-3 text-xs font-bold uppercase tracking-widest text-accent">Contact</h4>
           <p className="text-muted-foreground">{s.shop_address}</p>
          <a href={`tel:${s.shop_phone_raw}`} className="mt-2 inline-flex items-center gap-2 hover:text-accent">
            <Phone className="h-4 w-4" /> {s.shop_phone}
          </a>
          {socials.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs">
              {socials.map(([label, url]) => (
                <a key={label} href={url} target="_blank" rel="noreferrer" className="hover:text-accent">
                  {label}
                </a>
              ))}
            </div>
          )}
        </div>
        {[
          { title: "Catégories", items: [
            { label: "Sacs à main", to: "/" as const },
            { label: "Sacs bandoulières", to: "/" as const },
            { label: "Parfums Femme", to: "/" as const },
            { label: "Parfums Homme", to: "/" as const },
          ]},
          { title: "Offres", items: [
            { label: "Promos", to: "/promos" as const },
            { label: "Bientôt", to: "/bientot" as const },
            { label: "Nouveautés", to: "/nouveautes" as const },
          ]},
          { title: "Infos", items: [
            { label: "Livraison", to: "/livraison" as const },
            { label: "Mon compte", to: "/compte" as const },
            { label: "Contact", to: "/contact" as const },
          ]},
          { title: "Services", items: [
            { label: "Livraison", to: "/livraison" as const },
            { label: "Nous contacter", to: "/contact" as const },
            { label: "Aide", to: "/contact" as const },
          ]},
        ].map((col) => (
          <div key={col.title}>
            <h4 className="mb-3 text-xs font-bold uppercase tracking-widest text-accent">{col.title}</h4>
             <ul className="space-y-2 text-muted-foreground">
              {col.items.map((i) => (
                <li key={i.label}>
                  <Link to={i.to} className="hover:text-accent">{i.label}</Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
       <div className="border-t border-border">
         <div className="mx-auto max-w-6xl px-4 py-4 text-center text-xs text-muted-foreground">
          © {new Date().getFullYear()} {s.shop_name}. Tous droits réservés.
        </div>
      </div>
    </footer>
  );
}
