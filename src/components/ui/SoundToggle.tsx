import { useSyncExternalStore } from "react";
import {
  isSoundEnabled,
  playSound,
  subscribeSound,
  toggleSound,
} from "@/lib/sound";

interface SoundToggleProps {
  lang?: "EN" | "ES";
}

/** Prerendered HTML always renders the enabled icon. */
function getServerEnabled(): boolean {
  return true;
}

/** Discreet speaker toggle shared by the hero top bar. */
export default function SoundToggle({ lang = "EN" }: SoundToggleProps) {
  // RC: the server snapshot keeps the hydration render identical to the
  // prerendered icon; the stored preference is read right after hydration.
  const enabled = useSyncExternalStore(
    subscribeSound,
    isSoundEnabled,
    getServerEnabled,
  );

  const labels =
    lang === "ES"
      ? { on: "Silenciar sonido", off: "Activar sonido" }
      : { on: "Mute sound", off: "Unmute sound" };
  const label = enabled ? labels.on : labels.off;

  const handleClick = () => {
    const next = toggleSound();
    if (next) playSound("tick");
  };

  const variantClass = "w-[18px] h-[18px] text-[#f5f5f59e] hover:text-[#f5f5f5]";

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-pressed={enabled}
      aria-label={label}
      title={label}
      className={`relative inline-flex items-center justify-center shrink-0 rounded-md cursor-pointer transition-[color,transform] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-9 focus-visible:ring-offset-2 active:scale-[0.94] after:content-[''] after:absolute after:-inset-2 ${variantClass}`}
    >
      <svg
        viewBox="0 0 14 14"
        width="14"
        height="14"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M2 5.5h2.2L7.5 3v8L4.2 8.5H2z" />
        {enabled ? (
          <>
            <path d="M10 5.3a3.4 3.4 0 0 1 0 3.4" />
            <path d="M11.7 3.6a5.6 5.6 0 0 1 0 6.8" />
          </>
        ) : (
          <>
            <path d="M10.2 5.3l3 3.4" />
            <path d="M13.2 5.3l-3 3.4" />
          </>
        )}
      </svg>
    </button>
  );
}
