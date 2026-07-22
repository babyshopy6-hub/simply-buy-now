import { Link } from "@tanstack/react-router";
import { ShoppingCart, Phone } from "lucide-react";
import { useCart } from "@/lib/cart";
import { SHOP } from "@/lib/products";
import wordmark from "@/assets/babishop-wordmark.png";

export function SiteHeader() {
  const { count } = useCart();
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <Link to="/" className="flex items-center gap-2">
          <img src={wordmark} alt="BabiShop" className="h-8 w-auto" />
        </Link>
        <div className="flex items-center gap-4">
          <a
            href={`tel:${SHOP.phoneRaw}`}
            className="hidden items-center gap-2 text-sm font-medium text-primary hover:text-accent sm:inline-flex"
          >
            <Phone className="h-4 w-4" />
            {SHOP.phone}
          </a>
          <Link
            to="/cart"
            className="relative inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
          >
            <ShoppingCart className="h-4 w-4" />
            Panier
            {count > 0 && (
              <span className="ml-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1.5 text-xs font-bold text-accent-foreground">
                {count}
              </span>
            )}
          </Link>
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-border bg-primary text-primary-foreground">
      <div className="mx-auto max-w-6xl px-4 py-8 text-sm">
        <div className="flex flex-col items-center gap-2 sm:flex-row sm:justify-between">
          <p className="font-semibold">© {new Date().getFullYear()} {SHOP.name}</p>
          <a href={`tel:${SHOP.phoneRaw}`} className="inline-flex items-center gap-2 hover:text-accent">
            <Phone className="h-4 w-4" /> {SHOP.phone}
          </a>
        </div>
      </div>
    </footer>
  );
}
