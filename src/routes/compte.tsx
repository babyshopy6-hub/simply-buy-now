import { createFileRoute, Link } from "@tanstack/react-router";
import { PageShell } from "@/components/PageShell";
import { User, Package, MapPin, LogIn } from "lucide-react";

export const Route = createFileRoute("/compte")({
  head: () => ({
    meta: [
      { title: "Mon compte — BabiShop" },
      { name: "description", content: "Gérez vos commandes, vos adresses et vos informations personnelles." },
      { property: "og:title", content: "Mon compte — BabiShop" },
      { property: "og:description", content: "Espace client BabiShop." },
    ],
  }),
  component: ComptePage,
});

function ComptePage() {
  return (
    <PageShell
      eyebrow="Espace client"
      title="Mon compte"
      subtitle="Suivi de commande, adresses et coordonnées."
    >
      <div className="grid grid-cols-1 gap-6 md:grid-cols-[1fr_1.2fr]">
        <div className="rounded-lg border border-border bg-card p-6">
          <div className="mb-4 flex items-center gap-3">
            <LogIn className="h-5 w-5 text-accent" />
            <h2 className="text-lg font-semibold">Se connecter</h2>
          </div>
          <form className="space-y-3">
            <input
              type="email"
              placeholder="Adresse e-mail"
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-accent"
            />
            <input
              type="password"
              placeholder="Mot de passe"
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-accent"
            />
            <button
              type="button"
              className="w-full rounded-md bg-primary py-2.5 text-sm font-bold uppercase text-primary-foreground transition hover:bg-accent hover:text-accent-foreground"
            >
              Connexion
            </button>
          </form>
          <p className="mt-3 text-xs text-muted-foreground">
            Pas encore de compte ? Passez commande, un compte est créé automatiquement.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {[
            { icon: Package, title: "Mes commandes", desc: "Suivez l'état de vos commandes en cours." },
            { icon: MapPin, title: "Adresses", desc: "Enregistrez votre adresse de livraison." },
            { icon: User, title: "Profil", desc: "Nom, téléphone, e-mail." },
          ].map((c) => (
            <div key={c.title} className="rounded-lg border border-border bg-card p-5">
              <c.icon className="h-6 w-6 text-accent" />
              <h3 className="mt-3 font-semibold text-primary">{c.title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{c.desc}</p>
            </div>
          ))}
          <Link
            to="/contact"
            className="rounded-lg border border-dashed border-border bg-secondary p-5 text-sm hover:border-accent"
          >
            <p className="font-semibold text-primary">Besoin d'aide ?</p>
            <p className="mt-1 text-muted-foreground">Contactez notre service client.</p>
          </Link>
        </div>
      </div>
    </PageShell>
  );
}
