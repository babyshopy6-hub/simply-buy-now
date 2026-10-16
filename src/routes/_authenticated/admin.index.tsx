import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { adminListOrders, adminListProducts } from "@/lib/admin.functions";
import { formatFCFA } from "@/lib/products";
import { useSession } from "@/lib/auth";
import { Package, ShoppingBag, Clock, CheckCircle2, UserCircle2 } from "lucide-react";
import { ChangePasswordCard } from "@/components/admin/ChangePasswordCard";

export const Route = createFileRoute("/_authenticated/admin/")({
  component: Dashboard,
});

function Dashboard() {
  const listOrders = useServerFn(adminListOrders);
  const listProducts = useServerFn(adminListProducts);
  const session = useSession();
  const { data: orders = [] } = useQuery({ queryKey: ["admin", "orders"], queryFn: () => listOrders() });
  const { data: products = [] } = useQuery({ queryKey: ["admin", "products"], queryFn: () => listProducts() });

  const revenue = orders.filter((o: any) => o.status === "livree").reduce((s: number, o: any) => s + (o.total || 0), 0);
  const pending = orders.filter((o: any) => o.status === "nouvelle").length;
  const activeProducts = products.filter((p: any) => p.is_active).length;

  const cards = [
    { label: "Commandes totales", value: orders.length, icon: ShoppingBag, color: "bg-primary text-primary-foreground" },
    { label: "En attente", value: pending, icon: Clock, color: "bg-accent text-accent-foreground" },
    { label: "Produits actifs", value: activeProducts, icon: Package, color: "bg-secondary" },
    { label: "Chiffre d'affaires (livrées)", value: formatFCFA(revenue), icon: CheckCircle2, color: "bg-secondary" },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Tableau de bord</h1>

      <div className="rounded-xl border border-border bg-card p-5">
        <div className="flex items-center gap-2">
          <UserCircle2 className="h-5 w-5 text-accent" />
          <h2 className="font-semibold">Mon compte</h2>
        </div>
        <dl className="mt-3 grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-xs uppercase tracking-wide text-muted-foreground">Email</dt>
            <dd className="mt-0.5 break-all font-medium">{session?.user.email ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-muted-foreground">Identifiant du compte</dt>
            <dd className="mt-0.5 break-all font-mono text-xs">{session?.user.id ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-muted-foreground">Rôle</dt>
            <dd className="mt-0.5">
              <span className="rounded bg-accent px-2 py-0.5 text-xs font-semibold text-accent-foreground">Admin</span>
            </dd>
          </div>
        </dl>
      </div>
      <ChangePasswordCard email={session?.user.email} />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <div key={c.label} className={`rounded-xl border border-border p-4 ${c.color}`}>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide opacity-80">{c.label}</span>
              <c.icon className="h-4 w-4 opacity-80" />
            </div>
            <p className="mt-2 text-2xl font-bold">{c.value}</p>
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-border bg-card p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-semibold">Commandes récentes</h2>
          <Link to="/admin/commandes" className="text-sm text-accent hover:underline">Voir tout</Link>
        </div>
        <div className="divide-y divide-border">
          {orders.slice(0, 5).map((o: any) => (
            <div key={o.id} className="flex items-center justify-between py-2 text-sm">
              <div>
                <span className="font-mono">{o.order_number}</span>
                <span className="ml-2 text-muted-foreground">{o.customer_name}</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="rounded bg-secondary px-2 py-0.5 text-xs">{o.status}</span>
                <span className="font-semibold">{formatFCFA(o.total)}</span>
              </div>
            </div>
          ))}
          {orders.length === 0 && <p className="py-4 text-sm text-muted-foreground">Aucune commande pour le moment.</p>}
        </div>
      </div>
    </div>
  );
}
