import type { CSSProperties } from "react";
import { Cambio } from "cambio";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type { AboutPhotoSource } from "@/data/aboutPhotos";
import "@/styles/cambio-lightbox.css";

export type AboutPhotoView = Omit<AboutPhotoSource, "alt" | "caption"> & {
  alt: string;
  caption: string;
};

export type PieceStyle = CSSProperties & {
  "--tilt"?: string;
  "--z"?: string;
  "--delay"?: string;
};

interface AboutPolaroidProps {
  photo: AboutPhotoView;
  activePhoto: AboutPhotoView;
  direction: -1 | 1;
  index: number;
  total: number;
  open: boolean;
  isEs: boolean;
  prev: AboutPhotoView;
  next: AboutPhotoView;
  onOpenChange: (index: number, open: boolean) => void;
  onStep: (direction: -1 | 1) => void;
  eager?: boolean;
  tilt?: number;
  className?: string;
}

export default function AboutPolaroid({
  photo,
  activePhoto,
  direction,
  index,
  total,
  open,
  isEs,
  prev,
  next,
  onOpenChange,
  onStep,
  eager = false,
  className = "",
}: AboutPolaroidProps) {
  const prefersReduced = useReducedMotion() ?? false;
  const transition = prefersReduced
    ? { duration: 0.01 }
    : { type: "spring" as const, stiffness: 380, damping: 36, mass: 0.9 };
  const slideTransition = prefersReduced
    ? { duration: 0.01 }
    : { duration: 0.3, ease: [0.23, 1, 0.32, 1] as const };
  // The frame follows the photo on screen, not the one that opened the
  // lightbox: stepping from a landscape shot to a portrait one (or back)
  // re-shapes the polaroid instead of letterboxing the new photo inside a
  // stale box.
  const ratio = activePhoto.width / activePhoto.height;
  // One expression drives both axes so the frame can grow or shrink without
  // ever distorting the photo: width caps at the viewport, the photo's own
  // ceiling and 70% of the viewport height, and the height follows the ratio.
  const frameWidth = `min(90vw, ${
    activePhoto.maxWidth ? `${activePhoto.maxWidth}px` : "1080px"
  }, calc(70svh * ${ratio}))`;
  const frameHeight = `calc((${frameWidth} - (var(--frame-pad) * 2)) * ${
    activePhoto.height / activePhoto.width
  })`;

  return (
    <figure className={`group relative ${className}`}>
      <Cambio.Root
        open={open}
        onOpenChange={(nextOpen) => onOpenChange(index, nextOpen)}
        modal="trap-focus"
        dismissible={{ threshold: 100, velocity: 500 }}
        motion="smooth"
      >
        <Cambio.Trigger
          type="button"
          transition={transition}
          aria-label={`${isEs ? "Ampliar foto" : "Open photo"}: ${photo.caption}`}
          className="block w-full overflow-hidden rounded-[6px] bg-[#ede9e0] p-[5px] sm:p-[6px] shadow-[0_14px_34px_-12px_rgba(0,0,0,0.8),0_0_0_1px_rgba(255,255,255,0.12)] cursor-zoom-in focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#d1c5ad] [-webkit-tap-highlight-color:transparent]"
        >
          <span
            className="block w-full overflow-hidden rounded-[2px] bg-[#141414]"
            style={{ aspectRatio: `${photo.width} / ${photo.height}` }}
          >
            <img
              src={photo.src}
              srcSet={photo.srcSet}
              sizes="(max-width: 767px) 45vw, 124px"
              alt={photo.alt}
              width={photo.width}
              height={photo.height}
              loading={eager ? "eager" : "lazy"}
              fetchPriority={eager ? "high" : "auto"}
              decoding="async"
              draggable={false}
              className="block h-full w-full object-cover"
            />
          </span>
        </Cambio.Trigger>

        <Cambio.Portal>
          <Cambio.Backdrop className="fixed inset-0 z-[90] bg-[#080808]/92 sm:bg-[#080808]/82 sm:backdrop-blur-[6px]" />

          <motion.div
            data-base-ui-portal=""
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
            className="cambio-about-hud pointer-events-none fixed inset-0 z-[1002] flex flex-col justify-between pt-[calc(1.25rem+env(safe-area-inset-top))] pb-[calc(1.25rem+env(safe-area-inset-bottom))] pl-[calc(1.25rem+env(safe-area-inset-left))] pr-[calc(1.25rem+env(safe-area-inset-right))] sm:px-8 sm:py-6"
          >
            <div className="flex items-start justify-end gap-4">
              <Cambio.Close
                type="button"
                aria-label={isEs ? "Cerrar foto" : "Close photo"}
                className="pointer-events-auto relative inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#f5f5f5a6] ring-1 ring-white/[0.12] transition-[background-color,color,transform] duration-200 after:absolute after:-inset-2 after:content-[''] hover:bg-white/[0.08] hover:text-[#f5f5f5] active:scale-[0.94] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d1c5ad]"
              >
                <svg
                  className="h-3.5 w-3.5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  aria-hidden="true"
                >
                  <path d="M6 6l12 12M18 6 6 18" />
                </svg>
              </Cambio.Close>
            </div>

            {total > 1 && (
              <div className="flex flex-1 items-center justify-between gap-4 py-4">
                <button
                  type="button"
                  onClick={() => onStep(-1)}
                  aria-label={`${isEs ? "Foto anterior" : "Previous photo"}: ${prev.caption}`}
                  className="pointer-events-auto inline-flex h-12 w-12 cursor-pointer items-center justify-center text-[#f5f5f5c4] drop-shadow-[0_1px_6px_rgba(0,0,0,0.75)] transition-[color,transform] duration-200 hover:text-[#f5f5f5] active:scale-[0.92] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#d1c5ad]"
                >
                  <svg
                    className="h-6 w-6"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="m15 18-6-6 6-6" />
                  </svg>
                </button>

                <button
                  type="button"
                  onClick={() => onStep(1)}
                  aria-label={`${isEs ? "Siguiente foto" : "Next photo"}: ${next.caption}`}
                  className="pointer-events-auto inline-flex h-12 w-12 cursor-pointer items-center justify-center text-[#f5f5f5c4] drop-shadow-[0_1px_6px_rgba(0,0,0,0.75)] transition-[color,transform] duration-200 hover:text-[#f5f5f5] active:scale-[0.92] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#d1c5ad]"
                >
                  <svg
                    className="h-6 w-6"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="m9 18 6-6-6-6" />
                  </svg>
                </button>
              </div>
            )}
          </motion.div>

          <Cambio.Popup
            transition={transition}
            className="cambio-work-popup z-[1001] outline-none transition-[width] duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none"
            style={{ width: frameWidth }}
          >
            <Cambio.Title className="sr-only">
              {activePhoto.caption}
            </Cambio.Title>
            <Cambio.Description className="sr-only">
              {activePhoto.alt}
            </Cambio.Description>
            {/* The polaroid is the card; the caption lives below it, on the
                backdrop, never inside the cream frame. */}
            <div className="[--frame-pad:6px] sm:[--frame-pad:7px] overflow-hidden rounded-[10px] bg-[#ede9e0] p-[var(--frame-pad)] shadow-[0_28px_80px_-20px_rgba(0,0,0,0.85)]">
              <span
                className="relative block w-full overflow-hidden rounded-[2px] bg-[#ede9e0] transition-[height] duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none"
                style={{ height: frameHeight }}
              >
                <AnimatePresence initial={false}>
                  <motion.img
                    key={activePhoto.id}
                    src={activePhoto.src}
                    alt={activePhoto.alt}
                    width={activePhoto.width}
                    height={activePhoto.height}
                    decoding="async"
                    draggable={false}
                    initial={{ x: direction * 48, opacity: 0 }}
                    animate={{ x: 0, opacity: 1 }}
                    exit={{ x: direction * -48, opacity: 0 }}
                    transition={slideTransition}
                    className="absolute inset-0 block h-full w-full object-contain"
                  />
                </AnimatePresence>
              </span>
            </div>
            <motion.div
              initial={prefersReduced ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, delay: 0.14, ease: [0.23, 1, 0.32, 1] }}
              className="mt-3 px-1 sm:mt-4"
            >
              <p className="font-hero-serif text-[20px] leading-[1.18] text-[#ece7dc] sm:text-[23px]">
                {activePhoto.caption}
              </p>
              <p className="mt-1 font-hero-sans text-[12px] leading-[1.55] text-[#f5f5f5a0]">
                {activePhoto.alt}
              </p>
            </motion.div>
          </Cambio.Popup>
        </Cambio.Portal>
      </Cambio.Root>
    </figure>
  );
}
