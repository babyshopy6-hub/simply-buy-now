import { createFileRoute } from "@tanstack/react-router";
import { ImageOptimizer } from "@/components/admin/ImageOptimizer";

export const Route = createFileRoute("/_authenticated/admin/images")({
  head: () => ({ meta: [
    { title: "Optimisation des images — Admin BabiShop" },
    { name: "description", content: "Compresser les bannières et photos produits de BabiShop." },
    { property: "og:title", content: "Optimisation des images — BabiShop" },
    { property: "og:description", content: "Gestion des images de la boutique BabiShop." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex" },
  ] }),
  component: ImageOptimizer,
});