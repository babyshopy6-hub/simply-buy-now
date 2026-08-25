import { useEffect, useMemo, useRef, useState, type FormEvent, type DragEvent, type ChangeEvent, type MouseEvent } from "react";
import {
  Upload,
  X,
  FileText,
  Image as ImageIcon,
  Loader2,
  Tag,
  Bold,
  Italic,
  Underline,
  AlignLeft,
  Link as LinkIcon,
  Video,
  MoreHorizontal,
  Code,
  Pencil,
  Info,
  Share2,
  Plus,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { compressToWebp } from "@/lib/image";
import { supabase } from "@/integrations/supabase/client";
import { listCategoriesTree, type CategoryDTO } from "@/lib/attributes.functions";

export type ProductDocument = { name: string; url: string; size: number; type: string };

export type EnabledAttribute = { attribute_slug: string; values: string[] };
export type ProductVariantInput = {
  sku: string | null;
  price: number | null;
  stock: number;
  options: Record<string, string>;
  image_url: string | null;
};

export type ProductFormValues = {
  slug: string;
  name: string;
  category: string;
  category_id: string | null;
  enabled_attributes: EnabledAttribute[];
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
  shipping_type: "gratuit" | "fixe" | "calcule";
  shipping_cost: number | null;
  weight: number | null;
  delivery_zones: string[];
  estimated_delivery_time: string | null;
  free_shipping: boolean;
  variants: ProductVariantInput[];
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
const SIGNED_URL_TTL = 60 * 60 * 24 * 365 * 50;

function formatSize(n: number) {
  if (n < 1024) return `${n} o`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} Ko`;
  return `${(n / 1024 / 1024).toFixed(2)} Mo`;
}

function sanitizeName(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9.\-_]+/g, "-").replace(/-+/g, "-");
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function normalizeUrl(value: string) {
  const trimmed = value.trim();
  if (/^(https?:|mailto:|tel:)/i.test(trimmed) || trimmed.startsWith("/")) return trimmed;
  return `https://${trimmed}`;
}

async function uploadOne(input: File, folder: "images" | "documents") {
  // Les visuels produits sont compressés et convertis en WebP côté navigateur.
  const file = folder === "images" ? await compressToWebp(input) : input;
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

/* ---------- Reusable UI ---------- */

function Card({ title, action, children, className = "" }: { title?: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-xl border border-border bg-white p-5 shadow-sm ${className}`}>
      {(title || action) && (
        <header className="mb-4 flex items-center justify-between">
          {title && <h2 className="text-sm font-semibold text-foreground">{title}</h2>}
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

const inputCls =
  "w-full rounded-lg border border-input bg-white px-3 py-2 text-sm outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/20";

const selectCls = inputCls + " appearance-none pr-8";

/* ---------- Component ---------- */

export function ProductForm({
  initial,
  onSubmit,
  submitting,
  error,
  mode = "create",
}: {
  initial?: Partial<ProductFormValues>;
  onSubmit: (values: ProductFormValues) => void;
  submitting?: boolean;
  error?: string;
  mode?: "create" | "edit";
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
  const [isActive, setIsActive] = useState(initial?.is_active ?? true);
  const [isFeatured, setIsFeatured] = useState(initial?.is_featured ?? false);
  const [isNew, setIsNew] = useState(initial?.is_new ?? false);
  const [trackStock, setTrackStock] = useState(true);
  const [description, setDescription] = useState<string>(initial?.description ?? "");
  const [showHtml, setShowHtml] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [descUploading, setDescUploading] = useState(false);
  const [shippingType, setShippingType] = useState<ProductFormValues["shipping_type"]>(
    (initial?.shipping_type as ProductFormValues["shipping_type"]) ?? "calcule",
  );
  const [freeShipping, setFreeShipping] = useState<boolean>(initial?.free_shipping ?? false);

  const editorRef = useRef<HTMLDivElement>(null);
  const savedRangeRef = useRef<Range | null>(null);
  const imgInput = useRef<HTMLInputElement>(null);
  const docInput = useRef<HTMLInputElement>(null);
  const descImgInput = useRef<HTMLInputElement>(null);
  const descVideoInput = useRef<HTMLInputElement>(null);

  // ---- Categories & attributes ----
  const loadTree = useServerFn(listCategoriesTree);
  const treeQ = useQuery<CategoryDTO[]>({ queryKey: ["admin", "attributes-tree"], queryFn: () => loadTree() });
  const tree = treeQ.data ?? [];

  const [categoryId, setCategoryId] = useState<string | null>((initial as any)?.category_id ?? null);
  const [categoryText, setCategoryText] = useState<string>(initial?.category ?? "");
  const selectedCategory = useMemo(() => tree.find((c) => c.id === categoryId) ?? null, [tree, categoryId]);

  // Enabled attributes per selected category: slug -> selected values
  const [enabled, setEnabled] = useState<Record<string, string[]>>(() => {
    const m: Record<string, string[]> = {};
    for (const e of (initial as any)?.enabled_attributes ?? []) m[e.attribute_slug] = e.values ?? [];
    return m;
  });
  // Ad-hoc custom values added locally (not persisted globally)
  const [customValues, setCustomValues] = useState<Record<string, { value: string; meta?: any }[]>>({});
  // Per-variant overrides (keyed by JSON of options)
  const [variantData, setVariantData] = useState<Record<string, { stock: number; price: number | null; sku: string | null }>>(() => {
    const m: Record<string, { stock: number; price: number | null; sku: string | null }> = {};
    for (const v of (initial as any)?.variants ?? []) m[JSON.stringify(v.options)] = { stock: v.stock ?? 0, price: v.price ?? null, sku: v.sku ?? null };
    return m;
  });

  // When category changes, keep the text category in sync
  useEffect(() => {
    if (selectedCategory) setCategoryText(selectedCategory.name);
  }, [selectedCategory]);

  function toggleAttrEnabled(slug: string) {
    setEnabled((prev) => {
      const next = { ...prev };
      if (slug in next) delete next[slug];
      else next[slug] = [];
      return next;
    });
  }
  function toggleAttrValue(slug: string, value: string) {
    setEnabled((prev) => {
      const cur = prev[slug] ?? [];
      const has = cur.includes(value);
      return { ...prev, [slug]: has ? cur.filter((v) => v !== value) : [...cur, value] };
    });
  }
  function addCustomValue(slug: string, value: string, meta?: any) {
    const v = value.trim();
    if (!v) return;
    setCustomValues((prev) => {
      const arr = prev[slug] ?? [];
      if (arr.some((x) => x.value === v)) return prev;
      return { ...prev, [slug]: [...arr, { value: v, meta }] };
    });
    setEnabled((prev) => {
      const cur = prev[slug] ?? [];
      return { ...prev, [slug]: cur.includes(v) ? cur : [...cur, v] };
    });
  }

  // Attributes affecting variants (enabled + affects_variants)
  const variantAttrs = useMemo(() => {
    if (!selectedCategory) return [];
    return selectedCategory.attributes.filter((a) => a.affects_variants && (enabled[a.slug]?.length ?? 0) > 0);
  }, [selectedCategory, enabled]);

  const variantRows = useMemo(() => {
    if (variantAttrs.length === 0) return [] as { key: string; options: Record<string, string> }[];
    // Cartesian product
    let combos: Record<string, string>[] = [{}];
    for (const a of variantAttrs) {
      const values = enabled[a.slug] ?? [];
      const next: Record<string, string>[] = [];
      for (const c of combos) for (const v of values) next.push({ ...c, [a.slug]: v });
      combos = next;
    }
    return combos.map((options) => ({ key: JSON.stringify(options), options }));
  }, [variantAttrs, enabled]);

  useEffect(() => {
    if (editorRef.current && !showHtml && editorRef.current.innerHTML !== description) {
      editorRef.current.innerHTML = description || "";
      placeCaretAtEnd();
    }
  }, [showHtml]);

  function keepEditorFocus(e: MouseEvent<HTMLElement>) {
    e.preventDefault();
  }

  function syncDescriptionFromEditor() {
    if (editorRef.current) setDescription(editorRef.current.innerHTML);
  }


  function rangeIsInsideEditor(range: Range | null) {
    const editor = editorRef.current;
    return !!editor && !!range && editor.contains(range.commonAncestorContainer);
  }

  function placeCaretAtEnd() {
    const editor = editorRef.current;
    if (!editor) return;
    editor.focus();
    const range = document.createRange();
    range.selectNodeContents(editor);
    range.collapse(false);
    const sel = window.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(range);
    savedRangeRef.current = range.cloneRange();
  }

  function saveSelection() {
    const sel = window.getSelection();
    const range = sel && sel.rangeCount > 0 ? sel.getRangeAt(0) : null;
    if (range && rangeIsInsideEditor(range)) {
      savedRangeRef.current = range.cloneRange();
    }
  }

  function restoreSelection() {
    const editor = editorRef.current;
    if (!editor) return false;
    editor.focus();
    const range = savedRangeRef.current;
    if (range && rangeIsInsideEditor(range)) {
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(range);
      return true;
    }
    placeCaretAtEnd();
    return true;
  }

  function insertHtmlAtSelection(html: string) {
    const editor = editorRef.current;
    if (!editor) return;
    restoreSelection();
    const sel = window.getSelection();
    const range = sel && sel.rangeCount > 0 ? sel.getRangeAt(0) : null;
    if (!range || !rangeIsInsideEditor(range)) {
      editor.insertAdjacentHTML("beforeend", html);
      syncDescriptionFromEditor();
      placeCaretAtEnd();
      return;
    }
    range.deleteContents();
    const fragment = range.createContextualFragment(html);
    const lastNode = fragment.lastChild;
    range.insertNode(fragment);
    if (lastNode) {
      const nextRange = document.createRange();
      nextRange.setStartAfter(lastNode);
      nextRange.collapse(true);
      sel?.removeAllRanges();
      sel?.addRange(nextRange);
      savedRangeRef.current = nextRange.cloneRange();
    }
    syncDescriptionFromEditor();
  }

  function exec(cmd: string, value?: string) {
    restoreSelection();
    document.execCommand(cmd, false, value);
    syncDescriptionFromEditor();
    saveSelection();
  }

  function onEditorInput() {
    syncDescriptionFromEditor();
    saveSelection();
  }

  function promptLink() {
    saveSelection();
    const rawUrl = window.prompt("URL du lien", "https://");
    if (!rawUrl || rawUrl === "https://") return;
    const url = normalizeUrl(rawUrl);
    restoreSelection();
    const sel = window.getSelection();
    if (sel && !sel.isCollapsed) {
      document.execCommand("createLink", false, url);
      syncDescriptionFromEditor();
      saveSelection();
      return;
    }
    insertHtmlAtSelection(`<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(url)}</a>`);
  }
  function openImagePicker() {
    saveSelection();
    setPickerOpen(true);
  }
  function insertImagesIntoEditor(urls: string[]) {
    if (urls.length === 0 || !editorRef.current) return;
    const html = urls
      .map((u) => `<p><img src="${escapeHtml(u)}" alt="" /></p><p><br></p>`)
      .join("");
    insertHtmlAtSelection(html);
  }

  async function uploadAndInsertFromDesc(files: FileList | File[]) {
    const arr = Array.from(files).filter((f) => IMAGE_TYPES.includes(f.type) && f.size <= IMAGE_MAX);
    if (arr.length === 0) {
      setUploadError("Format non supporté ou fichier > 5 Mo");
      return;
    }
    setUploadError(null);
    setDescUploading(true);
    try {
      const urls: string[] = [];
      for (const f of arr) urls.push(await uploadOne(f, "images"));
      insertImagesIntoEditor(urls);
    } catch (e: any) {
      setUploadError(e?.message ?? "Échec de l'upload");
    } finally {
      setDescUploading(false);
    }
  }
  function promptVideo() {
    saveSelection();
    const url = window.prompt("URL vidéo (YouTube/Vimeo embed) — laissez vide pour importer un fichier", "https://");
    if (url === null) return;
    if (url === "" || url === "https://") {
      descVideoInput.current?.click();
      return;
    }
    const html = `<div><iframe src="${escapeHtml(normalizeUrl(url))}" allowfullscreen></iframe></div><p><br></p>`;
    insertHtmlAtSelection(html);
  }
  async function uploadAndInsertVideo(files: FileList | File[]) {
    const arr = Array.from(files).filter((f) => f.type.startsWith("video/") && f.size <= 50 * 1024 * 1024);
    if (arr.length === 0) {
      setUploadError("Vidéo non supportée ou > 50 Mo");
      return;
    }
    setUploadError(null);
    setDescUploading(true);
    try {
      for (const f of arr) {
        const url = await uploadOne(f, "images");
        insertHtmlAtSelection(`<div><video src="${escapeHtml(url)}" controls></video></div><p><br></p>`);
      }
    } catch (e: any) {
      setUploadError(e?.message ?? "Échec de l'upload");
    } finally {
      setDescUploading(false);
    }
  }

  function setBlock(tag: string) {
    exec("formatBlock", tag);
  }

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

    const enabled_attributes: EnabledAttribute[] = Object.entries(enabled)
      .filter(([, values]) => values.length > 0)
      .map(([attribute_slug, values]) => ({ attribute_slug, values }));

    const variants: ProductVariantInput[] = variantRows.map((row) => {
      const d = variantData[row.key];
      return {
        sku: d?.sku ?? null,
        price: d?.price ?? null,
        stock: d?.stock ?? 0,
        options: row.options,
        image_url: null,
      };
    });

    const category = selectedCategory ? selectedCategory.name : String(f.get("category") || categoryText || "").trim();

    const values: ProductFormValues = {
      slug,
      name,
      category,
      category_id: categoryId,
      enabled_attributes,
      description,
      price: Number(f.get("price") || 0),
      old_price: f.get("old_price") ? Number(f.get("old_price")) : null,
      image_url: images[0] ?? null,
      images: images.slice(1),
      documents,
      stock: Number(f.get("stock") || 0),
      badge: String(f.get("badge") || "").trim() || null,
      highlights: highlights.split("\n").map((s) => s.trim()).filter(Boolean),
      is_new: isNew,
      is_featured: isFeatured,
      is_active: isActive,
      shipping_type: freeShipping ? "gratuit" : shippingType,
      shipping_cost: shippingType === "fixe" && !freeShipping ? Number(f.get("shipping_cost") || 0) : null,
      weight: f.get("weight") ? Number(f.get("weight")) : null,
      delivery_zones: String(f.get("delivery_zones") || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      estimated_delivery_time: String(f.get("estimated_delivery_time") || "").trim() || null,
      free_shipping: freeShipping,
      variants,

    };
    onSubmit(values);
  }


  const title = mode === "edit" ? "Modifier le produit" : "Ajouter un produit";

  return (
    <form onSubmit={handle} className="space-y-6">
      {/* Breadcrumb / title */}
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Tag className="h-4 w-4 text-accent" />
        <span>Produits</span>
        <span>›</span>
        <span className="font-semibold text-foreground text-base">{title}</span>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* -------- Main column -------- */}
        <div className="space-y-6 lg:col-span-2">
          {/* Titre + description */}
          <Card>
            <label className="text-sm font-medium">Titre</label>
            <input
              name="name"
              required
              defaultValue={initial?.name ?? ""}
              placeholder="T-shirt à manches courtes"
              className={`${inputCls} mt-1`}
            />

            <div className="mt-5">
              <label className="text-sm font-medium">Description</label>
              <div className="mt-1 overflow-hidden rounded-lg border border-input bg-white">
                {/* Toolbar fonctionnelle */}
                <div className="flex flex-wrap items-center gap-1 border-b border-border bg-muted/30 px-2 py-1.5 text-muted-foreground">
                  <button type="button" onMouseDown={keepEditorFocus} onClick={() => exec("removeFormat")} className="rounded p-1.5 hover:bg-muted" aria-label="Effacer le formatage" title="Effacer le formatage"><span className="text-xs">✨</span></button>
                  <select
                    onMouseDown={saveSelection}
                    onChange={(e) => { setBlock(e.target.value); e.currentTarget.selectedIndex = 0; }}
                    defaultValue=""
                    className="rounded bg-transparent px-2 py-1 text-xs outline-none"
                    title="Style de texte"
                  >
                    <option value="" disabled>Paragraphe</option>
                    <option value="p">Paragraphe</option>
                    <option value="h1">Titre 1</option>
                    <option value="h2">Titre 2</option>
                    <option value="h3">Titre 3</option>
                    <option value="blockquote">Citation</option>
                    <option value="pre">Code</option>
                  </select>
                  <span className="mx-1 h-4 w-px bg-border" />
                  <button type="button" onMouseDown={keepEditorFocus} onClick={() => exec("bold")} className="rounded p-1.5 hover:bg-muted" title="Gras"><Bold className="h-3.5 w-3.5" /></button>
                  <button type="button" onMouseDown={keepEditorFocus} onClick={() => exec("italic")} className="rounded p-1.5 hover:bg-muted" title="Italique"><Italic className="h-3.5 w-3.5" /></button>
                  <button type="button" onMouseDown={keepEditorFocus} onClick={() => exec("underline")} className="rounded p-1.5 hover:bg-muted" title="Souligné"><Underline className="h-3.5 w-3.5" /></button>
                  <label className="rounded p-1.5 hover:bg-muted cursor-pointer relative" title="Couleur du texte">
                    <span className="text-xs font-semibold">A</span>
                    <input
                      type="color"
                      onMouseDown={saveSelection}
                      onChange={(e) => exec("foreColor", e.target.value)}
                      className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                    />
                  </label>
                  <span className="mx-1 h-4 w-px bg-border" />
                  <button type="button" onMouseDown={keepEditorFocus} onClick={() => exec("justifyLeft")} className="rounded p-1.5 hover:bg-muted" title="Aligner à gauche"><AlignLeft className="h-3.5 w-3.5" /></button>
                  <button type="button" onMouseDown={keepEditorFocus} onClick={() => exec("insertUnorderedList")} className="rounded p-1.5 hover:bg-muted" title="Liste à puces"><span className="text-xs">•≡</span></button>
                  <button type="button" onMouseDown={keepEditorFocus} onClick={() => exec("insertOrderedList")} className="rounded p-1.5 hover:bg-muted" title="Liste numérotée"><span className="text-xs">1.</span></button>
                  <span className="mx-1 h-4 w-px bg-border" />
                  <button type="button" onMouseDown={keepEditorFocus} onClick={promptLink} className="rounded p-1.5 hover:bg-muted" title="Insérer un lien"><LinkIcon className="h-3.5 w-3.5" /></button>
                  <button type="button" onMouseDown={keepEditorFocus} onClick={openImagePicker} className="rounded p-1.5 hover:bg-muted" title="Choisir depuis la bibliothèque"><ImageIcon className="h-3.5 w-3.5" /></button>
                  <button
                    type="button"
                    onMouseDown={keepEditorFocus}
                    onClick={() => { saveSelection(); descImgInput.current?.click(); }}
                    disabled={descUploading}
                    className="rounded p-1.5 hover:bg-muted disabled:opacity-50"
                    title="Importer une image depuis mon ordinateur"
                  >
                    {descUploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                  </button>
                  <input
                    ref={descImgInput}
                    type="file"
                    accept={IMAGE_TYPES.join(",")}
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files) uploadAndInsertFromDesc(e.target.files);
                      e.target.value = "";
                    }}
                  />
                  <input
                    ref={descVideoInput}
                    type="file"
                    accept="video/*"
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files) uploadAndInsertVideo(e.target.files);
                      e.target.value = "";
                    }}
                  />
                  <button type="button" onMouseDown={keepEditorFocus} onClick={promptVideo} className="rounded p-1.5 hover:bg-muted" title="Insérer une vidéo (URL ou fichier)"><Video className="h-3.5 w-3.5" /></button>
                  <span className="mx-1 h-4 w-px bg-border" />
                  <button type="button" onMouseDown={keepEditorFocus} onClick={() => { exec("undo"); }} className="ml-auto rounded p-1.5 hover:bg-muted" title="Annuler"><MoreHorizontal className="h-3.5 w-3.5" /></button>
                  <button
                    type="button"
                    onMouseDown={keepEditorFocus}
                    onClick={() => {
                      if (!showHtml) syncDescriptionFromEditor();
                      setShowHtml((v) => !v);
                    }}
                    className={`rounded p-1.5 hover:bg-muted ${showHtml ? "bg-muted text-foreground" : ""}`}
                    title="Afficher le HTML"
                  >
                    <Code className="h-3.5 w-3.5" />
                  </button>
                </div>
                {showHtml ? (
                  <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    rows={10}
                    className="w-full resize-y bg-white px-3 py-2 font-mono text-xs outline-none"
                  />
                ) : (
                  <div
                    ref={editorRef}
                    contentEditable
                    suppressContentEditableWarning
                    onInput={onEditorInput}
                    onBlur={onEditorInput}
                    onKeyUp={saveSelection}
                    onMouseUp={saveSelection}
                    className="prose prose-sm min-h-[220px] max-w-none px-3 py-2 text-sm outline-none [&_a]:text-accent [&_a]:underline [&_blockquote]:border-l-2 [&_blockquote]:border-border [&_blockquote]:pl-3 [&_blockquote]:italic [&_h1]:text-xl [&_h1]:font-bold [&_h2]:text-lg [&_h2]:font-semibold [&_h3]:font-semibold [&_iframe]:aspect-video [&_iframe]:w-full [&_iframe]:rounded-xl [&_img]:my-3 [&_img]:max-w-full [&_img]:rounded-xl [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5 [&_video]:my-3 [&_video]:w-full [&_video]:rounded-xl"
                  />
                )}
              </div>
            </div>
          </Card>

          {/* Supports multimédias */}
          <Card title="Supports multimédias" action={
            <button type="button" onClick={() => imgInput.current?.click()} className="rounded-lg border border-border bg-white px-3 py-1.5 text-xs font-medium hover:bg-muted">
              Importer
            </button>
          }>
            <div
              onDrop={onDrop("img")}
              onDragOver={onDragOver}
              onClick={() => imgInput.current?.click()}
              className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-border bg-muted/20 px-4 py-10 text-center hover:border-accent hover:bg-muted/30"
            >
              <div className="flex items-center gap-3">
                <span className="rounded-lg border border-border bg-white px-3 py-1.5 text-xs font-medium">Importer</span>
                <span className="text-sm text-muted-foreground">Sélectionner un fichier existant</span>
              </div>
              <p className="text-xs text-muted-foreground">Accepte les images (JPG, PNG, GIF, WEBP, SVG — 5 Mo max)</p>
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
              <div className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-5">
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
          </Card>

          {/* Catégorie */}
          <Card title="Catégorie">
            {tree.length > 0 ? (
              <div className="space-y-2">
                <select
                  value={categoryId ?? ""}
                  onChange={(e) => setCategoryId(e.target.value || null)}
                  className={selectCls}
                >
                  <option value="">— Aucune / Personnalisée —</option>
                  {tree.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
                {!categoryId && (
                  <input
                    name="category"
                    value={categoryText}
                    onChange={(e) => setCategoryText(e.target.value)}
                    placeholder="Nom de catégorie personnalisé"
                    className={inputCls}
                  />
                )}
                {categoryId && (
                  <input type="hidden" name="category" value={selectedCategory?.name ?? ""} />
                )}
              </div>
            ) : (
              <input
                name="category"
                required
                value={categoryText}
                onChange={(e) => setCategoryText(e.target.value)}
                placeholder="Choisir une catégorie de produits"
                className={inputCls}
              />
            )}
            <p className="mt-2 text-xs text-muted-foreground">
              Choisissez une catégorie pour activer les options spécifiques (taille, couleur, pointure…).
            </p>
          </Card>

          {/* Options du produit — dynamique */}
          {selectedCategory && selectedCategory.attributes.length > 0 && (
            <Card title="Options du produit">
              <p className="mb-3 text-xs text-muted-foreground">
                Activez les options disponibles pour ce produit et cochez les valeurs proposées.
              </p>
              <div className="space-y-3">
                {selectedCategory.attributes.map((attr) => {
                  const isOn = attr.slug in enabled;
                  const selectedVals = enabled[attr.slug] ?? [];
                  const customVals = customValues[attr.slug] ?? [];
                  const allVals = [
                    ...attr.values.map((v) => ({ value: v.value, meta: v.meta })),
                    ...customVals,
                  ];
                  return (
                    <div key={attr.id} className="rounded-lg border border-border p-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <span className="text-sm font-medium">{attr.name}</span>
                          {attr.affects_variants && (
                            <span className="ml-2 rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                              variantes
                            </span>
                          )}
                        </div>
                        <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
                          <span>{isOn ? "Activé" : "Désactivé"}</span>
                          <span
                            onClick={() => toggleAttrEnabled(attr.slug)}
                            className={`relative inline-flex h-5 w-9 items-center rounded-full transition ${isOn ? "bg-primary" : "bg-muted"}`}
                          >
                            <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition ${isOn ? "translate-x-4" : "translate-x-0.5"}`} />
                          </span>
                        </label>
                      </div>
                      {isOn && (
                        <div className="mt-3">
                          <div className="flex flex-wrap gap-1.5">
                            {allVals.map((v) => {
                              const checked = selectedVals.includes(v.value);
                              return (
                                <button
                                  key={v.value}
                                  type="button"
                                  onClick={() => toggleAttrValue(attr.slug, v.value)}
                                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition ${checked ? "border-primary bg-primary text-primary-foreground" : "border-border bg-white hover:bg-muted"}`}
                                >
                                  {attr.input_type === "color" && v.meta?.hex && (
                                    <span className="h-3 w-3 rounded-full border border-white/40" style={{ backgroundColor: v.meta.hex }} />
                                  )}
                                  <span>{v.value}</span>
                                </button>
                              );
                            })}
                          </div>
                          <CustomValueInput
                            attrSlug={attr.slug}
                            inputType={attr.input_type}
                            onAdd={(v, meta) => addCustomValue(attr.slug, v, meta)}
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </Card>
          )}

          {/* Variantes générées */}
          {variantRows.length > 0 && (
            <Card title={`Variantes (${variantRows.length})`} action={<span className="text-xs text-muted-foreground">Stock & prix par combinaison</span>}>
              <div className="overflow-x-auto rounded-lg border border-border">
                <table className="w-full text-sm">
                  <thead className="bg-muted/30 text-xs text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2 text-left">Combinaison</th>
                      <th className="px-3 py-2 text-left">SKU</th>
                      <th className="px-3 py-2 text-right">Prix (override)</th>
                      <th className="px-3 py-2 text-right">Stock</th>
                    </tr>
                  </thead>
                  <tbody>
                    {variantRows.map((row) => {
                      const d = variantData[row.key] ?? { stock: 0, price: null, sku: null };
                      return (
                        <tr key={row.key} className="border-t border-border">
                          <td className="px-3 py-2">
                            <div className="flex flex-wrap gap-1">
                              {Object.entries(row.options).map(([k, v]) => (
                                <span key={k} className="rounded bg-muted px-1.5 py-0.5 text-xs">{v}</span>
                              ))}
                            </div>
                          </td>
                          <td className="px-3 py-2">
                            <input
                              type="text"
                              value={d.sku ?? ""}
                              onChange={(e) => setVariantData((p) => ({ ...p, [row.key]: { ...d, sku: e.target.value || null } }))}
                              placeholder="—"
                              className="w-28 rounded-md border border-input bg-white px-2 py-1 text-xs outline-none focus:border-accent"
                            />
                          </td>
                          <td className="px-3 py-2 text-right">
                            <input
                              type="number"
                              min={0}
                              value={d.price ?? ""}
                              onChange={(e) => setVariantData((p) => ({ ...p, [row.key]: { ...d, price: e.target.value === "" ? null : Number(e.target.value) } }))}
                              placeholder="Prix produit"
                              className="w-24 rounded-md border border-input bg-white px-2 py-1 text-right text-xs outline-none focus:border-accent"
                            />
                          </td>
                          <td className="px-3 py-2 text-right">
                            <input
                              type="number"
                              min={0}
                              value={d.stock}
                              onChange={(e) => setVariantData((p) => ({ ...p, [row.key]: { ...d, stock: Number(e.target.value || 0) } }))}
                              className="w-20 rounded-md border border-input bg-white px-2 py-1 text-right text-xs outline-none focus:border-accent"
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
          )}



          {/* Prix */}
          <Card title="Prix">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="text-xs font-medium text-muted-foreground">Prix *</label>
                <div className="relative mt-1">
                  <input name="price" type="number" min={0} required defaultValue={initial?.price ?? 0} className={`${inputCls} pr-14`} />
                  <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-muted-foreground">FCFA</span>
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Ancien prix (barré)</label>
                <div className="relative mt-1">
                  <input name="old_price" type="number" min={0} defaultValue={initial?.old_price ?? ""} className={`${inputCls} pr-14`} />
                  <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-muted-foreground">FCFA</span>
                </div>
              </div>
            </div>
          </Card>

          {/* Stock */}
          <Card title="Stock" action={
            <label className="flex cursor-pointer items-center gap-2 text-xs">
              <span className="text-muted-foreground">Stock suivi</span>
              <span
                onClick={() => setTrackStock((v) => !v)}
                className={`relative inline-flex h-5 w-9 items-center rounded-full transition ${trackStock ? "bg-primary" : "bg-muted"}`}
              >
                <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition ${trackStock ? "translate-x-4" : "translate-x-0.5"}`} />
              </span>
            </label>
          }>
            <div className="rounded-lg border border-border">
              <div className="flex items-center justify-between border-b border-border bg-muted/30 px-3 py-2 text-xs font-medium text-muted-foreground">
                <span>Emplacement de la boutique</span>
                <span>Quantité</span>
              </div>
              <div className="flex items-center justify-between px-3 py-2">
                <span className="text-sm">BabiShop — Abidjan</span>
                <input name="stock" type="number" min={0} defaultValue={initial?.stock ?? 0} className="w-24 rounded-md border border-input bg-white px-2 py-1 text-right text-sm outline-none focus:border-accent" />
              </div>
            </div>
          </Card>

          {/* Livraison & Expédition */}
          <Card title="Livraison & Expédition" action={<span className="text-xs text-muted-foreground">Par produit</span>}>
            <div className="space-y-4">
              <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-border bg-muted/20 p-3">
                <input
                  type="checkbox"
                  checked={freeShipping}
                  onChange={(e) => setFreeShipping(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-current"
                />
                <span className="text-sm">
                  Livraison gratuite pour ce produit
                  <span className="block text-xs text-muted-foreground">Aucun frais de livraison ne sera facturé.</span>
                </span>
              </label>

              <div>
                <label className="text-xs font-medium text-muted-foreground">Type de livraison</label>
                <select
                  value={freeShipping ? "gratuit" : shippingType}
                  disabled={freeShipping}
                  onChange={(e) => setShippingType(e.target.value as ProductFormValues["shipping_type"])}
                  className={`${selectCls} mt-1 disabled:opacity-60`}
                >
                  <option value="gratuit">Gratuit</option>
                  <option value="fixe">Montant fixe</option>
                  <option value="calcule">Calculé (frais globaux du site)</option>
                </select>
              </div>

              {!freeShipping && shippingType === "fixe" && (
                <div>
                  <label className="text-xs font-medium text-muted-foreground">Coût de livraison</label>
                  <div className="relative mt-1">
                    <input
                      name="shipping_cost"
                      type="number"
                      min={0}
                      defaultValue={initial?.shipping_cost ?? 0}
                      className={`${inputCls} pr-14`}
                    />
                    <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-muted-foreground">FCFA</span>
                  </div>
                </div>
              )}

              <div>
                <label className="text-xs font-medium text-muted-foreground">Poids (kg)</label>
                <input
                  name="weight"
                  type="number"
                  min={0}
                  step="0.01"
                  defaultValue={initial?.weight ?? ""}
                  className={`${inputCls} mt-1`}
                  placeholder="0.5"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-muted-foreground">Zones de livraison couvertes</label>
                <input
                  name="delivery_zones"
                  defaultValue={(initial?.delivery_zones ?? []).join(", ")}
                  className={`${inputCls} mt-1`}
                  placeholder="Abidjan, Bouaké, Yamoussoukro"
                />
                <p className="mt-1 text-xs text-muted-foreground">Séparez les villes/zones par des virgules.</p>
              </div>

              <div>
                <label className="text-xs font-medium text-muted-foreground">Délai estimé</label>
                <input
                  name="estimated_delivery_time"
                  defaultValue={initial?.estimated_delivery_time ?? ""}
                  className={`${inputCls} mt-1`}
                  placeholder="24-48h à Abidjan, 3-5 jours à l'intérieur du pays"
                />
              </div>
            </div>
          </Card>



          {/* Documents joints */}
          <Card title="Documents joints" action={<span className="text-xs text-muted-foreground">PDF, DOC, XLS — 10 Mo max</span>}>
            <div
              onDrop={onDrop("doc")}
              onDragOver={onDragOver}
              onClick={() => docInput.current?.click()}
              className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-border bg-muted/20 px-4 py-6 text-center hover:border-accent"
            >
              <FileText className="h-5 w-5 text-accent" />
              <p className="text-sm">Glissez-déposez vos documents ou <span className="font-medium text-accent">parcourir</span></p>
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
                      aria-label="Retirer"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {/* Points forts */}
          <Card title="Points forts" action={<span className="text-xs text-muted-foreground">un par ligne</span>}>
            <textarea rows={4} value={highlights} onChange={(e) => setHighlights(e.target.value)} className={inputCls} placeholder="Ex: Étanche&#10;Autonomie 24h&#10;Garantie 2 ans" />
          </Card>

          {/* Aperçu SEO */}
          <Card title="Aperçu sur les moteurs de recherche" action={<Pencil className="h-4 w-4 text-muted-foreground" />}>
            <p className="mb-3 text-xs text-muted-foreground">
              Ajoutez un titre et une URL pour voir comment ce produit apparaît sur Google.
            </p>
            <label className="text-xs font-medium text-muted-foreground">URL (slug)</label>
            <input name="slug" defaultValue={initial?.slug ?? ""} className={`${inputCls} mt-1`} placeholder="auto depuis le nom si vide" />
          </Card>
        </div>

        {/* -------- Sidebar -------- */}
        <aside className="space-y-6">
          {/* Statut */}
          <Card title="Statut">
            <div className="relative">
              <select
                value={isActive ? "actif" : "brouillon"}
                onChange={(e) => setIsActive(e.target.value === "actif")}
                className={selectCls}
              >
                <option value="actif">Actif</option>
                <option value="brouillon">Brouillon</option>
              </select>
            </div>
          </Card>

          {/* Publication */}
          <Card title="Publication" action={<Share2 className="h-4 w-4 text-muted-foreground" />}>
            <div className="space-y-2 text-sm">
              <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-border bg-white p-2.5 hover:bg-muted/40">
                <span>En vedette (accueil)</span>
                <input type="checkbox" checked={isFeatured} onChange={(e) => setIsFeatured(e.target.checked)} className="h-4 w-4 accent-accent" />
              </label>
              <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-border bg-white p-2.5 hover:bg-muted/40">
                <span>Nouveauté</span>
                <input type="checkbox" checked={isNew} onChange={(e) => setIsNew(e.target.checked)} className="h-4 w-4 accent-accent" />
              </label>
            </div>
          </Card>

          {/* Organisation */}
          <Card title="Organisation du produit" action={<Info className="h-4 w-4 text-muted-foreground" />}>
            <div className="space-y-3">
              <div>
                <label className="text-xs font-medium text-muted-foreground">Badge</label>
                <input name="badge" defaultValue={initial?.badge ?? ""} placeholder="Promo, Nouveau…" className={`${inputCls} mt-1`} />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Balises</label>
                <input placeholder="Ajouter balises (bientôt)" disabled className={`${inputCls} mt-1 cursor-not-allowed opacity-60`} />
              </div>
            </div>
          </Card>

          {/* Modèle */}
          <Card title="Modèle de thème">
            <select className={selectCls} defaultValue="default">
              <option value="default">Modèle par défaut : Produit</option>
            </select>
          </Card>
        </aside>
      </div>

      {/* Footer actions */}
      {uploading && (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Upload en cours...
        </p>
      )}
      {uploadError && <p className="text-sm text-destructive">{uploadError}</p>}
      {error && <p className="text-sm text-destructive">{error}</p>}

      <div className="sticky bottom-0 z-10 -mx-6 flex justify-end gap-2 border-t border-border bg-background/95 px-6 py-3 backdrop-blur">
        <button
          type="submit"
          disabled={submitting || uploading}
          className="rounded-lg bg-primary px-5 py-2 font-semibold text-primary-foreground shadow hover:opacity-90 disabled:opacity-60"
        >
          {submitting ? "Enregistrement..." : "Enregistrer"}
        </button>
      </div>

      {pickerOpen && (
        <ImagePickerModal
          onClose={() => setPickerOpen(false)}
          onConfirm={(urls) => {
            setPickerOpen(false);
            insertImagesIntoEditor(urls);
          }}
        />
      )}
    </form>
  );
}

/* ---------- Custom value input ---------- */

function CustomValueInput({
  attrSlug,
  inputType,
  onAdd,
}: {
  attrSlug: string;
  inputType: "select" | "color" | "text";
  onAdd: (value: string, meta?: any) => void;
}) {
  const [v, setV] = useState("");
  const [hex, setHex] = useState("#000000");
  return (
    <div className="mt-2 flex items-center gap-1.5">
      <input
        value={v}
        onChange={(e) => setV(e.target.value)}
        placeholder="+ Ajouter une valeur"
        className="w-40 rounded border border-input bg-white px-2 py-1 text-xs outline-none focus:border-accent"
      />
      {inputType === "color" && (
        <input type="color" value={hex} onChange={(e) => setHex(e.target.value)} className="h-7 w-7 cursor-pointer rounded border border-border" />
      )}
      <button
        type="button"
        disabled={!v.trim()}
        onClick={() => { onAdd(v.trim(), inputType === "color" ? { hex } : undefined); setV(""); }}
        className="rounded bg-primary px-2 py-1 text-xs text-primary-foreground disabled:opacity-50"
        aria-label={`Ajouter une valeur à ${attrSlug}`}
      >
        <Plus className="h-3 w-3" />
      </button>
    </div>
  );
}

/* ---------- Image Picker Modal ---------- */


type LibraryImage = { path: string; name: string; url: string; size: number; ext: string };

function ImagePickerModal({
  onClose,
  onConfirm,
}: {
  onClose: () => void;
  onConfirm: (urls: string[]) => void;
}) {
  const [items, setItems] = useState<LibraryImage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const { data, error } = await supabase.storage
        .from("products")
        .list("images", { limit: 200, sortBy: { column: "created_at", order: "desc" } });
      if (error) throw new Error(error.message);
      const files = (data ?? []).filter((f) => f.name && !f.name.endsWith("/"));
      const paths = files.map((f) => `images/${f.name}`);
      if (paths.length === 0) {
        setItems([]);
        return;
      }
      const { data: signed, error: sErr } = await supabase.storage
        .from("products")
        .createSignedUrls(paths, SIGNED_URL_TTL);
      if (sErr) throw new Error(sErr.message);
      const mapped: LibraryImage[] = files.map((f, i) => ({
        path: `images/${f.name}`,
        name: f.name,
        url: signed?.[i]?.signedUrl ?? "",
        size: (f as any).metadata?.size ?? 0,
        ext: (f.name.split(".").pop() ?? "").toUpperCase(),
      }));
      setItems(mapped.filter((m) => m.url));
    } catch (e: any) {
      setError(e?.message ?? "Erreur de chargement");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function toggle(url: string) {
    setSelected((p) => (p.includes(url) ? p.filter((u) => u !== url) : [...p, url]));
  }

  async function handleUpload(files: FileList | File[]) {
    const arr = Array.from(files);
    for (const f of arr) {
      if (!IMAGE_TYPES.includes(f.type)) {
        setError(`Format non supporté : ${f.name}`);
        return;
      }
      if (f.size > IMAGE_MAX) {
        setError(`${f.name} dépasse 5 Mo`);
        return;
      }
    }
    setUploading(true);
    setError(null);
    try {
      const newUrls: string[] = [];
      for (const f of arr) newUrls.push(await uploadOne(f, "images"));
      setSelected((p) => [...p, ...newUrls]);
      await load();
    } catch (e: any) {
      setError(e?.message ?? "Échec de l'upload");
    } finally {
      setUploading(false);
    }
  }

  const filtered = items.filter((it) => it.name.toLowerCase().includes(query.toLowerCase()));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-center justify-between border-b border-border px-6 py-4">
          <h2 className="text-lg font-semibold">Sélectionner une image</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-muted-foreground hover:bg-muted"
            aria-label="Fermer"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        <div className="border-b border-border px-6 py-4">
          <div className="flex items-center gap-2">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Rechercher des fichiers"
              className={`${inputCls} flex-1`}
            />
          </div>

          <div
            onDrop={(e) => {
              e.preventDefault();
              if (e.dataTransfer.files.length) handleUpload(e.dataTransfer.files);
            }}
            onDragOver={(e) => e.preventDefault()}
            className="mt-4 flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border bg-muted/20 px-4 py-8 text-center"
          >
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                disabled={uploading}
                className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow hover:opacity-90 disabled:opacity-60"
              >
                {uploading ? "Import..." : "Ajouter une image"}
              </button>
              <input
                ref={inputRef}
                type="file"
                accept={IMAGE_TYPES.join(",")}
                multiple
                className="hidden"
                onChange={(e) => e.target.files && handleUpload(e.target.files)}
              />
            </div>
            <p className="text-xs text-muted-foreground">Glisser-déposer des images (JPG, PNG, GIF, WEBP, SVG — 5 Mo max)</p>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4">
          {loading ? (
            <div className="flex items-center justify-center py-16 text-muted-foreground">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Chargement...
            </div>
          ) : error ? (
            <p className="text-sm text-destructive">{error}</p>
          ) : filtered.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">Aucune image dans la bibliothèque.</p>
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 md:grid-cols-6">
              {filtered.map((it) => {
                const isSel = selected.includes(it.url);
                return (
                  <button
                    type="button"
                    key={it.path}
                    onClick={() => toggle(it.url)}
                    className={`group relative flex flex-col overflow-hidden rounded-lg border-2 text-left transition ${
                      isSel ? "border-accent ring-2 ring-accent/30" : "border-border hover:border-accent/50"
                    }`}
                  >
                    <span className="absolute left-2 top-2 z-10 flex h-5 w-5 items-center justify-center rounded border border-border bg-white">
                      {isSel && <span className="h-3 w-3 rounded-sm bg-accent" />}
                    </span>
                    <div className="aspect-square w-full overflow-hidden bg-muted/30">
                      <img src={it.url} alt={it.name} className="h-full w-full object-cover" />
                    </div>
                    <div className="border-t border-border bg-white px-2 py-1.5">
                      <p className="truncate text-xs font-medium">{it.name.split("-").slice(2).join("-") || it.name}</p>
                      <p className="text-[10px] text-muted-foreground">{it.ext}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <footer className="flex items-center justify-end gap-2 border-t border-border px-6 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-border bg-white px-4 py-2 text-sm font-medium hover:bg-muted"
          >
            Annuler
          </button>
          <button
            type="button"
            disabled={selected.length === 0}
            onClick={() => onConfirm(selected)}
            className="rounded-lg bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground shadow hover:opacity-90 disabled:opacity-50"
          >
            Terminé{selected.length > 0 ? ` (${selected.length})` : ""}
          </button>
        </footer>
      </div>
    </div>
  );
}
