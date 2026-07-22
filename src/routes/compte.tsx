import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { PageShell } from "@/components/PageShell";
import { useSession } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { amIAdmin } from "@/lib/admin.functions";
import { User, Package, LogIn, LogOut, ShieldCheck } from "lucide-react";

export const Route = createFileRoute("/compte")({
  head: () => ({
    meta: [
      { title: "Mon compte — BabiShop" },
      { name: "description", content: "Gérez vos commandes et vos informations personnelles." },
      { property: "og:title", content: "Mon compte — BabiShop" },
      { property: "og:description", content: "Espace client BabiShop." },
    ],
  }),
  component: ComptePage,
});

function ComptePage() {
  const session = useSession();
  const navigate = useNavigate();
  const check = useServerFn(amIAdmin);
  const { data: adminData } = useQuery({
    queryKey: ["amIAdmin"],
    queryFn: () => check(),
    enabled: !!session,
  });

  if (session === undefined) {
    return <PageShell eyebrow="Espace client" title="Mon compte"><p className="text-muted-foreground">Chargement...</p></PageShell>;
  }

  if (!session) {
    return (
      <PageShell eyebrow="Espace client" title="Mon compte" subtitle="Connectez-vous pour accéder à votre espace.">
        <div className="mx-auto max-w-md rounded-xl border border-border bg-card p-6 text-center">
          <LogIn className="mx-auto h-8 w-8 text-accent" />
          <p className="mt-3 text-sm text-muted-foreground">Vous n'êtes pas connecté.</p>
          <Link to="/auth" className="mt-4 inline-block rounded-lg bg-primary px-6 py-2.5 font-semibold text-primary-foreground hover:opacity-90">
            Se connecter / Créer un compte
          </Link>
        </div>
      </PageShell>
    );
  }

  return (
    <PageShell eyebrow="Espace client" title="Mon compte" subtitle={`Bienvenue, ${session.user.email}`}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-lg border border-border bg-card p-5">
          <User className="h-6 w-6 text-accent" />
          <h3 className="mt-3 font-semibold text-primary">Profil</h3>
          <p className="mt-1 text-sm text-muted-foreground break-all">{session.user.email}</p>
        </div>
        <div className="rounded-lg border border-border bg-card p-5">
          <Package className="h-6 w-6 text-accent" />
          <h3 className="mt-3 font-semibold text-primary">Mes commandes</h3>
          <p className="mt-1 text-sm text-muted-foreground">Bientôt disponible.</p>
        </div>
        {adminData?.isAdmin && (
          <Link to="/admin" className="rounded-lg border-2 border-accent bg-accent/10 p-5 hover:bg-accent/20">
            <ShieldCheck className="h-6 w-6 text-accent" />
            <h3 className="mt-3 font-semibold text-primary">Administration</h3>
            <p className="mt-1 text-sm text-muted-foreground">Gérer produits, commandes et paramètres.</p>
          </Link>
        )}
      </div>
      <button
        onClick={async () => { await supabase.auth.signOut(); navigate({ to: "/" }); }}
        className="mt-6 inline-flex items-center gap-2 rounded-lg border border-border bg-card px-4 py-2 text-sm font-semibold hover:bg-secondary"
      >
        <LogOut className="h-4 w-4" /> Se déconnecter
      </button>
    </PageShell>
  );
}
