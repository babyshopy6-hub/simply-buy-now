import { createFileRoute } from "@tanstack/react-router";
import { PageShell } from "@/components/PageShell";
import { SHOP } from "@/lib/products";
import { UserRound, Database, Megaphone, Lock, Trash2, Phone } from "lucide-react";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: "Politique de confidentialité — BabiShop" },
      { name: "description", content: "Comment BabiShop collecte, utilise et protège vos données personnelles : nom, téléphone, adresse de livraison, et mesure publicitaire." },
      { property: "og:title", content: "Politique de confidentialité — BabiShop" },
      { property: "og:description", content: "Quelles informations nous gardons, pourquoi, et comment demander leur suppression." },
      { name: "robots", content: "index, follow" },
    ],
  }),
  component: PrivacyPage,
});

const SECTIONS = [
  {
    icon: Database,
    title: "1. Ce que nous enregistrons",
    body: [
      "Quand vous commandez : votre nom, votre numéro de téléphone, votre ville ou commune, votre adresse de livraison, et le détail de votre commande (produits, options choisies, montant).",
      "Quand vous naviguez : les pages consultées et les produits vus, afin de comprendre ce qui intéresse nos clients et de corriger les blocages du site.",
      "Nous ne demandons ni pièce d'identité, ni numéro de carte bancaire.",
    ],
  },
  {
    icon: UserRound,
    title: "2. Pourquoi nous en avons besoin",
    body: [
      "Préparer votre commande, vous appeler pour la confirmer, et organiser la livraison jusqu'à chez vous.",
      "Assurer le service après-vente en cas de produit abîmé ou non conforme.",
      "Mesurer l'efficacité de nos publicités et améliorer le site.",
    ],
  },
  {
    icon: Megaphone,
    title: "3. Publicités et mesure d'audience",
    body: [
      "Nous utilisons un outil de mesure de Meta (Facebook et Instagram) pour savoir si nos annonces Facebook ont amené des visites et des commandes, et pour ajuster nos budgets.",
      "Cet outil dépose un petit élément de suivi dans votre navigateur et peut associer votre visite à votre compte Facebook si vous y êtes connecté. Ce choix se pilote aussi depuis les réglages de votre navigateur et de votre compte Facebook.",
    ],
  },
  {
    icon: Lock,
    title: "4. Qui peut voir vos informations",
    body: [
      "Notre équipe, pour préparer et livrer la commande, ainsi que le livreur ou la compagnie de transport que vous avez choisie — uniquement le nom, le téléphone, la ville et le colis nécessaire.",
      "Vos informations ne sont ni vendues, ni louées, ni échangées avec d'autres commerçants.",
    ],
  },
  {
    icon: Trash2,
    title: "5. Vos droits",
    body: [
      "Vous pouvez demander à consulter les informations que nous détenons sur vous, les faire corriger, ou demander leur suppression.",
      "Vous pouvez aussi refuser de laisser vos informations : la commande ne peut alors pas être livrée, mais vous pouvez nous écrire pour être retiré de nos listes de relance.",
      "Ces demandes se font simplement par e-mail ou par WhatsApp, sans justification.",
    ],
  },
];

function PrivacyPage() {
  return (
    <PageShell
      eyebrow="Informations légales"
      title="Politique de confidentialité"
      subtitle="Nous gardons le minimum nécessaire pour vous livrer et vous prévenir. Rien n'est vendu. Vous pouvez tout faire supprimer sur simple demande."
    >
      <div className="space-y-4">
        {SECTIONS.map((s) => (
          <section key={s.title} className="rounded-lg border border-border bg-card p-5 sm:p-6">
            <h2 className="flex items-center gap-2.5 text-base font-bold text-primary sm:text-lg">
              <s.icon className="h-5 w-5 shrink-0 text-accent" />
              {s.title}
            </h2>
            <ul className="mt-3 space-y-2 text-sm leading-relaxed text-muted-foreground">
              {s.body.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </section>
        ))}

        <section className="rounded-lg border border-accent/40 bg-secondary/40 p-5 sm:p-6">
          <h2 className="flex items-center gap-2.5 text-base font-bold text-primary sm:text-lg">
            <Phone className="h-5 w-5 shrink-0 text-accent" />
            Exercer vos droits
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Une demande de consultation, de correction ou de suppression ? Écrivez-nous, nous répondons rapidement.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <a
              href={`mailto:${SHOP.email}`}
              className="rounded-md bg-accent px-4 py-2 text-sm font-bold uppercase text-accent-foreground transition hover:brightness-110"
            >
              {SHOP.email}
            </a>
            <a
              href={`tel:${SHOP.phoneRaw}`}
              className="rounded-md border border-border bg-background px-4 py-2 text-sm font-semibold text-primary transition hover:border-accent"
            >
              Appeler {SHOP.phone}
            </a>
          </div>
        </section>

        <p className="px-1 text-xs text-muted-foreground/70">
          Dernière mise à jour : 16 octobre 2026.
        </p>
      </div>
    </PageShell>
  );
}
