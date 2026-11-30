import * as React from "react";
import { useCallback, useEffect, useState } from "react";
import HeroNavLinks from "@/components/hero/HeroNavLinks";
import SoundToggle from "@/components/ui/SoundToggle";
import SpriteStackCanvas, {
  type ChromaMode,
  type ExperimentId,
  type LightingMode,
  type TimeOfDay,
} from "@/components/experiments/SpriteStackCanvas";
import { dictionaries } from "@/data/data";
import { useDocumentMeta } from "@/hooks/useDocumentMeta";
import { playSound } from "@/lib/sound";

interface ExperimentsPageProps {
  lang?: "en" | "es";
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
  const twitterUrl = dictionaries[isEs ? "ES" : "EN"].contact.twitter;

  useDocumentMeta({
    title: isEs ? "Experimentos | Kirian Luna" : "Experiments | Kirian Luna",
    description: isEs
      ? "Experimentos visuales en 3D con sprite stacking articulado: PlayStation 1 + Hotline Miami, Black Star Line (Puerto Limón), Razer Ornata V3 X y Setup de César."
      : "Interactive 3D articulated sprite stacking experiments: PlayStation 1 + Hotline Miami, Black Star Line (Puerto Limón), Razer Ornata V3 X and César's Setup.",
    lang,
    noindex: true,
  });

  const [experiment, setExperiment] = useState<ExperimentId>("ps1");
  const [autoRotate, setAutoRotate] = useState(true);
  const [exploded, setExploded] = useState(false);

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
    experiment === "black-star-line"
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

  const experimentTabs: Array<{ id: ExperimentId; label: string }> = [
    { id: "ps1", label: "01 ps1 + pvm" },
    { id: "black-star-line", label: "02 black star line" },
    { id: "ornata", label: "03 ornata v3 x" },
    { id: "cesar-setup", label: isEs ? "04 setup césar" : "04 cesar setup" },
  ];

  return (
    <main
      id="main-content"
      className="relative z-10 w-full min-h-[100svh] bg-transparent text-[#f5f5f5] overflow-x-clip"
    >
      <section className="hero-section relative min-h-[100svh] w-full flex flex-col justify-start items-center pt-[clamp(144px,21svh,276px)] pb-12">
        <div className="bio-focus-scope bio-focus-scope--hero hero-responsive-scale relative z-10 w-full mx-auto px-6 sm:px-0 py-4 sm:py-6 flex flex-col">
          {/* Minimalist top bar matching CentralHero geometry */}
          <div className="flex items-center justify-between gap-3 sm:gap-4 min-h-[18px] mb-8 sm:mb-10">
            <HeroNavLinks lang={isEs ? "ES" : "EN"} active="labs" />
            <div className="flex items-center gap-3 sm:gap-4 shrink-0">
              <a
                href={twitterUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-hero-sans text-[13px] sm:text-[14px] leading-none text-[#f5f5f59e] hover:text-[#f5f5f5] transition-colors duration-200"
              >
                twitter
              </a>
              <SoundToggle lang={isEs ? "ES" : "EN"} variant="hero" />
            </div>
          </div>

          {/* Editorial Title + Minimal Experiment Switcher */}
          <div className="flex flex-col items-start">
            <h1 className="font-hero-serif tracking-[0.01em] select-none leading-[1.08]">
              {isEs ? "Experimentos" : "Experiments"}
            </h1>
            <p className="mt-1.5 font-hero-sans text-[13.5px] text-[#f5f5f566]">
              {subtitle}
            </p>

            <nav
              aria-label={isEs ? "Selector de experimentos" : "Experiments selector"}
              className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1.5"
            >
              {experimentTabs.map((tab) => {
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
          </div>
        </div>

        {/* Open floating sprite stage directly over #0a0a0a */}
        <div className="relative z-10 w-full max-w-[760px] mx-auto mt-8 sm:mt-12 px-2">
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
      </section>
    </main>
  );
}
