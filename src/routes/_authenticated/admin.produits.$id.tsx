import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { adminGetProduct, adminUpdateProduct } from "@/lib/admin.functions";
import { ProductForm } from "@/components/admin/ProductForm";

export const Route = createFileRoute("/_authenticated/admin/produits/$id")({
  component: EditProduct,
});

function EditProduct() {
  const { id } = Route.useParams();
  const getFn = useServerFn(adminGetProduct);
  const updateFn = useServerFn(adminUpdateProduct);
  const navigate = useNavigate();
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ["admin", "product", id],
    queryFn: () => getFn({ data: { id } }),
  });

  const mut = useMutation({
    mutationFn: (patch: any) => updateFn({ data: { id, patch } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "products"] });
      navigate({ to: "/admin/produits" });
    },
  });

  if (isLoading) return <p className="text-muted-foreground">Chargement...</p>;
  if (!data) return <p>Introuvable.</p>;

  const initial = {
    ...data,
    documents: Array.isArray(data.documents) ? (data.documents as any) : [],
  };

  return (
    <div className="space-y-4">
      <Link to="/admin/produits" className="text-sm text-muted-foreground hover:text-accent">← Retour</Link>
      <h1 className="text-2xl font-bold">Modifier : {data.name}</h1>
      <ProductForm
        initial={initial}
        onSubmit={(v) => mut.mutate(v)}
        submitting={mut.isPending}
        error={mut.error?.message}
      />
    </div>
  );
}
