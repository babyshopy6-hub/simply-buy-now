export const IMAGE_LIMITS = { banner: 1920, product: 1600 } as const;
export type ImageKind = keyof typeof IMAGE_LIMITS;

export function fittedDimensions(width: number, height: number, kind: ImageKind) {
  const scale = Math.min(1, IMAGE_LIMITS[kind] / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

export function isWorthReplacing(originalBytes: number, optimizedBytes: number) {
  return optimizedBytes < originalBytes * 0.95;
}