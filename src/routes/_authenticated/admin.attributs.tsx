import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, useMemo } from "react";
import {
  listCategoriesTree,
  adminUpsertCategory,
  adminDeleteCategory,
  adminUpsertAttribute,
  adminDeleteAttribute,
  adminAddAttributeValue,
  adminDeleteAttributeValue,
  type CategoryDTO,
  type AttributeDTO,
} from "@/lib/attributes.functions";
import { Plus, Trash2, Tag, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/admin/attributs")({
  head: () => ({ meta: [{ title: "Attributs — Admin" }, { name: "robots", content: "noindex" }] }),
  component: AttributesAdmin,
});

function slugify(s: string) {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

const inputCls =
  "w-full rounded-lg border border-input bg-white px-3 py-2 text-sm outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/20";

function Card({ title, action, children }: { title?: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-border bg-white p-5 shadow-sm">
      {(title || action) && (
        <header className="mb-4 flex items-center justify-between">
          {title && <h2 className="text-sm font-semibold">{title}</h2>}
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

function Toggle({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return (
    <span
      onClick={() => onChange(!on)}
      className={`relative inline-flex h-5 w-9 cursor-pointer items-center rounded-full transition ${on ? "bg-primary" : "bg-muted"}`}
    >
      <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition ${on ? "translate-x-4" : "translate-x-0.5"}`} />
    </span>
  );
}

function AttributesAdmin() {
  const load = useServerFn(listCategoriesTree);
  const qc = useQueryClient();
  const { data: tree = [], isLoading } = useQuery<CategoryDTO[]>({
    queryKey: ["admin", "attributes-tree"],
    queryFn: () => load(),
  });

  const [selectedCatId, setSelectedCatId] = useState<string | null>(null);
  const selected = useMemo(() => tree.find((c) => c.id === selectedCatId) ?? tree[0] ?? null, [tree, selectedCatId]);

  // --- category mutations ---
  const upsertCat = useServerFn(adminUpsertCategory);
  const delCat = useServerFn(adminDeleteCategory);
  const invalidateCats = () => {
    qc.invalidateQueries({ queryKey: ["admin", "attributes-tree"] });
    qc.invalidateQueries({ queryKey: ["shop", "categories"] });
  };
  const catCreate = useMutation({
    mutationFn: (v: { name: string; slug: string }) => upsertCat({ data: { name: v.name, slug: v.slug, sort_order: (tree.length + 1) * 10 } }),
    onSuccess: invalidateCats,
  });
  const catPatch = useMutation({
    mutationFn: (v: { id: string; name: string; slug: string; sort_order: number; image_url: string | null }) =>
      upsertCat({ data: v }),
    onSuccess: invalidateCats,
  });
  const catDelete = useMutation({
    mutationFn: (id: string) => delCat({ data: { id } }),
    onSuccess: () => { invalidateCats(); setSelectedCatId(null); },
  });


  // --- attribute mutations ---
  const upsertAttr = useServerFn(adminUpsertAttribute);
  const delAttr = useServerFn(adminDeleteAttribute);
  const attrCreate = useMutation({
    mutationFn: (v: { category_id: string; name: string; slug: string; input_type: "select" | "color" | "text"; affects_variants: boolean }) =>
      upsertAttr({ data: { ...v, sort_order: (selected?.attributes.length ?? 0) * 10 + 10 } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "attributes-tree"] }),
  });
  const attrPatch = useMutation({
    mutationFn: (v: { id: string; category_id: string; name: string; slug: string; input_type: "select" | "color" | "text"; affects_variants: boolean; sort_order: number }) =>
      upsertAttr({ data: v }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "attributes-tree"] }),
  });
  const attrDelete = useMutation({
    mutationFn: (id: string) => delAttr({ data: { id } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "attributes-tree"] }),
  });

  // --- value mutations ---
  const addVal = useServerFn(adminAddAttributeValue);
  const delVal = useServerFn(adminDeleteAttributeValue);
  const valAdd = useMutation({
    mutationFn: (v: { attribute_id: string; value: string; meta?: Record<string, any> }) =>
      addVal({ data: { attribute_id: v.attribute_id, value: v.value, meta: v.meta ?? {}, sort_order: 0 } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "attributes-tree"] }),
  });
  const valDelete = useMutation({
    mutationFn: (id: string) => delVal({ data: { id } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "attributes-tree"] }),
  });

  if (isLoading) return <div className="p-10 text-center text-muted-foreground">Chargement...</div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Tag className="h-4 w-4 text-accent" />
        <span>Catalogue</span>
        <span>›</span>
        <span className="font-semibold text-foreground text-base">Attributs & catégories</span>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[280px_1fr]">
        {/* --- Categories --- */}
        <Card
          title="Catégories"
          action={
            <NewCategoryButton
              onCreate={(name) => catCreate.mutate({ name, slug: slugify(name) })}
              disabled={catCreate.isPending}
            />
          }
        >
          {tree.length === 0 ? (
            <p className="text-xs text-muted-foreground">Aucune catégorie. Créez-en une pour démarrer.</p>
          ) : (
            <ul className="space-y-1">
              {tree.map((c) => {
                const active = selected?.id === c.id;
                return (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedCatId(c.id)}
                      className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm transition ${active ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}
                    >
                      <span className="truncate">{c.name}</span>
                      <span className={`text-xs ${active ? "text-primary-foreground/70" : "text-muted-foreground"}`}>
                        {c.attributes.length}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        {/* --- Attributes for selected category --- */}
        {selected ? (
          <div className="space-y-6">
            <Card
              title={selected.name}
              action={
                <button
                  type="button"
                  onClick={() => {
                    if (confirm(`Supprimer la catégorie « ${selected.name} » et tous ses attributs ?`)) {
                      catDelete.mutate(selected.id);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-white px-2.5 py-1 text-xs text-destructive hover:bg-destructive/10"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Supprimer
                </button>
              }
            >
              <p className="text-xs text-muted-foreground">
                Slug : <code className="rounded bg-muted px-1">{selected.slug}</code>. Ajoutez des attributs pour cette catégorie —
                les produits liés à cette catégorie pourront ensuite activer ces options.
              </p>
              <CategoryImageField
                key={selected.id}
                value={selected.image_url}
                saving={catPatch.isPending}
                onSave={(url: string | null) =>
                  catPatch.mutate({
                    id: selected.id,
                    name: selected.name,
                    slug: selected.slug,
                    sort_order: selected.sort_order,
                    image_url: url,
                  })
                }
              />
            </Card>


            <Card
              title="Attributs de la catégorie"
              action={
                <NewAttributeButton
                  onCreate={(v) => attrCreate.mutate({ ...v, category_id: selected.id })}
                  disabled={attrCreate.isPending}
                />
              }
            >
              {selected.attributes.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Aucun attribut. Créez-en un (ex. Taille, Couleur, Pointure).
                </p>
              ) : (
                <ul className="space-y-4">
                  {selected.attributes.map((a) => (
                    <AttributeRow
                      key={a.id}
                      attr={a}
                      onDelete={() => {
                        if (confirm(`Supprimer l'attribut « ${a.name} » ?`)) attrDelete.mutate(a.id);
                      }}
                      onToggleVariants={(v) =>
                        attrPatch.mutate({
                          id: a.id,
                          category_id: a.category_id,
                          name: a.name,
                          slug: a.slug,
                          input_type: a.input_type,
                          affects_variants: v,
                          sort_order: a.sort_order,
                        })
                      }
                      onAddValue={(value, meta) => valAdd.mutate({ attribute_id: a.id, value, meta })}
                      onDeleteValue={(id) => valDelete.mutate(id)}
                    />
                  ))}
                </ul>
              )}
            </Card>
          </div>
        ) : (
          <Card><p className="text-sm text-muted-foreground">Sélectionne ou crée une catégorie pour gérer ses attributs.</p></Card>
        )}
      </div>
    </div>
  );
}

function NewCategoryButton({ onCreate, disabled }: { onCreate: (name: string) => void; disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-2.5 py-1 text-xs font-medium text-primary-foreground hover:opacity-90"
      >
        <Plus className="h-3.5 w-3.5" /> Nouvelle
      </button>
    );
  }
  return (
    <div className="flex items-center gap-1">
      <input
        autoFocus
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Nom de la catégorie"
        className="w-40 rounded border border-input bg-white px-2 py-1 text-xs outline-none focus:border-accent"
      />
      <button
        type="button"
        disabled={disabled || !name.trim()}
        onClick={() => { onCreate(name.trim()); setName(""); setOpen(false); }}
        className="rounded bg-primary px-2 py-1 text-xs text-primary-foreground disabled:opacity-50"
      >
        OK
      </button>
      <button type="button" onClick={() => { setOpen(false); setName(""); }} className="rounded p-1 hover:bg-muted"><X className="h-3 w-3" /></button>
    </div>
  );
}

function NewAttributeButton({
  onCreate,
  disabled,
}: {
  onCreate: (v: { name: string; slug: string; input_type: "select" | "color" | "text"; affects_variants: boolean }) => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [inputType, setInputType] = useState<"select" | "color" | "text">("select");
  const [affects, setAffects] = useState(true);
  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-2.5 py-1 text-xs font-medium text-primary-foreground hover:opacity-90"
      >
        <Plus className="h-3.5 w-3.5" /> Nouvel attribut
      </button>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-1">
      <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Nom (ex: Taille)" className="w-36 rounded border border-input bg-white px-2 py-1 text-xs outline-none focus:border-accent" />
      <select value={inputType} onChange={(e) => setInputType(e.target.value as any)} className="rounded border border-input bg-white px-2 py-1 text-xs">
        <option value="select">Liste</option>
        <option value="color">Couleur</option>
        <option value="text">Texte libre</option>
      </select>
      <label className="flex items-center gap-1 text-xs">
        <input type="checkbox" checked={affects} onChange={(e) => setAffects(e.target.checked)} className="h-3.5 w-3.5 accent-accent" />
        variantes
      </label>
      <button
        type="button"
        disabled={disabled || !name.trim()}
        onClick={() => { onCreate({ name: name.trim(), slug: slugify(name), input_type: inputType, affects_variants: affects }); setName(""); setOpen(false); }}
        className="rounded bg-primary px-2 py-1 text-xs text-primary-foreground disabled:opacity-50"
      >
        OK
      </button>
      <button type="button" onClick={() => { setOpen(false); setName(""); }} className="rounded p-1 hover:bg-muted"><X className="h-3 w-3" /></button>
    </div>
  );
}

function AttributeRow({
  attr,
  onDelete,
  onToggleVariants,
  onAddValue,
  onDeleteValue,
}: {
  attr: AttributeDTO;
  onDelete: () => void;
  onToggleVariants: (v: boolean) => void;
  onAddValue: (value: string, meta?: Record<string, any>) => void;
  onDeleteValue: (id: string) => void;
}) {
  const [newValue, setNewValue] = useState("");
  const [newHex, setNewHex] = useState("#000000");
  const isColor = attr.input_type === "color";
  return (
    <li className="rounded-lg border border-border p-3">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-medium">{attr.name}</span>
            <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">{attr.input_type}</span>
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground">Slug : <code className="rounded bg-muted px-1">{attr.slug}</code></p>
        </div>
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            <span>Variantes</span>
            <Toggle on={attr.affects_variants} onChange={onToggleVariants} />
          </label>
          <button type="button" onClick={onDelete} className="rounded p-1.5 text-destructive hover:bg-destructive/10">
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {attr.values.map((v) => (
          <span key={v.id} className="group inline-flex items-center gap-1 rounded-full border border-border bg-white px-2 py-1 text-xs">
            {isColor && v.meta?.hex && (
              <span className="h-3 w-3 rounded-full border border-border" style={{ backgroundColor: v.meta.hex }} />
            )}
            <span>{v.value}</span>
            <button type="button" onClick={() => onDeleteValue(v.id)} className="text-muted-foreground opacity-0 transition group-hover:opacity-100 hover:text-destructive">
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}
      </div>

      <div className="mt-2 flex items-center gap-1.5">
        <input
          value={newValue}
          onChange={(e) => setNewValue(e.target.value)}
          placeholder={isColor ? "Nom couleur (ex: Rouge)" : "Ajouter une valeur"}
          className="w-40 rounded border border-input bg-white px-2 py-1 text-xs outline-none focus:border-accent"
        />
        {isColor && (
          <input type="color" value={newHex} onChange={(e) => setNewHex(e.target.value)} className="h-7 w-7 cursor-pointer rounded border border-border" />
        )}
        <button
          type="button"
          disabled={!newValue.trim()}
          onClick={() => {
            onAddValue(newValue.trim(), isColor ? { hex: newHex } : {});
            setNewValue("");
          }}
          className="rounded bg-primary px-2 py-1 text-xs text-primary-foreground disabled:opacity-50"
        >
          Ajouter
        </button>
      </div>
    </li>
  );
}

function CategoryImageField({
  value,
  onSave,
  saving,
}: {
  value: string | null;
  onSave: (url: string | null) => void;
  saving?: boolean;
}) {
  const [url, setUrl] = useState(value ?? "");
  const [uploading, setUploading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function handleFile(file: File) {
    setErr(null);
    setUploading(true);
    try {
      const safe = file.name.toLowerCase().replace(/[^a-z0-9.]+/g, "-");
      const path = `categories/${Date.now()}-${safe}`;
      const { error: upErr } = await supabase.storage
        .from("products")
        .upload(path, file, { contentType: file.type, upsert: false });
      if (upErr) throw new Error(upErr.message);
      const { data, error } = await supabase.storage
        .from("products")
        .createSignedUrl(path, 60 * 60 * 24 * 365 * 50);
      if (error) throw new Error(error.message);
      setUrl(data.signedUrl);
      onSave(data.signedUrl);
    } catch (e: any) {
      setErr(e?.message ?? "Échec de l'upload");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="mt-4 space-y-2 border-t border-border pt-4">
      <label className="text-xs font-semibold">Image de la catégorie (page d'accueil)</label>
      <div className="flex flex-wrap items-center gap-3">
        <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-border bg-muted">
          {url ? <img src={url} alt="" className="h-full w-full object-cover" /> : null}
        </div>
        <input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="URL de l'image"
          className={inputCls + " max-w-md"}
        />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="cursor-pointer rounded-lg border border-border bg-white px-2.5 py-1 text-xs hover:bg-muted">
          {uploading ? "Import..." : "Importer une image"}
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); e.target.value = ""; }}
          />
        </label>
        <button
          type="button"
          disabled={saving || uploading}
          onClick={() => onSave(url.trim() || null)}
          className="rounded-lg bg-primary px-2.5 py-1 text-xs text-primary-foreground disabled:opacity-50"
        >
          {saving ? "Enregistrement..." : "Enregistrer l'image"}
        </button>
        {url && (
          <button
            type="button"
            onClick={() => { setUrl(""); onSave(null); }}
            className="rounded-lg border border-border px-2.5 py-1 text-xs text-destructive hover:bg-destructive/10"
          >
            Retirer
          </button>
        )}
      </div>
      {err && <p className="text-xs text-destructive">{err}</p>}
    </div>
  );
}
