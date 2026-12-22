import { createFileRoute, Outlet, Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { amIAdmin } from "@/lib/admin.functions";
import { adminListLeads } from "@/lib/tracking.functions";
import { supabase } from "@/integrations/supabase/client";
import { LayoutDashboard, Package, ShoppingBag, Settings, LogOut, Store, Image as ImageIcon, Users, Tags, UserPlus, Truck } from "lucide-react";
import { InstallAdmin } from "@/components/admin/InstallAdmin";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({
    meta: [
      { title: "Admin — BabiShop" },
      { name: "robots", content: "noindex" },
      { name: "description", content: "Gestion de votre boutique BabiShop." },
      { property: "og:title", content: "Admin — BabiShop" },
      { property: "og:description", content: "Gestion de votre boutique BabiShop." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-title", content: "BabiShop Admin" },
    ],
    links: [
      // use-credentials : le navigateur envoie le laissez-passer du lien secret avec la demande du manifeste.
      { rel: "manifest", href: "/admin.webmanifest", crossOrigin: "use-credentials" },
      { rel: "apple-touch-icon", href: "/admin-icon-180.png" },
    ],
  }),
  component: AdminLayout,
});

function AdminLayout() {
  const check = useServerFn(amIAdmin);
  const { data, isLoading } = useQuery({ queryKey: ["amIAdmin"], queryFn: () => check() });
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const listLeads = useServerFn(adminListLeads);
  const { data: leads } = useQuery({
    queryKey: ["admin", "leads"],
    queryFn: () => listLeads(),
    refetchInterval: 60000,
    enabled: !!data?.isAdmin,
  });
  const leadsBadge =
    (leads?.accounts ?? []).filter((a: any) => !a.contacted_at).length +
    (leads?.carts ?? []).filter((c: any) => !c.order_number && !c.contacted_at && (c.items?.length ?? 0) > 0).length;

  if (isLoading) return <div className="p-10 text-center text-muted-foreground">Vérification...</div>;
  if (data && data.gate === false) {
    // Arrivé ici sans le lien secret : on fait comme si la page n'existait pas.
    return (
      <div className="mx-auto max-w-md p-10 text-center">
        <h1 className="text-2xl font-bold">Page introuvable</h1>
        <p className="mt-3 text-muted-foreground">Cette page n'existe pas.</p>
        <Link to="/" className="mt-6 inline-block rounded-lg bg-primary px-4 py-2 text-primary-foreground">Retour à la boutique</Link>
      </div>
    );
  }
  if (!data?.isAdmin) {
    return (
      <div className="mx-auto max-w-md p-10 text-center">
        <h1 className="text-2xl font-bold">Accès refusé</h1>
        <p className="mt-3 text-muted-foreground">Vous n'avez pas les droits d'administration.</p>
        <Link to="/" className="mt-6 inline-block rounded-lg bg-primary px-4 py-2 text-primary-foreground">Retour</Link>
      </div>
    );
  }

  const nav = [
    { to: "/admin" as const, label: "Tableau de bord", icon: LayoutDashboard, exact: true },
    { to: "/admin/produits" as const, label: "Produits", icon: Package },
    { to: "/admin/attributs" as const, label: "Attributs", icon: Tags },
    { to: "/admin/commandes" as const, label: "Commandes", icon: ShoppingBag },
    { to: "/admin/utilisateurs" as const, label: "Utilisateurs", icon: Users },
    { to: "/admin/visiteurs" as const, label: "Visiteurs & relances", icon: UserPlus, badge: leadsBadge },
    { to: "/admin/hero" as const, label: "Hero Banner", icon: ImageIcon },
    { to: "/admin/images" as const, label: "Optimiser les images", icon: ImageIcon },
    { to: "/admin/livraison" as const, label: "Livraison & zones", icon: Truck },

    { to: "/admin/parametres" as const, label: "Paramètres", icon: Settings },
  ];

  async function signOut() {
    await supabase.auth.signOut();
    navigate({ to: "/" });
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-primary text-primary-foreground">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="rounded bg-accent px-2 py-1 text-xs font-bold text-accent-foreground">ADMIN</span>
            <span className="font-bold">BabiShop</span>
          </div>
          <div className="flex items-center gap-3">
            <Link to="/" className="inline-flex items-center gap-1.5 text-sm hover:text-accent">
              <Store className="h-4 w-4" /> Voir la boutique
            </Link>
            <button onClick={signOut} className="inline-flex items-center gap-1.5 text-sm hover:text-accent">
              <LogOut className="h-4 w-4" /> Déconnexion
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-4 py-6 md:grid-cols-[220px_1fr]">
        <aside className="min-w-0 space-y-3 md:h-fit">
          <InstallAdmin />
          <nav className="flex gap-1 overflow-x-auto border-b border-border pb-2 md:block md:space-y-1 md:border-b-0">
            {nav.map((n) => {
              const active = n.exact ? pathname === n.to : pathname.startsWith(n.to);
              return (
                <Link
                  key={n.to}
                  to={n.to}
                  className={`flex shrink-0 items-center gap-2 whitespace-nowrap rounded-md px-3 py-2 text-sm ${active ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-secondary"}`}
                >
                  <n.icon className="h-4 w-4" />
                  <span className="flex-1">{n.label}</span>
                  {"badge" in n && (n as { badge?: number }).badge ? (
                    <span className="rounded-full bg-accent px-1.5 py-0.5 text-[10px] font-bold text-accent-foreground">
                      {(n as { badge?: number }).badge}
                    </span>
                  ) : null}
                </Link>
              );
            })}
          </nav>
        </aside>
        <main className="min-w-0">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
