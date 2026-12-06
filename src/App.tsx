import * as React from "react";
import { lazy, Suspense, useEffect, useLayoutEffect, useRef } from "react";
import {
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigationType,
} from "react-router-dom";
import Lenis from "lenis";
import { bind } from "cuelume";
import { initSound, installSoundUnlock } from "@/lib/sound";
import { readRememberedScroll, rememberScrollNow } from "@/lib/scrollMemory";
import { markSessionNavigated } from "@/lib/reveal";
import { isEditorialShellRoute } from "@/lib/viewTransition";
import { capturePageview, initPostHogDeferred } from "@/lib/posthog";
import { prefetchVisitorRank } from "@/hooks/useVisitorRank";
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
  const isEs = pathname === "/es" || pathname.startsWith("/es/");
  const lenisRef = useRef<Lenis | null>(null);
  // Remember where the user was on each history entry, so going back from a
  // project detail returns to the exact scroll position instead of the hero.
  const scrollByKeyRef = useRef<Record<string, number>>({});
  const currentKeyRef = useRef(locationKey);
  currentKeyRef.current = locationKey;
  const restoringRef = useRef(false);
  const showHeroShell = isEditorialShellRoute(pathname);
  const routeAnimRef = useRef<{
    path: string;
    mode: "none" | "editorial" | "fallback";
  }>({
    path: pathname,
    mode: "none",
  });
  if (routeAnimRef.current.path !== pathname) {
    markSessionNavigated();
    const isFlying =
      typeof document !== "undefined" &&
      document.documentElement.dataset.vt === "flying";
    const mode = isFlying
      ? "none"
      : isEditorialShellRoute(routeAnimRef.current.path) && showHeroShell
        ? "editorial"
        : "fallback";
    routeAnimRef.current = {
      path: pathname,
      mode,
    };
  }

  useEffect(() => {
    const removeSoundInit = initSound();
    // Wake the shared AudioContext on the first real gesture so the first
    // hover/press is never silent (cuelume drops sounds before activation).
    const removeUnlock = installSoundUnlock();
    const removePostHog = initPostHogDeferred();
    // Warm the footer visitor-rank cache during idle time so the numbers are
    // already there when the visitor scrolls to the bottom.
    let idleId: number | undefined;
    let timerId: number | undefined;
    const idleWindow = window as unknown as {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof idleWindow.requestIdleCallback === "function") {
      idleId = idleWindow.requestIdleCallback(() => prefetchVisitorRank(), {
        timeout: 4000,
      });
    } else {
      timerId = window.setTimeout(() => prefetchVisitorRank(), 3000);
    }
    return () => {
      removeSoundInit();
      removeUnlock();
      removePostHog();
      if (idleId !== undefined) idleWindow.cancelIdleCallback?.(idleId);
      if (timerId !== undefined) window.clearTimeout(timerId);
    };
  }, []);

  // Re-bind cuelume declarative sound attributes on route changes
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      try {
        bind(document);
      } catch {}
    });
    return () => cancelAnimationFrame(id);
  }, [pathname]);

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

    const lenis = new Lenis({
      duration: 1.0,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      orientation: "vertical",
      gestureOrientation: "vertical",
      smoothWheel: true,
      syncTouch: false,
    });

    lenisRef.current = lenis;
    (window as any).__lenis = lenis;

    let rafId = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    };
    rafId = requestAnimationFrame(raf);

    return () => {
      cancelAnimationFrame(rafId);
      lenis.destroy();
      lenisRef.current = null;
      (window as any).__lenis = null;
    };
  }, []);

  // Track the scroll position of the entry we're currently on.
  useEffect(() => {
    let rafId = 0;
    const rememberScroll = () => {
      if (rafId || restoringRef.current) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        if (restoringRef.current) return;
        const y = Math.round(window.scrollY);
        scrollByKeyRef.current[currentKeyRef.current] = y;
        rememberScrollNow();
      });
    };
    window.addEventListener("scroll", rememberScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", rememberScroll);
      if (rafId) cancelAnimationFrame(rafId);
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
    const cancelRestore = () => {
      cancelled = true;
      restoringRef.current = false;
    };

    if (shouldRestore && !flightOwnsScroll) {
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
          apply(targetY);
        }
        rafId = requestAnimationFrame(settle);
      };
      rafId = requestAnimationFrame(settle);

      const onLoad = () => {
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
                routeAnimRef.current.mode === "editorial"
                  ? "editorial-content-enter"
                  : routeAnimRef.current.mode === "fallback"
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

      <Suspense fallback={null}>
        <VercelBeacon />
      </Suspense>
    </>
  );
}
