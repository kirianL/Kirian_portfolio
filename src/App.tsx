import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigationType,
} from "react-router-dom";
import type Lenis from "lenis";
import { bind } from "cuelume";
import { initSound, installSoundUnlock } from "@/lib/sound";
import { readRememberedScroll, rememberScrollNow } from "@/lib/scrollMemory";
import { markSessionNavigated } from "@/lib/reveal";
import { isEditorialShellRoute } from "@/lib/viewTransition";
import { setLenis } from "@/lib/lenis";
import { useHydrated } from "@/lib/useHydrated";
import { isSpanishPath } from "@/lib/localePath";
import { capturePageview, initPostHogDeferred } from "@/lib/posthog";
import RedDitherBanner from "@/components/hero/RedDitherBanner";
import EditorialHeroHeader from "@/components/hero/EditorialHeroHeader";
import SiteFooter from "@/components/site/SiteFooter";
import HomePage from "@/pages/HomePage";

const WorkDetail = lazy(() => import("@/components/work/WorkDetail"));

const ProjectsPage = lazy(() => import("@/pages/ProjectsPage"));
const AboutPage = lazy(() => import("@/pages/AboutPage"));
const BlogPage = lazy(() => import("@/pages/BlogPage"));
const ExperimentsPage = lazy(() => import("@/pages/ExperimentsPage"));
const NotFoundPage = lazy(() => import("@/pages/NotFoundPage"));

/**
 * Vercel Analytics and Speed Insights are telemetry, not content: they load in
 * their own chunk once the browser is idle, after the page has painted.
 */
const VercelBeacon = lazy(() => {
  const whenIdle = new Promise<void>((resolve) => {
    if (typeof window === "undefined") {
      resolve();
      return;
    }
    if (typeof window.requestIdleCallback === "function") {
      window.requestIdleCallback(() => resolve(), { timeout: 3000 });
    } else {
      window.setTimeout(resolve, 2000);
    }
  });
  return Promise.all([
    whenIdle,
    import("@vercel/analytics/react"),
    import("@vercel/speed-insights/react"),
  ]).then(([, analytics, speed]) => {
    const Analytics = analytics.Analytics;
    const SpeedInsights = speed.SpeedInsights;
    return {
      default: function VercelTelemetry() {
        return (
          <>
            <SpeedInsights />
            <Analytics />
          </>
        );
      },
    };
  });
});

export default function App() {
  const location = useLocation();
  const { pathname, key: locationKey } = location;
  const navigationType = useNavigationType();
  const isEs = isSpanishPath(pathname);
  const lenisRef = useRef<Lenis | null>(null);
  // Remember where the user was on each history entry, so going back from a
  // project detail returns to the exact scroll position instead of the hero.
  const scrollByKeyRef = useRef<Record<string, number>>({});
  const currentKeyRef = useRef(locationKey);
  useLayoutEffect(() => {
    currentKeyRef.current = locationKey;
  }, [locationKey]);
  const restoringRef = useRef(false);
  const prevPathRef = useRef(pathname);
  const showHeroShell = isEditorialShellRoute(pathname);
  const [routeAnim, setRouteAnim] = useState<{
    path: string;
    mode: "none" | "editorial" | "fallback";
  }>({ path: pathname, mode: "none" });
  // Mark session navigation only after the new route commits: calling this
  // during render would also fire for discarded concurrent renders.
  useLayoutEffect(() => {
    if (prevPathRef.current !== pathname) {
      prevPathRef.current = pathname;
      markSessionNavigated();
      // RC: the prerendered attribute only governs the initial document;
      // drop it on first client navigation so later in-session returns to
      // Home use the original JS reveal path (with its transition gate).
      document.getElementById("root")?.removeAttribute("data-prerendered");
    }
  }, [pathname]);
  // Polite route announcements for screen-reader users: the title is read a
  // frame after commit so useDocumentMeta has already updated document.title.
  const [routeAnnouncement, setRouteAnnouncement] = useState("");
  // RC: telemetry beacon mounts only after hydration commits, so the server
  // tree has no suspending boundary for it (no streaming segments in the
  // prerendered HTML) and client first render matches exactly.
  const beaconMounted = useHydrated();
  const hasAnnouncedRef = useRef(false);
  useEffect(() => {
    if (!hasAnnouncedRef.current) {
      hasAnnouncedRef.current = true;
      return;
    }
    let timerId = 0;
    const rafId = window.requestAnimationFrame(() => {
      timerId = window.setTimeout(() => {
        setRouteAnnouncement(document.title);
      }, 50);
    });
    return () => {
      window.cancelAnimationFrame(rafId);
      if (timerId) window.clearTimeout(timerId);
    };
  }, [pathname]);
  if (typeof window !== "undefined" && routeAnim.path !== pathname) {
    const isFlying =
      typeof document !== "undefined" &&
      document.documentElement.dataset.vt === "flying";
    const mode = isFlying
      ? "none"
      : isEditorialShellRoute(routeAnim.path) && showHeroShell
        ? "editorial"
        : "fallback";
    setRouteAnim({ path: pathname, mode });
  }

  useEffect(() => {
    try {
      bind(document);
    } catch (err) {
      if (import.meta.env.DEV) {
        console.warn("[App] failed to bind sound cues", err);
      }
    }
    const removeSoundInit = initSound();
    // Wake the shared AudioContext on the first real gesture so the first
    // hover/press is never silent (cuelume drops sounds before activation).
    const removeUnlock = installSoundUnlock();
    const removePostHog = initPostHogDeferred();
    // No visitor-rank prefetch here: idle callbacks can land inside the load
    // window, and `ensurePostHog` (invoked by the rank hook) would drag the
    // 98 KB gzip PostHog chunk in with it. The footer already gates its rank
    // fetch on its own near-viewport state.
    return () => {
      removeSoundInit();
      removeUnlock();
      removePostHog();
    };
  }, []);

  // Lenis smooth scroll engine
  useEffect(() => {
    if ("scrollRestoration" in window.history) {
      window.history.scrollRestoration = "manual";
    }

    const reducedMotion = window.matchMedia?.(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    // Native touch scrolling is smoother than any JS smoothing on mobile, and
    // avoids fighting the browser chrome as it hides/shows during scroll.
    const isTouch = window.matchMedia?.("(pointer: coarse)").matches ||
      "ontouchstart" in window;
    if (reducedMotion || isTouch) return;

    // Lenis only ever runs on fine-pointer, motion-safe desktops (guard
    // above), so it loads as its own async chunk instead of forcing every
    // phone to download and parse it. Native scrolling serves until `lenis`
    // arrives; every consumer already falls back to it while lenisRef is null.
    let lenis: Lenis | null = null;
    let rafId = 0;
    let idleFrames = 0;
    let disposed = false;

    const stopLenisLoop = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const tick = (time: number) => {
      rafId = 0;
      if (disposed || document.hidden || !lenis) return;
      lenis.raf(time);
      if (!lenis.isScrolling && Math.abs(lenis.velocity) < 0.001) {
        idleFrames++;
        if (idleFrames > 10) {
          idleFrames = 0;
          return;
        }
      } else {
        idleFrames = 0;
      }
      rafId = requestAnimationFrame(tick);
    };

    const wakeLenis = () => {
      if (disposed || document.hidden || !lenis) return;
      idleFrames = 0;
      if (!rafId) rafId = requestAnimationFrame(tick);
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        stopLenisLoop();
      } else {
        wakeLenis();
      }
    };

    void import("lenis")
      .then(({ default: LenisClass }) => {
        if (disposed) return;
        const instance = new LenisClass({
          duration: 1.0,
          easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
          orientation: "vertical",
          gestureOrientation: "vertical",
          smoothWheel: true,
          syncTouch: false,
        });
        lenis = instance;
        lenisRef.current = instance;
        setLenis(instance);

        const realScrollTo = instance.scrollTo.bind(instance);
        instance.scrollTo = ((
          ...args: unknown[]
        ) => {
          wakeLenis();
          return (realScrollTo as (...a: unknown[]) => unknown)(...args);
        }) as typeof instance.scrollTo;

        document.addEventListener("visibilitychange", onVisibilityChange);
        window.addEventListener("wheel", wakeLenis, { passive: true });
        window.addEventListener("keydown", wakeLenis);
        window.addEventListener("pointerdown", wakeLenis, { passive: true });
        window.addEventListener("touchstart", wakeLenis, { passive: true });
        window.addEventListener("resize", wakeLenis, { passive: true });
        window.addEventListener("scroll", wakeLenis, { passive: true });

        wakeLenis();
      })
      .catch(() => {
        // Lenis chunk failed to load — native scrolling stays in charge.
      });

    return () => {
      disposed = true;
      stopLenisLoop();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("wheel", wakeLenis);
      window.removeEventListener("keydown", wakeLenis);
      window.removeEventListener("pointerdown", wakeLenis);
      window.removeEventListener("touchstart", wakeLenis);
      window.removeEventListener("resize", wakeLenis);
      window.removeEventListener("scroll", wakeLenis);
      lenis?.destroy();
      lenisRef.current = null;
      setLenis(null);
    };
  }, []);

  // Track the scroll position of the entry we're currently on.
  useEffect(() => {
    let rafId = 0;
    let rememberTimer = 0;
    let lastRememberAt = 0;

    const flushRemember = () => {
      if (rememberTimer) {
        window.clearTimeout(rememberTimer);
        rememberTimer = 0;
      }
      lastRememberAt = performance.now();
      rememberScrollNow();
    };

    const scheduleRemember = () => {
      const now = performance.now();
      const elapsed = now - lastRememberAt;
      if (elapsed >= 200) {
        lastRememberAt = now;
        rememberScrollNow();
        return;
      }
      if (rememberTimer) return;
      rememberTimer = window.setTimeout(() => {
        rememberTimer = 0;
        lastRememberAt = performance.now();
        rememberScrollNow();
      }, 200 - elapsed);
    };

    const onPageHide = () => {
      if (!restoringRef.current) {
        scrollByKeyRef.current[currentKeyRef.current] = Math.round(window.scrollY);
      }
      flushRemember();
    };

    const rememberScroll = () => {
      if (rafId || restoringRef.current) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        if (restoringRef.current) return;
        const y = Math.round(window.scrollY);
        scrollByKeyRef.current[currentKeyRef.current] = y;
        scheduleRemember();
      });
    };
    window.addEventListener("scroll", rememberScroll, { passive: true });
    window.addEventListener("pagehide", onPageHide);
    return () => {
      window.removeEventListener("scroll", rememberScroll);
      window.removeEventListener("pagehide", onPageHide);
      if (rafId) cancelAnimationFrame(rafId);
      if (rememberTimer) flushRemember();
    };
  }, []);

  // Scroll restoration + PostHog pageview on route change (runs before paint so
  // footer-initiated navigations never flash at the previous scroll offset).
  useLayoutEffect(() => {
    const savedLangScroll = sessionStorage.getItem("portfolio_lang_scroll");
    let targetY = 0;
    let shouldRestore = false;

    if (savedLangScroll !== null) {
      // Language switch keeps the user's exact position across translations.
      targetY = parseInt(savedLangScroll, 10) || 0;
      sessionStorage.removeItem("portfolio_lang_scroll");
      shouldRestore = true;
    } else if (
      navigationType === "POP" ||
      ((pathname === "/" ||
        pathname === "/es" ||
        pathname === "/projects" ||
        pathname === "/es/projects") &&
        readRememberedScroll(pathname) !== null)
    ) {
      // Back/forward or returning to Home from a project detail: restore the
      // position we had on that page, not the top of it.
      targetY =
        readRememberedScroll(pathname) ??
        scrollByKeyRef.current[locationKey] ??
        0;
      shouldRestore = true;
    }

    const apply = (y: number, refreshDimensions = true) => {
      const lenis = lenisRef.current;
      if (lenis) {
        // Lenis caches the previous page's height. Without a resize it clamps
        // the restore to the old page's max scroll and keeps forcing it back.
        if (refreshDimensions) lenis.resize();
        lenis.scrollTo(y, { immediate: true, force: true });
      }
      window.scrollTo({ top: y, left: 0, behavior: "instant" });
    };

    // A shared-element flight parks the incoming page itself, before the
    // browser snapshots it, and it has to stay there while the image is in the
    // air. Re-applying the offset here (or nudging it on later frames) slides
    // the page under the flyer and lands the flight off-target.
    const flightOwnsScroll =
      document.documentElement.dataset.vt === "flying";

    // While the flight owns the scroll there is nothing to protect from being
    // recorded: the parked value *is* the page's position.
    restoringRef.current = shouldRestore && !flightOwnsScroll;

    if (!flightOwnsScroll) {
      apply(targetY);
    }

    // The restored page can still be shorter than the saved position while
    // below-the-fold content mounts (the browser would clamp the scroll and
    // leave the viewport too high). Re-apply for a few frames until the page
    // is fully laid out, stopping the moment the user takes over.
    let rafId = 0;
    let frames = 0;
    let stable = 0;
    let cancelled = false;
    let onLoad: (() => void) | null = null;
    const cancelRestore = () => {
      cancelled = true;
      restoringRef.current = false;
    };

    // A restore to the very top (first load, targetY 0) has nothing to
    // settle: skip the per-frame loop and its forced layouts entirely.
    if (shouldRestore && !flightOwnsScroll && targetY > 0) {
      window.addEventListener("wheel", cancelRestore, { passive: true });
      window.addEventListener("touchstart", cancelRestore, { passive: true });
      window.addEventListener("keydown", cancelRestore);
      window.addEventListener("pointerdown", cancelRestore);

      const settle = () => {
        if (cancelled) return;
        if (frames++ > 60) {
          restoringRef.current = false;
          return;
        }
        if (Math.abs(window.scrollY - targetY) <= 1 && document.readyState === "complete") {
          stable++;
          if (stable > 6) {
            restoringRef.current = false;
            return;
          }
        } else {
          stable = 0;
          // Refresh Lenis dimensions only occasionally while settling; a
          // resize every frame forces a full layout in the critical window.
          apply(targetY, frames % 10 === 0);
        }
        rafId = requestAnimationFrame(settle);
      };
      rafId = requestAnimationFrame(settle);

      onLoad = () => {
        if (!cancelled) apply(targetY);
      };
      if (document.readyState !== "complete") {
        window.addEventListener("load", onLoad, { once: true });
      }
    }

    capturePageview(pathname);

    return () => {
      cancelAnimationFrame(rafId);
      restoringRef.current = false;
      window.removeEventListener("wheel", cancelRestore);
      window.removeEventListener("touchstart", cancelRestore);
      window.removeEventListener("keydown", cancelRestore);
      window.removeEventListener("pointerdown", cancelRestore);
      if (onLoad) window.removeEventListener("load", onLoad);
    };
  }, [pathname, locationKey, navigationType]);

  const cleanPath = pathname.replace(/\/+$/, "") || "/";
  const heroActiveTab: "home" | "projects" | "labs" | "about" | "blog" =
    cleanPath.includes("/projects")
      ? "projects"
      : cleanPath.includes("/experiments") || cleanPath.includes("/experimentos")
        ? "labs"
        : cleanPath.includes("/about")
          ? "about"
          : cleanPath.includes("/blog")
            ? "blog"
            : "home";

  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:bg-grayscale-12 focus:text-grayscale-1 focus:rounded-lg focus:shadow-md focus:text-xs focus:font-mono focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-9 focus-visible:ring-offset-2"
      >
        {isEs ? "Saltar al contenido principal" : "Skip to main content"}
      </a>

      <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {routeAnnouncement}
      </div>

      <div className={`hero-shell relative min-h-[100svh] ${showHeroShell ? "bg-[#0a0a0a]" : ""}`}>
        {showHeroShell && <RedDitherBanner />}
        {showHeroShell && (
          <EditorialHeroHeader lang={isEs ? "ES" : "EN"} active={heroActiveTab} />
        )}
        <div className="hero-shell-content">
          <Suspense fallback={null}>
            <div
              key={pathname}
              className={
                routeAnim.mode === "editorial"
                  ? "editorial-content-enter"
                  : routeAnim.mode === "fallback"
                    ? "route-fallback-enter"
                    : undefined
              }
            >
              <Routes>
                <Route path="/" element={<HomePage lang="en" />} />
                <Route path="/es" element={<HomePage lang="es" />} />
                <Route path="/es/" element={<HomePage lang="es" />} />
                <Route path="/projects" element={<ProjectsPage lang="en" />} />
                <Route path="/projects/" element={<ProjectsPage lang="en" />} />
                <Route path="/es/projects" element={<ProjectsPage lang="es" />} />
                <Route path="/es/projects/" element={<ProjectsPage lang="es" />} />
                {/* The showroom is gone: /work just sends you back home. */}
                <Route path="/work" element={<Navigate to="/" replace />} />
                <Route path="/work/" element={<Navigate to="/" replace />} />
                <Route path="/work/:slug" element={<WorkDetail lang="en" />} />
                <Route path="/es/work" element={<Navigate to="/es" replace />} />
                <Route path="/es/work/" element={<Navigate to="/es" replace />} />
                <Route path="/es/work/:slug" element={<WorkDetail lang="es" />} />
                <Route path="/about" element={<AboutPage lang="en" />} />
                <Route path="/about/" element={<AboutPage lang="en" />} />
                <Route path="/es/about" element={<AboutPage lang="es" />} />
                <Route path="/es/about/" element={<AboutPage lang="es" />} />
                <Route path="/blog" element={<BlogPage lang="en" />} />
                <Route path="/blog/" element={<BlogPage lang="en" />} />
                <Route path="/es/blog" element={<BlogPage lang="es" />} />
                <Route path="/es/blog/" element={<BlogPage lang="es" />} />
                <Route path="/experimentos" element={<ExperimentsPage lang="es" />} />
                <Route path="/experimentos/" element={<ExperimentsPage lang="es" />} />
                <Route path="/experimentos/voxel-art" element={<ExperimentsPage lang="es" />} />
                <Route path="/experimentos/voxel-art/" element={<ExperimentsPage lang="es" />} />
                <Route path="/es/experimentos" element={<ExperimentsPage lang="es" />} />
                <Route path="/es/experimentos/" element={<ExperimentsPage lang="es" />} />
                <Route path="/es/experimentos/voxel-art" element={<ExperimentsPage lang="es" />} />
                <Route path="/es/experimentos/voxel-art/" element={<ExperimentsPage lang="es" />} />
                <Route path="/experiments" element={<ExperimentsPage lang="en" />} />
                <Route path="/experiments/" element={<ExperimentsPage lang="en" />} />
                <Route path="/experiments/voxel-art" element={<ExperimentsPage lang="en" />} />
                <Route path="/experiments/voxel-art/" element={<ExperimentsPage lang="en" />} />
                <Route path="/es/experiments" element={<ExperimentsPage lang="es" />} />
                <Route path="/es/experiments/" element={<ExperimentsPage lang="es" />} />
                <Route path="/es/experiments/voxel-art" element={<ExperimentsPage lang="es" />} />
                <Route path="/es/experiments/voxel-art/" element={<ExperimentsPage lang="es" />} />
                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </div>
          </Suspense>
        </div>
      </div>

      <SiteFooter
        lang={isEs ? "es" : "en"}
        activeRoute={showHeroShell ? heroActiveTab : undefined}
      />

      {beaconMounted && (
        <Suspense fallback={null}>
          <VercelBeacon />
        </Suspense>
      )}
    </>
  );
}
