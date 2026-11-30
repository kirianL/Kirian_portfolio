import type { CSSProperties } from "react";
import { Cambio } from "cambio";
import { motion, useReducedMotion } from "motion/react";
import type { AboutPhotoSource } from "@/data/aboutPhotos";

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

const pad = (value: number) => String(value).padStart(2, "0");

export default function AboutPolaroid({
  photo,
  index,
  total,
  open,
  isEs,
  prev,
  next,
  onOpenChange,
  onStep,
  eager = false,
  tilt = 0,
  className = "",
}: AboutPolaroidProps) {
  const prefersReduced = useReducedMotion() ?? false;
  const transition = prefersReduced
    ? { duration: 0.01 }
    : { type: "spring" as const, stiffness: 380, damping: 36, mass: 0.9 };
  const ratio = photo.width / photo.height;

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
          className="block overflow-hidden rounded-[6px] bg-[#ede9e0] shadow-[0_14px_34px_-12px_rgba(0,0,0,0.8),0_0_0_1px_rgba(255,255,255,0.12)] transition-[box-shadow,transform] duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] hover:z-20 hover:scale-[1.02] cursor-zoom-in focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#d1c5ad]"
          style={{ aspectRatio: `${photo.width} / ${photo.height}`, padding: "6px" }}
        >
          <span className="block w-full h-full overflow-hidden rounded-[2px] bg-[#141414]">
            <img
              src={photo.src}
              alt={photo.alt}
              width={photo.width}
              height={photo.height}
              loading={eager ? "eager" : "lazy"}
              fetchPriority={eager ? "high" : "auto"}
              decoding="async"
              draggable={false}
              className="block h-full w-full object-contain"
            />
          </span>
        </Cambio.Trigger>

        <Cambio.Portal>
          <Cambio.Backdrop className="cambio-work-backdrop fixed inset-0 z-[90] h-dvh w-full bg-[#080808]/82 backdrop-blur-[7px]" />

          <motion.div
            data-base-ui-portal=""
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
            className="cambio-about-hud pointer-events-none fixed inset-0 z-[1002] flex flex-col justify-between pt-[calc(1.25rem+env(safe-area-inset-top))] pb-[calc(1.25rem+env(safe-area-inset-bottom))] pl-[calc(1.25rem+env(safe-area-inset-left))] pr-[calc(1.25rem+env(safe-area-inset-right))] sm:px-8 sm:py-6"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="font-mono text-[11px] tabular-nums tracking-[0.14em] text-[#d1c5ad]">
                  {pad(index + 1)}
                  <span className="mx-1.5 text-[#f5f5f540]">/</span>
                  <span className="text-[#f5f5f55c]">{pad(total)}</span>
                </p>
                <p className="mt-1 truncate font-hero-sans text-[12px] text-[#f5f5f5a0]">
                  {photo.meta}
                </p>
              </div>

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

            <div className="flex items-end justify-between gap-5">
              <div className="min-w-0">
                <p className="font-hero-serif text-[22px] leading-[1.15] text-[#ece4d3] sm:text-[25px]">
                  {photo.caption}
                </p>
                <p className="mt-1 hidden max-w-[42ch] truncate font-hero-sans text-[12px] leading-[1.5] text-[#f5f5f566] sm:block">
                  {photo.alt}
                </p>
              </div>

              {total > 1 && (
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onStep(-1)}
                    aria-label={`${isEs ? "Foto anterior" : "Previous photo"}: ${prev.caption}`}
                    className="pointer-events-auto relative inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[#f5f5f5a6] ring-1 ring-white/[0.12] transition-[background-color,color,transform] duration-200 after:absolute after:-inset-2 after:content-[''] hover:bg-white/[0.08] hover:text-[#f5f5f5] active:scale-[0.94] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d1c5ad]"
                  >
                    <svg
                      className="h-4 w-4"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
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
                    className="pointer-events-auto relative inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[#f5f5f5a6] ring-1 ring-white/[0.12] transition-[background-color,color,transform] duration-200 after:absolute after:-inset-2 after:content-[''] hover:bg-white/[0.08] hover:text-[#f5f5f5] active:scale-[0.94] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d1c5ad]"
                  >
                    <svg
                      className="h-4 w-4"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="m9 18 6-6-6-6" />
                    </svg>
                  </button>
                </div>
              )}
            </div>
          </motion.div>

          <Cambio.Popup
            transition={transition}
            className="cambio-work-popup z-[1001] overflow-hidden rounded-[10px] bg-[#ede9e0] p-[6px] sm:p-[7px] shadow-[0_28px_80px_-20px_rgba(0,0,0,0.85)] outline-none"
            style={{
              width: photo.maxWidth
                ? `min(88vw, ${photo.maxWidth}px, calc(72dvh * ${ratio}))`
                : `min(88vw, 1080px, calc(72dvh * ${ratio}))`,
              aspectRatio: `${photo.width} / ${photo.height}`,
              padding: "6px",
            }}
          >
            <span className="block w-full h-full overflow-hidden rounded-[2px] bg-[#141414]">
              <img
                src={photo.src}
                alt={photo.alt}
                width={photo.width}
                height={photo.height}
                decoding="async"
                draggable={false}
                className="block h-full w-full object-contain"
              />
            </span>
          </Cambio.Popup>
        </Cambio.Portal>
      </Cambio.Root>
    </figure>
  );
}
