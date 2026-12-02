import * as React from "react";
import { useCallback, useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import SpriteStackCanvas, {
  type ChromaMode,
  type ExperimentId,
  type LightingMode,
  type TimeOfDay,
} from "@/components/experiments/SpriteStackCanvas";
import TransitionLink from "@/components/ui/TransitionLink";
import { useDocumentMeta } from "@/hooks/useDocumentMeta";
import { useLineReveal, useRiseIn } from "@/lib/reveal";
import { playSound } from "@/lib/sound";

interface ExperimentsPageProps {
  lang?: "en" | "es";
}

/**
 * Labs owns its entrance: arriving from Home counts as "the first time", so
 * the hero plays the same staggered rise the home column uses. Coming back
 * later in the session lands at rest.
 */
let labsRevealedOnce = false;

type LabCategoryId = "voxel-art";

interface LabCategory {
  id: LabCategoryId;
  label: string;
  accent: string;
  href: string;
  items: Array<{ id: ExperimentId; label: string }>;
}

function FolderGlyph({ open, accent }: { open: boolean; accent: string }) {
  return (
    <svg
      viewBox="0 0 20 16"
      fill="none"
      aria-hidden="true"
      className="h-3.5 w-4 shrink-0 transition-colors duration-200"
      style={{ color: open ? accent : "rgba(245, 245, 245, 0.45)" }}
    >
      <path
        d="M1.5 3.25C1.5 2.28 2.28 1.5 3.25 1.5H7.1c.46 0 .9.18 1.23.51l1.02 1.02c.19.19.44.3.71.3h6.69c.97 0 1.75.78 1.75 1.75v7.67c0 .97-.78 1.75-1.75 1.75H3.25c-.97 0-1.75-.78-1.75-1.75V3.25Z"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinejoin="round"
        fill={open ? "currentColor" : "none"}
        fillOpacity={open ? 0.14 : 0}
      />
      <path
        d={open ? "M2.5 6.5h15" : "M1.5 5.5h17"}
        stroke="currentColor"
        strokeWidth="1.15"
        strokeLinecap="round"
        className="transition-all duration-200"
      />
    </svg>
  );
}

const LIGHTING_ORDER: LightingMode[] = ["neon", "studio", "flat"];
const TIME_MODE_ORDER: Array<"auto" | TimeOfDay> = ["auto", "day", "sunset", "night"];
const CHROMA_ORDER: ChromaMode[] = ["razer", "spectrum", "reactive", "miami"];

function getCostaRicaTimeState(): { label: string; period: TimeOfDay } {
  try {
    const now = new Date();
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "America/Costa_Rica",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      hourCycle: "h23",
    }).formatToParts(now);
    const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
    const hour = Number(map.hour === "24" ? 0 : map.hour);
    const label = `${String(hour).padStart(2, "0")}:${map.minute ?? "00"}`;
    const period: TimeOfDay =
      hour >= 6 && hour <= 16 ? "day" : hour >= 17 && hour <= 18 ? "sunset" : "night";
    return { label, period };
  } catch {
    return { label: "12:00", period: "day" };
  }
}

export default function ExperimentsPage({ lang = "es" }: ExperimentsPageProps) {
  const isEs = lang === "es";
  const { pathname } = useLocation();

  const labsPath = isEs ? "/es/experimentos" : "/experiments";
  const voxelArtPath = isEs
    ? "/es/experimentos/voxel-art"
    : "/experiments/voxel-art";
  const isVoxelArt = /\/voxel-art\/?$/.test(pathname);
  const openCategory: LabCategoryId | null = isVoxelArt ? "voxel-art" : null;

  useDocumentMeta({
    title: isVoxelArt
      ? "Voxel Art | Kirian Luna"
      : isEs
        ? "Experimentos | Kirian Luna"
        : "Experiments | Kirian Luna",
    description: isVoxelArt
      ? isEs
        ? "Cuatro experimentos de voxel art con sprite stacking articulado: PlayStation 1 + Hotline Miami, Black Star Line, Razer Ornata V3 X y el setup de César."
        : "Four voxel art experiments built with articulated sprite stacking: PlayStation 1 + Hotline Miami, Black Star Line, Razer Ornata V3 X and César's setup."
      : isEs
        ? "Un laboratorio para lo que aún no encaja: pruebas, prototipos y ocurrencias que a veces funcionan."
        : "A lab for whatever doesn't fit yet: tests, prototypes and ideas that sometimes work.",
    lang,
    noindex: true,
  });

  const reducedMotion = useReducedMotion() ?? false;
  const [experiment, setExperiment] = useState<ExperimentId>("ps1");
  const [autoRotate, setAutoRotate] = useState(true);
  const [exploded, setExploded] = useState(false);

  // Same choreography as the home hero, played only on the first Labs visit of
  // the session: title split into words, then subtitle, selector, stage and
  // controls rising in the order the eye travels down the column.
  // The entrance animation always plays on every visit, on every device, so
  // Labs feels consistent with the rest of the site.
  const skipReveal = React.useMemo(() => false, []);

  const titleRef = useLineReveal<HTMLHeadingElement>({
    unit: "words",
    mask: true,
    start: "now",
    delay: 40,
    stagger: 55,
    duration: 760,
    disabled: skipReveal,
    bypassSessionGate: true,
  });
  const subtitleRef = useRiseIn<HTMLParagraphElement>({
    start: "now",
    delay: 200,
    distance: 8,
    disabled: skipReveal,
    bypassSessionGate: true,
  });
  const selectorRef = useRiseIn<HTMLDivElement>({
    start: "now",
    delay: 240,
    distance: 8,
    disabled: skipReveal,
    bypassSessionGate: true,
  });

  // Exp 01: PS1 + PVM
  const [powerOn, setPowerOn] = useState(true);
  const [channel, setChannel] = useState(0);
  const [lidOpen, setLidOpen] = useState(false);
  const [lightingMode, setLightingMode] = useState<LightingMode>("neon");

  // Exp 02: Black Star Line (Costa Rica time)
  const [crTime, setCrTime] = useState(() => getCostaRicaTimeState());
  const [timeSetting, setTimeSetting] = useState<"auto" | TimeOfDay>("auto");
  const [bslFire, setBslFire] = useState(false);

  // Exp 03: Razer Ornata V3 X
  const [chromaMode, setChromaMode] = useState<ChromaMode>("razer");
  const [wristRestAttached, setWristRestAttached] = useState(true);
  const [demoTrigger, setDemoTrigger] = useState(0);
  const [lastKey, setLastKey] = useState<string | null>(null);

  // Exp 04: Cesar's Setup
  const [cesarNight, setCesarNight] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => setCrTime(getCostaRicaTimeState()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const selectExperiment = (next: ExperimentId) => {
    if (next === experiment) return;
    playSound("page");
    setExperiment(next);
    setExploded(false);
    setBslFire(false);
    setCesarNight(false);
    setLastKey(null);
  };

  const handleKeyActivity = useCallback((label: string) => {
    setLastKey(label);
    playSound(label === "SPACE" || label === "ENTER" ? "press" : "tick");
  }, []);

  const basePath =
    experiment === "black-star-line"
      ? "/experiments/black-star-line"
      : experiment === "ornata"
        ? "/experiments/ornata-v3x"
        : experiment === "cesar-setup"
          ? "/experiments/cesar-setup"
          : "/experiments/ps1-hotline";

  const activeTimeOfDay: TimeOfDay =
    timeSetting === "auto" ? crTime.period : timeSetting;

  const subtitle =
    openCategory === null
      ? isEs
        ? "Un laboratorio para lo que aún no encaja: pruebas, prototipos y ocurrencias que a veces funcionan."
        : "A lab for whatever doesn't fit yet: tests, prototypes and ideas that sometimes work."
      : experiment === "black-star-line"
        ? bslFire
          ? isEs
            ? "Black Star Line (1922 - 2016) / Incendio del 29 de abril"
            : "Black Star Line (1922 - 2016) / Fire of April 29"
          : "Black Star Line (1922) / Puerto Limón"
        : experiment === "ornata"
          ? "Razer Ornata V3 X / Chroma 1-Zone"
          : experiment === "cesar-setup"
            ? cesarNight
              ? isEs
                ? "Setup de César / Noche RGB"
                : "César's Setup / Night RGB"
              : isEs
                ? "Setup de César / Diorama 3D"
                : "César's Setup / 3D Diorama"
            : "PlayStation 1 & Hotline Miami";

  const lightingLabel =
    lightingMode === "neon"
      ? isEs
        ? "neón"
        : "neon"
      : lightingMode === "studio"
        ? isEs
          ? "estudio"
          : "studio"
        : isEs
          ? "plano"
          : "flat";

  const timeButtonLabel =
    timeSetting === "auto"
      ? `cr ${crTime.label}`
      : timeSetting === "day"
        ? isEs
          ? "día"
          : "day"
        : timeSetting === "sunset"
          ? isEs
            ? "atardecer"
            : "sunset"
          : isEs
            ? "noche"
            : "night";

  const cycleTimeSetting = () => {
    playSound("tick");
    if (bslFire) {
      setBslFire(false);
      return;
    }
    setTimeSetting((prev) => {
      const idx = TIME_MODE_ORDER.indexOf(prev);
      return TIME_MODE_ORDER[(idx + 1) % TIME_MODE_ORDER.length];
    });
  };

  const cycleChroma = () => {
    playSound("scan");
    setChromaMode((prev) => {
      const idx = CHROMA_ORDER.indexOf(prev);
      return CHROMA_ORDER[(idx + 1) % CHROMA_ORDER.length];
    });
  };

  const categories: LabCategory[] = [
    {
      id: "voxel-art",
      label: "Voxel Art",
      accent: "#d1c5ad",
      href: voxelArtPath,
      items: [
        { id: "ps1", label: "01 ps1 + pvm" },
        { id: "black-star-line", label: "02 black star line" },
        { id: "ornata", label: "03 ornata v3 x" },
        { id: "cesar-setup", label: isEs ? "04 setup césar" : "04 cesar setup" },
      ],
    },
  ];

  return (
    <main
      id="main-content"
      className="relative z-10 w-full bg-transparent text-[#f5f5f5] overflow-x-clip"
    >
      <section
        className="hero-section relative w-full flex flex-col justify-start items-center pb-12"
        style={{ paddingTop: "calc((var(--hero-scale, 1) - 1) * 82px)" }}
      >
        <div className="bio-focus-scope bio-focus-scope--hero hero-responsive-scale relative z-10 w-full mx-auto px-6 sm:px-0 pb-4 sm:pb-6 flex flex-col">

          {/* Editorial Title + Minimal Experiment Switcher */}
          <div className="flex flex-col items-start">
            {isVoxelArt ? (
              <TransitionLink
                to={labsPath}
                resetScrollMemory
                data-cuelume-press="page"
                className="mb-3 inline-flex items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#f5f5f55c] transition-colors duration-150 hover:text-[#f5f5f5]"
              >
                <svg
                  viewBox="0 0 12 12"
                  fill="none"
                  aria-hidden="true"
                  className="h-3 w-3"
                >
                  <path
                    d="M7.75 2.5L4.25 6L7.75 9.5"
                    stroke="currentColor"
                    strokeWidth="1.25"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                Labs
              </TransitionLink>
            ) : null}
            <h1
              ref={titleRef}
              className="font-hero-serif tracking-[0.01em] select-none leading-[1.08]"
            >
              {isEs ? "Experimentos" : "Experiments"}
            </h1>
            <p
              ref={subtitleRef}
              className="mt-1.5 font-hero-sans text-[13.5px] text-[#f5f5f566]"
            >
              {subtitle}
            </p>

            <div
              ref={selectorRef}
              className="mt-6 w-full border-y border-white/[0.08] divide-y divide-white/[0.08]"
            >
              {categories.map((cat) => {
                const isOpen = openCategory === cat.id;
                const panelId = `lab-folder-${cat.id}`;
                return (
                  <div key={cat.id} className="w-full">
                    <TransitionLink
                      to={isOpen ? labsPath : cat.href}
                      resetScrollMemory
                      data-cuelume-press="page"
                      aria-current={isOpen ? "page" : undefined}
                      onClick={() => playSound(isOpen ? "release" : "press")}
                      className={`group w-full flex items-center justify-between gap-4 py-3 text-left transition-colors duration-150 active:scale-[0.99] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d1c5ad] rounded-[3px] ${
                        isOpen
                          ? "text-[#f5f5f5]"
                          : "text-[#f5f5f580] hover:text-[#f5f5f5]"
                      }`}
                    >
                      <span className="inline-flex items-center gap-2.5 min-w-0">
                        <FolderGlyph open={isOpen} accent={cat.accent} />
                        <span className="font-hero-sans text-[13.5px] font-medium tracking-[-0.01em] truncate">
                          {cat.label}
                        </span>
                      </span>

                      <span className="inline-flex items-center gap-3 shrink-0">
                        <span
                          className="font-mono text-[11px] tabular-nums transition-colors duration-150"
                          style={{ color: isOpen ? cat.accent : "rgba(245, 245, 245, 0.35)" }}
                        >
                          {String(cat.items.length).padStart(2, "0")}
                        </span>
                        <svg
                          viewBox="0 0 12 12"
                          fill="none"
                          aria-hidden="true"
                          className={`h-3 w-3 transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] ${
                            isOpen ? "rotate-90 text-[#f5f5f5]" : "text-[#f5f5f547] group-hover:text-[#f5f5f59e]"
                          }`}
                        >
                          <path
                            d="M4.25 2.5L7.75 6L4.25 9.5"
                            stroke="currentColor"
                            strokeWidth="1.25"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </span>
                    </TransitionLink>

                    <AnimatePresence initial={false}>
                      {isOpen && (
                        <motion.div
                          id={panelId}
                          key={panelId}
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={
                            reducedMotion
                              ? { duration: 0 }
                              : { duration: 0.26, ease: [0.23, 1, 0.32, 1] }
                          }
                          className="overflow-hidden"
                        >
                          <nav
                            aria-label={cat.label}
                            className="mb-3.5 ml-[7px] pl-4 border-l flex flex-wrap items-center gap-x-5 gap-y-1.5"
                            style={{ borderColor: "rgba(209, 197, 173, 0.28)" }}
                          >
                            {cat.items.map((tab) => {
                              const active = experiment === tab.id;
                              return (
                                <button
                                  key={tab.id}
                                  type="button"
                                  onClick={() => selectExperiment(tab.id)}
                                  className={`font-mono text-[11.5px] tabular-nums relative py-1 px-0.5 after:content-[''] after:absolute after:-inset-x-1.5 after:-inset-y-2 active:scale-[0.96] transition-[color,transform] duration-150 cursor-pointer ${
                                    active
                                      ? "text-[#d1c5ad]"
                                      : "text-[#f5f5f547] hover:text-[#f5f5f59e]"
                                  }`}
                                >
                                  {tab.label}
                                </button>
                              );
                            })}
                          </nav>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <AnimatePresence initial={false}>
          {openCategory !== null && (
            <motion.div
              key="lab-stage"
              initial={{ opacity: 0, y: reducedMotion ? 0 : 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: reducedMotion ? 0 : 8 }}
              transition={
                reducedMotion
                  ? { duration: 0 }
                  : { duration: 0.28, ease: [0.23, 1, 0.32, 1] }
              }
              className="w-full flex flex-col items-center"
            >
              {/* Open floating sprite stage directly over #0a0a0a */}
              <div className="relative z-10 w-full max-w-[760px] mx-auto mt-6 sm:mt-10 px-2">
                <SpriteStackCanvas
                  basePath={basePath}
                  experiment={experiment}
                  powerOn={powerOn}
                  channel={channel}
                  lidOpen={lidOpen}
                  lightingMode={lightingMode}
                  timeOfDay={activeTimeOfDay}
                  fireMode={experiment === "black-star-line" && bslFire}
                  cesarNight={experiment === "cesar-setup" && cesarNight}
                  chromaMode={chromaMode}
                  wristRestAttached={wristRestAttached}
                  demoTrigger={demoTrigger}
                  autoRotate={autoRotate}
                  explode={exploded ? 0.45 : 0}
                  onKeyActivity={handleKeyActivity}
                />
              </div>

              {/* Contextual ultra-minimal ghost text controls */}
              <div className="relative z-10 mt-2 flex flex-wrap items-center justify-center gap-5 px-6">
          {experiment === "ps1" && (
            <>
              <button
                type="button"
                onClick={() => {
                  setPowerOn((prev) => {
                    const next = !prev;
                    playSound(next ? "ready" : "release");
                    return next;
                  });
                }}
                                className={`font-mono text-[11.5px] tabular-nums relative py-1 px-0.5 after:content-[''] after:absolute after:-inset-x-1.5 after:-inset-y-2 active:scale-[0.96] transition-[color,transform] duration-150 cursor-pointer ${
                  powerOn ? "text-[#d1c5ad]" : "text-[#f5f5f538] hover:text-[#f5f5f58c]"
                }`}
              >
                power
              </button>

              <button
                type="button"
                onClick={() => {
                  if (!powerOn) return;
                  playSound("scan");
                  setChannel((prev) => (prev + 1) % 3);
                }}
                disabled={!powerOn}
                
                className={`font-mono text-[11.5px] tabular-nums relative py-1 px-0.5 after:content-[''] after:absolute after:-inset-x-1.5 after:-inset-y-2 active:scale-[0.96] transition-[color,transform] duration-150 ${
                  powerOn
                    ? "text-[#f5f5f55c] hover:text-[#f5f5f5] cursor-pointer"
                    : "text-[#f5f5f524] cursor-not-allowed"
                }`}
              >
                {isEs ? `canal ${channel + 1}/3` : `ch ${channel + 1}/3`}
              </button>

              <button
                type="button"
                onClick={() => {
                  setLidOpen((prev) => {
                    const next = !prev;
                    playSound(next ? "press" : "tick");
                    return next;
                  });
                }}
                                className={`font-mono text-[11.5px] tabular-nums relative py-1 px-0.5 after:content-[''] after:absolute after:-inset-x-1.5 after:-inset-y-2 active:scale-[0.96] transition-[color,transform] duration-150 cursor-pointer ${
                  lidOpen ? "text-[#d1c5ad]" : "text-[#f5f5f55c] hover:text-[#f5f5f5]"
                }`}
              >
                {isEs ? "tapa" : "lid"}
              </button>
            </>
          )}

          {experiment === "black-star-line" && (
            <>
              <button
                type="button"
                onClick={cycleTimeSetting}
                                className={`font-mono text-[11.5px] tabular-nums relative py-1 px-0.5 after:content-[''] after:absolute after:-inset-x-1.5 after:-inset-y-2 active:scale-[0.96] transition-[color,transform] duration-150 cursor-pointer ${
                  bslFire
                    ? "text-[#f5f5f538] hover:text-[#f5f5f59e]"
                    : timeSetting !== "auto"
                      ? "text-[#d1c5ad]"
                      : "text-[#f5f5f55c] hover:text-[#f5f5f5]"
                }`}
              >
                {timeButtonLabel}
              </button>

              <button
                type="button"
                onClick={() => {
                  setBslFire((prev) => {
                    const next = !prev;
                    playSound(next ? "bloom" : "release");
                    return next;
                  });
                }}
                                className={`font-mono text-[11.5px] tabular-nums relative py-1 px-0.5 after:content-[''] after:absolute after:-inset-x-1.5 after:-inset-y-2 active:scale-[0.96] transition-[color,transform] duration-150 cursor-pointer ${
                  bslFire
                    ? "text-[#e69254]"
                    : "text-[#f5f5f55c] hover:text-[#f5f5f5]"
                }`}
              >
                {isEs ? "incendio 2016" : "2016 fire"}
              </button>
            </>
          )}

          {experiment === "ornata" && (
            <>
              <button
                type="button"
                onClick={cycleChroma}
                                className="font-mono text-[11.5px] text-[#d1c5ad] hover:text-[#f5f5f5] relative py-1 px-0.5 after:content-[''] after:absolute after:-inset-x-1.5 after:-inset-y-2 active:scale-[0.96] transition-[color,transform] duration-150 cursor-pointer"
              >
                {chromaMode}
              </button>

              <button
                type="button"
                onClick={() => {
                  setWristRestAttached((prev) => {
                    const next = !prev;
                    playSound(next ? "press" : "release");
                    return next;
                  });
                }}
                                className={`font-mono text-[11.5px] tabular-nums relative py-1 px-0.5 after:content-[''] after:absolute after:-inset-x-1.5 after:-inset-y-2 active:scale-[0.96] transition-[color,transform] duration-150 cursor-pointer ${
                  wristRestAttached
                    ? "text-[#f5f5f55c] hover:text-[#f5f5f5]"
                    : "text-[#d1c5ad]"
                }`}
              >
                {isEs ? "reposamuñecas" : "wrist rest"}
              </button>

              <button
                type="button"
                onClick={() => setDemoTrigger((prev) => prev + 1)}
                                className="font-mono text-[11.5px] text-[#f5f5f55c] hover:text-[#f5f5f5] relative py-1 px-0.5 after:content-[''] after:absolute after:-inset-x-1.5 after:-inset-y-2 active:scale-[0.96] transition-[color,transform] duration-150 cursor-pointer"
              >
                {isEs ? "teclear" : "type demo"}
              </button>
            </>
          )}

          {experiment === "cesar-setup" && (
            <button
              type="button"
              onClick={() => {
                setCesarNight((prev) => {
                  const next = !prev;
                  playSound(next ? "bloom" : "release");
                  return next;
                });
              }}
                            className={`font-mono text-[11.5px] tabular-nums relative py-1 px-0.5 after:content-[''] after:absolute after:-inset-x-1.5 after:-inset-y-2 active:scale-[0.96] transition-[color,transform] duration-150 cursor-pointer ${
                cesarNight
                  ? "text-[#b884ff]"
                  : "text-[#f5f5f55c] hover:text-[#f5f5f5]"
              }`}
            >
              {cesarNight ? (isEs ? "noche rgb" : "night rgb") : isEs ? "luz" : "lights"}
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setExploded((prev) => {
                const next = !prev;
                playSound(next ? "bloom" : "release");
                return next;
              });
            }}
                        className={`font-mono text-[11.5px] tabular-nums relative py-1 px-0.5 after:content-[''] after:absolute after:-inset-x-1.5 after:-inset-y-2 active:scale-[0.96] transition-[color,transform] duration-150 cursor-pointer ${
              exploded ? "text-[#d1c5ad]" : "text-[#f5f5f55c] hover:text-[#f5f5f5]"
            }`}
          >
            explode
          </button>

          <button
            type="button"
            onClick={() => {
              playSound("tick");
              setAutoRotate((prev) => !prev);
            }}
                        className="font-mono text-[11.5px] text-[#f5f5f55c] hover:text-[#f5f5f5] relative py-1 px-0.5 after:content-[''] after:absolute after:-inset-x-1.5 after:-inset-y-2 active:scale-[0.96] transition-[color,transform] duration-150 cursor-pointer"
          >
            {autoRotate ? (isEs ? "pausar" : "pause") : isEs ? "girar" : "spin"}
          </button>

          {experiment === "ps1" && (
            <button
              type="button"
              onClick={() => {
                playSound("tick");
                setLightingMode((prev) => {
                  const idx = LIGHTING_ORDER.indexOf(prev);
                  return LIGHTING_ORDER[(idx + 1) % LIGHTING_ORDER.length];
                });
              }}
                            className="font-mono text-[11.5px] text-[#f5f5f55c] hover:text-[#f5f5f5] relative py-1 px-0.5 after:content-[''] after:absolute after:-inset-x-1.5 after:-inset-y-2 active:scale-[0.96] transition-[color,transform] duration-150 cursor-pointer"
            >
              {lightingLabel}
            </button>
          )}
        </div>

        {experiment === "black-star-line" && bslFire && (
          <p className="relative z-10 mt-2.5 font-mono text-[10.5px] text-[#f5f5f540] text-center px-6">
            {isEs
              ? "29 de abril de 2016 - patrimonio histórico de Limón destruido por un incendio"
              : "april 29, 2016 - historic Limón landmark lost to fire"}
          </p>
        )}

        {experiment === "ornata" && (
          <p className="relative z-10 mt-2.5 font-mono text-[10.5px] text-[#f5f5f540]">
              {lastKey
                ? `${isEs ? "tecla" : "key"}: ${lastKey}`
                : isEs
                  ? "escribe en tu teclado para probar las teclas"
                  : "type on your keyboard to test live keys"}
            </p>
          )}
            </motion.div>
          )}
        </AnimatePresence>
      </section>
    </main>
  );
}
