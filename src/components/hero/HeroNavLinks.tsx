import * as React from "react";
import TransitionLink from "@/components/ui/TransitionLink";
import { prefetchRoute, useTrajectoryPrefetch } from "@/lib/prefetch";

export interface HeroNavLinksProps {
  lang: "EN" | "ES";
  active?: "home" | "projects" | "labs";
}

const baseLinkClass =
  "relative inline-flex items-center whitespace-nowrap font-hero-sans text-[13px] sm:text-[14px] leading-none transition-[color,transform] duration-200 active:scale-[0.97] after:content-[''] after:absolute after:-inset-x-1.5 after:-inset-y-2.5 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#f5f5f5]/50 focus-visible:ring-offset-4 focus-visible:ring-offset-[#0a0a0a] rounded-[3px]";

const activeClass = "text-[#f5f5f5] font-medium";
const inactiveClass = "text-[#f5f5f58a] hover:text-[#f5f5f5] font-normal";

export default function HeroNavLinks({ lang, active }: HeroNavLinksProps) {
  const isEs = lang === "ES";
  const homeHref = isEs ? "/es/" : "/";
  const projectsHref = isEs ? "/es/projects" : "/projects";
  const labsHref = isEs ? "/es/experimentos" : "/experiments";
  const agencyHref = "https://sorinlabs.dev";

  const {
    ref: projectsRef,
    onFocus: onProjectsFocus,
    onTouchStart: onProjectsTouch,
  } = useTrajectoryPrefetch<HTMLAnchorElement>(
    () => prefetchRoute(projectsHref),
    { hitSlop: 24, enabled: active !== "projects" },
  );

  const {
    ref: labsRef,
    onFocus: onLabsFocus,
    onTouchStart: onLabsTouch,
  } = useTrajectoryPrefetch<HTMLAnchorElement>(
    () => prefetchRoute(labsHref),
    { hitSlop: 24, enabled: active !== "labs" },
  );

  const handleHomeClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (active === "home" && window.scrollY > 0) {
      e.preventDefault();
      const lenis = (
        window as unknown as { __lenis?: { scrollTo?: (y: number) => void } }
      ).__lenis;
      if (lenis?.scrollTo) {
        lenis.scrollTo(0);
      } else {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    }
  };

  return (
    <nav
      aria-label={isEs ? "Navegación principal" : "Primary navigation"}
      className="flex items-center gap-x-3 sm:gap-x-4 min-w-0"
    >
      <TransitionLink
        to={homeHref}
        resetScrollMemory
        data-cuelume-press="page"
        onClick={handleHomeClick}
        aria-current={active === "home" ? "page" : undefined}
        className={`${baseLinkClass} ${active === "home" ? activeClass : inactiveClass}`}
      >
        {isEs ? "Inicio" : "Home"}
      </TransitionLink>

      <TransitionLink
        to={projectsHref}
        ref={projectsRef as React.Ref<HTMLAnchorElement>}
        onFocus={onProjectsFocus}
        onTouchStart={onProjectsTouch}
        data-cuelume-press="page"
        aria-current={active === "projects" ? "page" : undefined}
        className={`${baseLinkClass} ${active === "projects" ? activeClass : inactiveClass}`}
      >
        {isEs ? "Proyectos" : "Projects"}
      </TransitionLink>

      <TransitionLink
        to={labsHref}
        ref={labsRef as React.Ref<HTMLAnchorElement>}
        onFocus={onLabsFocus}
        onTouchStart={onLabsTouch}
        data-cuelume-press="page"
        aria-current={active === "labs" ? "page" : undefined}
        className={`${baseLinkClass} ${active === "labs" ? activeClass : inactiveClass}`}
      >
        Labs
      </TransitionLink>

      <a
        href={agencyHref}
        target="_blank"
        rel="noopener noreferrer"
        data-cuelume-press="scan"
        className={`${baseLinkClass} ${inactiveClass} group gap-0.5`}
      >
        <span>{isEs ? "Agencia" : "Agency"}</span>
        <svg
          viewBox="0 0 12 12"
          width="9"
          height="9"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.65"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className="opacity-55 group-hover:opacity-100 group-hover:translate-x-[1px] group-hover:-translate-y-[1px] transition-[transform,opacity] duration-200 shrink-0"
        >
          <path d="M3.5 8.5 8.5 3.5" />
          <path d="M4.25 3.5H8.5v4.25" />
        </svg>
      </a>
    </nav>
  );
}
