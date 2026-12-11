import * as React from "react";
import { usePrefersReducedMotion } from "@/lib/usePrefersReducedMotion";

const COPY_PATHS = [
  "M 9 9 L 9 20 L 20 20 L 20 9",
  "M 9 9 L 20 9",
  "M 5.5 15 L 4 15 L 4 4 L 15 4 L 15 5.5",
] as const;

const CHECK_PATHS = [
  "M 4.5 12.5 L 9.5 17.5 L 14.5 12.5 L 19.5 7.5",
  "M 9.5 17.5 L 19.5 7.5",
  "M 4.5 12.5 L 4.5 12.5 L 9.5 17.5 L 14.5 12.5 L 14.5 12.5",
] as const;

interface CopyCheckIconProps {
  copied: boolean;
  className?: string;
}

/**
 * Copy-to-check morph icon. Path `d` interpolation runs through WAAPI where
 * the browser supports animating `d` (Chromium); elsewhere the paths swap
 * instantly and only opacity crossfades. Replaces the framer-motion spring
 * this icon used to need, so the initial bundle no longer carries motion.
 */
export default function CopyCheckIcon({ copied, className = "" }: CopyCheckIconProps) {
  const reducedMotion = usePrefersReducedMotion();
  const pathRefs = React.useRef<Array<SVGPathElement | null>>([null, null, null]);
  const prevCopiedRef = React.useRef(copied);

  React.useEffect(() => {
    const prevCopied = prevCopiedRef.current;
    prevCopiedRef.current = copied;
    if (prevCopied === copied) return;

    const fromPaths = prevCopied ? CHECK_PATHS : COPY_PATHS;
    const toPaths = copied ? CHECK_PATHS : COPY_PATHS;
    const fromOpacity = prevCopied ? 0 : 1;
    const toOpacity = copied ? 0 : 1;

    pathRefs.current.forEach((el, i) => {
      if (!el) return;
      el.getAnimations().forEach((anim) => anim.cancel());
      if (reducedMotion) return;
      try {
        el.animate(
          [{ d: `path("${fromPaths[i]}")` }, { d: `path("${toPaths[i]}")` }],
          { duration: 480, easing: "cubic-bezier(0.34, 1.25, 0.4, 1)" },
        );
      } catch {
        // `d` animation unsupported here — the attribute swap already applied.
      }
      if (i > 0) {
        try {
          el.animate(
            [{ opacity: fromOpacity }, { opacity: toOpacity }],
            { duration: 140, easing: "ease-out" },
          );
        } catch {
          // Opacity attribute already applied.
        }
      }
    });
  }, [copied, reducedMotion]);

  const paths = copied ? CHECK_PATHS : COPY_PATHS;

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`h-3.5 w-3.5 shrink-0 transition-colors duration-200 ${className}`}
    >
      {paths.map((d, i) => (
        <path
          key={i}
          ref={(node) => {
            pathRefs.current[i] = node;
          }}
          d={d}
          opacity={i === 0 ? 1 : copied ? 0 : 1}
        />
      ))}
    </svg>
  );
}
