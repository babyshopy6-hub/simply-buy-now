import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { adminListUsers } from "@/lib/admin.functions";
import { useState } from "react";
import { Search, Shield, User } from "lucide-react";

export const Route = createFileRoute("/_authenticated/admin/utilisateurs")({
  head: () => ({ meta: [{ title: "Utilisateurs — Admin BabiShop" }, { name: "robots", content: "noindex" }] }),
  component: UsersAdmin,
});

function UsersAdmin() {
  const listFn = useServerFn(adminListUsers);
  const { data = [], isLoading } = useQuery({ queryKey: ["admin", "users"], queryFn: () => listFn() });
  const [q, setQ] = useState("");

  const filtered = data.filter((u: any) => {
    const s = q.toLowerCase().trim();
    if (!s) return true;
    return (
      (u.email ?? "").toLowerCase().includes(s) ||
      (u.full_name ?? "").toLowerCase().includes(s) ||
      (u.phone ?? "").toLowerCase().includes(s)
    );
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Utilisateurs</h1>
        <span className="rounded-full bg-secondary px-3 py-1 text-xs font-semibold">
          {data.length} compte{data.length > 1 ? "s" : ""}
        </span>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Rechercher par email, nom ou téléphone…"
          className="w-full rounded-lg border border-input bg-background py-2 pl-9 pr-3 text-sm"
        />
      </div>

      <div className="overflow-hidden rounded-xl border border-border bg-card">
        {isLoading ? (
          <p className="p-6 text-muted-foreground">Chargement…</p>
        ) : filtered.length === 0 ? (
          <p className="p-6 text-muted-foreground">Aucun utilisateur.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-secondary/50 text-left text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-2">Utilisateur</th>
                  <th className="px-4 py-2">Email</th>
                  <th className="px-4 py-2">Téléphone</th>
                  <th className="px-4 py-2">Rôle</th>
                  <th className="px-4 py-2">Inscrit le</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((u: any) => {
                  const isAdmin = u.roles?.includes("admin");
                  return (
                    <tr key={u.id} className="hover:bg-secondary/30">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary">
                            {isAdmin ? <Shield className="h-4 w-4" /> : <User className="h-4 w-4" />}
                          </div>
                          <span className="font-medium">{u.full_name || "—"}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3">{u.email || "—"}</td>
                      <td className="px-4 py-3">{u.phone || "—"}</td>
                      <td className="px-4 py-3">
                        {isAdmin ? (
                          <span className="rounded bg-accent px-2 py-0.5 text-xs font-semibold text-accent-foreground">
                            Admin
                          </span>
                        ) : (
                          <span className="rounded bg-secondary px-2 py-0.5 text-xs">Client</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {new Date(u.created_at).toLocaleDateString("fr-FR")}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
