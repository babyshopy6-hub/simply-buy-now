import { Link } from "@tanstack/react-router";
import { ShoppingCart, Phone, Search, User, Camera, Mic, Home, LayoutGrid, MessageCircle } from "lucide-react";
import { useCart } from "@/lib/cart";
import { useSiteSettings } from "@/lib/settings-context";
import wordmark from "@/assets/babishop-wordmark.png";

const TABS = [
  { label: "Accueil", to: "/" as const },
  { label: "Produits", to: "/" as const },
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
      <header className="w-full border-b border-border bg-background">
        <div className="mx-auto w-full max-w-6xl">
          {/* Brand row */}
          <div className="flex items-center justify-between px-4 pt-3 pb-2 md:pt-5">
            <Link to="/" className="flex items-center gap-2">
              {s.shop_logo ? (
                <img src={s.shop_logo} alt={s.shop_name} className="h-8 w-auto md:h-11" />
              ) : (
                <img src={wordmark} alt={s.shop_name} className="h-8 w-auto md:h-11" />
              )}
            </Link>
            <div className="flex items-center gap-4">
              <a
                href={`tel:${s.shop_phone_raw}`}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary md:text-sm"
              >
                <Phone className="h-3.5 w-3.5 md:h-4 md:w-4" /> {s.shop_phone}
              </a>
              <Link
                to="/cart"
                className="hidden md:inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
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

          {/* Tabs row */}
          <div className="flex items-center gap-5 overflow-x-auto px-4 pb-2 text-base font-bold no-scrollbar md:gap-8 md:pb-3 md:text-lg">
            {TABS.map((t, i) => (
              <Link
                key={t.label + i}
                to={t.to}
                activeOptions={{ exact: true }}
                activeProps={{ className: "text-foreground" }}
                inactiveProps={{ className: "text-muted-foreground" }}
                className="relative shrink-0 pb-1.5"
              >
                {({ isActive }) => (
                  <>
                    {t.label}
                    {isActive && (
                      <span className="absolute -bottom-0 left-0 h-1 w-8 rounded-full bg-accent" />
                    )}
                  </>
                )}
              </Link>
            ))}
          </div>

          {/* Search bar */}
          <div className="px-3 pb-3 md:pb-5">
            <form className="flex items-center gap-2 rounded-full border-2 border-accent bg-card pl-3 pr-1 py-1 shadow-sm">
              <Camera className="h-5 w-5 text-accent" />
              <input
                type="search"
                placeholder="Rechercher un produit..."
                className="flex-1 bg-transparent px-1 py-2 text-sm outline-none placeholder:text-muted-foreground md:text-base md:py-2.5"
              />
              <Mic className="h-5 w-5 text-muted-foreground" />
              <button
                type="submit"
                className="ml-1 flex h-9 w-12 items-center justify-center rounded-full bg-accent text-accent-foreground md:h-10 md:w-14"
                aria-label="Rechercher"
              >
                <Search className="h-4.5 w-4.5" />
              </button>
            </form>
          </div>
        </div>
      </header>

      {/* Mobile bottom nav */}
      <MobileBottomNav count={count} />
    </>
  );
}

function MobileBottomNav({ count }: { count: number }) {
  const items = [
    { label: "Accueil", to: "/" as const, icon: Home },
    { label: "Catégories", to: "/promos" as const, icon: LayoutGrid },
    { label: "Contact", to: "/contact" as const, icon: MessageCircle, badge: undefined as number | undefined },
    { label: "Panier", to: "/cart" as const, icon: ShoppingCart, badge: count || undefined },
    { label: "Compte", to: "/compte" as const, icon: User },
  ];
  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-40 border-t border-border bg-card md:hidden"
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
    <footer className="mt-16 bg-primary text-primary-foreground pb-20 md:pb-0">
      <div className="mx-auto grid max-w-6xl grid-cols-2 gap-8 px-4 py-10 text-sm sm:grid-cols-3 md:grid-cols-5">
        <div className="col-span-2 sm:col-span-1">
          <h4 className="mb-3 text-xs font-bold uppercase tracking-widest text-accent">Contact</h4>
          <p className="text-primary-foreground/80">{s.shop_address}</p>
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
            { label: "Caméras", to: "/" as const },
            { label: "Sonnettes", to: "/" as const },
            { label: "Serrures", to: "/" as const },
            { label: "Maison connectée", to: "/" as const },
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
            <ul className="space-y-2 text-primary-foreground/80">
              {col.items.map((i) => (
                <li key={i.label}>
                  <Link to={i.to} className="hover:text-accent">{i.label}</Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-primary-foreground/10">
        <div className="mx-auto max-w-6xl px-4 py-4 text-center text-xs text-primary-foreground/70">
          © {new Date().getFullYear()} {s.shop_name}. Tous droits réservés.
        </div>
      </div>
    </footer>
  );
}
