"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Icon from "@/components/ui/Icon";

export default function RoomCardGallery({
  images,
  name,
  mode = "scroll",
}: {
  images: string[];
  name: string;
  /**
   * "scroll": native snap-scroll strip — use on the /rooms grid.
   * "fade": stacked crossfade + pointer swipe — use inside horizontally
   * scrolling parents (the homepage showcase strip), where a nested
   * scroll container would hijack trackpad gestures from the parent.
   */
  mode?: "scroll" | "fade";
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const dragX = useRef<number | null>(null);
  const [index, setIndex] = useState(0);
  const single = images.length <= 1;

  // Scroll mode: track position so arrows/dots reflect it.
  useEffect(() => {
    if (mode !== "scroll") return;
    const el = scrollRef.current;
    if (!el) return;
    function update() {
      if (!el || el.clientWidth === 0) return;
      setIndex(Math.round(el.scrollLeft / el.clientWidth));
    }
    el.addEventListener("scroll", update, { passive: true });
    return () => el.removeEventListener("scroll", update);
  }, [mode]);

  function goTo(i: number) {
    setIndex(Math.min(Math.max(i, 0), images.length - 1));
  }

  function scrollBy(dir: -1 | 1) {
    if (mode === "fade") {
      goTo(index + dir);
      return;
    }
    const el = scrollRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * el.clientWidth, behavior: "smooth" });
  }

  // Fade mode: horizontal swipe advances the photo. touch-pan-y keeps
  // vertical page scrolling intact while horizontal drags reach us.
  function onPointerDown(e: React.PointerEvent) {
    if (mode === "fade") dragX.current = e.clientX;
  }
  function onPointerUp(e: React.PointerEvent) {
    if (mode !== "fade" || dragX.current === null) return;
    const dx = e.clientX - dragX.current;
    dragX.current = null;
    if (dx <= -40) goTo(index + 1);
    else if (dx >= 40) goTo(index - 1);
  }
  function onPointerCancel() {
    dragX.current = null;
  }

  return (
    <div className="relative aspect-[4/3] w-full overflow-hidden bg-petrol-100">
      {mode === "scroll" ? (
        <div
          ref={scrollRef}
          className="flex h-full snap-x snap-mandatory overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {images.map((src, i) => (
            <div
              key={`${src}-${i}`}
              className="relative h-full w-full shrink-0 snap-start"
            >
              <Image
                src={src}
                alt={`${name} photo ${i + 1}`}
                fill
                sizes="(min-width: 768px) 33vw, 100vw"
                className="object-cover transition duration-500 group-hover:scale-105"
              />
            </div>
          ))}
        </div>
      ) : (
        <div
          className="relative h-full w-full touch-pan-y"
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerCancel}
        >
          {images.map((src, i) => (
            <Image
              key={`${src}-${i}`}
              src={src}
              alt={i === index ? `${name} photo ${i + 1}` : ""}
              aria-hidden={i !== index}
              fill
              sizes="(min-width: 768px) 33vw, 100vw"
              className={`object-cover transition-opacity duration-300 motion-reduce:transition-none ${
                i === index ? "opacity-100" : "opacity-0"
              }`}
            />
          ))}
        </div>
      )}

      {!single && (
        <>
          {/* Arrows on desktop; phones swipe the strip natively */}
          <button
            type="button"
            aria-label={`Previous ${name} photo`}
            onClick={() => scrollBy(-1)}
            className={`absolute left-2 top-1/2 z-10 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/95 text-ink shadow-lg transition hover:bg-white sm:flex ${
              index === 0 ? "sm:hidden" : "opacity-0 group-hover:opacity-100"
            }`}
          >
            <Icon name="chevron_left" className="text-xl" />
          </button>
          <button
            type="button"
            aria-label={`Next ${name} photo`}
            onClick={() => scrollBy(1)}
            className={`absolute right-2 top-1/2 z-10 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/95 text-ink shadow-lg transition hover:bg-white sm:flex ${
              index === images.length - 1
                ? "sm:hidden"
                : "opacity-0 group-hover:opacity-100"
            }`}
          >
            <Icon name="chevron_right" className="text-xl" />
          </button>

          <div className="pointer-events-none absolute inset-x-0 bottom-3 z-10 flex justify-center gap-1.5">
            {images.map((_, i) => (
              <span
                key={i}
                className={`h-1.5 w-1.5 rounded-full transition ${
                  i === index ? "bg-stone" : "bg-stone/50"
                }`}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
