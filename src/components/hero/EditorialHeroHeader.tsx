import * as React from "react";
import { useEffect, useRef, useState } from "react";
import HeroNavLinks from "@/components/hero/HeroNavLinks";
import SoundToggle from "@/components/ui/SoundToggle";
import { dictionaries } from "@/data/data";
import { playPencilStroke, stopPencilStroke } from "@/lib/sound";

export interface EditorialHeroHeaderProps {
  lang: "EN" | "ES";
  active?: "home" | "projects" | "labs" | "about" | "blog";
}

function isMobileViewport(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(max-width: 767px)").matches
  );
}

/**
 * Persistent top editorial navbar shared by `Home`, `Labs`, and `About`.
 * Keeping this header mounted outside the route switcher ensures intra-shell
 * navigation never moves or flickers the navbar links, twitter mark, or
 * audio toggle.
 */
export default function EditorialHeroHeader({
  lang,
  active,
}: EditorialHeroHeaderProps) {
  const [twitterActive, setTwitterActive] = useState(false);
  const [twitterLeaving, setTwitterLeaving] = useState(false);
  const twitterActiveRef = useRef(false);
  const leaveTimerRef = useRef<number | null>(null);

  const twitterUrl = dictionaries[lang].contact.twitter;
  const twitterNote =
    lang === "ES"
      ? "Sí, le sigo diciendo\nTwitter aún."
      : "Yes, I still call it\nTwitter.";

  useEffect(() => {
    return () => {
      if (leaveTimerRef.current) {
        window.clearTimeout(leaveTimerRef.current);
      }
      if (twitterActiveRef.current) {
        twitterActiveRef.current = false;
        stopPencilStroke();
      }
    };
  }, []);

  const activateTwitter = () => {
    if (isMobileViewport()) return;
    if (leaveTimerRef.current) {
      window.clearTimeout(leaveTimerRef.current);
      leaveTimerRef.current = null;
    }
    const alreadyActive = twitterActiveRef.current;
    twitterActiveRef.current = true;
    if (!alreadyActive) {
      playPencilStroke({ durationMs: 660, delayMs: 150 });
    }
    setTwitterLeaving(false);
    setTwitterActive(true);
  };

  const deactivateTwitter = () => {
    if (!twitterActiveRef.current) return;
    twitterActiveRef.current = false;
    stopPencilStroke();
    setTwitterActive(false);
    setTwitterLeaving(true);
    if (leaveTimerRef.current) {
      window.clearTimeout(leaveTimerRef.current);
    }
    leaveTimerRef.current = window.setTimeout(() => {
      setTwitterLeaving(false);
      leaveTimerRef.current = null;
    }, 430);
  };

  return (
    <header
      className={`hero-header-shell relative z-30 w-full flex flex-col items-center${
        twitterActive ? " is-twitter-active" : ""
      }`}
    >
      <div className="bio-focus-scope--hero hero-responsive-scale relative w-full mx-auto px-6 sm:px-0 pt-4 sm:pt-6 pb-8 sm:pb-10">
        <div className="flex items-center justify-between gap-3 sm:gap-4 min-h-[18px]">
          <div className="hero-header-nav min-w-0">
            <HeroNavLinks lang={lang} active={active} />
          </div>
          <div className="flex items-center gap-3 sm:gap-4 shrink-0">
            <a
              href={twitterUrl}
              target="_blank"
              rel="noopener noreferrer"
              data-mark="circle"
              onPointerEnter={(e) => {
                if (e.pointerType === "touch") return;
                e.currentTarget.classList.remove("touch-managed");
                activateTwitter();
              }}
              onPointerLeave={(e) => {
                if (e.pointerType !== "touch") {
                  deactivateTwitter();
                }
              }}
              onPointerDown={(e) => {
                if (e.pointerType === "touch") {
                  e.currentTarget.classList.add("touch-managed");
                }
              }}
              onFocus={(e) => {
                if (e.currentTarget.matches(":focus-visible")) {
                  activateTwitter();
                }
              }}
              onBlur={deactivateTwitter}
              className={`bio-pencil-word font-hero-sans text-[13px] sm:text-[14px] leading-none text-[#f5f5f59e] hover:text-[#f5f5f5] transition-colors duration-200${
                twitterActive ? " is-active" : ""
              }${twitterLeaving ? " is-leaving" : ""}`}
            >
              twitter
              <svg
                className="bio-mark bio-mark--circle"
                viewBox="0 0 100 40"
                preserveAspectRatio="none"
                fill="none"
                aria-hidden="true"
              >
                <path
                  pathLength={1}
                  d="M76 5C56 1 22 2 8 12C-3 20 3 30 20 35C39 40 71 37 87 32C101 27 101 17 91 10C83 4 67 1 57 3Z"
                />
              </svg>
              <span
                className="bio-hand-note whitespace-pre-line"
                data-note-align="end"
                aria-hidden="true"
              >
                {twitterNote}
              </span>
            </a>
            <div className="hero-header-sound">
              <SoundToggle lang={lang} variant="hero" />
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
