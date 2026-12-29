import { useEffect, useMemo, useRef, useState } from "react";
import { X, ZoomIn, ChevronLeft, ChevronRight, Play } from "lucide-react";
import { PLACEHOLDER_IMAGE } from "@/lib/products";

type Props = {
  images: string[];
  videos?: string[];
  alt: string;
  /** Pourcentage de réduction affiché en pastille (0 = rien). */
  discount?: number;
  /** Photo à afficher (couleur choisie par le client). */
  focus?: string;
};

export function ProductGallery({ images, videos = [], alt, discount = 0, focus }: Props) {
  const list = useMemo(() => {
    const uniq = Array.from(new Set(images.filter(Boolean)));
    return uniq.length > 0 ? uniq : [PLACEHOLDER_IMAGE];
  }, [images]);

  const [index, setIndex] = useState(0);
  const total = list.length + videos.length;
  const videoIdx = index >= list.length ? index - list.length : -1;
  const [lightbox, setLightbox] = useState(false);
  const [zoom, setZoom] = useState(false);
  const [origin, setOrigin] = useState("50% 50%");
  const frameRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setIndex(0);
  }, [list, videos.length]);

  // Le client a choisi une couleur : on montre sa photo.
  useEffect(() => {
    const i = focus ? list.indexOf(focus) : -1;
    if (i >= 0) setIndex(i);
  }, [focus, list]);

  // Précharge uniquement l'image suivante (économise la data sur mobile).
  useEffect(() => {
    if (index >= list.length) return;
    const next = list[(index + 1) % list.length];
    if (!next) return;
    const img = new Image();
    img.src = next;
  }, [list, index]);

  useEffect(() => {
    if (!lightbox) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightbox(false);
      if (e.key === "ArrowRight") setIndex((i) => (i + 1) % list.length);
      if (e.key === "ArrowLeft") setIndex((i) => (i - 1 + list.length) % list.length);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightbox, list.length]);

  const active = list[Math.min(index, list.length - 1)] ?? PLACEHOLDER_IMAGE;

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setOrigin(`${x}% ${y}%`);
  };

  return (
    <div className="self-start">
      <div className="gallery-in overflow-hidden rounded-[28px] bg-[#F6F1E8] shadow-[0_24px_60px_-30px_rgba(20,43,38,0.45)]">
        {videoIdx >= 0 ? (
          <div className="relative aspect-square w-full overflow-hidden bg-foreground">
            <video
              key={videos[videoIdx]}
              src={videos[videoIdx]}
              controls
              autoPlay
              playsInline
              preload="metadata"
              className="absolute inset-0 h-full w-full object-contain"
            />
          </div>
        ) : (
        <div
          ref={frameRef}
          data-gallery-main
          onMouseEnter={() => setZoom(true)}
          onMouseLeave={() => setZoom(false)}
          onMouseMove={handleMove}
          onClick={() => setLightbox(true)}
           className="group relative aspect-square w-full cursor-zoom-in overflow-hidden bg-[#F6F1E8]"
        >
          {discount > 0 && (
            <span className="pointer-events-none absolute left-4 top-4 z-10 flex h-16 w-16 flex-col items-center justify-center rounded-full bg-[#142B26] text-center leading-none text-white shadow-lg sm:h-20 sm:w-20">
              <span className="text-lg font-extrabold sm:text-2xl">-{discount}%</span>
              <span className="mt-0.5 text-[9px] font-semibold uppercase tracking-wide text-[#E8B84B]">Promo</span>
            </span>
          )}
          {list.map((src, i) => (
            <img
              key={src}
              src={src}
              alt={alt}
              width={800}
              height={800}
              loading={i === 0 ? "eager" : "lazy"}
              decoding="async"
              fetchPriority={i === 0 ? "high" : "low"}
              sizes="(max-width: 1024px) 100vw, 50vw"
              className="absolute inset-0 h-full w-full object-contain transition-[opacity,transform] duration-300 ease-out"
              style={{
                opacity: i === index ? 1 : 0,
                transform: i === index && zoom ? "scale(1.9)" : "scale(1)",
                transformOrigin: origin,
                pointerEvents: i === index ? "auto" : "none",
              }}
              draggable={false}
              data-active={i === index ? "" : undefined}
            />
          ))}
          <span className="pointer-events-none absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-full bg-primary/80 px-2.5 py-1 text-xs font-medium text-primary-foreground opacity-0 transition group-hover:opacity-100">
            <ZoomIn className="h-3.5 w-3.5" /> Zoom
          </span>
        </div>
        )}

        {total > 1 && (
          <div className="flex gap-2.5 overflow-x-auto bg-white/60 p-3 sm:grid sm:grid-cols-5 sm:overflow-visible">
            {list.map((src, i) => (
              <button
                key={src}
                type="button"
                onClick={() => setIndex(i)}
                onMouseEnter={() => setIndex(i)}
                aria-label={`${alt} — image ${i + 1}`}
                aria-current={i === index}
                className={`aspect-square h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-white transition duration-300 sm:h-auto sm:w-auto ${
                  i === index
                    ? "-translate-y-0.5 shadow-md ring-2 ring-accent ring-offset-2 ring-offset-[#F6F1E8]"
                    : "opacity-60 hover:-translate-y-0.5 hover:opacity-100"
                }`}
              >
                <img src={src} alt="" loading="lazy" className="h-full w-full object-cover" />
              </button>
            ))}
            {videos.map((src, vi) => {
              const i = list.length + vi;
              return (
                <button
                  key={src}
                  type="button"
                  onClick={() => setIndex(i)}
                  aria-label={`${alt} — vidéo ${vi + 1}`}
                  aria-current={i === index}
                  className={`relative aspect-square h-16 w-16 shrink-0 overflow-hidden rounded-md bg-foreground transition sm:h-auto sm:w-auto ${
                    i === index ? "ring-2 ring-accent ring-offset-1 ring-offset-secondary" : "opacity-80 hover:opacity-100"
                  }`}
                >
                  <video src={`${src}#t=0.5`} preload="metadata" muted playsInline className="pointer-events-none h-full w-full object-cover" />
                  <span className="absolute inset-0 flex items-center justify-center">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-accent text-accent-foreground shadow">
                      <Play className="ml-0.5 h-4 w-4 fill-current" />
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {lightbox && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/90 p-4"
          onClick={() => setLightbox(false)}
        >
          <button
            type="button"
            aria-label="Fermer"
            className="absolute right-4 top-4 rounded-full bg-background/10 p-2 text-background"
            onClick={() => setLightbox(false)}
          >
            <X className="h-6 w-6" />
          </button>
          {list.length > 1 && (
            <>
              <button
                type="button"
                aria-label="Image précédente"
                className="absolute left-3 rounded-full bg-background/10 p-2 text-background"
                onClick={(e) => {
                  e.stopPropagation();
                  setIndex((i) => (i - 1 + list.length) % list.length);
                }}
              >
                <ChevronLeft className="h-7 w-7" />
              </button>
              <button
                type="button"
                aria-label="Image suivante"
                className="absolute right-3 rounded-full bg-background/10 p-2 text-background"
                onClick={(e) => {
                  e.stopPropagation();
                  setIndex((i) => (i + 1) % list.length);
                }}
              >
                <ChevronRight className="h-7 w-7" />
              </button>
            </>
          )}
          <img
            src={active}
            alt={alt}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[85vh] max-w-full cursor-zoom-in object-contain transition-transform duration-300 hover:scale-150"
          />
        </div>
      )}
    </div>
  );
}
