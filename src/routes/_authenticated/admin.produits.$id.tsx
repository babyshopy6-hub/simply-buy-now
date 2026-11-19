import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { adminGetProduct, adminUpdateProduct } from "@/lib/admin.functions";
import { adminReplaceVariants, adminListVariants } from "@/lib/attributes.functions";
import { ProductForm, type ProductFormValues } from "@/components/admin/ProductForm";
import { ProductVideoManager } from "@/components/admin/ProductVideoManager";
import { ProductGalleryVideos } from "@/components/admin/ProductGalleryVideos";

export const Route = createFileRoute("/_authenticated/admin/produits/$id")({
  component: EditProduct,
});

function EditProduct() {
  const { id } = Route.useParams();
  const getFn = useServerFn(adminGetProduct);
  const updateFn = useServerFn(adminUpdateProduct);
  const listVariants = useServerFn(adminListVariants);
  const saveVariants = useServerFn(adminReplaceVariants);
  const navigate = useNavigate();
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ["admin", "product", id],
    queryFn: () => getFn({ data: { id } }),
  });

  const { data: variants = [] } = useQuery({
    queryKey: ["admin", "product-variants", id],
    queryFn: () => listVariants({ data: { product_id: id } }),
  });

  const mut = useMutation({
    mutationFn: async (v: ProductFormValues) => {
      const { variants: rawVariants, ...patch } = v;
      await updateFn({ data: { id, patch: patch as any } });
      await saveVariants({ data: { product_id: id, variants: rawVariants } });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "products"] });
      qc.invalidateQueries({ queryKey: ["admin", "product-variants", id] });
      navigate({ to: "/admin/produits" });
    },
  });

  if (isLoading) return <p className="text-muted-foreground">Chargement...</p>;
  if (!data) return <p>Introuvable.</p>;

  const rawEA = (data as any).enabled_attributes;
  const initial: Partial<ProductFormValues> = {
    ...(data as any),
    documents: Array.isArray((data as any).documents) ? ((data as any).documents as any) : [],
    enabled_attributes: Array.isArray(rawEA) ? (rawEA as any) : [],
    variants: (variants as any[]).map((v) => ({
      sku: v.sku ?? null,
      price: v.price ?? null,
      stock: v.stock ?? 0,
      options: v.options ?? {},
      image_url: v.image_url ?? null,
    })),
  };

  return (
    <div className="space-y-4">
      <Link to="/admin/produits" className="text-sm text-muted-foreground hover:text-accent">← Retour</Link>
      <ProductForm
        mode="edit"
        initial={initial}
        onSubmit={(v) => mut.mutate(v)}
        submitting={mut.isPending}
        error={mut.error?.message}
      />
      <ProductGalleryVideos productId={id} />
      <ProductVideoManager productId={id} />
    </div>
  );
}
