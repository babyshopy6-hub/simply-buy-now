import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useMemo, useState } from "react";
import { adminListLeads, adminMarkContacted, adminDeleteCartSession } from "@/lib/tracking.functions";
import { formatFCFA } from "@/lib/products";
import { MessageCircle, Mail, Check, RotateCcw, Trash2, Search } from "lucide-react";

export const Route = createFileRoute("/_authenticated/admin/visiteurs")({
  head: () => ({ meta: [{ title: "Visiteurs & relances — Admin" }, { name: "robots", content: "noindex" }] }),
  component: VisitorsPage,
});

function fmtDate(v?: string | null) {
  if (!v) return "—";
  return new Date(v).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" });
}

function hoursSince(v: string) {
  return Math.floor((Date.now() - new Date(v).getTime()) / 3600000);
}

function waLink(phone: string, message: string) {
  const digits = phone.replace(/[^\d]/g, "");
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

function mailLink(email: string, subject: string, body: string) {
  return `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

type Tab = "comptes" | "paniers";

function VisitorsPage() {
  const list = useServerFn(adminListLeads);
  const mark = useServerFn(adminMarkContacted);
  const del = useServerFn(adminDeleteCartSession);
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["admin", "leads"],
    queryFn: () => list(),
    refetchInterval: 60000,
  });

  const markMut = useMutation({
    mutationFn: (v: { kind: "account" | "cart"; id: string; reset?: boolean }) =>
      mark({ data: { kind: v.kind, id: v.id, reset: !!v.reset } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "leads"] }),
  });
  const delMut = useMutation({
    mutationFn: (id: string) => del({ data: { id } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "leads"] }),
  });

  const [tab, setTab] = useState<Tab>("comptes");
  const [q, setQ] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [onlyTodo, setOnlyTodo] = useState(false);

  const accounts = data?.accounts ?? [];
  const carts = data?.carts ?? [];

  const inRange = (d: string) => {
    const t = new Date(d).getTime();
    if (from && t < new Date(from).getTime()) return false;
    if (to && t > new Date(to).getTime() + 86400000) return false;
    return true;
  };
  const match = (...vals: (string | null | undefined)[]) =>
    !q.trim() || vals.some((v) => (v ?? "").toLowerCase().includes(q.trim().toLowerCase()));

  const filteredAccounts = useMemo(
    () =>
      accounts.filter(
        (a: any) =>
          inRange(a.created_at) &&
          match(a.full_name, a.email, a.phone) &&
          (!onlyTodo || !a.contacted_at),
      ),
    [accounts, q, from, to, onlyTodo],
  );

  const filteredCarts = useMemo(
    () =>
      carts.filter(
        (c: any) =>
          Array.isArray(c.items) &&
          c.items.length > 0 &&
          (c.total ?? 0) > 0 &&
          (!!(c.customer_phone ?? "").trim() || !!(c.customer_email ?? "").trim()) &&
          !!(c.customer_name ?? "").trim() &&
          inRange(c.last_activity_at) &&
          match(c.customer_name, c.customer_email, c.customer_phone) &&
          (!onlyTodo || (!c.contacted_at && !c.order_number)),
      ),
    [carts, q, from, to, onlyTodo],
  );

  const identifiedCarts = carts.filter(
    (c: any) => !!(c.customer_name ?? "").trim() && (!!(c.customer_phone ?? "").trim() || !!(c.customer_email ?? "").trim()),
  );
  const newAccounts = accounts.filter((a: any) => !a.contacted_at).length;
  const abandoned = identifiedCarts.filter(
    (c: any) => !c.order_number && !c.contacted_at && (c.items?.length ?? 0) > 0,
  ).length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Visiteurs & relances</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Suivez les nouveaux comptes et les paniers abandonnés pour relancer vos clients.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Comptes créés", value: accounts.length },
          { label: "Comptes à relancer", value: newAccounts },
          { label: "Paniers suivis", value: identifiedCarts.length },
          { label: "Paniers à relancer", value: abandoned },
        ].map((c) => (
          <div key={c.label} className="rounded-xl border border-border bg-card p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{c.label}</p>
            <p className="mt-1 text-2xl font-bold">{c.value}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => setTab("comptes")}
          className={`rounded-lg px-4 py-2 text-sm font-semibold ${tab === "comptes" ? "bg-primary text-primary-foreground" : "bg-secondary"}`}
        >
          Nouveaux comptes ({filteredAccounts.length})
        </button>
        <button
          onClick={() => setTab("paniers")}
          className={`rounded-lg px-4 py-2 text-sm font-semibold ${tab === "paniers" ? "bg-primary text-primary-foreground" : "bg-secondary"}`}
        >
          Paniers abandonnés ({filteredCarts.length})
        </button>
      </div>

      <div className="flex flex-wrap items-end gap-3 rounded-xl border border-border bg-card p-4">
        <div className="min-w-[200px] flex-1">
          <label className="mb-1 block text-xs font-semibold text-muted-foreground">Recherche</label>
          <div className="relative">
            <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Nom, email, téléphone"
              className="w-full rounded-lg border border-border bg-background py-2 pl-8 pr-3 text-sm"
            />
          </div>
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-muted-foreground">Du</label>
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="rounded-lg border border-border bg-background px-3 py-2 text-sm" />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-muted-foreground">Au</label>
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="rounded-lg border border-border bg-background px-3 py-2 text-sm" />
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={onlyTodo} onChange={(e) => setOnlyTodo(e.target.checked)} />
          À relancer uniquement
        </label>
      </div>

      {isLoading && <p className="text-sm text-muted-foreground">Chargement...</p>}

      {tab === "comptes" ? (
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full min-w-[860px] text-sm">
            <thead className="bg-secondary text-left">
              <tr>
                <th className="p-3">Client</th>
                <th className="p-3">Email</th>
                <th className="p-3">Téléphone</th>
                <th className="p-3">Créé le</th>
                <th className="p-3">Statut</th>
                <th className="p-3">Relance</th>
                <th className="p-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredAccounts.map((a: any) => {
                const status = a.orders_count > 0 ? "A déjà commandé" : a.contacted_at ? "Aucune commande" : "Nouveau";
                const msg = `Bonjour ${a.full_name || ""}, bienvenue chez BabiShop ! Découvrez nos solutions de sécurité connectées : livraison rapide et paiement à la livraison en Côte d'Ivoire.`;
                return (
                  <tr key={a.id}>
                    <td className="p-3 font-medium">{a.full_name || "—"}</td>
                    <td className="p-3">{a.email || "—"}</td>
                    <td className="p-3">{a.phone || "—"}</td>
                    <td className="p-3 whitespace-nowrap">{fmtDate(a.created_at)}</td>
                    <td className="p-3">
                      <span className="rounded bg-secondary px-2 py-0.5 text-xs">{status}</span>
                    </td>
                    <td className="p-3 whitespace-nowrap text-xs text-muted-foreground">{fmtDate(a.contacted_at)}</td>
                    <td className="p-3">
                      <div className="flex items-center gap-2">
                        {a.phone && (
                          <a href={waLink(a.phone, msg)} target="_blank" rel="noreferrer" title="Relancer sur WhatsApp" className="rounded-lg bg-accent p-2 text-accent-foreground">
                            <MessageCircle className="h-4 w-4" />
                          </a>
                        )}
                        {a.email && (
                          <a href={mailLink(a.email, "Bienvenue chez BabiShop", msg)} title="Relancer par email" className="rounded-lg bg-secondary p-2">
                            <Mail className="h-4 w-4" />
                          </a>
                        )}
                        <button
                          onClick={() => markMut.mutate({ kind: "account", id: a.id, reset: !!a.contacted_at })}
                          title={a.contacted_at ? "Annuler la relance" : "Marquer comme relancé"}
                          className="rounded-lg bg-secondary p-2"
                        >
                          {a.contacted_at ? <RotateCcw className="h-4 w-4" /> : <Check className="h-4 w-4" />}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filteredAccounts.length === 0 && !isLoading && (
                <tr>
                  <td colSpan={7} className="p-6 text-center text-muted-foreground">Aucun compte trouvé.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full min-w-[960px] text-sm">
            <thead className="bg-secondary text-left">
              <tr>
                <th className="p-3">Client</th>
                <th className="p-3">Produits</th>
                <th className="p-3">Valeur</th>
                <th className="p-3">Dernier ajout</th>
                <th className="p-3">Statut</th>
                <th className="p-3">Relance</th>
                <th className="p-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredCarts.map((c: any) => {
                const h = hoursSince(c.last_activity_at);
                const status = c.order_number
                  ? `Commande finalisée (${c.order_number})`
                  : h < 2
                    ? "Panier actif"
                    : `Abandonné depuis ${h}h`;
                const items: any[] = Array.isArray(c.items) ? c.items : [];
                const msg = `Bonjour ${c.customer_name || ""}, votre panier BabiShop vous attend (${items.map((i) => `${i.name} x${i.qty}`).join(", ")}) — total ${formatFCFA(c.total)}. Souhaitez-vous finaliser votre commande ? Paiement à la livraison.`;
                return (
                  <tr key={c.id}>
                    <td className="p-3">
                      <p className="font-medium">{c.customer_name || "Visiteur"}</p>
                      <p className="text-xs text-muted-foreground">{c.customer_email || "—"}</p>
                      <p className="text-xs text-muted-foreground">{c.customer_phone || "—"}</p>
                    </td>
                    <td className="p-3">
                      {items.length === 0 ? (
                        <span className="text-muted-foreground">Panier vidé</span>
                      ) : (
                        <ul className="space-y-0.5">
                          {items.map((i, idx) => (
                            <li key={idx} className="text-xs">
                              {i.name} × {i.qty}
                              {i.option ? ` — ${i.option}` : ""}
                            </li>
                          ))}
                        </ul>
                      )}
                    </td>
                    <td className="p-3 font-semibold whitespace-nowrap">{formatFCFA(c.total)}</td>
                    <td className="p-3 whitespace-nowrap">{fmtDate(c.last_activity_at)}</td>
                    <td className="p-3">
                      <span className={`rounded px-2 py-0.5 text-xs ${c.order_number ? "bg-primary text-primary-foreground" : "bg-secondary"}`}>{status}</span>
                    </td>
                    <td className="p-3 whitespace-nowrap text-xs text-muted-foreground">{fmtDate(c.contacted_at)}</td>
                    <td className="p-3">
                      <div className="flex items-center gap-2">
                        {c.customer_phone && (
                          <a href={waLink(c.customer_phone, msg)} target="_blank" rel="noreferrer" title="Relancer sur WhatsApp" className="rounded-lg bg-accent p-2 text-accent-foreground">
                            <MessageCircle className="h-4 w-4" />
                          </a>
                        )}
                        {c.customer_email && (
                          <a href={mailLink(c.customer_email, "Votre panier BabiShop", msg)} title="Relancer par email" className="rounded-lg bg-secondary p-2">
                            <Mail className="h-4 w-4" />
                          </a>
                        )}
                        <button
                          onClick={() => markMut.mutate({ kind: "cart", id: c.id, reset: !!c.contacted_at })}
                          title={c.contacted_at ? "Annuler la relance" : "Marquer comme relancé"}
                          className="rounded-lg bg-secondary p-2"
                        >
                          {c.contacted_at ? <RotateCcw className="h-4 w-4" /> : <Check className="h-4 w-4" />}
                        </button>
                        <button onClick={() => delMut.mutate(c.id)} title="Supprimer" className="rounded-lg bg-destructive p-2 text-destructive-foreground">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filteredCarts.length === 0 && !isLoading && (
                <tr>
                  <td colSpan={7} className="p-6 text-center text-muted-foreground">Aucun panier trouvé.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
