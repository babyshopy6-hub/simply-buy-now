import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { adminListSettings, adminUpdateSetting } from "@/lib/admin.functions";
import { supabase } from "@/integrations/supabase/client";
import { useEffect, useMemo, useState, type ChangeEvent } from "react";
import { Upload, Loader2, Palette, ImageIcon, Phone, Share2, Truck, RotateCcw, Save, KeyRound, Wallet } from "lucide-react";
import { IntegrationsSettings } from "@/components/admin/IntegrationsSettings";

export const Route = createFileRoute("/_authenticated/admin/parametres")({
  component: SettingsAdmin,
});

const SIGNED_URL_TTL = 60 * 60 * 24 * 365 * 50;

type FieldType = "text" | "textarea" | "color" | "image" | "number" | "url";
type Field = { key: string; label: string; type: FieldType; placeholder?: string; help?: string };
type Section = { id: string; label: string; icon: any; fields: Field[] };

const SECTIONS: Section[] = [
  {
    id: "identity",
    label: "Identité",
    icon: ImageIcon,
    fields: [
      { key: "shop_name", label: "Nom de la boutique", type: "text", placeholder: "BabiShop" },
      { key: "shop_tagline", label: "Slogan", type: "text", placeholder: "Électronique livrée à Abidjan" },
      { key: "shop_description", label: "Description", type: "textarea", placeholder: "Décrivez votre boutique en quelques mots…" },
      { key: "shop_logo", label: "Logo principal", type: "image" },
      { key: "shop_logo_dark", label: "Logo (mode sombre)", type: "image" },
      { key: "shop_favicon", label: "Favicon", type: "image", help: "Idéalement 512×512 px, PNG." },
    ],
  },
  {
    id: "colors",
    label: "Couleurs",
    icon: Palette,
    fields: [
      { key: "color_primary", label: "Couleur principale", type: "color" },
      { key: "color_primary_foreground", label: "Texte sur principale", type: "color" },
      { key: "color_accent", label: "Couleur d'accent (boutons / prix)", type: "color" },
      { key: "color_background", label: "Fond du site", type: "color" },
      { key: "color_foreground", label: "Couleur du texte", type: "color" },
      { key: "color_card", label: "Couleur des cartes", type: "color" },
    ],
  },
  {
    id: "contact",
    label: "Contact",
    icon: Phone,
    fields: [
      { key: "shop_phone", label: "Téléphone (affiché)", type: "text", placeholder: "+225 07 57 70 59 86" },
      { key: "shop_phone_raw", label: "Téléphone (lien tel:)", type: "text", placeholder: "+2250757705986" },
      { key: "shop_whatsapp", label: "WhatsApp (numéro)", type: "text", placeholder: "+2250757705986" },
      { key: "shop_email", label: "E-mail", type: "text", placeholder: "contact@babishop.ci" },
      { key: "shop_address", label: "Adresse", type: "text", placeholder: "Abidjan, Côte d'Ivoire" },
    ],
  },
  {
    id: "socials",
    label: "Réseaux sociaux",
    icon: Share2,
    fields: [
      { key: "social_facebook", label: "Facebook", type: "url", placeholder: "https://facebook.com/…" },
      { key: "social_instagram", label: "Instagram", type: "url", placeholder: "https://instagram.com/…" },
      { key: "social_tiktok", label: "TikTok", type: "url", placeholder: "https://tiktok.com/@…" },
      { key: "social_x", label: "X (Twitter)", type: "url", placeholder: "https://x.com/…" },
      { key: "social_youtube", label: "YouTube", type: "url", placeholder: "https://youtube.com/@…" },
      { key: "social_linkedin", label: "LinkedIn", type: "url", placeholder: "https://linkedin.com/company/…" },
      { key: "social_maps", label: "Google Maps", type: "url", placeholder: "https://maps.google.com/…" },
    ],
  },
  {
    id: "shipping",
    label: "Livraison",
    icon: Truck,
    fields: [
      { key: "shipping_fee", label: "Frais de livraison (FCFA)", type: "number", placeholder: "2000" },
    ],
  },
  {
    id: "payment",
    label: "Paiement",
    icon: Wallet,
    fields: [
      { key: "pay_wave", label: "Wave — lien de paiement", type: "url", placeholder: "https://pay.wave.com/m/…", help: "Collez votre lien de paiement Wave. Le bouton « Payer avec Wave » de la page produit l'ouvrira. Laissez vide pour masquer le bouton." },
      { key: "pay_orange", label: "Orange Money — lien ou numéro", type: "text", placeholder: "https://… ou 07 00 00 00 00", help: "Un lien de paiement s'ouvre directement ; un numéro s'affiche pour que le client envoie l'argent. Vide = bouton masqué." },
      { key: "pay_mtn", label: "MTN MoMo — lien ou numéro", type: "text", placeholder: "https://… ou 05 00 00 00 00", help: "Un lien de paiement s'ouvre directement ; un numéro s'affiche pour que le client envoie l'argent. Vide = bouton masqué." },
      { key: "pay_card", label: "Carte bancaire — lien de paiement", type: "url", placeholder: "https://…", help: "Lien de paiement par carte (Visa / Mastercard). Vide = bouton masqué." },
    ],
  },
  {
    id: "integrations",
    label: "Intégrations",
    icon: KeyRound,
    fields: [],
  },
];

const DEFAULTS: Record<string, string> = {
  color_primary: "#123F3B",
  color_primary_foreground: "#FFFFFF",
  color_accent: "#B88933",
  color_background: "#F8F5F0",
  color_foreground: "#2D2D2D",
  color_card: "#FFFFFF",
};

function unwrap(v: unknown): string {
  if (v == null) return "";
  if (typeof v === "string") {
    if (v.startsWith('"') && v.endsWith('"')) {
      try { return JSON.parse(v); } catch { return v; }
    }
    return v;
  }
  return JSON.stringify(v);
}

async function uploadBrandingFile(file: File): Promise<string> {
  const safe = file.name.toLowerCase().replace(/[^a-z0-9.\-_]+/g, "-");
  const path = `${Date.now()}-${crypto.randomUUID().slice(0, 6)}-${safe}`;
  const { error } = await supabase.storage.from("branding").upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw new Error(error.message);
  // On ne stocke qu'un chemin : le lien signé est généré à la demande par
  // /api/public/asset, pour ne pas exposer de jeton dans les réglages publics.
  return `/api/public/asset?path=${encodeURIComponent(path)}`;


}

function SettingsAdmin() {
  const listFn = useServerFn(adminListSettings);
  const updateFn = useServerFn(adminUpdateSetting);
  const qc = useQueryClient();
  const { data: rows = [], isLoading } = useQuery({ queryKey: ["admin", "settings"], queryFn: () => listFn() });

  const [tab, setTab] = useState<string>(SECTIONS[0].id);
  const [values, setValues] = useState<Record<string, string>>({});
  const [dirty, setDirty] = useState<Set<string>>(new Set());
  const [uploading, setUploading] = useState<string | null>(null);
  const [savedFlash, setSavedFlash] = useState(false);

  // Hydrate values from DB rows
  const dbValues = useMemo(() => {
    const map: Record<string, string> = {};
    for (const r of rows as { key: string; value: unknown }[]) map[r.key] = unwrap(r.value);
    return map;
  }, [rows]);

  useEffect(() => {
    setValues((prev) => ({ ...dbValues, ...prev }));
  }, [dbValues]);

  const update = useMutation({
    mutationFn: (v: { key: string; value: string }) => updateFn({ data: v }),
  });

  function setValue(key: string, value: string) {
    setValues((v) => ({ ...v, [key]: value }));
    setDirty((d) => new Set(d).add(key));
  }

  async function saveAll() {
    const keys = Array.from(dirty);
    if (keys.length === 0) return;
    for (const k of keys) {
      await update.mutateAsync({ key: k, value: values[k] ?? "" });
    }
    setDirty(new Set());
    qc.invalidateQueries({ queryKey: ["admin", "settings"] });
    qc.invalidateQueries({ queryKey: ["site", "settings"] });
    setSavedFlash(true);
    setTimeout(() => setSavedFlash(false), 2000);
  }

  function resetSection(section: Section) {
    for (const f of section.fields) {
      const def = DEFAULTS[f.key] ?? "";
      setValue(f.key, def);
    }
  }

  async function onFile(key: string, e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploading(key);
    try {
      const url = await uploadBrandingFile(file);
      setValue(key, url);
    } catch (err) {
      alert((err as Error).message);
    } finally {
      setUploading(null);
    }
  }

  const currentSection = SECTIONS.find((s) => s.id === tab)!;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Paramètres du site</h1>
          <p className="text-sm text-muted-foreground">
            Personnalisez l'identité, les couleurs et les infos de contact — tout est appliqué en direct sur la boutique.
          </p>
        </div>
        {tab !== "integrations" && (
        <div className="flex items-center gap-2">
          {savedFlash && <span className="text-xs font-semibold text-primary">Enregistré ✓</span>}
          <button
            onClick={() => resetSection(currentSection)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-2 text-sm font-semibold text-foreground hover:bg-muted"
          >
            <RotateCcw className="h-4 w-4" /> Réinitialiser la section
          </button>
          <button
            onClick={saveAll}
            disabled={dirty.size === 0 || update.isPending}
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-40"
          >
            {update.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Enregistrer{dirty.size > 0 ? ` (${dirty.size})` : ""}
          </button>
        </div>
        )}
      </header>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-[220px_1fr]">
        {/* Nav */}
        <nav className="flex flex-row gap-1 overflow-x-auto rounded-xl border border-border bg-card p-2 md:flex-col md:overflow-visible">
          {SECTIONS.map((s) => {
            const active = s.id === tab;
            const Icon = s.icon;
            return (
              <button
                key={s.id}
                onClick={() => setTab(s.id)}
                className={`inline-flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-left transition ${
                  active ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-muted"
                }`}
              >
                <Icon className="h-4 w-4" />
                {s.label}
              </button>
            );
          })}
        </nav>

        {/* Fields */}
        <div className="space-y-3">
          {tab === "integrations" && <IntegrationsSettings />}
          {tab !== "integrations" && isLoading && <p className="text-muted-foreground">Chargement…</p>}
          {currentSection.fields.map((f) => {
            const val = values[f.key] ?? "";
            return (
              <div key={f.key} className="rounded-xl border border-border bg-card p-4">
                <label className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                  {f.label}
                </label>

                {f.type === "textarea" && (
                  <textarea
                    rows={3}
                    value={val}
                    placeholder={f.placeholder}
                    onChange={(e) => setValue(f.key, e.target.value)}
                    className="mt-1 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-accent"
                  />
                )}

                {(f.type === "text" || f.type === "url" || f.type === "number") && (
                  <input
                    type={f.type === "number" ? "number" : "text"}
                    value={val}
                    placeholder={f.placeholder}
                    onChange={(e) => setValue(f.key, e.target.value)}
                    className="mt-1 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-accent"
                  />
                )}

                {f.type === "color" && (
                  <div className="mt-1 flex items-center gap-2">
                    <input
                      type="color"
                      value={/^#[0-9a-fA-F]{6}$/.test(val) ? val : (DEFAULTS[f.key] || "#000000")}
                      onChange={(e) => setValue(f.key, e.target.value)}
                      className="h-10 w-14 cursor-pointer rounded border border-input bg-background"
                    />
                    <input
                      type="text"
                      value={val}
                      placeholder={DEFAULTS[f.key]}
                      onChange={(e) => setValue(f.key, e.target.value)}
                      className="flex-1 rounded-lg border border-input bg-background px-3 py-2 font-mono text-sm outline-none focus:border-accent"
                    />
                  </div>
                )}

                {f.type === "image" && (
                  <div className="mt-2 flex items-center gap-3">
                    <div className="flex h-16 w-16 items-center justify-center rounded-lg border border-dashed border-border bg-background">
                      {val ? (
                        <img src={val} alt={f.label} className="max-h-full max-w-full object-contain" />
                      ) : (
                        <ImageIcon className="h-6 w-6 text-muted-foreground" />
                      )}
                    </div>
                    <div className="flex-1 space-y-2">
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-2 text-sm font-semibold text-foreground hover:bg-muted">
                        {uploading === f.key ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Upload className="h-4 w-4" />
                        )}
                        {val ? "Remplacer" : "Importer"}
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => onFile(f.key, e)}
                          disabled={uploading === f.key}
                        />
                      </label>
                      {val && (
                        <button
                          type="button"
                          onClick={() => setValue(f.key, "")}
                          className="ml-2 text-xs font-semibold text-destructive hover:underline"
                        >
                          Retirer
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {f.help && <p className="mt-1 text-xs text-muted-foreground">{f.help}</p>}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
