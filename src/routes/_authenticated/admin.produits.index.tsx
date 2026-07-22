import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { adminListProducts, adminDeleteProduct } from "@/lib/admin.functions";
import { formatFCFA, PLACEHOLDER_IMAGE } from "@/lib/products";
import { Plus, Pencil, Trash2 } from "lucide-react";

export const Route = createFileRoute("/_authenticated/admin/produits/")({
  component: ProductsAdmin,
});

function ProductsAdmin() {
  const listFn = useServerFn(adminListProducts);
  const delFn = useServerFn(adminDeleteProduct);
  const qc = useQueryClient();
  const { data = [], isLoading } = useQuery({ queryKey: ["admin", "products"], queryFn: () => listFn() });
  const del = useMutation({
    mutationFn: (id: string) => delFn({ data: { id } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "products"] }),
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Produits</h1>
        <Link
          to="/admin/produits/nouveau"
          className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground hover:opacity-90"
        >
          <Plus className="h-4 w-4" /> Nouveau produit
        </Link>
      </div>

      <div className="overflow-hidden rounded-xl border border-border bg-card">
        {isLoading ? (
          <p className="p-6 text-muted-foreground">Chargement...</p>
        ) : data.length === 0 ? (
          <p className="p-6 text-muted-foreground">Aucun produit. Créez-en un pour commencer.</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-secondary/40 text-left text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-2">Produit</th>
                <th className="px-4 py-2">Catégorie</th>
                <th className="px-4 py-2">Prix</th>
                <th className="px-4 py-2">Stock</th>
                <th className="px-4 py-2">Statut</th>
                <th className="px-4 py-2"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data.map((p: any) => (
                <tr key={p.id}>
                  <td className="px-4 py-2">
                    <div className="flex items-center gap-3">
                      <img src={p.image_url || PLACEHOLDER_IMAGE} alt="" className="h-10 w-10 rounded object-cover" />
                      <div>
                        <p className="font-medium">{p.name}</p>
                        <p className="text-xs text-muted-foreground">{p.slug}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-2">{p.category}</td>
                  <td className="px-4 py-2">{formatFCFA(p.price)}</td>
                  <td className="px-4 py-2">{p.stock}</td>
                  <td className="px-4 py-2">
                    <span className={`rounded px-2 py-0.5 text-xs ${p.is_active ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"}`}>
                      {p.is_active ? "Actif" : "Masqué"}
                    </span>
                  </td>
                  <td className="px-4 py-2">
                    <div className="flex justify-end gap-2">
                      <Link to="/admin/produits/$id" params={{ id: p.id }} className="rounded p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground">
                        <Pencil className="h-4 w-4" />
                      </Link>
                      <button
                        onClick={() => {
                          if (confirm(`Supprimer "${p.name}" ?`)) del.mutate(p.id);
                        }}
                        className="rounded p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
