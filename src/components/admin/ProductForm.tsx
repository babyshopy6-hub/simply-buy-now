import { useRef, useState, type FormEvent, type DragEvent, type ChangeEvent } from "react";
import { Upload, X, FileText, Image as ImageIcon, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

export type ProductDocument = { name: string; url: string; size: number; type: string };

export type ProductFormValues = {
  slug: string;
  name: string;
  category: string;
  description: string;
  price: number;
  old_price: number | null;
  image_url: string | null;
  images: string[];
  documents: ProductDocument[];
  stock: number;
  badge: string | null;
  highlights: string[];
  is_new: boolean;
  is_featured: boolean;
  is_active: boolean;
};

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/gif", "image/webp", "image/svg+xml"];
const DOC_TYPES = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
];
const IMAGE_MAX = 5 * 1024 * 1024;
const DOC_MAX = 10 * 1024 * 1024;
const SIGNED_URL_TTL = 60 * 60 * 24 * 365 * 50; // ~50 ans

function formatSize(n: number) {
  if (n < 1024) return `${n} o`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} Ko`;
  return `${(n / 1024 / 1024).toFixed(2)} Mo`;
}

function sanitizeName(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9.\-_]+/g, "-").replace(/-+/g, "-");
}

async function uploadOne(file: File, folder: "images" | "documents") {
  const path = `${folder}/${Date.now()}-${crypto.randomUUID().slice(0, 8)}-${sanitizeName(file.name)}`;
  const { error: upErr } = await supabase.storage
    .from("products")
    .upload(path, file, { contentType: file.type, upsert: false });
  if (upErr) throw new Error(upErr.message);
  const { data: signed, error: sErr } = await supabase.storage
    .from("products")
    .createSignedUrl(path, SIGNED_URL_TTL);
  if (sErr) throw new Error(sErr.message);
  return signed.signedUrl;
}

export function ProductForm({
  initial,
  onSubmit,
  submitting,
  error,
}: {
  initial?: Partial<ProductFormValues>;
  onSubmit: (values: ProductFormValues) => void;
  submitting?: boolean;
  error?: string;
}) {
  const [images, setImages] = useState<string[]>(() => {
    const list: string[] = [];
    if (initial?.image_url) list.push(initial.image_url);
    for (const u of initial?.images ?? []) if (u && !list.includes(u)) list.push(u);
    return list;
  });
  const [documents, setDocuments] = useState<ProductDocument[]>(initial?.documents ?? []);
  const [highlights, setHighlights] = useState((initial?.highlights ?? []).join("\n"));
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const imgDropRef = useRef<HTMLDivElement>(null);
  const docDropRef = useRef<HTMLDivElement>(null);
  const imgInput = useRef<HTMLInputElement>(null);
  const docInput = useRef<HTMLInputElement>(null);

  async function handleImageFiles(files: FileList | File[]) {
    setUploadError(null);
    const arr = Array.from(files);
    for (const f of arr) {
      if (!IMAGE_TYPES.includes(f.type)) {
        setUploadError(`Format non supporté : ${f.name} (JPG, PNG, GIF, WEBP, SVG uniquement)`);
        return;
      }
      if (f.size > IMAGE_MAX) {
        setUploadError(`${f.name} dépasse 5 Mo`);
        return;
      }
    }
    setUploading(true);
    try {
      const urls: string[] = [];
      for (const f of arr) urls.push(await uploadOne(f, "images"));
      setImages((prev) => [...prev, ...urls]);
    } catch (e: any) {
      setUploadError(e?.message ?? "Échec de l'upload");
    } finally {
      setUploading(false);
    }
  }

  async function handleDocFiles(files: FileList | File[]) {
    setUploadError(null);
    const arr = Array.from(files);
    for (const f of arr) {
      if (!DOC_TYPES.includes(f.type)) {
        setUploadError(`Format non supporté : ${f.name} (PDF, DOC, DOCX, XLS, XLSX)`);
        return;
      }
      if (f.size > DOC_MAX) {
        setUploadError(`${f.name} dépasse 10 Mo`);
        return;
      }
    }
    setUploading(true);
    try {
      const added: ProductDocument[] = [];
      for (const f of arr) {
        const url = await uploadOne(f, "documents");
        added.push({ name: f.name, url, size: f.size, type: f.type });
      }
      setDocuments((prev) => [...prev, ...added]);
    } catch (e: any) {
      setUploadError(e?.message ?? "Échec de l'upload");
    } finally {
      setUploading(false);
    }
  }

  function onDrop(kind: "img" | "doc") {
    return (e: DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      const files = e.dataTransfer.files;
      if (!files || files.length === 0) return;
      if (kind === "img") handleImageFiles(files);
      else handleDocFiles(files);
    };
  }
  function onDragOver(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    e.stopPropagation();
  }

  function slugify(s: string) {
    return s
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80);
  }

  function handle(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const name = String(f.get("name") || "").trim();
    const rawSlug = String(f.get("slug") || "").trim();
    const slug = slugify(rawSlug || name);
    const values: ProductFormValues = {
      slug,
      name,
      category: String(f.get("category") || "").trim(),
      description: String(f.get("description") || ""),
      price: Number(f.get("price") || 0),
      old_price: f.get("old_price") ? Number(f.get("old_price")) : null,
      image_url: images[0] ?? null,
      images: images.slice(1),
      documents,
      stock: Number(f.get("stock") || 0),
      badge: String(f.get("badge") || "").trim() || null,
      highlights: highlights.split("\n").map((s) => s.trim()).filter(Boolean),
      is_new: f.get("is_new") === "on",
      is_featured: f.get("is_featured") === "on",
      is_active: f.get("is_active") === "on",
    };
    onSubmit(values);
  }

  const input = "mt-1 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-accent";

  return (
    <form onSubmit={handle} className="space-y-6 rounded-xl border border-border bg-card p-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="text-sm font-medium">Nom *</label>
          <input name="name" required defaultValue={initial?.name ?? ""} className={input} />
        </div>
        <div>
          <label className="text-sm font-medium">Slug (URL) *</label>
          <input name="slug" required defaultValue={initial?.slug ?? ""} pattern="[a-z0-9-]+" className={input} placeholder="ex: camera-wifi-pro" />
        </div>
        <div>
          <label className="text-sm font-medium">Catégorie *</label>
          <input name="category" required defaultValue={initial?.category ?? ""} className={input} />
        </div>
        <div>
          <label className="text-sm font-medium">Badge (optionnel)</label>
          <input name="badge" defaultValue={initial?.badge ?? ""} className={input} placeholder="Promo, Nouveau..." />
        </div>
        <div>
          <label className="text-sm font-medium">Prix (FCFA) *</label>
          <input name="price" type="number" min={0} required defaultValue={initial?.price ?? 0} className={input} />
        </div>
        <div>
          <label className="text-sm font-medium">Ancien prix (barré)</label>
          <input name="old_price" type="number" min={0} defaultValue={initial?.old_price ?? ""} className={input} />
        </div>
        <div>
          <label className="text-sm font-medium">Stock</label>
          <input name="stock" type="number" min={0} defaultValue={initial?.stock ?? 0} className={input} />
        </div>
      </div>

      <div>
        <label className="text-sm font-medium">Description</label>
        <textarea name="description" rows={3} defaultValue={initial?.description ?? ""} className={input} />
      </div>

      {/* Images upload */}
      <div>
        <div className="mb-2 flex items-center justify-between">
          <label className="text-sm font-semibold">Images du produit</label>
          <span className="text-xs text-muted-foreground">JPG, PNG, GIF, WEBP, SVG — 5 Mo max</span>
        </div>
        <div
          ref={imgDropRef}
          onDrop={onDrop("img")}
          onDragOver={onDragOver}
          onClick={() => imgInput.current?.click()}
          className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-border bg-background/50 px-4 py-8 text-center hover:border-accent"
        >
          <Upload className="h-6 w-6 text-accent" />
          <p className="text-sm font-medium">Glissez-déposez vos images ici</p>
          <p className="text-xs text-muted-foreground">ou cliquez pour parcourir</p>
          <input
            ref={imgInput}
            type="file"
            accept={IMAGE_TYPES.join(",")}
            multiple
            className="hidden"
            onChange={(e: ChangeEvent<HTMLInputElement>) => e.target.files && handleImageFiles(e.target.files)}
          />
        </div>
        {images.length > 0 && (
          <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5">
            {images.map((url, i) => (
              <div key={url} className="group relative aspect-square overflow-hidden rounded-lg border border-border">
                <img src={url} alt="" className="h-full w-full object-cover" />
                {i === 0 && (
                  <span className="absolute left-1 top-1 rounded bg-accent px-1.5 py-0.5 text-[10px] font-semibold text-accent-foreground">
                    Principale
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setImages((p) => p.filter((_, idx) => idx !== i))}
                  className="absolute right-1 top-1 rounded-full bg-black/70 p-1 text-white opacity-0 transition group-hover:opacity-100"
                  aria-label="Supprimer l'image"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        )}
        <p className="mt-2 text-xs text-muted-foreground">
          <ImageIcon className="mr-1 inline h-3 w-3" />
          La première image est utilisée comme visuel principal.
        </p>
      </div>

      {/* Documents upload */}
      <div>
        <div className="mb-2 flex items-center justify-between">
          <label className="text-sm font-semibold">Documents joints (notice, garantie...)</label>
          <span className="text-xs text-muted-foreground">PDF, DOC, DOCX, XLS, XLSX — 10 Mo max</span>
        </div>
        <div
          ref={docDropRef}
          onDrop={onDrop("doc")}
          onDragOver={onDragOver}
          onClick={() => docInput.current?.click()}
          className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-border bg-background/50 px-4 py-6 text-center hover:border-accent"
        >
          <FileText className="h-6 w-6 text-accent" />
          <p className="text-sm font-medium">Glissez-déposez vos documents ici</p>
          <p className="text-xs text-muted-foreground">ou cliquez pour parcourir</p>
          <input
            ref={docInput}
            type="file"
            accept={DOC_TYPES.join(",")}
            multiple
            className="hidden"
            onChange={(e: ChangeEvent<HTMLInputElement>) => e.target.files && handleDocFiles(e.target.files)}
          />
        </div>
        {documents.length > 0 && (
          <ul className="mt-3 divide-y divide-border rounded-lg border border-border">
            {documents.map((d, i) => (
              <li key={d.url} className="flex items-center gap-3 px-3 py-2 text-sm">
                <FileText className="h-4 w-4 text-accent" />
                <a href={d.url} target="_blank" rel="noopener noreferrer" className="flex-1 truncate hover:underline">
                  {d.name}
                </a>
                <span className="text-xs text-muted-foreground">{formatSize(d.size)}</span>
                <button
                  type="button"
                  onClick={() => setDocuments((p) => p.filter((_, idx) => idx !== i))}
                  className="rounded p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                  aria-label="Retirer le document"
                >
                  <X className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {uploading && (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Upload en cours...
        </p>
      )}
      {uploadError && <p className="text-sm text-destructive">{uploadError}</p>}

      <div>
        <label className="text-sm font-medium">Points forts (un par ligne)</label>
        <textarea rows={3} value={highlights} onChange={(e) => setHighlights(e.target.value)} className={input} />
      </div>

      <div className="flex flex-wrap gap-4">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="is_active" defaultChecked={initial?.is_active ?? true} /> Actif (visible sur la boutique)
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="is_featured" defaultChecked={initial?.is_featured ?? false} /> En vedette
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="is_new" defaultChecked={initial?.is_new ?? false} /> Nouveauté
        </label>
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}

      <div className="flex justify-end gap-2">
        <button
          type="submit"
          disabled={submitting || uploading}
          className="rounded-lg bg-primary px-5 py-2 font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-60"
        >
          {submitting ? "Enregistrement..." : "Enregistrer"}
        </button>
      </div>
    </form>
  );
}
