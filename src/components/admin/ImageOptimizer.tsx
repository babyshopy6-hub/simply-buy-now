import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ImageDown, Loader2, RefreshCw, Square, Undo2, Eye } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { prepareImage, uploadOptimizedImage } from "@/lib/image-optimizer";
import type { ImageKind } from "@/lib/image-optimizer-policy";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

type Entry = { key: string; id: string; label: string; kind: ImageKind; url: string };
type Result = { state: "done" | "skipped" | "error" | "restored"; message: string; before?: number; after?: number; replacement?: string };
type Preview = { entry: Entry; image: Awaited<ReturnType<typeof prepareImage>>; url: string };
const bytes = (n: number) => n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} Mo` : `${Math.round(n / 1024)} Ko`;

async function listImages() {
  const entries: Entry[] = [];
  for (let from = 0; ; from += 200) {
    const { data, error } = await supabase.from("products").select("id,name,image_url,images").order("id").range(from, from + 199);
    if (error) throw new Error(error.message);
    for (const product of data) {
      const urls = [...new Set([product.image_url, ...product.images].filter((u): u is string => !!u))];
      urls.forEach((url, i) => entries.push({ key: `product-${product.id}-${i}`, id: product.id, label: `${product.name} · ${i + 1}`, kind: "product", url }));
    }
    if (data.length < 200) break;
  }
  const { data: heroes, error } = await supabase.from("hero_settings").select("id,background_image_url,slides");
  if (error) throw new Error(error.message);
  for (const hero of heroes) {
    const slides = Array.isArray(hero.slides) ? hero.slides.filter((s): s is string => typeof s === "string") : [];
    [...new Set([hero.background_image_url, ...slides].filter(Boolean))].forEach((url, i) => entries.push({ key: `banner-${hero.id}-${i}`, id: hero.id, label: `Bannière · ${i + 1}`, kind: "banner", url }));
  }
  return entries.sort((a, b) => a.kind.localeCompare(b.kind));
}

// Read fresh references and use optimistic concurrency to avoid overwriting an admin edit.
async function replaceReference(entry: Entry, from: string, to: string) {
  const updated_at = new Date().toISOString();
  if (entry.kind === "product") {
    const { data: row, error } = await supabase.from("products").select("image_url,images,updated_at").eq("id", entry.id).single();
    if (error) throw new Error(error.message);
    if (row.image_url !== from && !row.images.includes(from)) throw new Error("Image modifiée ailleurs. Actualisez la liste.");
    const { data, error: saveError } = await supabase.from("products").update({ image_url: row.image_url === from ? to : row.image_url, images: row.images.map(u => u === from ? to : u), updated_at }).eq("id", entry.id).eq("updated_at", row.updated_at).select("id");
    if (saveError) throw new Error(saveError.message);
    if (!data.length) throw new Error("Produit modifié ailleurs. Réessayez après actualisation.");
  } else {
    const { data: row, error } = await supabase.from("hero_settings").select("background_image_url,slides,updated_at").eq("id", entry.id).single();
    if (error) throw new Error(error.message);
    const slides = Array.isArray(row.slides) ? row.slides : [];
    if (row.background_image_url !== from && !slides.includes(from)) throw new Error("Bannière modifiée ailleurs. Actualisez la liste.");
    const { data, error: saveError } = await supabase.from("hero_settings").update({ background_image_url: row.background_image_url === from ? to : row.background_image_url, slides: slides.map(u => u === from ? to : u), updated_at }).eq("id", entry.id).eq("updated_at", row.updated_at).select("id");
    if (saveError) throw new Error(saveError.message);
    if (!data.length) throw new Error("Bannière modifiée ailleurs. Réessayez après actualisation.");
  }
}

export function ImageOptimizer() {
  const qc = useQueryClient();
  const query = useQuery({ queryKey: ["admin", "image-optimizer"], queryFn: listImages });
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [results, setResults] = useState<Record<string, Result>>({});
  const [running, setRunning] = useState(false);
  const [active, setActive] = useState<string | null>(null);
  const [processed, setProcessed] = useState(0);
  const [total, setTotal] = useState(0);
  const [filter, setFilter] = useState<"all" | ImageKind>("all");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [notice, setNotice] = useState("");
  const stop = useRef(false);
  const entries = query.data ?? [];
  const visible = entries.filter(e => filter === "all" || e.kind === filter);
  const eligible = visible.filter(e => results[e.key]?.state !== "done");
  const jobs = entries.filter(e => selected.has(e.key) && results[e.key]?.state !== "done");
  const saved = Object.values(results).reduce((sum, r) => sum + (r.state === "done" ? (r.before ?? 0) - (r.after ?? 0) : 0), 0);

  useEffect(() => {
    if (!preview) return;
    return () => URL.revokeObjectURL(preview.url);
  }, [preview]);

  async function invalidate() {
    await qc.invalidateQueries({ predicate: q => q.queryKey[0] !== "admin" || q.queryKey[1] !== "image-optimizer" });
  }

  async function apply(entry: Entry, image: Awaited<ReturnType<typeof prepareImage>>) {
    if (!image.worthwhile) {
      setResults(r => ({ ...r, [entry.key]: { state: "skipped", message: "Déjà légère : original conservé", before: image.originalBytes, after: image.originalBytes } }));
      return;
    }
    const uploaded = await uploadOptimizedImage(image.blob, entry.kind);
    try {
      await replaceReference(entry, entry.url, uploaded.url);
    } catch (error) {
      await supabase.storage.from(uploaded.bucket).remove([uploaded.path]);
      throw error;
    }
    setResults(r => ({ ...r, [entry.key]: { state: "done", message: `${bytes(image.originalBytes)} → ${bytes(image.optimizedBytes)} · −${Math.round((1 - image.optimizedBytes / image.originalBytes) * 100)} %`, before: image.originalBytes, after: image.optimizedBytes, replacement: uploaded.url } }));
  }

  async function run() {
    setConfirm(false);
    setRunning(true);
    setProcessed(0);
    setTotal(jobs.length);
    stop.current = false;
    for (const entry of jobs) {
      if (stop.current) break;
      setActive(entry.key);
      try { await apply(entry, await prepareImage(entry.url, entry.kind)); }
      catch (error) { setResults(r => ({ ...r, [entry.key]: { state: "error", message: error instanceof Error ? error.message : "Échec de la compression" } })); }
      setProcessed(n => n + 1);
    }
    setActive(null);
    setRunning(false);
    await invalidate();
  }

  async function showPreview(entry: Entry) {
    setActive(entry.key);
    setNotice("");
    try {
      const image = await prepareImage(entry.url, entry.kind);
      setPreview({ entry, image, url: URL.createObjectURL(image.blob) });
    } catch (error) { setNotice(error instanceof Error ? error.message : "Aperçu indisponible"); }
    finally { setActive(null); }
  }

  async function restore(entry: Entry) {
    const replacement = results[entry.key]?.replacement;
    if (!replacement) return;
    setActive(entry.key);
    try {
      await replaceReference(entry, replacement, entry.url);
      setResults(r => ({ ...r, [entry.key]: { state: "restored", message: "Original restauré" } }));
      await invalidate();
    } catch (error) { setNotice(error instanceof Error ? error.message : "Restauration impossible"); }
    finally { setActive(null); }
  }

  const busy = running || active !== null;
  return <div className="space-y-6">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div><h1 className="text-2xl font-bold">Optimisation des images</h1><p className="mt-1 text-sm text-muted-foreground">Bannières et photos produits existantes</p></div>
      <Button variant="outline" disabled={busy} onClick={() => { setSelected(new Set()); setResults({}); query.refetch(); }}><RefreshCw /> Actualiser</Button>
    </header>
    <div className="border-y border-border py-4 text-sm text-muted-foreground">WebP haute qualité · bannières jusqu’à 1920 px · produits jusqu’à 1600 px. Les proportions et les originaux sont conservés. Seules les versions plus légères sont appliquées.</div>
    <div className="flex flex-wrap items-center gap-3">
      <label className="flex items-center gap-2 text-sm">Afficher<select aria-label="Type d’image" className="rounded-md border border-input bg-background p-2" value={filter} disabled={busy} onChange={e => setFilter(e.target.value as typeof filter)}><option value="all">Toutes les images</option><option value="banner">Bannières</option><option value="product">Produits</option></select></label>
      <Button variant="outline" disabled={busy || !eligible.length} onClick={() => setSelected(new Set(eligible.map(e => e.key)))}>Tout sélectionner</Button>
      <Button disabled={busy || !jobs.length} onClick={() => setConfirm(true)}><ImageDown /> Optimiser ({jobs.length})</Button>
      {running && <Button variant="outline" onClick={() => { stop.current = true; }}><Square /> Arrêter</Button>}
    </div>
    {(running || total > 0) && <div role="status" className="text-sm text-muted-foreground">{running ? "Traitement" : "Traitement terminé"} : {processed}/{total} · {bytes(saved)} économisés<progress className="mt-2 block h-2 w-full accent-primary" value={processed} max={total || 1} /></div>}
    {notice && <p role="alert" className="text-sm text-destructive">{notice}</p>}
    {query.isLoading && <div role="status" className="flex items-center gap-2 py-8 text-muted-foreground"><Loader2 className="animate-spin" /> Chargement des images…</div>}
    {query.isError && <p role="alert" className="text-destructive">Impossible de charger les images. Réessayez avec Actualiser.</p>}
    {!query.isLoading && !query.isError && !visible.length && <p className="py-8 text-muted-foreground">Aucune image.</p>}
    <ul className="divide-y divide-border">
      {visible.map(entry => {
        const result = results[entry.key];
        return <li key={entry.key} className="flex items-center gap-3 py-3">
          <Checkbox aria-label={`Sélectionner ${entry.label}`} checked={selected.has(entry.key)} disabled={busy || result?.state === "done"} onCheckedChange={checked => setSelected(s => { const n = new Set(s); if (checked) n.add(entry.key); else n.delete(entry.key); return n; })} />
          <img src={result?.state === "done" ? result.replacement : entry.url} alt={entry.label} loading="lazy" className="h-16 w-20 shrink-0 rounded-md border border-border object-contain" />
          <div className="min-w-0 flex-1"><p className="break-words text-sm font-medium">{entry.label}</p><p className={`mt-1 break-words text-xs ${result?.state === "error" ? "text-destructive" : "text-muted-foreground"}`}>{active === entry.key ? "Traitement en cours…" : result?.message ?? (entry.kind === "banner" ? "Bannière" : "Photo produit")}</p></div>
          {active === entry.key ? <Loader2 className="h-4 w-4 shrink-0 animate-spin" /> : result?.state === "done" ? <Button variant="ghost" size="icon" title="Restaurer l’original" aria-label={`Restaurer ${entry.label}`} disabled={busy} onClick={() => restore(entry)}><Undo2 /></Button> : <Button variant="ghost" size="icon" title="Comparer avant et après" aria-label={`Aperçu ${entry.label}`} disabled={busy} onClick={() => showPreview(entry)}><Eye /></Button>}
        </li>;
      })}
    </ul>
    <Dialog open={confirm} onOpenChange={setConfirm}><DialogContent><DialogHeader><DialogTitle>Optimiser {jobs.length} images ?</DialogTitle></DialogHeader><p className="text-sm text-muted-foreground">Les photos plus légères remplaceront les images affichées dans la boutique. Les fichiers originaux ne seront pas supprimés. Gardez cette page ouverte pendant le traitement.</p><div className="flex justify-end gap-2"><Button variant="outline" onClick={() => setConfirm(false)}>Annuler</Button><Button onClick={run}><ImageDown /> Optimiser</Button></div></DialogContent></Dialog>
    <Dialog open={!!preview} onOpenChange={open => { if (!open && !busy) setPreview(null); }}><DialogContent className="max-w-3xl"><DialogHeader><DialogTitle>Comparer les images</DialogTitle></DialogHeader>{preview && <><div className="grid grid-cols-2 gap-3">{[{ url: preview.entry.url, title: "Original", size: preview.image.originalBytes }, { url: preview.url, title: "Optimisé", size: preview.image.optimizedBytes }].map(p => <div key={p.title}><img src={p.url} alt={p.title} className="aspect-square w-full object-contain" /><p className="mt-2 text-sm">{p.title} · {bytes(p.size)}</p></div>)}</div><p className="text-sm text-muted-foreground">{preview.image.width} × {preview.image.height} px{!preview.image.worthwhile && " · Original déjà léger : il sera conservé."}</p><Button disabled={busy || !preview.image.worthwhile} onClick={async () => { setActive(preview.entry.key); try { await apply(preview.entry, preview.image); setPreview(null); await invalidate(); } catch (error) { setNotice(error instanceof Error ? error.message : "Enregistrement impossible"); } finally { setActive(null); } }}><ImageDown /> Appliquer cette image</Button></>}</DialogContent></Dialog>
  </div>;
}