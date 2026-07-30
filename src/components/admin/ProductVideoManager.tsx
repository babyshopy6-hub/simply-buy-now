import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import {
  generateProductVideo,
  checkProductVideoStatus,
  getProductVideoState,
} from "@/lib/product-video.functions";
import { Video, Loader2, Download, RefreshCw, AlertCircle } from "lucide-react";

export function ProductVideoManager({ productId }: { productId: string }) {
  const genFn = useServerFn(generateProductVideo);
  const checkFn = useServerFn(checkProductVideoStatus);
  const stateFn = useServerFn(getProductVideoState);

  const stateQ = useQuery({
    queryKey: ["admin", "product-video", productId],
    queryFn: () => stateFn({ data: { productId } }),
  });

  const [prompt, setPrompt] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const pollRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (stateQ.data) {
      setStatus(stateQ.data.video_status ?? null);
      setVideoUrl(stateQ.data.video_url ?? null);
    }
  }, [stateQ.data]);

  useEffect(() => {
    if (status === "pending" || status === "processing") {
      pollRef.current = setTimeout(runCheck, 7000);
      return () => {
        if (pollRef.current) clearTimeout(pollRef.current);
      };
    }
  }, [status]);

  async function runCheck() {
    try {
      const r = await checkFn({ data: { productId } });
      setStatus(r.status);
      if (r.status === "completed" && "video_url" in r) setVideoUrl(r.video_url);
      if (r.status === "failed") setError("error" in r ? (r as any).error : "Génération échouée");
    } catch (e: any) {
      setError(e?.message ?? String(e));
      setStatus("failed");
    }
  }

  async function handleGenerate() {
    setError(null);
    setBusy(true);
    try {
      await genFn({ data: { productId, prompt } });
      setStatus("pending");
      setVideoUrl(null);
    } catch (e: any) {
      setError(e?.message ?? String(e));
    } finally {
      setBusy(false);
    }
  }

  const generating = status === "pending" || status === "processing";

  return (
    <section className="rounded-xl border border-border bg-card p-5">
      <div className="mb-3 flex items-center gap-2">
        <Video className="h-5 w-5 text-accent" />
        <h2 className="text-lg font-semibold">Génération vidéo IA</h2>
      </div>
      <p className="mb-3 text-sm text-muted-foreground">
        Génère une courte vidéo produit à partir d'un prompt (modèle google/veo-3.1-lite).
      </p>

      <label className="mb-1 block text-sm font-medium">Prompt</label>
      <textarea
        className="mb-3 min-h-[90px] w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
        placeholder="Ex: Plan cinématique d'une caméra de surveillance élégante posée sur un meuble, éclairage doux, ambiance moderne..."
        value={prompt}
        onChange={(e) => setPrompt(e.target.value)}
        disabled={generating || busy}
      />

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleGenerate}
          disabled={generating || busy || prompt.trim().length < 3}
          className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50"
        >
          {busy || generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Video className="h-4 w-4" />}
          {generating ? "Génération en cours..." : "Générer une vidéo"}
        </button>
        {generating && (
          <button
            type="button"
            onClick={runCheck}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm hover:bg-secondary"
          >
            <RefreshCw className="h-4 w-4" /> Actualiser
          </button>
        )}
        {status && (
          <span className="text-xs text-muted-foreground">
            Statut : <b>{status}</b>
          </span>
        )}
      </div>

      {error?.includes("MISSING_OPENROUTER_KEY") && (
        <div className="mt-3 rounded-lg border border-amber-400/50 bg-amber-50 p-3 text-sm text-amber-900">
          <p className="font-semibold">Clé API vidéo manquante</p>
          <p className="mt-1">
            La génération vidéo nécessite une clé <code>OPENROUTER_API_KEY</code> côté serveur. Elle n'est pas encore
            configurée pour ce projet.
          </p>
          <ol className="mt-2 list-decimal space-y-1 pl-5">
            <li>Crée une clé sur openrouter.ai (Keys).</li>
            <li>Demande à Lovable de l'enregistrer dans les secrets du projet.</li>
            <li>Reviens ici et relance la génération.</li>
          </ol>
        </div>
      )}

      {error && !error.includes("MISSING_OPENROUTER_KEY") && (
        <div className="mt-3 flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div className="flex-1">
            <div className="font-medium">Erreur</div>
            <div className="break-words">{error}</div>
          </div>
          <button
            type="button"
            onClick={() => { setError(null); handleGenerate(); }}
            className="rounded border border-destructive/40 px-2 py-1 text-xs hover:bg-destructive/20"
          >
            Réessayer
          </button>
        </div>
      )}

      {status === "completed" && videoUrl && (
        <div className="mt-4 space-y-3">
          <video src={videoUrl} controls className="w-full max-w-xl rounded-lg border border-border" />
          <a
            href={videoUrl}
            download
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-accent-foreground"
          >
            <Download className="h-4 w-4" /> Télécharger la vidéo
          </a>
        </div>
      )}
    </section>
  );
}
