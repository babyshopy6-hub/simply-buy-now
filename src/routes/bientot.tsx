import { createFileRoute } from "@tanstack/react-router";
import { PageShell } from "@/components/PageShell";
import { Sparkles } from "lucide-react";

export const Route = createFileRoute("/bientot")({
  head: () => ({
    meta: [
      { title: "Bientôt disponibles — BabiShop" },
      { name: "description", content: "Découvrez en avant-première les produits qui arrivent bientôt chez BabiShop." },
      { property: "og:title", content: "Bientôt disponibles — BabiShop" },
      { property: "og:description", content: "Les prochains sacs et parfums à arriver chez BabiShop." },
    ],
  }),
  component: BientotPage,
});

const UPCOMING = [
  { name: "Cabas cuir grainé — nouvelle collection", eta: "Octobre 2026" },
  { name: "Parfum floral ambré 100 ml", eta: "Octobre 2026" },
  { name: "Sac à bandoulière vintage", eta: "Novembre 2026" },
  { name: "Coffret duo parfums homme", eta: "Novembre 2026" },
];

function BientotPage() {
  return (
    <PageShell
      eyebrow="Prochainement"
      title="Bientôt disponibles"
      subtitle="Les nouveautés qui arrivent dans les prochaines semaines."
    >
      <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-card">
        {UPCOMING.map((u) => (
          <li key={u.name} className="flex items-center justify-between gap-4 p-4">
            <div className="flex items-center gap-3">
              <Sparkles className="h-5 w-5 text-accent" />
              <span className="font-medium">{u.name}</span>
            </div>
            <span className="rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-primary">
              {u.eta}
            </span>
          </li>
        ))}
      </ul>
    </PageShell>
  );
}
