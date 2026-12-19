import { createContext, useContext, useEffect, useMemo, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getSiteSettings } from "@/lib/shop.functions";
import { SHOP } from "@/lib/products";

export type SiteSettings = {
  // Identity
  shop_name: string;
  shop_tagline: string;
  shop_description: string;
  shop_logo: string;
  shop_logo_dark: string;
  shop_favicon: string;

  // Contact
  shop_phone: string;
  shop_phone_raw: string;
  shop_whatsapp: string;
  shop_email: string;
  shop_address: string;

  // Socials
  social_facebook: string;
  social_instagram: string;
  social_tiktok: string;
  social_x: string;
  social_youtube: string;
  social_linkedin: string;
  social_maps: string;

  // Theme colors (hex or css color)
  color_primary: string;
  color_primary_foreground: string;
  color_accent: string;
  color_background: string;
  color_foreground: string;
  color_card: string;

  // Shipping
  shipping_fee: string;

  // Paiement en ligne : seulement le TYPE (« link », « number » ou vide).
  // La valeur reste côté serveur (voir src/lib/payment.server.ts et /api/public/pay).
  pay_wave: string;
  pay_orange: string;
  pay_mtn: string;
  pay_card: string;
  /** « 1 » quand le paiement avec preuve est actif (migration appliquée). */
  payments_ready: string;
};

// Empty defaults on purpose: the admin fills these in Paramètres before launch.
// Do NOT hardcode a shop name/phone/email here — they would leak into production.
const DEFAULTS: SiteSettings = {
  shop_name: "",
  shop_tagline: "",
  shop_description: "",
  shop_logo: "",
  shop_logo_dark: "",
  shop_favicon: "",

  shop_phone: "",
  shop_phone_raw: "",
  shop_whatsapp: "",
  shop_email: "",
  shop_address: "",

  social_facebook: "",
  social_instagram: "",
  social_tiktok: "",
  social_x: "",
  social_youtube: "",
  social_linkedin: "",
  social_maps: "",

  color_primary: "#1E3A34",
  color_primary_foreground: "#FFFFFF",
  color_accent: "#C99A2E",
  color_background: "#FFFFFF",
  color_foreground: "#1A1A1A",
  color_card: "#FFFFFF",

  shipping_fee: String(SHOP.shippingFee),

  pay_wave: "",
  pay_orange: "",
  pay_mtn: "",
  pay_card: "",
  payments_ready: "",
};

const SettingsContext = createContext<SiteSettings>(DEFAULTS);

function merge(raw: Record<string, string>): SiteSettings {
  const out = { ...DEFAULTS } as Record<string, string>;
  for (const [k, v] of Object.entries(raw ?? {})) {
    if (v == null) continue;
    // Values may be stored as JSON-stringified strings
    let val = v;
    if (val.startsWith('"') && val.endsWith('"')) {
      try { val = JSON.parse(val); } catch { /* ignore */ }
    }
    out[k] = val;
  }
  return out as SiteSettings;
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const fn = useServerFn(getSiteSettings);
  const { data } = useQuery({
    queryKey: ["site", "settings"],
    queryFn: () => fn(),
    staleTime: 60_000,
  });

  const settings = useMemo(() => merge(data ?? {}), [data]);

  // Apply theme colors + document metadata on the client
  useEffect(() => {
    if (typeof document === "undefined") return;
    const root = document.documentElement;
    root.style.setProperty("--primary", settings.color_primary);
    root.style.setProperty("--primary-foreground", settings.color_primary_foreground);
    root.style.setProperty("--accent", settings.color_accent);
    root.style.setProperty("--accent-foreground", "#FFFFFF");
    root.style.setProperty("--ring", settings.color_accent);
    root.style.setProperty("--background", settings.color_background);
    root.style.setProperty("--foreground", settings.color_foreground);
    root.style.setProperty("--card", settings.color_card);
    root.style.setProperty("--card-foreground", settings.color_foreground);

    // Ne pas écraser le <title> défini par chaque page (SEO / partages sociaux).

    if (settings.shop_favicon) {
      let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
      if (!link) {
        link = document.createElement("link");
        link.rel = "icon";
        document.head.appendChild(link);
      }
      link.href = settings.shop_favicon;
    }
  }, [settings]);

  return <SettingsContext.Provider value={settings}>{children}</SettingsContext.Provider>;
}

export function useSiteSettings() {
  return useContext(SettingsContext);
}
