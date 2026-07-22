import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { adminCreateProduct } from "@/lib/admin.functions";
import { ProductForm } from "@/components/admin/ProductForm";

export const Route = createFileRoute("/_authenticated/admin/produits/nouveau")({
  component: NewProduct,
});

function NewProduct() {
  const create = useServerFn(adminCreateProduct);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const mut = useMutation({
    mutationFn: (data: any) => create({ data }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "products"] });
      navigate({ to: "/admin/produits" });
    },
  });

  return (
    <div className="space-y-4">
      <Link to="/admin/produits" className="text-sm text-muted-foreground hover:text-accent">← Retour</Link>
      <h1 className="text-2xl font-bold">Nouveau produit</h1>
      <ProductForm
        onSubmit={(v) => mut.mutate(v)}
        submitting={mut.isPending}
        error={mut.error?.message}
      />
    </div>
  );
}
