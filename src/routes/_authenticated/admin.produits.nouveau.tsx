import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { adminCreateProduct } from "@/lib/admin.functions";
import { adminReplaceVariants } from "@/lib/attributes.functions";
import { ProductForm, type ProductFormValues } from "@/components/admin/ProductForm";

export const Route = createFileRoute("/_authenticated/admin/produits/nouveau")({
  component: NewProduct,
});

function NewProduct() {
  const create = useServerFn(adminCreateProduct);
  const saveVariants = useServerFn(adminReplaceVariants);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const mut = useMutation({
    mutationFn: async (v: ProductFormValues) => {
      const { variants, ...rest } = v;
      const created = await create({ data: rest as any });
      if (variants.length > 0 && created?.id) {
        await saveVariants({ data: { product_id: created.id, variants } });
      }
      return created;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "products"] });
      navigate({ to: "/admin/produits" });
    },
  });

  return (
    <div className="space-y-4">
      <Link to="/admin/produits" className="text-sm text-muted-foreground hover:text-accent">← Retour</Link>
      <ProductForm
        mode="create"
        onSubmit={(v) => mut.mutate(v)}
        submitting={mut.isPending}
        error={mut.error?.message}
      />
    </div>
  );
}
