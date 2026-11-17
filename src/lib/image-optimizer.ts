import { supabase } from "@/integrations/supabase/client";
import { fittedDimensions, isWorthReplacing, type ImageKind } from "./image-optimizer-policy";

export async function prepareImage(url: string, kind: ImageKind) {
  const response = await fetch(url, { signal: AbortSignal.timeout(45000) });
  if (!response.ok) throw new Error("Image inaccessible. Vérifiez son lien.");
  const original = await response.blob();
  // Do not flatten animated images or rasterize vector artwork.
  if (!/^image\/(jpeg|png|webp)$/.test(original.type)) throw new Error("Format non pris en charge (JPEG, PNG ou WebP requis).");
  if (original.size > 40 * 1024 * 1024) throw new Error("Image trop volumineuse (40 Mo maximum).");
  const bitmap = await createImageBitmap(original);
  try {
    const { width, height } = fittedDimensions(bitmap.width, bitmap.height, kind);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Ce navigateur ne permet pas la compression.");
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    context.drawImage(bitmap, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.9));
    if (!blob || blob.type !== "image/webp") throw new Error("WebP non disponible sur ce navigateur.");
    return { blob, originalBytes: original.size, optimizedBytes: blob.size, width, height, worthwhile: isWorthReplacing(original.size, blob.size) };
  } finally {
    bitmap.close();
  }
}

export async function uploadOptimizedImage(blob: Blob, kind: ImageKind) {
  const bucket = kind === "banner" ? "branding" : "products";
  const path = `${kind === "product" ? "images/" : ""}optimized-${crypto.randomUUID()}.webp`;
  const { error } = await supabase.storage.from(bucket).upload(path, blob, { contentType: "image/webp", cacheControl: "31536000", upsert: false });
  if (error) throw new Error(error.message);
  if (kind === "banner") return { bucket, path, url: `/api/public/asset?path=${encodeURIComponent(path)}` };
  const { data, error: signingError } = await supabase.storage.from(bucket).createSignedUrl(path, 60 * 60 * 24 * 365 * 50);
  if (signingError) {
    await supabase.storage.from(bucket).remove([path]);
    throw new Error(signingError.message);
  }
  return { bucket, path, url: data.signedUrl };
}