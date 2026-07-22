import { Link } from "@tanstack/react-router";
import { ShoppingCart, Phone, Search, User, Menu, Camera, Mic, Home, LayoutGrid, MessageCircle } from "lucide-react";
import { useState } from "react";
import { useCart } from "@/lib/cart";
import { SHOP } from "@/lib/products";
import wordmark from "@/assets/babishop-wordmark.png";

const NAV = [
  { label: "Accueil", to: "/" },
  { label: "Promos", to: "/promos" },
  { label: "Livraison", to: "/livraison" },
  { label: "Nouveautés", to: "/nouveautes" },
  { label: "Bientôt", to: "/bientot" },
  { label: "Mon compte", to: "/compte" },
  { label: "Contact", to: "/contact" },
] as const;

const MOBILE_TABS = [
  { label: "Accueil", to: "/" },
  { label: "Produits", to: "/", exact: true as const },
  { label: "Promos", to: "/promos" },
  { label: "Nouveautés", to: "/nouveautes" },
] as const;

export function SiteHeader() {
  const { count } = useCart();
  const [open, setOpen] = useState(false);

  return (
    <>
      <header className="w-full">
        {/* ============ MOBILE HEADER ============ */}
        <div className="md:hidden bg-background">
          {/* Brand row */}
          <div className="flex items-center justify-between px-4 pt-3 pb-2">
            <Link to="/" className="flex items-center">
              <img src={wordmark} alt="BabiShop" className="h-8 w-auto" />
            </Link>
            <a href={`tel:${SHOP.phoneRaw}`} className="inline-flex items-center gap-1 text-xs font-semibold text-primary">
              <Phone className="h-3.5 w-3.5" /> {SHOP.phone}
            </a>
          </div>

          {/* Tabs row */}
          <div className="flex items-center gap-5 overflow-x-auto px-4 pb-2 text-base font-bold no-scrollbar">
            {MOBILE_TABS.map((t, i) => (
              <Link
                key={t.label + i}
                to={t.to}
                className={`relative shrink-0 pb-1.5 ${i === 0 ? "text-foreground" : "text-muted-foreground"}`}
              >
                {t.label}
                {i === 0 && (
                  <span className="absolute -bottom-0 left-0 h-1 w-8 rounded-full bg-accent" />
                )}
              </Link>
            ))}
          </div>

          {/* Search bar */}
          <div className="px-3 pb-3">
            <form className="flex items-center gap-2 rounded-full border-2 border-accent bg-card pl-3 pr-1 py-1 shadow-sm">
              <Camera className="h-5 w-5 text-accent" />
              <input
                type="search"
                placeholder="Rechercher un produit..."
                className="flex-1 bg-transparent px-1 py-2 text-sm outline-none placeholder:text-muted-foreground"
              />
              <Mic className="h-5 w-5 text-muted-foreground" />
              <button
                type="submit"
                className="ml-1 flex h-9 w-12 items-center justify-center rounded-full bg-accent text-accent-foreground"
                aria-label="Rechercher"
              >
                <Search className="h-4.5 w-4.5" />
              </button>
            </form>
          </div>
        </div>

        {/* ============ DESKTOP HEADER ============ */}
        <div className="relative hidden overflow-hidden bg-primary text-primary-foreground md:block">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 opacity-30"
            style={{
              backgroundImage:
                "radial-gradient(circle at 20% 30%, oklch(0.72 0.15 65 / 0.35), transparent 40%), radial-gradient(circle at 80% 60%, oklch(0.72 0.15 65 / 0.25), transparent 45%)",
            }}
          />
          <div className="relative mx-auto flex max-w-6xl items-center justify-between px-4 py-2 text-xs">
            <span>Livraison partout à Abidjan · Paiement à la livraison</span>
            <div className="flex items-center gap-4">
              <Link to="/cart" className="inline-flex items-center gap-1 hover:text-accent">
                <ShoppingCart className="h-3.5 w-3.5" /> {count} article{count > 1 ? "s" : ""}
              </Link>
              <a href={`tel:${SHOP.phoneRaw}`} className="inline-flex items-center gap-1 hover:text-accent">
                <Phone className="h-3.5 w-3.5" /> {SHOP.phone}
              </a>
              <Link to="/compte" className="inline-flex items-center gap-1 hover:text-accent">
                <User className="h-3.5 w-3.5" /> Mon compte
              </Link>
            </div>
          </div>
          <div className="relative mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 pb-6 pt-4">
            <Link to="/" className="flex items-center">
              <img src={wordmark} alt="BabiShop" className="h-12 w-auto" />
            </Link>
            <form className="ml-auto flex w-full max-w-sm items-center rounded-md bg-white/95 pl-3">
              <Search className="h-4 w-4 text-muted-foreground" />
              <input
                type="search"
                placeholder="Rechercher un produit..."
                className="w-full bg-transparent px-2 py-2 text-sm text-foreground outline-none placeholder:text-muted-foreground"
              />
              <button type="button" className="rounded-r-md bg-accent px-3 py-2 text-accent-foreground">
                <Search className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>

        {/* Accent nav bar (desktop only) */}
        <nav className="hidden bg-accent text-accent-foreground md:block">
          <div className="mx-auto flex max-w-6xl items-center px-4">
            <ul className="flex gap-1">
              {NAV.map((item) => (
                <li key={item.label}>
                  <Link
                    to={item.to}
                    activeOptions={{ exact: true }}
                    activeProps={{ className: "bg-primary text-primary-foreground" }}
                    className="inline-block px-4 py-3 text-sm font-bold uppercase tracking-wide transition hover:bg-primary hover:text-primary-foreground"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
            <Link
              to="/cart"
              className="ml-auto inline-flex items-center gap-2 py-3 text-sm font-bold uppercase"
            >
              <ShoppingCart className="h-4 w-4" />
              Panier
              {count > 0 && (
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-xs text-primary-foreground">
                  {count}
                </span>
              )}
            </Link>
          </div>
        </nav>
      </header>

      {/* Mobile bottom nav */}
      <MobileBottomNav count={count} />
      {/* Mobile menu backdrop placeholder (unused) */}
      {open && <div onClick={() => setOpen(false)} />}
      <Menu className="hidden" />
    </>
  );
}

function MobileBottomNav({ count }: { count: number }) {
  const items = [
    { label: "Accueil", to: "/", icon: Home },
    { label: "Catégories", to: "/promos", icon: LayoutGrid },
    { label: "Contact", to: "/contact", icon: MessageCircle, badge: undefined as number | undefined },
    { label: "Panier", to: "/cart", icon: ShoppingCart, badge: count || undefined },
    { label: "Compte", to: "/compte", icon: User },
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
  return (
    <footer className="mt-16 bg-primary text-primary-foreground pb-20 md:pb-0">
      <div className="mx-auto grid max-w-6xl grid-cols-2 gap-8 px-4 py-10 text-sm sm:grid-cols-3 md:grid-cols-5">
        <div className="col-span-2 sm:col-span-1">
          <h4 className="mb-3 text-xs font-bold uppercase tracking-widest text-accent">Contact</h4>
          <p className="text-primary-foreground/80">Abidjan, Côte d'Ivoire</p>
          <a href={`tel:${SHOP.phoneRaw}`} className="mt-2 inline-flex items-center gap-2 hover:text-accent">
            <Phone className="h-4 w-4" /> {SHOP.phone}
          </a>
        </div>
        {[
          { title: "Catégories", items: ["Caméras", "Sonnettes", "Serrures", "Maison connectée"] },
          { title: "Offres", items: ["Promos", "Bientôt", "Nouveautés"] },
          { title: "Infos", items: ["Livraison", "Plan du site", "Conditions"] },
          { title: "Services", items: ["Livraison", "Nous contacter", "Aide"] },
        ].map((col) => (
          <div key={col.title}>
            <h4 className="mb-3 text-xs font-bold uppercase tracking-widest text-accent">{col.title}</h4>
            <ul className="space-y-2 text-primary-foreground/80">
              {col.items.map((i) => (
                <li key={i} className="hover:text-accent">{i}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-primary-foreground/10">
        <div className="mx-auto max-w-6xl px-4 py-4 text-center text-xs text-primary-foreground/70">
          © {new Date().getFullYear()} {SHOP.name}. Tous droits réservés.
        </div>
      </div>
    </footer>
  );
}
