import { createFileRoute } from "@tanstack/react-router";
import { PageShell } from "@/components/PageShell";
import { SHOP } from "@/lib/products";
import { Scale, ShoppingCart, Wallet, Truck, PackageSearch, ShieldCheck, UserRound, Landmark, Phone } from "lucide-react";

export const Route = createFileRoute("/conditions")({
  head: () => ({
    meta: [
      { title: "Conditions d'utilisation — BabiShop" },
      { name: "description", content: "Conditions d'utilisation de BabiShop : commande, paiement à la livraison, livraison à Abidjan et à l'intérieur de la Côte d'Ivoire, retours et données personnelles." },
      { property: "og:title", content: "Conditions d'utilisation — BabiShop" },
      { property: "og:description", content: "Comment commander, payer et vous faire livrer chez BabiShop, ainsi que vos droits en cas de souci." },
      { name: "robots", content: "index, follow" },
    ],
  }),
  component: ConditionsPage,
});

const SECTIONS = [
  {
    icon: Scale,
    title: "1. Qui édite ce site",
    body: [
      "Ce site est exploité par BabiShop, boutique en ligne basée à Abidjan, Côte d'Ivoire.",
      `Contact : ${SHOP.phone} (téléphone et WhatsApp) — ${SHOP.email}.`,
      "En commandant sur le site, vous acceptez les présentes conditions d'utilisation. Si vous n'êtes pas d'accord avec l'une d'elles, merci de ne pas passer commande et de nous écrire pour en discuter.",
    ],
  },
  {
    icon: ShoppingCart,
    title: "2. Produits, prix et disponibilité",
    body: [
      "Les prix affichés sont en francs CFA (FCFA) et incluent les taxes applicables. Ils peuvent être modifiés à tout moment ; le prix retenu est celui affiché au moment où vous validez votre commande.",
      "Les photos et descriptions présentent le produit le plus fidèlement possible. De légères différences de teinte ou de finition peuvent exister selon l'écran et la fabrication.",
      "Certains articles sont disponibles en quantité limitée. Si un produit commandé n'est plus disponible, nous vous contactons pour vous proposer un article équivalent ou l'annulation sans frais de la commande.",
    ],
  },
  {
    icon: Wallet,
    title: "3. Passer commande",
    body: [
      "Vous pouvez commander directement depuis la fiche produit, sans créer de compte. Il suffit d'indiquer votre nom, votre téléphone, votre ville et l'option de livraison souhaitée.",
      "Après validation, nous vous rappelons par téléphone ou WhatsApp pour confirmer la commande, vérifier l'adresse et fixer le rendez-vous de livraison. La commande n'est considérée comme confirmée qu'après cet échange.",
      "Les informations que vous indiquez doivent être exactes. Une adresse ou un numéro erroné peut retarder ou empêcher la livraison.",
    ],
  },
  {
    icon: Truck,
    title: "4. Livraison et délais",
    body: [
      "Livraison à Abidjan : sous 24 à 48h, 2 000 FCFA.",
      "Livraison à l'intérieur du pays : sous 3 à 5 jours, 3 000 FCFA, par compagnie de transport ou par nos soins.",
      "Le montant exact des frais de livraison s'affiche dans le récapitulatif avant que vous validiez la commande, et il est ajouté au total à payer.",
      "Les délais sont indicatifs et peuvent être rallongés par les fêtes, les intempéries ou les contraintes du transporteur.",
    ],
  },
  {
    icon: PackageSearch,
    title: "5. Réception et paiement",
    body: [
      "Par défaut, vous payez à la livraison, en espèces, au moment où le livreur vous remet la commande. Vous pouvez examiner le produit avant de payer.",
      "Si l'article ne correspond pas à votre commande (mauvais modèle, couleur, taille ou produit abîmé), vous êtes libre de le refuser : vous ne payez rien et le produit repart avec le livreur.",
      "Un accord peut être trouvé pour un paiement mobile (Orange Money, MTN MoMo, Wave) ; ce mode de paiement est alors convenu avec notre service client avant l'expédition.",
    ],
  },
  {
    icon: ShieldCheck,
    title: "6. Retours et garantie",
    body: [
      "Signalez tout souci dans les 48 heures suivant la réception, par WhatsApp ou par e-mail, avec une photo du produit concerné.",
      "Un article défectueux ou non conforme est échangé ou remboursé dès vérification. Les articles abîmés par une utilisation normale ou une chute ne sont pas pris en charge.",
      "Pour un échange, le produit doit revenir complet, avec ses accessoires, dans son état d'origine.",
    ],
  },
  {
    icon: UserRound,
    title: "7. Vos informations personnelles",
    body: [
      "Nous collectons uniquement ce qui est nécessaire pour vous livrer et vous contacter : nom, téléphone, ville et adresse de livraison, contenu de la commande.",
      "Ces informations servent à préparer la commande, organiser la livraison et assurer le service après-vente. Elles ne sont pas vendues à des tiers.",
      "Vous pouvez demander la consultation, la correction ou la suppression de vos informations en écrivant à " + SHOP.email + ".",
    ],
  },
  {
    icon: Landmark,
    title: "8. Droit applicable",
    body: [
      "Les présentes conditions sont régies par le droit ivoirien. En cas de litige, une recherche de solution à l'amiable est privilégiée ; à défaut, les tribunaux d'Abidjan sont compétents.",
      "Le logo, les visuels et les textes du site appartiennent à BabiShop et ne peuvent être réutilisés sans autorisation.",
    ],
  },
];

function ConditionsPage() {
  return (
    <PageShell
      eyebrow="Informations légales"
      title="Conditions d'utilisation"
      subtitle="Comment commander, payer, être livré et que faire en cas de souci. En résumé : vous ne payez qu'à la réception, et vous pouvez refuser un produit qui ne convient pas."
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
            Une question sur ces conditions ?
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Écrivez-nous ou appelez-nous, nous répondons rapidement en français.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <a
              href={`tel:${SHOP.phoneRaw}`}
              className="rounded-md bg-accent px-4 py-2 text-sm font-bold uppercase text-accent-foreground transition hover:brightness-110"
            >
              Appeler {SHOP.phone}
            </a>
            <a
              href={`mailto:${SHOP.email}`}
              className="rounded-md border border-border bg-background px-4 py-2 text-sm font-semibold text-primary transition hover:border-accent"
            >
              {SHOP.email}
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
