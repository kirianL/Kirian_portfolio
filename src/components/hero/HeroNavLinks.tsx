import * as React from "react";
import TransitionLink from "@/components/ui/TransitionLink";
import { prefetchRoute, useTrajectoryPrefetch } from "@/lib/prefetch";

export interface HeroNavLinksProps {
  lang: "EN" | "ES";
  active?: "home" | "projects" | "labs" | "about" | "blog";
}

const baseLinkClass =
  "relative inline-flex items-center whitespace-nowrap font-hero-sans text-[13px] sm:text-[14px] leading-none transition-[color,transform] duration-200 active:scale-[0.97] after:content-[''] after:absolute after:-inset-x-1.5 after:-inset-y-2.5 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#f5f5f5]/50 focus-visible:ring-offset-4 focus-visible:ring-offset-[#0a0a0a] rounded-[3px]";

const activeClass = "text-[#f5f5f5]";
const inactiveClass = "text-[#f5f5f57a] hover:text-[#f5f5f5]";

export default function HeroNavLinks({ lang, active }: HeroNavLinksProps) {
  const isEs = lang === "ES";
  const homeHref = isEs ? "/es/" : "/";
  const projectsHref = isEs ? "/es/projects" : "/projects";
  const labsHref = isEs ? "/es/experimentos" : "/experiments";
  const aboutHref = isEs ? "/es/about" : "/about";
  const blogHref = isEs ? "/es/blog" : "/blog";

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

  const {
    ref: aboutRef,
    onFocus: onAboutFocus,
    onTouchStart: onAboutTouch,
  } = useTrajectoryPrefetch<HTMLAnchorElement>(
    () => prefetchRoute(aboutHref),
    { hitSlop: 24, enabled: active !== "about" },
  );

  const {
    ref: blogRef,
    onFocus: onBlogFocus,
    onTouchStart: onBlogTouch,
  } = useTrajectoryPrefetch<HTMLAnchorElement>(
    () => prefetchRoute(blogHref),
    { hitSlop: 24, enabled: active !== "blog" },
  );

  const scrollPageTop = () => {
    const lenis = (
      window as unknown as { __lenis?: { scrollTo?: (y: number) => void } }
    ).__lenis;
    if (lenis?.scrollTo) {
      lenis.scrollTo(0);
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleHomeClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (active === "home" && window.scrollY > 0) {
      e.preventDefault();
      scrollPageTop();
    }
  };

  const handleProjectsClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (active === "projects" && window.scrollY > 0) {
      e.preventDefault();
      scrollPageTop();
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
        resetScrollMemory
        ref={projectsRef as React.Ref<HTMLAnchorElement>}
        onFocus={onProjectsFocus}
        onTouchStart={onProjectsTouch}
        onClick={handleProjectsClick}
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

      <TransitionLink
        to={aboutHref}
        ref={aboutRef as React.Ref<HTMLAnchorElement>}
        onFocus={onAboutFocus}
        onTouchStart={onAboutTouch}
        data-cuelume-press="page"
        aria-current={active === "about" ? "page" : undefined}
        className={`${baseLinkClass} ${active === "about" ? activeClass : inactiveClass}`}
      >
        {isEs ? "Sobre mí" : "About"}
      </TransitionLink>

      <TransitionLink
        to={blogHref}
        ref={blogRef as React.Ref<HTMLAnchorElement>}
        onFocus={onBlogFocus}
        onTouchStart={onBlogTouch}
        data-cuelume-press="page"
        aria-current={active === "blog" ? "page" : undefined}
        className={`${baseLinkClass} ${active === "blog" ? activeClass : inactiveClass}`}
      >
        {isEs ? "Blog" : "Blog"}
      </TransitionLink>
    </nav>
  );
}
