import { createFileRoute, useNavigate, Link, redirect } from "@tanstack/react-router";
import { SiteHeader, SiteFooter } from "@/components/SiteHeader";
import { supabase } from "@/integrations/supabase/client";
import { useState, type FormEvent } from "react";
import { z } from "zod";

export const Route = createFileRoute("/auth")({
  validateSearch: z.object({ redirect: z.string().optional(), mode: z.enum(["recovery"]).optional() }).parse,
  head: () => ({
    meta: [
      { title: "Connexion — BabiShop" },
      { name: "description", content: "Accédez à votre espace BabiShop." },
    ],
  }),
  beforeLoad: async ({ search }) => {
    if (search.mode === "recovery") return;
    const { data } = await supabase.auth.getSession();
    if (data.session) throw redirect({ to: search.redirect ?? "/compte" });
  },
  component: AuthPage,
});

function AuthPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"signin" | "signup" | "forgot" | "recovery">(
    search.mode === "recovery" ? "recovery" : "signin",
  );
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  async function onForgot(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const email = String(new FormData(e.currentTarget).get("email"));
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth?mode=recovery${search.redirect ? `&redirect=${encodeURIComponent(search.redirect)}` : ""}`,
      });
      if (error) throw error;
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur inconnue");
    } finally {
      setLoading(false);
    }
  }

  async function onRecovery(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const form = new FormData(e.currentTarget);
    const pwd = String(form.get("password"));
    const confirm = String(form.get("password_confirm"));
    if (pwd.length < 8 || !/[a-z]/.test(pwd) || !/[A-Z]/.test(pwd) || !/\d/.test(pwd)) {
      setError("Au moins 8 caractères, avec une minuscule, une majuscule et un chiffre.");
      return;
    }
    if (pwd !== confirm) { setError("Les deux mots de passe ne correspondent pas."); return; }
    const confirmed = window.confirm("Confirmer l'enregistrement du nouveau mot de passe ?");
    if (!confirmed) return;
    setLoading(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: pwd });
      if (error) throw /invalid|expired|no session/i.test(error.message) ? new Error("Lien expiré ou invalide. Relancez « Mot de passe oublié ? ».") : error;
      navigate({ to: search.redirect ?? "/compte" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur inconnue");
    } finally {
      setLoading(false);
    }
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email"));
    const password = String(form.get("password"));
    try {
      if (mode === "signup") {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: window.location.origin,
            data: { full_name: String(form.get("full_name") || "") },
          },
        });
        if (error) throw error;
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
      navigate({ to: search.redirect ?? "/compte" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur inconnue");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <div className="mx-auto max-w-md px-4 py-12">
        <h1 className="text-3xl font-bold">
          {mode === "signin" ? "Connexion" : mode === "signup" ? "Créer un compte" : mode === "forgot" ? "Mot de passe oublié" : "Nouveau mot de passe"}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {mode === "signin" && "Accédez à votre compte BabiShop."}
          {mode === "signup" && "Rejoignez BabiShop en quelques secondes."}
          {mode === "forgot" && "On vous envoie un lien pour choisir un nouveau mot de passe."}
          {mode === "recovery" && "Choisissez votre nouveau mot de passe."}
        </p>

        {mode === "forgot" && (
          <div className="mt-6 rounded-2xl border border-border bg-card p-6">
            {sent ? (
              <div className="text-sm">
                <p className="font-semibold text-[#16A34A]">✅ Email envoyé.</p>
                <p className="mt-2 text-muted-foreground">
                  Ouvrez votre boîte mail et cliquez sur « Réinitialiser le mot de passe ».
                  Pensez à vérifier vos spams.
                </p>
                <button type="button" onClick={() => { setMode("signin"); setSent(false); }} className="mt-4 font-semibold text-accent hover:underline">
                  ← Retour à la connexion
                </button>
              </div>
            ) : (
              <form onSubmit={onForgot} className="space-y-4">
                <div>
                  <label className="text-sm font-medium">Email</label>
                  <input name="email" type="email" required className="mt-1 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-accent" />
                </div>
                {error && <p className="text-sm text-destructive">{error}</p>}
                <button type="submit" disabled={loading} className="w-full rounded-lg bg-primary py-3 font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-60">
                  {loading ? "Envoi..." : "Envoyer le lien de réinitialisation"}
                </button>
                <button type="button" onClick={() => { setMode("signin"); setError(null); }} className="w-full text-center text-sm text-muted-foreground hover:text-accent">
                  ← Retour à la connexion
                </button>
              </form>
            )}
          </div>
        )}

        {mode === "recovery" && (
          <div className="mt-6 rounded-2xl border border-border bg-card p-6">
            <form onSubmit={onRecovery} className="space-y-4">
              <div>
                <label className="text-sm font-medium">Nouveau mot de passe</label>
                <input name="password" type="password" required minLength={8} autoComplete="new-password" className="mt-1 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-accent" />
              </div>
              <div>
                <label className="text-sm font-medium">Confirmer le mot de passe</label>
                <input name="password_confirm" type="password" required minLength={8} autoComplete="new-password" className="mt-1 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-accent" />
              </div>
              {error && <p className="text-sm text-destructive">{error}</p>}
              <button type="submit" disabled={loading} className="w-full rounded-lg bg-primary py-3 font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-60">
                {loading ? "..." : "Enregistrer le nouveau mot de passe"}
              </button>
            </form>
          </div>
        )}

        {(mode === "signin" || mode === "signup") && (
        <div className="mt-6 space-y-3 rounded-2xl border border-border bg-card p-6">
          <button
            type="button"
            disabled={loading}
            onClick={async () => {
              setError(null);
              setLoading(true);
              try {
                const { error } = await supabase.auth.signInWithOAuth({
                  provider: "google",
                  options: { redirectTo: window.location.origin + (search.redirect ?? "/compte") },
                });
                if (error) {
                  const msg = /provider is not enabled|Unsupported provider/i.test(error.message)
                    ? "Connexion Google indisponible pour le moment. Essayez par email ou réessayez plus tard."
                    : error.message;
                  setError(msg);
                  setLoading(false);
                }
              } catch (e) {
                setError(e instanceof Error ? e.message : "Erreur de connexion Google");
                setLoading(false);
              }
            }}
            className="flex w-full items-center justify-center gap-3 rounded-lg border border-input bg-background py-3 font-semibold hover:bg-muted disabled:opacity-60"
          >
            <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
              <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.4 29.3 35.5 24 35.5c-6.4 0-11.5-5.1-11.5-11.5S17.6 12.5 24 12.5c2.9 0 5.6 1.1 7.6 2.9l5.7-5.7C33.9 6.4 29.2 4.5 24 4.5 13.2 4.5 4.5 13.2 4.5 24S13.2 43.5 24 43.5 43.5 34.8 43.5 24c0-1.2-.1-2.4-.4-3.5z"/>
              <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.5 19 12.5 24 12.5c2.9 0 5.6 1.1 7.6 2.9l5.7-5.7C33.9 6.4 29.2 4.5 24 4.5 16.3 4.5 9.7 8.9 6.3 14.7z"/>
              <path fill="#4CAF50" d="M24 43.5c5.1 0 9.8-1.9 13.3-5l-6.1-5.1c-2 1.5-4.5 2.4-7.2 2.4-5.3 0-9.7-3.1-11.3-7.4l-6.5 5C9.6 39 16.2 43.5 24 43.5z"/>
              <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.3-2.3 4.2-4.1 5.5l6.1 5.1c-.4.4 6.7-4.9 6.7-14.6 0-1.2-.1-2.4-.4-3.5z"/>
            </svg>
            {loading ? "Redirection vers Google..." : "Continuer avec Google"}
          </button>
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <div className="h-px flex-1 bg-border" /> ou par email <div className="h-px flex-1 bg-border" />
          </div>
        <form onSubmit={onSubmit} className="space-y-4">
          {mode === "signup" && (
            <div>
              <label className="text-sm font-medium">Nom complet</label>
              <input name="full_name" required className="mt-1 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-accent" />
            </div>
          )}
          <div>
            <label className="text-sm font-medium">Email</label>
            <input name="email" type="email" required className="mt-1 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-accent" />
          </div>
          <div>
            <label className="text-sm font-medium">Mot de passe</label>
            <input name="password" type="password" required minLength={6} className="mt-1 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-accent" />
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-primary py-3 font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-60"
          >
            {loading ? "..." : mode === "signin" ? "Se connecter" : "Créer mon compte"}
          </button>
          <button
            type="button"
            onClick={() => { setMode(mode === "signin" ? "signup" : "signin"); setError(null); }}
            className="w-full text-center text-sm text-muted-foreground hover:text-accent"
          >
            {mode === "signin" ? "Pas de compte ? Créer un compte" : "Déjà un compte ? Se connecter"}
          </button>
          {mode === "signin" && (
            <button
              type="button"
              onClick={() => { setMode("forgot"); setError(null); setSent(false); }}
              className="w-full text-center text-sm font-semibold text-accent hover:underline"
            >
              Mot de passe oublié ?
            </button>
          )}
        </form>
        </div>
        )}

        <p className="mt-6 text-center text-sm">
          <Link to="/" className="text-muted-foreground hover:text-accent">← Retour à la boutique</Link>
        </p>
      </div>
      <SiteFooter />
    </div>
  );
}
