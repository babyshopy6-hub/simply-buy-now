import { createFileRoute } from "@tanstack/react-router";
import { PageShell } from "@/components/PageShell";
import { SHOP } from "@/lib/products";
import { Truck, MapPin, Clock, Wallet } from "lucide-react";

export const Route = createFileRoute("/livraison")({
  head: () => ({
    meta: [
      { title: "Livraison — BabiShop" },
      { name: "description", content: "Livraison 24h à Abidjan, 3-5 jours à l'intérieur du pays. Paiement à la livraison." },
      { property: "og:title", content: "Livraison — BabiShop" },
      { property: "og:description", content: "Livraison rapide à Abidjan, paiement cash à la réception." },
    ],
  }),
  component: LivraisonPage,
});

function LivraisonPage() {
  const items = [
    { icon: MapPin, title: "Zones couvertes", desc: "Toute la ville d'Abidjan et communes environnantes. Nous livrons aussi à l'intérieur du pays." },
    { icon: Clock, title: "Délais", desc: "24h à Abidjan, 3-5 jours à l'intérieur du pays, après confirmation de la commande par téléphone." },
    { icon: Wallet, title: "Frais", desc: `Frais fixes de ${SHOP.shippingFee.toLocaleString("fr-FR")} FCFA. Gratuit à partir de 150 000 FCFA d'achat.` },
    { icon: Truck, title: "Paiement à la livraison", desc: "Vous payez cash au livreur, à la réception de votre commande." },
  ];
  return (
    <PageShell
      eyebrow="Informations pratiques"
      title="Livraison à Abidjan"
      subtitle="Nous livrons chez vous rapidement. Vous ne payez qu'à la réception."
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {items.map((f) => (
          <div key={f.title} className="flex gap-4 rounded-lg border border-border bg-card p-5">
            <f.icon className="h-6 w-6 flex-shrink-0 text-accent" />
            <div>
              <h3 className="font-semibold text-primary">{f.title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{f.desc}</p>
            </div>
          </div>
        ))}
      </div>
    </PageShell>
  );
}
