import * as React from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { dictionaries } from "@/data/data";
import { useLineReveal, useRiseIn } from "@/lib/reveal";
import { playSound } from "@/lib/sound";
import umpLogo from "@/assets/Logos/UMP.svg";
import sorinLabsLogo from "@/assets/Logos/SorinLabs/LogoBlanco.svg";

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
  const reducedMotion = useReducedMotion() ?? false;
  const data = dictionaries[isEs ? "ES" : "EN"];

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
    const sorinIndex = data.experienceList.findIndex(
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
          {data.experienceList.map((exp, i) => {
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
                  <span className="font-hero-sans text-[12px] text-[#f5f5f566] shrink-0">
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
                        playSound("tick");
                        setExpandedIndex(isOpen ? null : i);
                      }}
                      className="w-full min-h-[36px] flex items-center justify-between gap-3 text-left group cursor-pointer rounded-[6px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d1c5ad]"
                    >
                      <span className="flex flex-col min-w-0">
                        <span className="font-hero-sans text-[13.5px] font-medium text-[#f5f5f5e0] group-hover:text-white transition-colors duration-150 truncate">
                          {exp.role}
                        </span>
                        <span className="mt-0.5 font-mono text-[11.5px] tabular-nums text-[#f5f5f566]">
                          {exp.period}
                        </span>
                      </span>
                      <ExpandToggleGlyph open={isOpen} />
                    </button>

                    <AnimatePresence initial={false}>
                      {isOpen && (
                        <motion.div
                          id={panelId}
                          role="region"
                          initial={reducedMotion ? false : { height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={reducedMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
                          transition={
                            reducedMotion
                              ? { duration: 0 }
                              : {
                                  height: { duration: 0.34, ease: [0.22, 1, 0.36, 1] },
                                  opacity: { duration: 0.22, ease: [0.22, 1, 0.36, 1] },
                                }
                          }
                          style={{ overflow: "hidden" }}
                        >
                          <motion.ul
                            initial={reducedMotion ? false : { y: -6 }}
                            animate={{ y: 0 }}
                            exit={reducedMotion ? undefined : { y: -4 }}
                            transition={
                              reducedMotion
                                ? { duration: 0 }
                                : { duration: 0.3, ease: [0.22, 1, 0.36, 1] }
                            }
                            className="list-disc pl-4 space-y-2 pt-3 pb-1 font-hero-sans text-[13px] leading-[1.6] text-[#f5f5f59e] marker:text-[#f5f5f540]"
                          >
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
                          </motion.ul>
                        </motion.div>
                      )}
                    </AnimatePresence>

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
