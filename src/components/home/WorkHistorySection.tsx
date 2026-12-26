import * as React from "react";
import { EXPERIENCE_LIST } from "@/data/experience";
import { useLineReveal, useRiseIn } from "@/lib/reveal";
import { playSound } from "@/lib/sound";
import { usePrefersReducedMotion } from "@/lib/usePrefersReducedMotion";
import umpLogo from "@/assets/Logos/UMP.svg";
import sorinLabsLogo from "@/assets/Logos/SorinLabs/LogoBlanco.svg";

const EXPAND_MS = 280;
/** Cap a late frame so a hitch pauses the tween instead of skipping to the end. */
const EXPAND_FRAME_MS = 32;

/**
 * Standard UI ease, cubic-bezier(0.4, 0, 0.2, 1). The previous
 * cubic-bezier(0.22, 1, 0.36, 1) spent most of a 219px collapse in the first
 * few frames, which read as a jump even when the height was interpolating.
 */
function expandEase(x: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const x1 = 0.4;
  const y1 = 0;
  const x2 = 0.2;
  const y2 = 1;
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;
  const sampleX = (t: number) => ((ax * t + bx) * t + cx) * t;
  const sampleY = (t: number) => ((ay * t + by) * t + cy) * t;
  const sampleDX = (t: number) => (3 * ax * t + 2 * bx) * t + cx;
  let t = x;
  for (let i = 0; i < 6; i++) {
    const dx = sampleX(t) - x;
    const d = sampleDX(t);
    if (Math.abs(dx) < 1e-5 || Math.abs(d) < 1e-5) break;
    t -= dx / d;
  }
  return sampleY(t);
}

interface WorkHistorySectionProps {
  lang: "en" | "es";
}

/**
 * Company logos keyed by the exact `company` value in experienceList.
 * Logos are white SVGs so they stay legible on the dark editorial background.
 */
const LOGOS: Record<string, string> = {
  "Ultimate Media Productions": umpLogo,
  "Sorin Labs": sorinLabsLogo,
};

function LogoSlot({ name }: { name: string }) {
  const src = LOGOS[name];
  const tint = name === "Sorin Labs" ? "sorin" : name === "Ultimate Media Productions" ? "ump" : "";
  return (
    <span className={`work-history-logo${tint ? ` work-history-logo--${tint}` : ""}`}>
      {src ? (
        <img
          className="work-history-logo-img"
          src={src}
          alt=""
          aria-hidden="true"
          draggable={false}
        />
      ) : (
        <span className="work-history-logo-fallback">
          {name.charAt(0)}
        </span>
      )}
    </span>
  );
}

/**
 * Pixel-height disclosure. WebKit does not interpolate `grid-template-rows`
 * or a CSS `height` tween on close, so the tags and the rows below snap.
 * Measuring the inner block and writing height on each animation frame keeps
 * the clip, the stack, and the timeline connector on the same clock.
 * `inert` stays off until the collapse finishes: WebKit drops intermediate
 * frames of an inert subtree.
 */
function ExperienceExpand({
  open,
  id,
  children,
}: {
  open: boolean;
  id: string;
  children: React.ReactNode;
}) {
  const outerRef = React.useRef<HTMLDivElement>(null);
  const innerRef = React.useRef<HTMLDivElement>(null);
  const rafRef = React.useRef(0);
  const targetRef = React.useRef(0);
  const reducedMotion = usePrefersReducedMotion();
  const [seenOpen, setSeenOpen] = React.useState(open);
  const [phase, setPhase] = React.useState<"open" | "closed" | "opening" | "closing">(
    open ? "open" : "closed",
  );

  // Adjust during render so the first collapsed paint is still "closing".
  // `inert` on that paint makes WebKit skip the collapse frames.
  if (open !== seenOpen) {
    setSeenOpen(open);
    if (reducedMotion) setPhase(open ? "open" : "closed");
    else setPhase(open ? "opening" : "closing");
  }

  React.useLayoutEffect(() => {
    const outer = outerRef.current;
    const inner = innerRef.current;
    if (!outer || !inner) return;

    cancelAnimationFrame(rafRef.current);

    if (phase === "open" || phase === "closed") {
      outer.style.height = phase === "open" ? "auto" : "0px";
      return;
    }

    const opening = phase === "opening";
    const measured = outer.getBoundingClientRect().height;
    const contentHeight = inner.scrollHeight;
    // Opening adds `is-open`, and that rule sets height to auto, so a fresh
    // measure can already be the full panel. Start from the collapsed size
    // unless a close was interrupted mid-way. Closing drops `is-open`, so CSS
    // may already read 0; restore the live content height before the tween.
    const from = opening
      ? measured > 0.5 && measured < contentHeight - 1
        ? measured
        : 0
      : measured > 0.5
        ? measured
        : contentHeight;
    targetRef.current = opening ? contentHeight : 0;
    outer.style.height = `${from}px`;

    let elapsed = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(EXPAND_FRAME_MS, Math.max(0, now - last));
      last = now;
      elapsed += dt;
      const t = Math.min(1, elapsed / EXPAND_MS);
      const to = targetRef.current;
      const height = from + (to - from) * expandEase(t);
      outer.style.height = `${height}px`;
      if (t < 1) {
        rafRef.current = requestAnimationFrame(tick);
        return;
      }
      outer.style.height = opening ? "auto" : "0px";
      setPhase(opening ? "open" : "closed");
    };
    rafRef.current = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafRef.current);
    };
  }, [phase]);

  React.useEffect(() => {
    const outer = outerRef.current;
    const inner = innerRef.current;
    if (!outer || !inner || !open) return;

    let last = inner.scrollHeight;
    const observer = new ResizeObserver(() => {
      const next = inner.scrollHeight;
      if (next === last) return;
      last = next;
      // Retarget an in-flight open if the copy reflows. A settled panel is
      // `auto` and already follows the content.
      if (outer.style.height !== "auto" && outer.style.height !== "") {
        targetRef.current = next;
      }
    });
    observer.observe(inner);
    return () => observer.disconnect();
  }, [open]);

  const collapsed = phase === "closed";

  return (
    <div
      ref={outerRef}
      id={id}
      role="region"
      aria-hidden={collapsed}
      inert={collapsed}
      className={`work-history-expand${open ? " is-open" : ""}`}
    >
      <div ref={innerRef} className="work-history-expand-inner">
        {children}
      </div>
    </div>
  );
}

function ExpandToggleGlyph({ open }: { open: boolean }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      className="h-3.5 w-3.5 shrink-0 text-[#f5f5f55c] transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]"
      style={{ transform: open ? "rotate(180deg)" : "rotate(0deg)" }}
    >
      <path
        d="M4.5 6.25L8 2.75L11.5 6.25M4.5 9.75L8 13.25L11.5 9.75"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function WorkHistorySection({ lang }: WorkHistorySectionProps) {
  const isEs = lang === "es";
  const experienceList = EXPERIENCE_LIST[isEs ? "ES" : "EN"];

  const workLabel = isEs ? "Experiencia" : "Experience";

  const headingRef = useLineReveal<HTMLHeadingElement>({
    mask: true,
    start: "view",
    duration: 760,
  });
  const rowsRef = useRiseIn<HTMLUListElement>({
    start: "view",
    selector: ":scope > li",
    delay: 50,
    stagger: 55,
    distance: 12,
    duration: 640,
  });

  // Sorin Labs starts open on first entry so its improvements + tools are
  // visible immediately, matching the intended editorial layout.
  const [expandedIndex, setExpandedIndex] = React.useState<number | null>(() => {
    const sorinIndex = experienceList.findIndex(
      (e) => e.company === "Sorin Labs",
    );
    return sorinIndex >= 0 ? sorinIndex : null;
  });

  return (
    <section
      id="work-history"
      aria-label={workLabel}
      className="work-history work-col-header mx-auto px-6 sm:px-0 pb-24 sm:pb-32"
    >
      <div className="work-history-panel">
        <h2 ref={headingRef} className="work-history-heading">{workLabel}</h2>
        <ul
          ref={rowsRef}
          className="divide-y divide-white/[0.08]"
        >
          {experienceList.map((exp, i) => {
            const isOpen = expandedIndex === i;
            const panelId = `work-history-panel-${i}`;
            return (
              <li key={`${exp.company}-${i}`} className="py-5 first:pt-2 last:pb-2">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      aria-hidden="true"
                      className="h-1.5 w-1.5 shrink-0 rounded-full bg-white/25"
                    />
                    <span className="font-hero-sans text-[14.5px] font-medium text-[#f5f5f5] truncate">
                      {exp.company}
                    </span>
                  </div>
                  <span className="font-hero-sans text-[12px] text-[#f5f5f58f] shrink-0">
                    Costa Rica
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-[36px_minmax(0,1fr)] gap-x-3">
                  <div className="flex flex-col items-center">
                    <LogoSlot name={exp.company} />
                    <div className="relative flex-1 w-full min-h-[16px]" aria-hidden="true">
                      <span className="absolute left-1/2 top-0 bottom-[13px] w-[16px] -translate-x-px rounded-bl-[6px] border-l border-b border-white/[0.1]" />
                    </div>
                  </div>

                  <div className="min-w-0">
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      onClick={() => {
                        setExpandedIndex(isOpen ? null : i);
                        // Let the height tween schedule its first frame before
                        // the click tick touches the audio graph.
                        requestAnimationFrame(() => playSound("tick"));
                      }}
                      className="w-full min-h-[36px] flex items-center justify-between gap-3 text-left group cursor-pointer rounded-[6px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d1c5ad]"
                    >
                      <span className="flex flex-col min-w-0">
                        <span className="font-hero-sans text-[13.5px] font-medium text-[#f5f5f5e0] group-hover:text-white transition-colors duration-150 truncate">
                          {exp.role}
                        </span>
                        <span className="mt-0.5 font-mono text-[11.5px] tabular-nums text-[#f5f5f58f]">
                          {exp.period}
                        </span>
                      </span>
                      <ExpandToggleGlyph open={isOpen} />
                    </button>

                    <ExperienceExpand open={isOpen} id={panelId}>
                      <ul className="work-history-expand-list-inner list-disc pl-4 space-y-2 pt-3 pb-1 font-hero-sans text-[13px] leading-[1.6] text-[#f5f5f59e] marker:text-[#f5f5f540]">
                        {exp.shortImprovements.map((imp, j) => {
                          const colonIdx = imp.indexOf(": ");
                          if (colonIdx > 0) {
                            const lead = imp.slice(0, colonIdx + 1);
                            const rest = imp.slice(colonIdx + 2);
                            return (
                              <li key={j}>
                                <strong className="font-medium text-[#f5f5f5]">{lead}</strong>{" "}
                                {rest}
                              </li>
                            );
                          }
                          return <li key={j}>{imp}</li>;
                        })}
                      </ul>
                    </ExperienceExpand>

                    <div className="mt-3 flex flex-wrap gap-2">
                      {exp.stack.map((tool, j) => (
                        <span key={j} className="work-history-expand-tag">
                          {tool}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
