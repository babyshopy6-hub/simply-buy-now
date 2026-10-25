import { useEffect, useRef, useState } from "react";
import { preload } from "react-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";

export function HeroCarousel({
  images,
  overlay,
  interval = 4500,
  children,
}: {
  images: string[];
  overlay: string;
  interval?: number;
  children: React.ReactNode;
}) {
  const slides = images.length > 0 ? images : [""];
  if (slides[0]) preload(slides[0], { as: "image", fetchPriority: "high" });
  const [index, setIndex] = useState(0);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (slides.length < 2) return;
    timer.current = setInterval(() => setIndex((i) => (i + 1) % slides.length), interval);
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, [slides.length, interval]);

  useEffect(() => {
    if (index >= slides.length) setIndex(0);
  }, [slides.length, index]);

  const go = (next: number) => {
    if (timer.current) clearInterval(timer.current);
    setIndex((next + slides.length) % slides.length);
    if (slides.length > 1) {
      timer.current = setInterval(() => setIndex((i) => (i + 1) % slides.length), interval);
    }
  };

  return (
    <section className="relative isolate mt-5 w-full overflow-hidden md:mt-6">
      <div className="relative h-[300px] overflow-hidden sm:h-[320px] lg:h-[360px]">
        {slides.map((src, i) => (
          <div
            key={`${src}-${i}`}
            aria-hidden={i !== index}
            className={`absolute inset-0 transition-opacity duration-700 ease-out ${
              i === index ? "opacity-100" : "opacity-0"
            }`}
          >
            {src ? (
              <img
                src={src}
                alt=""
                loading={i === 0 ? "eager" : "lazy"}
                decoding="async"
                fetchPriority={i === 0 ? "high" : "low"}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="h-full w-full bg-primary" />
            )}
          </div>
        ))}

        <div
          aria-hidden
          className="absolute inset-0"
          style={{
            background: `linear-gradient(100deg, ${overlay}F2 0%, ${overlay}C4 45%, rgba(0,0,0,0.5) 100%)`,
          }}
        />

        <div className="relative mx-auto flex h-full max-w-6xl items-center px-4 py-6 sm:px-6">
          <div className="max-w-2xl">{children}</div>
        </div>

        {slides.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => go(index - 1)}
              aria-label="Image précédente"
              className="absolute left-3 top-1/2 z-20 hidden -translate-y-1/2 rounded-full bg-black/35 p-2 text-primary-foreground backdrop-blur transition hover:bg-black/60 sm:left-4 sm:block"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => go(index + 1)}
              aria-label="Image suivante"
              className="absolute right-3 top-1/2 z-20 hidden -translate-y-1/2 rounded-full bg-black/35 p-2 text-primary-foreground backdrop-blur transition hover:bg-black/60 sm:right-4 sm:block"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
            <div className="absolute bottom-3 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2">
              {slides.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => go(i)}
                  aria-label={`Aller à l'image ${i + 1}`}
                  className={`h-2 rounded-full transition-all ${
                    i === index ? "w-5 bg-primary-foreground" : "w-2 bg-primary-foreground/50"
                  }`}
                />
              ))}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
