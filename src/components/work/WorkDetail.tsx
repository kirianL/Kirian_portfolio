import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties, MouseEvent as ReactMouseEvent } from "react";
import { Cambio } from "cambio";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { WORK_ITEMS } from "@/data/workItems";
import { getLenis } from "@/lib/lenis";
import MetaBadges from "@/components/work/MetaBadges";
import GridRevealImage from "@/components/ui/GridRevealImage";
import { workImageColor } from "@/data/workColors";
import { getWorkSections } from "@/data/workSections";
import { readRememberedScroll } from "@/lib/scrollMemory";
import { isTouchPrimary, navigateWithTransition } from "@/lib/viewTransition";
import { warmImage } from "@/lib/warmImage";
import { readWorkNavState, workOpenedFromWork } from "@/lib/workNav";
import { useLineReveal, useRiseIn } from "@/lib/reveal";
import { useDocumentMeta } from "@/hooks/useDocumentMeta";
import "@/styles/cambio-lightbox.css";
import "@/styles/work-detail.css";

interface WorkDetailProps {
  lang: "en" | "es";
}

function sectionDomId(id: string) {
  return `work-section-${id}`;
}

/**
 * Walkthrough capture that only buffers and plays while it is on screen.
 * `preload="auto"` plus `autoPlay` on every section made the browser decode
 * video for cards far below the fold, and kept them running after scrolling
 * past. The poster carries the first paint, so nothing changes visually.
 */
function LazyVideo({
  src,
  poster,
  label,
  className,
  style,
}: {
  src: string;
  poster: string;
  label: string;
  className?: string;
  style?: CSSProperties;
}) {
  const ref = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;

    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          const playing = video.play();
          if (playing) playing.catch(() => {});
        } else if (!video.paused) {
          video.pause();
        }
      },
      { threshold: 0.2 },
    );
    io.observe(video);
    return () => io.disconnect();
  }, [src]);

  return (
    <video
      ref={ref}
      src={src}
      poster={poster}
      loop
      muted
      playsInline
      preload="metadata"
      aria-label={label}
      className={className}
      style={style}
    />
  );
}

/**
 * Whether the detail hero is on screen right now.
 *
 * The shared-element return flies the hero into its carousel card, which only
 * reads as a flight while the hero is actually visible. From the bottom of a
 * case study its box sits thousands of pixels above the viewport, and the
 * browser would take that off-screen snapshot and drag it down across the
 * whole page — the "streak from above" this guards against.
 */
function heroIsInView() {
  const hero = document.querySelector<HTMLElement>("[data-vt-hero]");
  if (!hero) return false;
  const rect = hero.getBoundingClientRect();
  return rect.bottom > 40 && rect.top < window.innerHeight;
}

/**
 * "Next project" stays on the same route pattern, so React would keep the
 * component instance and its `useRiseIn` / `useLineReveal` effects would never
 * run again for the new slug. The key remounts the page for each project, which
 * is what makes the hero settle and the copy reveal restart cleanly.
 */
export default function WorkDetail({ lang }: WorkDetailProps) {
  const { slug } = useParams<{ slug: string }>();
  return <WorkDetailView key={slug ?? "missing"} lang={lang} />;
}

function WorkDetailView({ lang }: WorkDetailProps) {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const isEs = lang === "es";
  const item = WORK_ITEMS.find((w) => w.id === slug);
  const sections = getWorkSections(slug).slice(1);

  const metaTitle = item
    ? `${isEs ? item.titleEs : item.title} | Kirian Luna`
    : isEs
      ? "Proyecto | Kirian Luna"
      : "Work | Kirian Luna";
  const metaDescription = item
    ? (isEs ? sections[0]?.whyEs : sections[0]?.whyEn) ||
      (isEs
        ? `Caso de estudio de ${item.titleEs}: ${item.roleEs} (${item.year}).`
        : `Case study for ${item.title}: ${item.role} (${item.year}).`)
    : isEs
      ? "Proyecto no encontrado en el portafolio de Kirian Luna."
      : "Project case study not found in Kirian Luna's portfolio.";

  useDocumentMeta({
    title: metaTitle,
    description: metaDescription,
    lang,
    image: item ? (isEs ? item.imageEs : item.imageEn) : undefined,
    pageType: "WebPage",
    noindex: !item,
  });

  // Return to whichever page the project was opened from. The origin travels
  // in this history entry's state: a detail opened from another detail goes
  // back sideways, while one opened from the home carousel or projects page
  // flies back into its card.
  const homePath = isEs ? "/es" : "/";
  const projectsPath = isEs ? "/es/projects" : "/projects";
  const projectHref = isEs ? `/es/work/${slug}` : `/work/${slug}`;
  const navState = readWorkNavState(location.state);
  const originIsProjects =
    navState?.workFrom === "projects" ||
    Boolean(navState?.workOriginPath?.includes("/projects"));
  const returnPath = originIsProjects ? projectsPath : homePath;
  const returnFallbackSelector = originIsProjects
    ? "#projects-work"
    : "#selected-work";

  // Shared-element return: the hero flies back into its card. A chain of
  // projects can pop several entries at once and still land back on the origin
  // page in a single transition.
  const goToSelectedWork = (steps?: number) => {
    if (!item) {
      navigate(returnPath);
      return;
    }
    const goOrigin = () => {
      if (typeof steps === "number" && steps < 0) navigate(steps);
      else navigate(returnPath);
    };
    const scrollY = readRememberedScroll(returnPath) ?? 0;
    if (!heroIsInView()) {
      // Scrolled past the hero ("Back to selected work" / "Back to projects"
      // at the bottom, or Escape far down): there is no visible end to fly
      // from, so the snapshot would be captured above the viewport and streak
      // down. The page change hides the hero and lands at the remembered
      // position as a plain fade.
      navigateWithTransition(goOrigin, {
        dir: "fade",
        scrollY,
        awaitSelector: returnFallbackSelector,
      });
      return;
    }
    navigateWithTransition(goOrigin, {
      scrollY,
      sharedHref: projectHref,
    });
  };

  const goBack = () => {
    if (!item) {
      navigate(returnPath);
      return;
    }
    if (navState?.workFrom === "work") {
      // Previous entry is another project: slide back to it. Waiting for its
      // own path resolves on the mount frame, so this never hangs on a card
      // that does not exist on a detail page.
      navigateWithTransition(() => navigate(-1), {
        dir: "prev",
        scrollY: 0,
        awaitSelector: `[data-work-path="${navState.workFromPath}"]`,
      });
      return;
    }
    // Opened from the carousel or projects page (or directly, with no
    // recorded origin): return and let the hero fly back into the matching card.
    goToSelectedWork(
      navState?.workFrom === "home" || navState?.workFrom === "projects"
        ? -1
        : undefined,
    );
  };

  const goBackRef = useRef(goBack);
  useLayoutEffect(() => {
    goBackRef.current = goBack;
  });

  const [ready, setReady] = useState(false);

  const prefersReduced = useReducedMotion() ?? false;
  const cambioTransition = prefersReduced
    ? { duration: 0.01 }
    : { type: "spring" as const, stiffness: 380, damping: 36, mass: 0.9 };
  const slideTransition = prefersReduced
    ? { duration: 0.01 }
    : { duration: 0.3, ease: [0.23, 1, 0.32, 1] as const };

  const [openNotes, setOpenNotes] = useState<Record<string, boolean>>({});
  const [openLightboxIndex, setOpenLightboxIndex] = useState<number | null>(
    null,
  );
  const [activeLightboxIndex, setActiveLightboxIndex] = useState(0);
  const [lightboxDirection, setLightboxDirection] = useState<-1 | 1>(1);
  const cambioOpenRef = useRef(false);
  const justClosedCambioAtRef = useRef(0);
  useLayoutEffect(() => {
    cambioOpenRef.current = openLightboxIndex !== null;
  }, [openLightboxIndex]);

  // Cambio is fully controlled: every Root reports which section it belongs to,
  // so only the Root the visitor clicked is open at a time.
  const handleCambioOpenChange = useCallback(
    (index: number, nextOpen: boolean) => {
      if (nextOpen) {
        setOpenLightboxIndex(index);
        setActiveLightboxIndex(index);
        setLightboxDirection(1);
        return;
      }
      justClosedCambioAtRef.current = performance.now();
      setOpenLightboxIndex((curr) => (curr === index ? null : curr));
    },
    [],
  );

  const metaRef = useRiseIn<HTMLDivElement>({
    start: "now",
    delay: 30,
    distance: 8,
    selector: ".meta-badge",
    stagger: 55,
    duration: 640,
  });
  const titleRef = useLineReveal<HTMLHeadingElement>({
    mask: true,
    start: "now",
    delay: 80,
    stagger: 80,
    duration: 900,
  });
  const descriptionRef = useLineReveal<HTMLParagraphElement>({
    start: "now",
    delay: 160,
    stagger: 55,
    duration: 720,
  });
  const ctaRef = useRiseIn<HTMLAnchorElement>({
    start: "now",
    delay: 240,
    distance: 12,
  });

  useEffect(() => {
    const id = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(id);
  }, [slug]);

  useEffect(() => {
    if (!item) return;
    const heroSrc = isEs ? item.imageEs : item.imageEn;
    const currentIndex = WORK_ITEMS.findIndex((w) => w.id === item.id);
    const next = WORK_ITEMS[(currentIndex + 1) % WORK_ITEMS.length];
    const upcomingSrc = isEs ? next.imageEs : next.imageEn;
    warmImage(heroSrc, "high");
    warmImage(upcomingSrc, "low");
  }, [item, isEs, slug]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      // Cambio owns Escape while the modal is open: Base UI dismisses it on the
      // document before this window listener runs, so the ref still reads open
      // during the same press. The short grace window after a close absorbs the
      // release of that press and stops the lightbox also acting as "go back".
      if (
        cambioOpenRef.current ||
        e.defaultPrevented ||
        performance.now() - justClosedCambioAtRef.current < 180
      ) {
        return;
      }
      goBackRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const isLightboxOpen = openLightboxIndex !== null;

  // Lock the page while zoomed without mutating <html> overflow, which causes
  // iOS Safari to re-measure the dynamic viewport and flash the safe areas.
  // Cambio runs with modal="trap-focus" so Base UI never scroll-locks <html>
  // itself; body overflow plus a Lenis stop covers every device.
  useEffect(() => {
    if (!isLightboxOpen) return;
    const body = document.body;
    const previousOverflow = body.style.overflow;
    const lenis = getLenis();
    body.style.overflow = "hidden";
    lenis?.stop?.();
    return () => {
      body.style.overflow = previousOverflow;
      lenis?.start?.();
    };
  }, [isLightboxOpen]);

  // HUD stepping. The open Root stays mounted and only the capture inside its
  // popup changes, so the motion is a horizontal slide instead of the vertical
  // morph that reopening a different trigger would produce.
  const stepLightbox = useCallback(
    (direction: -1 | 1) => {
      if (sections.length === 0) return;
      setLightboxDirection(direction);
      setActiveLightboxIndex(
        (current) => (current + direction + sections.length) % sections.length,
      );
    },
    [sections.length],
  );

  // Arrow stepping while zoomed mirrors the HUD buttons. Escape and focus stay
  // with Cambio so the dialog keeps a single keyboard owner.
  useEffect(() => {
    if (openLightboxIndex === null || sections.length <= 1) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") {
        e.preventDefault();
        stepLightbox(1);
        return;
      }
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        stepLightbox(-1);
      }
    };
    window.addEventListener("keydown", onKey, { capture: true });
    return () =>
      window.removeEventListener("keydown", onKey, { capture: true });
  }, [openLightboxIndex, sections.length, stepLightbox]);

  if (!item) {
    return (
      <main id="main-content" className="min-h-screen bg-[#0a0a0a] text-[#f5f5f5] flex items-center justify-center">
        <button
          onClick={goBack}
          className="font-hero-sans text-[13px] text-[#f5f5f59e] hover:text-[#f5f5f5] transition-colors"
        >
          {isEs ? "← Volver" : "← Back"}
        </button>
      </main>
    );
  }

  // Case study titles carry the project name and the tagline in one string,
  // separated by a dash. Splitting on the escape keeps this file free of the
  // literal character while matching the stored separator exactly.
  const TITLE_SEPARATOR = /\s\u2014\s/;
  const src = isEs ? item.imageEs : item.imageEn;
  const title = (isEs ? item.titleEs : item.title).split(TITLE_SEPARATOR)[0];
  const description =
    (isEs ? item.titleEs : item.title).split(TITLE_SEPARATOR)[1] ?? "";
  const role = isEs ? item.roleEs : item.role;

  const itemIndex = WORK_ITEMS.findIndex((w) => w.id === item.id);
  const nextItem = WORK_ITEMS[(itemIndex + 1) % WORK_ITEMS.length];
  const nextTitle = (isEs ? nextItem.titleEs : nextItem.title).split(
    TITLE_SEPARATOR,
  )[0];
  const nextRole = isEs ? nextItem.roleEs : nextItem.role;
  const nextHref = isEs ? `/es/work/${nextItem.id}` : `/work/${nextItem.id}`;
  // Same file as the next detail hero: warming it on intent means the incoming
  // page can be captured sharp instead of waiting for a decode mid-flight.
  const nextSrc = isEs ? nextItem.imageEs : nextItem.imageEn;

  // With a View Transition the browser itself flies the carousel thumbnail
  // into this hero, so the CSS "settle" entrance would double-animate it.
  // Touch / mobile devices skip view transitions, so they always use clean settle / ready.
  const isTouch = isTouchPrimary();

  const supportsViewTransition =
    !isTouch &&
    typeof document !== "undefined" &&
    typeof (document as Document & { startViewTransition?: unknown })
      .startViewTransition === "function" &&
    !(
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  const heroReady = ready || supportsViewTransition;

  const handleNextProject = (e: ReactMouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    // Detail -> detail is a directional page change: the copy and hero move as
    // one page instead of morphing the old project's hero into the new one.
    navigateWithTransition(
      () =>
        navigate(nextHref, {
          state: workOpenedFromWork(projectHref, navState),
        }),
      {
        dir: "next",
        scrollY: 0,
        awaitSelector: `[data-work-path="${nextHref}"]`,
      },
    );
  };

  const handleBackToSelectedWork = () => {
    const steps = navState?.workHomeSteps;
    goToSelectedWork(typeof steps === "number" ? -steps : undefined);
  };

  return (
    <main
      id="main-content"
      data-work-path={projectHref}
      className="work-detail min-h-[100dvh] w-full bg-[#0a0a0a] text-[#f5f5f5]"
    >
      <div className="work-col-header mx-auto px-6 sm:px-0 pt-[calc(5rem+env(safe-area-inset-top))] sm:pt-24 min-[1600px]:pt-28">
        <button
          onClick={goBack}
          className="inline-flex items-center gap-1.5 font-hero-sans text-[13px] text-[#f5f5f59e] hover:text-[#f5f5f5] transition-[color,opacity,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:opacity-60 active:scale-[0.97] cursor-pointer"
          data-cuelume-press="page"
        >
          <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M19 12H5m7 7-7-7 7-7" />
          </svg>
          {isEs ? "Volver" : "Back"}
        </button>
      </div>

      {/* Shared-element hero: the carousel thumbnail becomes this image. A
          plain <img> paints from cache so the transition snapshot is never
          blank (a canvas would still be drawing at capture time), and being the
          full-resolution file it is also the sharper of the two captures, the
          one `data-vt-hero` lets the flight pick. The box keeps the
          thumbnail's 16:10 ratio in CSS, so the flight is a pure scale and the
          target never depends on the file having loaded. */}
      <section className="work-col-header mx-auto px-6 sm:px-0 mt-8" aria-label={title}>
        <div
          data-vt-hero=""
          className={`work-detail__hero aspect-[16/10] w-full overflow-hidden rounded-[10px] bg-[#141414] ring-1 ring-white/[0.06] ${heroReady ? "is-ready" : ""}`}
          style={
            {
              viewTransitionName: "work-image",
              backgroundColor: workImageColor(src),
            } as CSSProperties
          }
        >
          <img
            src={src}
            alt={title}
            width={1920}
            height={1200}
            loading="eager"
            fetchPriority="high"
            draggable={false}
            decoding="sync"
            className="block h-full w-full object-cover select-none"
          />
        </div>
      </section>

      <section className="work-detail__info work-col-header mx-auto px-6 sm:px-0 mt-10">
        <div ref={metaRef} className="mb-4">
          <MetaBadges role={role} year={item.year} />
        </div>
        <h1
          ref={titleRef}
          className="font-hero-serif text-[30px] min-[2000px]:text-[38px] leading-[1.1] tracking-[-0.01em] text-[#d1c5ad]"
        >
          {title}
        </h1>
        {description && (
          <p
            ref={descriptionRef}
            className="mt-4 font-hero-sans text-[16px] font-[450] leading-[21px] text-[#f5f5f5b8] max-w-[52ch]"
          >
            {description}
          </p>
        )}
        {item.href && (
          <a
            ref={ctaRef}
            href={item.href}
            target="_blank"
            rel="noopener noreferrer"
            data-cuelume-press="page"
            className="mt-8 inline-flex items-center gap-1.5 h-[38px] px-4 rounded-[10px] bg-[#ebebeb] text-[#0a0a0a] font-hero-sans text-[14px] font-medium leading-none tracking-[-0.005em] transition-[background-color,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-white active:scale-[0.97] select-none"
          >
            <span>{isEs ? "Ver sitio en vivo" : "View live site"}</span>
            <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M7 17L17 7M7 7h10v10" />
            </svg>
          </a>
        )}
      </section>

      {sections.length > 0 && (
        <section
          className="work-col-header mx-auto px-6 sm:px-0 mt-16 sm:mt-20 min-[1600px]:mt-20"
          aria-label={isEs ? "Recorrido por pantallas" : "Screen walkthrough"}
        >
          <div className="border-t border-white/[0.08] pt-10">
            {sections.map((section, index) => {
              const sectionTitle = isEs ? section.titleEs : section.titleEn;
              const sectionLabel = isEs ? section.labelEs : section.labelEn;
              const why = isEs ? section.whyEs : section.whyEn;
              const note = isEs ? section.noteEs : section.noteEn;
              const isNoteOpen = openNotes[section.id] === true;
              const noteId = `work-note-${section.id}`;
              const shotSrc = isEs ? section.imageEs : section.imageEn;
              const shotHeight = isEs ? section.heightEs : section.heightEn;
              const shotVideo = isEs ? section.videoEs : section.videoEn;
              // The open Root stays mounted while stepping. The frame tracks the
              // active capture, so a portrait shot and a landscape shot each get
              // their own box instead of being letterboxed inside the first one.
              const activeSection = sections[activeLightboxIndex] ?? section;
              const activeShotSrc = isEs
                ? activeSection.imageEs
                : activeSection.imageEn;
              const activeShotHeight = isEs
                ? activeSection.heightEs
                : activeSection.heightEn;
              const activeShotVideo = isEs
                ? activeSection.videoEs
                : activeSection.videoEn;
              const activeTitle = isEs
                ? activeSection.titleEs
                : activeSection.titleEn;
              const activeWhy = isEs ? activeSection.whyEs : activeSection.whyEn;
              const activeLabel = isEs
                ? activeSection.labelEs
                : activeSection.labelEn;
              const activeRatio = activeSection.width / activeShotHeight;
              const popupWidth = `min(92vw, 1120px, calc(72dvh * ${activeRatio}))`;
              const popupMediaHeight = `calc(${popupWidth} * ${
                activeShotHeight / activeSection.width
              })`;
              const prevSection =
                sections[
                  (activeLightboxIndex - 1 + sections.length) % sections.length
                ];
              const nextSection =
                sections[(activeLightboxIndex + 1) % sections.length];

              return (
                <article
                  key={section.id}
                  id={sectionDomId(section.id)}
                  className="mt-16 first:mt-0 sm:mt-20"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="font-hero-sans text-[11px] font-medium tabular-nums tracking-[0.08em] text-[#d1c5adb3]">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <span className="font-hero-sans text-[11.5px] tracking-[0.01em] text-[#f5f5f58a]">
                      {sectionLabel}
                    </span>
                    <span
                      aria-hidden="true"
                      className="h-px flex-1 bg-white/[0.07]"
                    />
                  </div>

                  <h2 className="mt-4 max-w-[28ch] font-hero-serif text-[21px] leading-[1.18] tracking-[-0.01em] text-[#ece7dc] sm:text-[24px]">
                    {sectionTitle}
                  </h2>

                  {/* Cambio keeps the capture as the trigger and morphs it into
                      the full-res popup. modal="trap-focus" keeps Base UI from
                      scroll-locking <html> (the iOS Safari fix above), and the
                      HUD carries data-base-ui-portal so its controls are not
                      marked inert while the popup is open. */}
                  <Cambio.Root
                    open={openLightboxIndex === index}
                    onOpenChange={(nextOpen) =>
                      handleCambioOpenChange(index, nextOpen)
                    }
                    modal="trap-focus"
                    dismissible={{ threshold: 100, velocity: 500 }}
                    motion="smooth"
                  >
                    <Cambio.Trigger
                      type="button"
                      transition={cambioTransition}
                      style={{ aspectRatio: `${section.width} / ${shotHeight}` }}
                      aria-label={`${sectionTitle}: ${isEs ? "ampliar captura" : "open larger"}`}
                      className="cambio-work-trigger group relative mt-5 block w-full cursor-zoom-in overflow-hidden rounded-[10px] bg-[#141414] text-left ring-1 ring-white/[0.06] transition-[box-shadow] duration-200 hover:ring-white/[0.16] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#d1c5ad]"
                    >
                      <div className="pointer-events-none h-full w-full">
                        {shotVideo ? (
                          <LazyVideo
                            src={shotVideo}
                            poster={shotSrc}
                            label={`${sectionTitle}, ${title}`}
                            className="block w-full rounded-[10px] object-cover"
                            style={{ aspectRatio: section.width / shotHeight }}
                          />
                        ) : (
                          <GridRevealImage
                            src={shotSrc}
                            alt={`${sectionTitle}, ${title}`}
                            aspect={section.width / shotHeight}
                            className="rounded-[10px]"
                            fetchPriority={index === 0 ? "high" : "auto"}
                            dominantColor={workImageColor(shotSrc)}
                          />
                        )}
                      </div>
                    </Cambio.Trigger>

                    <Cambio.Portal>
                      <Cambio.Backdrop className="cambio-work-backdrop fixed inset-0 z-[90] h-dvh w-full bg-[#0a0a0a]/78 backdrop-blur-[6px]" />

                      <motion.div
                        data-base-ui-portal=""
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{
                          duration: 0.16,
                          ease: [0.23, 1, 0.32, 1],
                        }}
                        className="cambio-work-hud pointer-events-none fixed inset-0 z-[1002] flex flex-col justify-between pt-[calc(1.25rem+env(safe-area-inset-top))] pb-[calc(1.25rem+env(safe-area-inset-bottom))] pl-[calc(1.25rem+env(safe-area-inset-left))] pr-[calc(1.25rem+env(safe-area-inset-right))] sm:px-8 sm:py-6"
                      >
                        <div className="flex items-start justify-end gap-4">
                          <Cambio.Close
                            type="button"
                            aria-label={
                              isEs ? "Cerrar captura" : "Close screenshot"
                            }
                            className="pointer-events-auto relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] text-[#f5f5f5a6] ring-1 ring-white/[0.1] transition-[background-color,color,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] after:content-[''] after:absolute after:-inset-2 hover:bg-white/[0.07] hover:text-[#f5f5f5] active:scale-[0.94] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d1c5ad]"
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

                        {sections.length > 1 && (
                          <div className="flex flex-1 items-center justify-between gap-4 py-4">
                            <button
                              type="button"
                              onClick={() => stepLightbox(-1)}
                              aria-label={`${isEs ? "Sección anterior" : "Previous section"}: ${isEs ? prevSection.labelEs : prevSection.labelEn}`}
                              className="pointer-events-auto inline-flex h-12 w-12 cursor-pointer items-center justify-center text-[#f5f5f5c4] drop-shadow-[0_1px_6px_rgba(0,0,0,0.75)] transition-[color,transform] duration-200 hover:text-[#f5f5f5] active:scale-[0.92] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#d1c5ad]"
                            >
                              <svg
                                className="h-6 w-6"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.7"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                aria-hidden="true"
                              >
                                <path d="m15 18-6-6 6-6" />
                              </svg>
                            </button>

                            <button
                              type="button"
                              onClick={() => stepLightbox(1)}
                              aria-label={`${isEs ? "Sección siguiente" : "Next section"}: ${isEs ? nextSection.labelEs : nextSection.labelEn}`}
                              className="pointer-events-auto inline-flex h-12 w-12 cursor-pointer items-center justify-center text-[#f5f5f5c4] drop-shadow-[0_1px_6px_rgba(0,0,0,0.75)] transition-[color,transform] duration-200 hover:text-[#f5f5f5] active:scale-[0.92] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#d1c5ad]"
                            >
                              <svg
                                className="h-6 w-6"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.7"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                aria-hidden="true"
                              >
                                <path d="m9 18 6-6-6-6" />
                              </svg>
                            </button>
                          </div>
                        )}
                      </motion.div>

                      <Cambio.Popup
                        transition={cambioTransition}
                        className="cambio-work-popup z-[1001] outline-none transition-[width] duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none"
                        style={{ width: popupWidth }}
                      >
                        <Cambio.Title className="sr-only">
                          {activeTitle}
                        </Cambio.Title>
                        <Cambio.Description className="sr-only">
                          {activeWhy}
                        </Cambio.Description>
                        {/* The capture is the card; label and title sit below
                            it on the backdrop, never inside the black frame. */}
                        <div className="overflow-hidden rounded-[10px] bg-[#111111] ring-1 ring-white/[0.1] shadow-[0_24px_64px_rgba(0,0,0,0.65)]">
                        <div
                          className="relative w-full transition-[height] duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none"
                          style={{ height: popupMediaHeight }}
                        >
                          <div className="absolute inset-0 overflow-hidden">
                            <AnimatePresence initial={false}>
                              {activeShotVideo ? (
                              <motion.video
                                key={activeSection.id}
                                src={activeShotVideo}
                                poster={activeShotSrc}
                                width={activeSection.width}
                                height={activeShotHeight}
                                autoPlay
                                loop
                                muted
                                playsInline
                                preload="metadata"
                                aria-label={`${activeTitle}, ${title}`}
                                draggable={false}
                                initial={{
                                  x: lightboxDirection * 48,
                                  opacity: 0,
                                }}
                                animate={{ x: 0, opacity: 1 }}
                                exit={{
                                  x: lightboxDirection * -48,
                                  opacity: 0,
                                }}
                                transition={slideTransition}
                                className="absolute inset-0 block h-full w-full object-contain select-none"
                              />
                            ) : (
                              <motion.img
                                key={activeSection.id}
                                src={activeShotSrc}
                                alt={`${activeTitle}, ${title}`}
                                width={activeSection.width}
                                height={activeShotHeight}
                                fetchPriority="high"
                                decoding="sync"
                                draggable={false}
                                initial={{
                                  x: lightboxDirection * 48,
                                  opacity: 0,
                                }}
                                animate={{ x: 0, opacity: 1 }}
                                exit={{
                                  x: lightboxDirection * -48,
                                  opacity: 0,
                                }}
                                transition={slideTransition}
                                className="absolute inset-0 block h-full w-full object-contain select-none"
                              />
                            )}
                          </AnimatePresence>
                          </div>
                        </div>
                        </div>
                        <motion.div
                          initial={prefersReduced ? false : { opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.28, delay: 0.14, ease: [0.23, 1, 0.32, 1] }}
                          className="mt-3.5 px-0.5"
                        >
                          <p className="font-hero-sans text-[11px] font-medium tabular-nums tracking-[0.08em] text-[#d1c5ad]">
                            {activeLabel}
                          </p>
                          <p className="mt-1 font-hero-serif text-[18px] leading-[1.2] text-[#ece7dc] sm:text-[21px]">
                            {activeTitle}
                          </p>
                        </motion.div>
                      </Cambio.Popup>
                    </Cambio.Portal>
                  </Cambio.Root>

                  <p className="mt-6 max-w-[54ch] text-pretty font-hero-sans text-[14px] leading-[1.62] text-[#f5f5f5b0]">
                    {why}
                  </p>

                  <button
                    type="button"
                    onClick={() =>
                      setOpenNotes((current) => ({
                        ...current,
                        [section.id]: !current[section.id],
                      }))
                    }
                    aria-expanded={isNoteOpen}
                    aria-controls={noteId}
                    data-cuelume-press=""
                    className="group/note relative mt-5 inline-flex items-center gap-2 py-2 text-left cursor-pointer text-[#f5f5f59e] transition-[color,transform] duration-200 hover:text-[#eadfca] active:scale-[0.97] after:content-[''] after:absolute after:-inset-x-2 after:-inset-y-1.5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#d1c5ad]"
                  >
                    <span className="font-hero-sans text-[12px] font-medium tracking-[0.01em]">
                      {isEs ? "Nota" : "Note"}
                    </span>
                    <svg
                      className={`h-3 w-3 text-[#d1c5ada6] transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/note:text-[#eadfca] ${
                        isNoteOpen ? "rotate-45" : ""
                      }`}
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.9"
                      strokeLinecap="round"
                      aria-hidden="true"
                    >
                      <path d="M12 5v14M5 12h14" />
                    </svg>
                  </button>
                  <div
                    id={noteId}
                    role="region"
                    aria-label={isEs ? "Nota" : "Note"}
                    aria-hidden={!isNoteOpen}
                    data-open={isNoteOpen ? "true" : "false"}
                    className="work-note-panel"
                  >
                    <div>
                      <p className="pt-3 max-w-[54ch] font-hero-sans text-[13px] leading-[1.62] text-[#f5f5f594]">
                        {note}
                      </p>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      <footer className="work-col-header mx-auto px-6 sm:px-0 mt-20 pb-24">
        <div className="flex items-center justify-between gap-4 border-t border-white/[0.08] pt-5">
          <span className="font-hero-sans text-[11px] tracking-[0.04em] text-[#f5f5f54d]">
            {isEs ? "Siguiente proyecto" : "Next project"}
          </span>
          <span className="font-hero-sans text-[11px] tabular-nums text-[#f5f5f54d]">
            {String(itemIndex + 1).padStart(2, "0")} / {String(WORK_ITEMS.length).padStart(2, "0")}
          </span>
        </div>

        <a
          href={nextHref}
          onClick={handleNextProject}
          onPointerEnter={() => warmImage(nextSrc)}
          onFocus={() => warmImage(nextSrc)}
          onTouchStart={() => warmImage(nextSrc)}
          data-cuelume-press="page"
          className="group mt-4 flex items-start justify-between gap-6 rounded-[2px] transition-[opacity,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:opacity-75 active:scale-[0.995] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#d1c5ad]"
        >
          <span className="min-w-0">
            <span className="block font-hero-serif text-[26px] leading-[1.12] tracking-[-0.01em] text-[#f5f5f5] transition-colors duration-200 group-hover:text-[#eadfca]">
              {nextTitle}
            </span>
            <span className="mt-1.5 block font-hero-sans text-[12px] leading-[18px] text-[#f5f5f561]">
              {nextRole}
            </span>
          </span>
          <svg
            className="mt-1.5 h-5 w-5 shrink-0 text-[#f5f5f58a] transition-[transform,color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-1 group-active:translate-x-1 group-hover:text-[#f5f5f5]"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M5 12h14m-6-6 6 6-6 6" />
          </svg>
        </a>

        <div className="mt-12 flex items-center justify-between gap-4 border-t border-white/[0.07] pt-5">
          <button
            type="button"
            onClick={handleBackToSelectedWork}
            data-cuelume-press="page"
            className="inline-flex items-center gap-1.5 font-hero-sans text-[12px] text-[#f5f5f594] hover:text-[#f5f5f5] transition-[color,opacity,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:opacity-60 active:scale-[0.97] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#d1c5ad]"
          >
            <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M19 12H5m7 7-7-7 7-7" />
            </svg>
            {originIsProjects
              ? isEs
                ? "Volver a proyectos"
                : "Back to projects"
              : isEs
                ? "Volver al trabajo seleccionado"
                : "Back to selected work"}
          </button>
          <span className="font-hero-sans text-[11px] tabular-nums text-[#f5f5f540]">
            {item.year}
          </span>
        </div>
      </footer>

    </main>
  );
}
