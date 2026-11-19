import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { ArrowDown, ArrowUp, Film, Loader2, RefreshCw, Trash2, Upload } from "lucide-react";

const BUCKET = "product-gallery-videos";
const ACCEPT = ["video/mp4", "video/webm", "video/quicktime"];
const MAX = 50 * 1024 * 1024;

type Row = { id: string; storage_path: string | null; sort_order: number; url?: string };
const db = supabase as any;

export function ProductGalleryVideos({ productId }: { productId: string }) {
  const [rows, setRows] = useState<Row[]>([]);
  const [pending, setPending] = useState<{ file: File; preview: string; replaceId?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const replaceTarget = useRef<string | undefined>(undefined);

  async function load() {
    const { data, error } = await db
      .from("product_videos")
      .select("id, storage_path, sort_order")
      .eq("product_id", productId)
      .order("sort_order");
    if (error) return setError(error.message);
    const list = (data ?? []) as Row[];
    const paths = list.map((r) => r.storage_path).filter(Boolean) as string[];
    if (paths.length) {
      const { data: signed } = await supabase.storage.from(BUCKET).createSignedUrls(paths, 3600);
      for (const r of list) r.url = signed?.find((s) => s.path === r.storage_path)?.signedUrl ?? undefined;
    }
    setRows(list);
  }
  useEffect(() => { load(); }, [productId]);

  function pick(replaceId?: string) {
    replaceTarget.current = replaceId;
    input.current?.click();
  }

  function onFile(f?: File) {
    setError(null);
    if (!f) return;
    const okType = ACCEPT.includes(f.type) || /\.(mp4|webm|mov)$/i.test(f.name);
    if (!okType) return setError("Format non accepté. Utilisez MP4, WebM ou MOV.");
    if (f.size > MAX) return setError("Vidéo trop lourde (50 Mo maximum).");
    setPending({ file: f, preview: URL.createObjectURL(f), replaceId: replaceTarget.current });
  }

  async function save() {
    if (!pending) return;
    setBusy(true); setError(null);
    try {
      const ext = (pending.file.name.split(".").pop() || "mp4").toLowerCase();
      const path = `${productId}/${crypto.randomUUID()}.${ext}`;
      const { error: upErr } = await supabase.storage.from(BUCKET).upload(path, pending.file, {
        contentType: pending.file.type || "video/mp4",
        cacheControl: "31536000",
      });
      if (upErr) throw upErr;
      if (pending.replaceId) {
        const old = rows.find((r) => r.id === pending.replaceId);
        const { error: e } = await db.from("product_videos")
          .update({ storage_path: path, video_url: path, mime_type: pending.file.type })
          .eq("id", pending.replaceId);
        if (e) throw e;
        if (old?.storage_path) await supabase.storage.from(BUCKET).remove([old.storage_path]);
      } else {
        const next = rows.length ? Math.max(...rows.map((r) => r.sort_order)) + 1 : 0;
        const { error: e } = await db.from("product_videos").insert({
          product_id: productId, storage_path: path, video_url: path,
          mime_type: pending.file.type, sort_order: next,
        });
        if (e) throw e;
      }
      URL.revokeObjectURL(pending.preview);
      setPending(null);
      await load();
    } catch (e: any) {
      setError(e?.message ?? "Échec de l'enregistrement");
    } finally { setBusy(false); }
  }

  async function remove(r: Row) {
    if (!confirm("Supprimer cette vidéo ?")) return;
    setBusy(true);
    const { error: e } = await db.from("product_videos").delete().eq("id", r.id);
    if (!e && r.storage_path) await supabase.storage.from(BUCKET).remove([r.storage_path]);
    if (e) setError(e.message);
    await load(); setBusy(false);
  }

  async function move(i: number, dir: -1 | 1) {
    const j = i + dir;
    if (j < 0 || j >= rows.length) return;
    const a = rows[i], b = rows[j];
    setBusy(true);
    await db.from("product_videos").update({ sort_order: j }).eq("id", a.id);
    await db.from("product_videos").update({ sort_order: i }).eq("id", b.id);
    // normalise les autres
    await load(); setBusy(false);
  }

  return (
    <section className="mt-6 rounded-xl border border-border bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold"><Film className="h-4 w-4 text-accent" /> Vidéos de présentation</h2>
          <p className="text-xs text-muted-foreground">MP4, WebM ou MOV · 50 Mo max · affichées dans la galerie, après les photos.</p>
        </div>
        <button type="button" disabled={busy} onClick={() => pick()} className="inline-flex items-center gap-2 rounded-md bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50">
          <Upload className="h-4 w-4" /> Ajouter une vidéo
        </button>
        <input ref={input} type="file" accept="video/mp4,video/webm,video/quicktime,.mov" className="hidden"
          onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ""; }} />
      </div>

      {error && <p className="mt-3 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}

      {pending && (
        <div className="mt-4 rounded-lg border border-accent/40 bg-secondary/40 p-3">
          <p className="mb-2 text-sm font-semibold">{pending.replaceId ? "Aperçu du remplacement" : "Aperçu avant enregistrement"}</p>
          <video src={pending.preview} controls playsInline className="max-h-72 w-full rounded-md bg-black/80" />
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={save} disabled={busy} className="inline-flex items-center gap-2 rounded-md bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50">
              {busy && <Loader2 className="h-4 w-4 animate-spin" />} Enregistrer
            </button>
            <button type="button" disabled={busy} onClick={() => { URL.revokeObjectURL(pending.preview); setPending(null); }} className="rounded-md border border-border px-3 py-2 text-sm">Annuler</button>
          </div>
        </div>
      )}

      {rows.length === 0 && !pending ? (
        <p className="mt-4 text-sm text-muted-foreground">Aucune vidéo pour ce produit.</p>
      ) : (
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((r, i) => (
            <li key={r.id} className="rounded-lg border border-border p-2">
              {r.url ? <video src={r.url} controls preload="metadata" playsInline className="aspect-video w-full rounded-md bg-black/80" /> : <div className="aspect-video rounded-md bg-muted" />}
              <div className="mt-2 flex items-center justify-between text-xs">
                <span className="font-semibold">Vidéo {i + 1}</span>
                <div className="flex gap-1">
                  <button type="button" title="Monter" disabled={busy || i === 0} onClick={() => move(i, -1)} className="rounded p-1.5 hover:bg-muted disabled:opacity-30"><ArrowUp className="h-3.5 w-3.5" /></button>
                  <button type="button" title="Descendre" disabled={busy || i === rows.length - 1} onClick={() => move(i, 1)} className="rounded p-1.5 hover:bg-muted disabled:opacity-30"><ArrowDown className="h-3.5 w-3.5" /></button>
                  <button type="button" title="Remplacer" disabled={busy} onClick={() => pick(r.id)} className="rounded p-1.5 hover:bg-muted"><RefreshCw className="h-3.5 w-3.5" /></button>
                  <button type="button" title="Supprimer" disabled={busy} onClick={() => remove(r)} className="rounded p-1.5 text-destructive hover:bg-destructive/10"><Trash2 className="h-3.5 w-3.5" /></button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
