import { useState, type FormEvent } from "react";

export type ProductFormValues = {
  slug: string;
  name: string;
  category: string;
  description: string;
  price: number;
  old_price: number | null;
  image_url: string | null;
  images: string[];
  stock: number;
  badge: string | null;
  highlights: string[];
  is_new: boolean;
  is_featured: boolean;
  is_active: boolean;
};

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
  const [imageUrl, setImageUrl] = useState(initial?.image_url ?? "");
  const [images, setImages] = useState((initial?.images ?? []).join("\n"));
  const [highlights, setHighlights] = useState((initial?.highlights ?? []).join("\n"));

  function handle(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const values: ProductFormValues = {
      slug: String(f.get("slug") || "").trim(),
      name: String(f.get("name") || "").trim(),
      category: String(f.get("category") || "").trim(),
      description: String(f.get("description") || ""),
      price: Number(f.get("price") || 0),
      old_price: f.get("old_price") ? Number(f.get("old_price")) : null,
      image_url: imageUrl.trim() || null,
      images: images.split("\n").map((s) => s.trim()).filter(Boolean),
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
    <form onSubmit={handle} className="space-y-4 rounded-xl border border-border bg-card p-5">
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

      <div>
        <label className="text-sm font-medium">Image principale (URL)</label>
        <input value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="https://..." className={input} />
        {imageUrl && <img src={imageUrl} alt="" className="mt-2 h-24 w-24 rounded object-cover" />}
      </div>

      <div>
        <label className="text-sm font-medium">Images supplémentaires (une URL par ligne)</label>
        <textarea rows={3} value={images} onChange={(e) => setImages(e.target.value)} className={input} />
      </div>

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
          disabled={submitting}
          className="rounded-lg bg-primary px-5 py-2 font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-60"
        >
          {submitting ? "Enregistrement..." : "Enregistrer"}
        </button>
      </div>
    </form>
  );
}
