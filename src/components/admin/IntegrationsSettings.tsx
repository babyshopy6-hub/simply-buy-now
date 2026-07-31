import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getVideoApiKeyStatus } from "@/lib/product-video.functions";
import { CheckCircle2, AlertCircle, Loader2, RefreshCw, KeyRound } from "lucide-react";

export function IntegrationsSettings() {
  const statusFn = useServerFn(getVideoApiKeyStatus);
  const q = useQuery({
    queryKey: ["admin", "openrouter-key-status"],
    queryFn: () => statusFn(),
  });

  const ok = q.data?.valid === true;
  const warn = q.data && !q.data.valid;

  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-border bg-card p-4">
        <div className="flex items-start gap-3">
          <KeyRound className="mt-0.5 h-5 w-5 text-accent" />
          <div className="flex-1">
            <h2 className="text-sm font-bold">Clé OpenRouter (génération vidéo IA)</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Pour des raisons de sécurité, la clé n'est jamais stockée en base de données : elle est
              enregistrée dans les secrets serveur du projet et n'est lisible que par le serveur.
            </p>

            <div className="mt-3 flex items-center gap-2 text-sm">
              {q.isLoading || q.isFetching ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                  <span className="text-muted-foreground">Vérification de la clé…</span>
                </>
              ) : q.isError ? (
                <>
                  <AlertCircle className="h-4 w-4 text-destructive" />
                  <span className="text-destructive">{(q.error as Error).message}</span>
                </>
              ) : (
                <>
                  {ok ? (
                    <CheckCircle2 className="h-4 w-4 text-primary" />
                  ) : (
                    <AlertCircle className="h-4 w-4 text-destructive" />
                  )}
                  <span className={ok ? "font-semibold text-primary" : "font-semibold text-destructive"}>
                    {q.data?.message}
                  </span>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => q.refetch()}
              disabled={q.isFetching}
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-2 text-sm font-semibold text-foreground hover:bg-muted disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${q.isFetching ? "animate-spin" : ""}`} />
              Revérifier la clé
            </button>

            {warn && (
              <div className="mt-3 rounded-lg border border-border bg-muted/40 p-3 text-xs text-muted-foreground">
                <p className="font-semibold text-foreground">Comment enregistrer la clé :</p>
                <ol className="mt-1 list-decimal space-y-1 pl-4">
                  <li>Récupérez une clé sur openrouter.ai → Keys (format <code>sk-or-v1-…</code>).</li>
                  <li>
                    Demandez dans le chat Lovable : « enregistre OPENROUTER_API_KEY » — un formulaire
                    sécurisé s'ouvre pour coller la valeur.
                  </li>
                  <li>Revenez ici et cliquez sur « Revérifier la clé ».</li>
                </ol>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
