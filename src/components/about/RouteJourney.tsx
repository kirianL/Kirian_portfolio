import { useEffect, useState } from "react";
import { useRiseIn } from "@/lib/reveal";
import "@/styles/route-journey.css";

interface RouteJourneyProps {
  lang: "en" | "es";
}

function BusIcon() {
  return (
    <svg
      viewBox="0 0 20 14"
      fill="none"
      aria-hidden="true"
      className="h-3.5 w-[18px] shrink-0"
    >
      <rect
        x="1.25"
        y="1.75"
        width="17.5"
        height="9"
        rx="2.2"
        stroke="currentColor"
        strokeWidth="1.25"
      />
      <path
        d="M1.5 6.25h17"
        stroke="currentColor"
        strokeWidth="1.1"
        strokeOpacity="0.65"
      />
      <path
        d="M5.5 2v4.25M10 2v4.25M14.5 2v4.25"
        stroke="currentColor"
        strokeWidth="1.05"
        strokeOpacity="0.55"
      />
      <circle cx="5.2" cy="11.2" r="1.4" fill="#0a0a0a" stroke="currentColor" strokeWidth="1.2" />
      <circle cx="14.8" cy="11.2" r="1.4" fill="#0a0a0a" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  );
}

export default function RouteJourney({ lang }: RouteJourneyProps) {
  const isEs = lang === "es";
  const [inView, setInView] = useState(true);
  const riseRef = useRiseIn<HTMLDivElement>({
    start: "now",
    delay: 500,
    distance: 8,
    duration: 640,
    bypassSessionGate: true,
  });

  useEffect(() => {
    const node = riseRef.current;
    if (!node || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        setInView(entries.some((entry) => entry.isIntersecting));
      },
      { rootMargin: "80px 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [riseRef]);

  return (
    <div
      ref={riseRef}
      data-paused={inView ? undefined : "true"}
      aria-label={
        isEs
          ? "Recorrido desde Puerto Limón en 2023 hasta Guápiles, 96 kilómetros"
          : "Journey from Puerto Limón in 2023 to Guápiles, 96 kilometers"
      }
      className="route-journey mt-7 w-full max-w-[360px] mx-auto grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3.5"
    >
      <div className="flex flex-col items-start text-left leading-tight">
        <span className="font-hero-sans text-[12px] text-[#f5f5f57a] whitespace-nowrap">
          Puerto Limón
        </span>
        <span className="mt-1 font-mono text-[13px] tabular-nums text-[#f5f5f5e0]">
          2023
        </span>
      </div>

      <div className="flex flex-col items-center min-w-0">
        <div className="route-journey-track" aria-hidden="true">
          <div className="route-journey-line" />
          <div className="route-journey-bus-wrap">
            <span className="route-journey-bus">
              <BusIcon />
            </span>
          </div>
        </div>
        <span className="mt-1 font-mono text-[12px] tabular-nums text-[#d1c5ad]">
          96 km
        </span>
      </div>

      <div className="flex flex-col items-end text-right leading-tight">
        <span className="font-hero-sans text-[12px] text-[#f5f5f57a] whitespace-nowrap">
          Guápiles
        </span>
        <span className="mt-1 font-mono text-[13px] text-[#f5f5f5e0]">
          {isEs ? "Hoy" : "Now"}
        </span>
      </div>
    </div>
  );
}
