import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { adminGetHeroSettings, adminUpsertHeroSettings, type HeroSettings } from "@/lib/hero.functions";
import { supabase } from "@/integrations/supabase/client";
import { useEffect, useState, type ChangeEvent } from "react";
import { Upload, Loader2, Save, Eye, ShieldCheck, ArrowRight, Phone } from "lucide-react";

export const Route = createFileRoute("/_authenticated/admin/hero")({
  component: HeroAdmin,
});

const SIGNED_URL_TTL = 60 * 60 * 24 * 365 * 50;

type FormState = {
  id?: string;
  badge_text: string;
  title_part1: string;
  title_highlight: string;
  description: string;
  background_image_url: string;
  primary_button_text: string;
  primary_button_link: string;
  secondary_button_text: string;
  secondary_button_link: string;
  primary_color: string;
  background_overlay_color: string;
  slides: string[];
};

const DEFAULTS: FormState = {
  badge_text: "PAIEMENT À LA LIVRAISON",
  title_part1: "Protégez votre maison avec les meilleures",
  title_highlight: "solutions connectées",
  description:
    "Découvrez nos caméras de surveillance, sonnettes connectées, serrures intelligentes et accessoires de sécurité. Livraison rapide partout en Côte d'Ivoire.",
  background_image_url: "",
  primary_button_text: "DÉCOUVRIR LE CATALOGUE",
  primary_button_link: "#produits",
  secondary_button_text: "NOUS CONTACTER",
  secondary_button_link: "/contact",
  primary_color: "#C9962C",
  background_overlay_color: "#0F1F1A",
  slides: [],
};

function toFormState(row: HeroSettings | null | undefined): FormState {
  if (!row) return { ...DEFAULTS };
  return {
    id: row.id,
    badge_text: row.badge_text,
    title_part1: row.title_part1,
    title_highlight: row.title_highlight,
    description: row.description,
    background_image_url: row.background_image_url ?? "",
    primary_button_text: row.primary_button_text,
    primary_button_link: row.primary_button_link,
    secondary_button_text: row.secondary_button_text,
    secondary_button_link: row.secondary_button_link,
    primary_color: row.primary_color,
    background_overlay_color: row.background_overlay_color,
    slides: Array.isArray(row.slides)
      ? (row.slides as unknown[]).filter((x): x is string => typeof x === "string")
      : [],
  };
}

async function compressImage(file: File, maxW = 1920, quality = 0.82): Promise<{ blob: Blob; ext: string; type: string }> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxW / bitmap.width);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("no ctx");
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/webp", quality));
    if (!blob) throw new Error("no blob");
    return { blob, ext: "webp", type: "image/webp" };
  } catch {
    return { blob: file, ext: (file.name.split(".").pop() || "jpg").toLowerCase(), type: file.type || "image/jpeg" };
  }
}

async function uploadBrandingFile(file: File): Promise<string> {
  const safe = file.name.toLowerCase().replace(/[^a-z0-9.\-_]+/g, "-");
  const path = `hero-${Date.now()}-${crypto.randomUUID().slice(0, 6)}-${safe}`;
  const { blob, ext, type } = await compressImage(file);
  const finalPath = `${path}.${ext}`;
  const { error } = await supabase.storage.from("branding").upload(finalPath, blob, {
    contentType: type,
    upsert: false,
  });
  if (error) throw new Error(error.message);
  const { data, error: sErr } = await supabase.storage.from("branding").createSignedUrl(finalPath, SIGNED_URL_TTL);
  if (sErr) throw new Error(sErr.message);
  return data.signedUrl;
}

function HeroAdmin() {
  const getFn = useServerFn(adminGetHeroSettings);
  const saveFn = useServerFn(adminUpsertHeroSettings);
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ["admin", "hero"], queryFn: () => getFn() });

  const [form, setForm] = useState<FormState>({ ...DEFAULTS });
  const [uploading, setUploading] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);
  const [showPreview, setShowPreview] = useState(true);

  useEffect(() => {
    if (data !== undefined) setForm(toFormState(data));
  }, [data]);

  const save = useMutation({
    mutationFn: (v: FormState) => saveFn({ data: v }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "hero"] });
      qc.invalidateQueries({ queryKey: ["hero", "settings"] });
      setSavedFlash(true);
      setTimeout(() => setSavedFlash(false), 2000);
    },
  });

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadBrandingFile(file);
      set("background_image_url", url);
    } catch (err) {
      alert((err as Error).message);
    } finally {
      setUploading(false);
    }
  }

  if (isLoading) return <p className="text-muted-foreground">Chargement…</p>;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Hero Banner</h1>
          <p className="text-sm text-muted-foreground">
            Modifiez la grande bannière affichée en haut de la page d'accueil.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {savedFlash && <span className="text-xs font-semibold text-primary">Enregistré ✓</span>}
          <button
            onClick={() => setShowPreview((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-2 text-sm font-semibold text-foreground hover:bg-muted"
          >
            <Eye className="h-4 w-4" /> {showPreview ? "Masquer" : "Aperçu"}
          </button>
          <button
            onClick={() => save.mutate(form)}
            disabled={save.isPending}
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-40"
          >
            {save.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Enregistrer
          </button>
        </div>
      </header>

      {showPreview && <HeroPreview form={form} />}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card title="Badge">
          <Field label="Texte du badge">
            <input
              type="text"
              value={form.badge_text}
              onChange={(e) => set("badge_text", e.target.value)}
              className={inputCls}
            />
          </Field>
        </Card>

        <Card title="Couleurs">
          <Field label="Couleur principale (accent)">
            <ColorInput value={form.primary_color} onChange={(v) => set("primary_color", v)} />
          </Field>
          <Field label="Couleur d'overlay (fond)">
            <ColorInput value={form.background_overlay_color} onChange={(v) => set("background_overlay_color", v)} />
          </Field>
        </Card>

        <Card title="Titre">
          <Field label="Partie normale du titre">
            <textarea
              rows={2}
              value={form.title_part1}
              onChange={(e) => set("title_part1", e.target.value)}
              className={inputCls}
            />
          </Field>
          <Field label="Partie en couleur (accent)">
            <input
              type="text"
              value={form.title_highlight}
              onChange={(e) => set("title_highlight", e.target.value)}
              className={inputCls}
            />
          </Field>
        </Card>

        <Card title="Description">
          <Field label="Description">
            <textarea
              rows={5}
              value={form.description}
              onChange={(e) => set("description", e.target.value)}
              className={inputCls}
            />
          </Field>
        </Card>

        <Card title="Image de fond">
          <div className="flex items-start gap-3">
            <div className="flex h-24 w-40 items-center justify-center overflow-hidden rounded-lg border border-dashed border-border bg-background">
              {form.background_image_url ? (
                <img src={form.background_image_url} alt="fond" className="h-full w-full object-cover" />
              ) : (
                <span className="text-xs text-muted-foreground">Aucune image</span>
              )}
            </div>
            <div className="flex-1 space-y-2">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-2 text-sm font-semibold text-foreground hover:bg-muted">
                {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                {form.background_image_url ? "Remplacer" : "Importer"}
                <input type="file" accept="image/*" className="hidden" onChange={onFile} disabled={uploading} />
              </label>
              <input
                type="text"
                value={form.background_image_url}
                onChange={(e) => set("background_image_url", e.target.value)}
                placeholder="ou coller une URL d'image"
                className={inputCls}
              />
            </div>
          </div>
        </Card>

        <div className="lg:col-span-2">
          <SlidesCard
            slides={form.slides}
            onChange={(next) => set("slides", next)}
          />
        </div>

        <Card title="Bouton principal (CTA)">
          <Field label="Texte">
            <input
              type="text"
              value={form.primary_button_text}
              onChange={(e) => set("primary_button_text", e.target.value)}
              className={inputCls}
            />
          </Field>
          <Field label="Lien (URL ou ancre #produits)">
            <input
              type="text"
              value={form.primary_button_link}
              onChange={(e) => set("primary_button_link", e.target.value)}
              className={inputCls}
            />
          </Field>
        </Card>

        <Card title="Bouton secondaire">
          <Field label="Texte">
            <input
              type="text"
              value={form.secondary_button_text}
              onChange={(e) => set("secondary_button_text", e.target.value)}
              className={inputCls}
            />
          </Field>
          <Field label="Lien (URL, /contact, ou tel:+225…)">
            <input
              type="text"
              value={form.secondary_button_link}
              onChange={(e) => set("secondary_button_link", e.target.value)}
              className={inputCls}
            />
          </Field>
        </Card>
      </div>
    </div>
  );
}

const inputCls =
  "mt-1 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-accent";

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-3 rounded-xl border border-border bg-card p-4">
      <h3 className="text-sm font-bold uppercase tracking-wide text-muted-foreground">{title}</h3>
      {children}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{label}</label>
      {children}
    </div>
  );
}

function ColorInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const safe = /^#[0-9a-fA-F]{6}$/.test(value) ? value : "#000000";
  return (
    <div className="mt-1 flex items-center gap-2">
      <input
        type="color"
        value={safe}
        onChange={(e) => onChange(e.target.value)}
        className="h-10 w-14 cursor-pointer rounded border border-input bg-background"
      />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="flex-1 rounded-lg border border-input bg-background px-3 py-2 font-mono text-sm outline-none focus:border-accent"
      />
    </div>
  );
}

function HeroPreview({ form }: { form: FormState }) {
  const overlay = form.background_overlay_color || "#0F1F1A";
  const accent = form.primary_color || "#C9962C";
  return (
    <div className="rounded-xl border border-border bg-card p-3">
      <p className="mb-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">
        Aperçu en direct
      </p>
      <div className="relative overflow-hidden rounded-2xl" style={{ minHeight: 340 }}>
        {form.background_image_url ? (
          <img
            src={form.background_image_url}
            alt=""
            className="absolute inset-0 h-full w-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 bg-primary" />
        )}
        <div
          aria-hidden
          className="absolute inset-0"
          style={{
            background: `linear-gradient(100deg, ${overlay} 0%, ${overlay}D9 45%, rgba(0,0,0,0.55) 100%)`,
          }}
        />
        <div className="relative flex min-h-[340px] max-w-2xl flex-col justify-center gap-4 px-6 py-10 text-white sm:px-10">
          <span
            className="inline-flex w-fit items-center gap-2 rounded-full border px-3 py-1 text-[11px] font-bold uppercase tracking-widest"
            style={{ color: accent, borderColor: `${accent}80`, background: `${accent}1A` }}
          >
            <ShieldCheck className="h-3.5 w-3.5" /> {form.badge_text}
          </span>
          <h2 className="text-2xl font-bold leading-[1.1] sm:text-4xl">
            {form.title_part1} <span style={{ color: accent }}>{form.title_highlight}</span>
          </h2>
          <p className="max-w-xl text-sm text-white/85">{form.description}</p>
          <div className="mt-1 flex flex-wrap gap-3">
            <span
              className="inline-flex items-center gap-2 rounded-md px-5 py-2.5 text-xs font-bold uppercase tracking-wide"
              style={{ background: accent, color: "#111" }}
            >
              {form.primary_button_text} <ArrowRight className="h-3.5 w-3.5" />
            </span>
            <span className="inline-flex items-center gap-2 rounded-md border-2 border-white/80 px-5 py-2.5 text-xs font-bold uppercase tracking-wide">
              <Phone className="h-3.5 w-3.5" /> {form.secondary_button_text}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}


function SlidesCard({ slides, onChange }: { slides: string[]; onChange: (next: string[]) => void }) {
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState<number | null>(null);

  async function onFiles(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length === 0) return;
    setBusy(true);
    try {
      const urls: string[] = [];
      for (const f of files) urls.push(await uploadBrandingFile(f));
      onChange([...slides, ...urls].slice(0, 12));
    } catch (err) {
      alert((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function move(from: number, to: number) {
    if (to < 0 || to >= slides.length || from === to) return;
    const next = [...slides];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    onChange(next);
  }

  return (
    <Card title="Bannière d'accueil — carrousel">
      <p className="text-xs text-muted-foreground">
        Ajoutez plusieurs images : elles défilent automatiquement toutes les 4,5 s. Glissez-déposez pour réorganiser.
        Les images sont compressées automatiquement (WebP, 1920px max).
      </p>
      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-2 text-sm font-semibold text-foreground hover:bg-muted">
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
        Ajouter des images
        <input type="file" accept="image/*" multiple className="hidden" onChange={onFiles} disabled={busy} />
      </label>

      {slides.length === 0 ? (
        <p className="text-xs text-muted-foreground">Aucune image — l'image de fond ci-dessus sera utilisée.</p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {slides.map((url, i) => (
            <li
              key={`${url}-${i}`}
              draggable
              onDragStart={() => setDrag(i)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (drag !== null) move(drag, i);
                setDrag(null);
              }}
              className="group relative overflow-hidden rounded-lg border border-border bg-background"
            >
              <img src={url} alt={`Slide ${i + 1}`} className="h-24 w-full cursor-grab object-cover" />
              <div className="flex items-center justify-between gap-1 p-1.5">
                <span className="text-[10px] font-bold text-muted-foreground">#{i + 1}</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => move(i, i - 1)}
                    className="rounded border border-border px-1.5 text-xs hover:bg-muted"
                    aria-label="Déplacer à gauche"
                  >
                    ←
                  </button>
                  <button
                    type="button"
                    onClick={() => move(i, i + 1)}
                    className="rounded border border-border px-1.5 text-xs hover:bg-muted"
                    aria-label="Déplacer à droite"
                  >
                    →
                  </button>
                  <button
                    type="button"
                    onClick={() => onChange(slides.filter((_, j) => j !== i))}
                    className="rounded border border-destructive px-1.5 text-xs text-destructive hover:bg-destructive/10"
                    aria-label="Supprimer"
                  >
                    ✕
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
