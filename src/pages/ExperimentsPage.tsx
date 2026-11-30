import * as React from "react";
import { useState } from "react";
import { Link } from "react-router-dom";
import RedDitherBanner from "@/components/hero/RedDitherBanner";
import SpriteStackCanvas, {
  type LightingMode,
} from "@/components/experiments/SpriteStackCanvas";
import { useDocumentMeta } from "@/hooks/useDocumentMeta";
import { playSound } from "@/lib/sound";

interface ExperimentsPageProps {
  lang?: "en" | "es";
}

const LIGHTING_ORDER: LightingMode[] = ["neon", "studio", "flat"];

export default function ExperimentsPage({ lang = "es" }: ExperimentsPageProps) {
  const isEs = lang === "es";

  useDocumentMeta({
    title: isEs ? "Experimentos | Kirian Luna" : "Experiments | Kirian Luna",
    description: isEs
      ? "Experimentos visuales e interactivos: sprite stacking 3D articulado con PlayStation 1 y monitor Sony PVM corriendo Hotline Miami."
      : "Visual and interactive experiments: articulated 3D sprite stacking with PlayStation 1 and Sony PVM monitor running Hotline Miami.",
    lang,
    noindex: true,
  });

  const [powerOn, setPowerOn] = useState(true);
  const [channel, setChannel] = useState(0);
  const [autoRotate, setAutoRotate] = useState(true);
  const [lidOpen, setLidOpen] = useState(false);
  const [exploded, setExploded] = useState(false);
  const [lightingMode, setLightingMode] = useState<LightingMode>("neon");

  const togglePower = () => {
    setPowerOn((prev) => {
      const next = !prev;
      playSound(next ? "ready" : "release");
      return next;
    });
  };

  const nextChannel = () => {
    if (!powerOn) return;
    playSound("scan");
    setChannel((prev) => (prev + 1) % 3);
  };

  const toggleLid = () => {
    setLidOpen((prev) => {
      const next = !prev;
      playSound(next ? "press" : "tick");
      return next;
    });
  };

  const toggleExplode = () => {
    setExploded((prev) => {
      const next = !prev;
      playSound(next ? "bloom" : "release");
      return next;
    });
  };

  const toggleSpin = () => {
    playSound("tick");
    setAutoRotate((prev) => !prev);
  };

  const cycleLighting = () => {
    playSound("tick");
    setLightingMode((prev) => {
      const idx = LIGHTING_ORDER.indexOf(prev);
      return LIGHTING_ORDER[(idx + 1) % LIGHTING_ORDER.length];
    });
  };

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

  return (
    <main
      id="main-content"
      className="relative w-full min-h-[100svh] bg-[#0a0a0a] text-[#f5f5f5] overflow-x-clip"
    >
      <section className="hero-section relative min-h-[100svh] w-full flex flex-col justify-center items-center pt-[16svh] lg:pt-[10svh] pb-10">
        <RedDitherBanner />

        <div className="bio-focus-scope bio-focus-scope--hero hero-responsive-scale relative z-10 w-full mx-auto px-6 sm:px-0 pt-4 pb-2 flex flex-col">
          {/* Minimalist back link */}
          <div className="flex items-center justify-start mb-6">
            <Link
              to={isEs ? "/es/" : "/"}
              data-cuelume-hover="tick"
              data-cuelume-press="page"
              className="font-hero-sans text-[13.5px] text-[#f5f5f59e] hover:text-[#f5f5f5] transition-colors duration-200 inline-flex items-center gap-1.5"
            >
              <span aria-hidden="true">←</span>
              <span>{isEs ? "inicio" : "home"}</span>
            </Link>
          </div>

          {/* Editorial Title */}
          <div className="flex flex-col items-start">
            <h1 className="font-hero-serif tracking-[0.01em] select-none leading-[1.08]">
              {isEs ? "Experimentos" : "Experiments"}
            </h1>
            <p className="mt-1.5 font-hero-sans text-[13.5px] text-[#f5f5f566]">
              PlayStation 1 &amp; Hotline Miami
            </p>
          </div>
        </div>

        {/* Open floating sprite stage directly over #0a0a0a (no card/container) */}
        <div className="relative z-10 w-full max-w-[760px] mx-auto -mt-2 px-2">
          <SpriteStackCanvas
            basePath="/experiments/ps1-hotline"
            powerOn={powerOn}
            channel={channel}
            autoRotate={autoRotate}
            lightingMode={lightingMode}
            explode={exploded ? 0.45 : 0}
            lidOpen={lidOpen}
          />
        </div>

        {/* Ultra-minimal ghost text controls */}
        <div className="relative z-10 mt-1 flex flex-wrap items-center justify-center gap-5 px-6">
          <button
            type="button"
            onClick={togglePower}
            data-cuelume-hover="tick"
            className={`font-mono text-[11.5px] transition-colors cursor-pointer ${
              powerOn ? "text-[#d1c5ad]" : "text-[#f5f5f538] hover:text-[#f5f5f58c]"
            }`}
          >
            power
          </button>

          <button
            type="button"
            onClick={nextChannel}
            disabled={!powerOn}
            data-cuelume-hover={powerOn ? "tick" : undefined}
            className={`font-mono text-[11.5px] transition-colors ${
              powerOn
                ? "text-[#f5f5f55c] hover:text-[#f5f5f5] cursor-pointer"
                : "text-[#f5f5f524] cursor-not-allowed"
            }`}
          >
            {isEs ? `canal ${channel + 1}/3` : `ch ${channel + 1}/3`}
          </button>

          <button
            type="button"
            onClick={toggleLid}
            data-cuelume-hover="tick"
            className={`font-mono text-[11.5px] transition-colors cursor-pointer ${
              lidOpen ? "text-[#d1c5ad]" : "text-[#f5f5f55c] hover:text-[#f5f5f5]"
            }`}
          >
            {isEs ? "tapa" : "lid"}
          </button>

          <button
            type="button"
            onClick={toggleExplode}
            data-cuelume-hover="tick"
            className={`font-mono text-[11.5px] transition-colors cursor-pointer ${
              exploded ? "text-[#d1c5ad]" : "text-[#f5f5f55c] hover:text-[#f5f5f5]"
            }`}
          >
            explode
          </button>

          <button
            type="button"
            onClick={toggleSpin}
            data-cuelume-hover="tick"
            className="font-mono text-[11.5px] text-[#f5f5f55c] hover:text-[#f5f5f5] transition-colors cursor-pointer"
          >
            {autoRotate ? (isEs ? "pausar" : "pause") : isEs ? "girar" : "spin"}
          </button>

          <button
            type="button"
            onClick={cycleLighting}
            data-cuelume-hover="tick"
            className="font-mono text-[11.5px] text-[#f5f5f55c] hover:text-[#f5f5f5] transition-colors cursor-pointer"
          >
            {lightingLabel}
          </button>
        </div>
      </section>
    </main>
  );
}
