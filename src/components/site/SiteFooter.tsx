import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { motion, useReducedMotion } from "motion/react";
import "slot-text/style.css";
import { SlotText } from "slot-text/react";
import CountryFlag from "@/components/ui/CountryFlag";
import DitherField from "@/components/ui/DitherField";
import TransitionLink from "@/components/ui/TransitionLink";
import { dictionaries } from "@/data/data";
import {
  formatCountryName,
  useVisitorRank,
} from "@/hooks/useVisitorRank";
import { prefetchRoute, useTrajectoryPrefetch } from "@/lib/prefetch";
import { useLineReveal, useRiseIn } from "@/lib/reveal";
import { playSound } from "@/lib/sound";
import { navigateWithTransition } from "@/lib/viewTransition";
import "@/styles/site-footer.css";

type FooterRouteId = "home" | "projects" | "labs" | "about" | "blog";

interface SiteFooterProps {
  lang: "en" | "es";
  activeRoute?: FooterRouteId;
}

function CopyCheckIcon({ copied }: { copied: boolean }) {
  const reducedMotion = useReducedMotion() ?? false;
  const transition = reducedMotion
    ? { duration: 0 }
    : {
        d: { type: "spring" as const, stiffness: 420, damping: 32, mass: 0.75 },
        opacity: { duration: 0.14, ease: [0.23, 1, 0.32, 1] as const },
      };

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`h-3.5 w-3.5 shrink-0 transition-colors duration-200 ${
        copied ? "text-[#34d399]" : "text-[#d1c5ad]/75"
      }`}
    >
      <motion.path
        initial={false}
        animate={{
          d: copied
            ? "M 4.5 12.5 L 9.5 17.5 L 14.5 12.5 L 19.5 7.5"
            : "M 9 9 L 9 20 L 20 20 L 20 9",
          opacity: 1,
        }}
        transition={transition}
      />
      <motion.path
        initial={false}
        animate={{
          d: copied ? "M 9.5 17.5 L 19.5 7.5" : "M 9 9 L 20 9",
          opacity: copied ? 0 : 1,
        }}
        transition={transition}
      />
      <motion.path
        initial={false}
        animate={{
          d: copied
            ? "M 4.5 12.5 L 4.5 12.5 L 9.5 17.5 L 14.5 12.5 L 14.5 12.5"
            : "M 5.5 15 L 4 15 L 4 4 L 15 4 L 15 5.5",
          opacity: copied ? 0 : 1,
        }}
        transition={transition}
      />
    </svg>
  );
}

function DiagonalArrowIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="site-footer-arrow h-3 w-3 shrink-0 opacity-70"
    >
      <path d="M5 11L11 5M6 5h5v5" />
    </svg>
  );
}

function toggleLanguagePath(pathname: string, targetEs: boolean): string {
  const clean = pathname.replace(/\/+$/, "") || "/";
  if (targetEs) {
    if (clean === "/es" || clean.startsWith("/es/")) return clean;
    if (clean === "/experiments") return "/es/experimentos";
    if (clean === "/experimentos") return "/es/experimentos";
    if (clean === "/") return "/es/";
    return `/es${clean}`;
  }

  if (clean === "/es") return "/";
  if (clean.startsWith("/es/")) {
    const stripped = clean.slice(3) || "/";
    if (stripped === "/experimentos") return "/experiments";
    return stripped;
  }
  if (clean === "/experimentos") return "/experiments";
  return clean;
}

interface FooterNavItemProps {
  href: string;
  label: string;
  active: boolean;
}

function FooterNavItem({ href, label, active }: FooterNavItemProps) {
  const { ref, onFocus, onTouchStart } = useTrajectoryPrefetch<HTMLAnchorElement>(
    () => prefetchRoute(href),
    { hitSlop: 20, enabled: !active },
  );

  return (
    <TransitionLink
      to={href}
      resetScrollMemory
      ref={ref as React.Ref<HTMLAnchorElement>}
      onFocus={onFocus}
      onTouchStart={onTouchStart}
      data-cuelume-press="page"
      aria-current={active ? "page" : undefined}
      className={`site-footer-nav-link font-hero-sans text-[13px] leading-none ${
        active ? "text-[#f5f5f5]" : "text-[#f5f5f594]"
      }`}
    >
      {label}
    </TransitionLink>
  );
}

/**
 * Editorial portfolio sign-off, live PostHog GeoIP unique-visitor rank,
 * colophon disclosure drawer, and inverted cobalt WebGL dither horizon.
 */
export default function SiteFooter({ lang, activeRoute }: SiteFooterProps) {
  const isEs = lang === "es";
  const data = dictionaries[isEs ? "ES" : "EN"];
  const year = new Date().getFullYear();

  const location = useLocation();
  const navigate = useNavigate();
  const reducedMotion = useReducedMotion() ?? false;

  const footerRef = useRef<HTMLElement | null>(null);
  const rankBlockRef = useRef<HTMLDivElement | null>(null);
  const [sizerNode, setSizerNode] = useState<HTMLSpanElement | null>(null);
  const [labelWidth, setLabelWidth] = useState<number>(0);
  const [footerNearViewport, setFooterNearViewport] = useState(false);
  const [rankVisible, setRankVisible] = useState(false);
  const [copied, setCopied] = useState(false);
  const copiedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!sizerNode) return;

    const measure = () => {
      const next = Math.ceil(sizerNode.offsetWidth);
      if (next > 0) setLabelWidth(next);
    };

    measure();
    if (typeof ResizeObserver === "undefined") return;

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      const inlineSize = entry?.borderBoxSize?.[0]?.inlineSize ?? entry?.contentRect?.width;
      const next = Math.ceil(inlineSize ?? sizerNode.offsetWidth);
      if (next > 0) setLabelWidth(next);
    });
    observer.observe(sizerNode);

    return () => observer.disconnect();
  }, [sizerNode]);

  useEffect(() => {
    const el = footerRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setFooterNearViewport(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setFooterNearViewport(true);
          observer.disconnect();
        }
      },
      { rootMargin: "320px 0px" },
    );
    observer.observe(el);

    return () => observer.disconnect();
  }, []);

  useEffect(
    () => () => {
      if (copiedTimerRef.current) window.clearTimeout(copiedTimerRef.current);
    },
    [],
  );

  const { phase, data: rankData } = useVisitorRank(footerNearViewport);

  const isLoading = phase === "idle" || phase === "loading";
  const hasLiveData = phase === "ready" && rankData !== null;
  const isRanked = hasLiveData && rankData.status === "ranked";

  useEffect(() => {
    if (rankVisible) return;
    const node = rankBlockRef.current;
    if (!node || typeof IntersectionObserver === "undefined") {
      setRankVisible(true);
      return;
    }

    let rafId = 0;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        // Wait one frame so initial dashoffset/clip-path paints before drawing in.
        rafId = window.requestAnimationFrame(() => {
          setRankVisible(true);
        });
      },
      { threshold: 0.2 },
    );
    observer.observe(node);

    return () => {
      observer.disconnect();
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [rankVisible]);

  const headingRef = useLineReveal<HTMLHeadingElement>({
    unit: "words",
    mask: true,
    start: "view",
    duration: 700,
    stagger: 45,
    bypassSessionGate: true,
  });

  const sublineRef = useRiseIn<HTMLParagraphElement>({
    start: "view",
    delay: 90,
    distance: 10,
    duration: 600,
    bypassSessionGate: true,
  });

  const handleCopyEmail = useCallback(async () => {
    const email = data.contact.email;
    let ok = false;
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(email);
        ok = true;
      } catch {
        ok = false;
      }
    }
    if (!ok) {
      try {
        const ta = document.createElement("textarea");
        ta.value = email;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.top = "-9999px";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        ta.setSelectionRange(0, email.length);
        ok = document.execCommand("copy");
        document.body.removeChild(ta);
      } catch {
        ok = false;
      }
    }
    if (!ok) return;

    playSound("success");
    if (copiedTimerRef.current) window.clearTimeout(copiedTimerRef.current);
    setCopied(true);
    copiedTimerRef.current = window.setTimeout(() => {
      setCopied(false);
      copiedTimerRef.current = null;
    }, 1800);
  }, [data.contact.email]);

  const handleSwitchLang = () => {
    const targetEs = !isEs;
    const targetPath = toggleLanguagePath(location.pathname, targetEs);
    try {
      window.sessionStorage.setItem(
        "portfolio_lang_scroll",
        String(Math.round(window.scrollY)),
      );
    } catch {
      // ignore storage errors
    }
    navigateWithTransition(() => navigate(targetPath));
  };

  const handleBackToTop = () => {
    const lenis = (
      window as unknown as { __lenis?: { scrollTo?: (y: number) => void } }
    ).__lenis;
    if (lenis?.scrollTo && !reducedMotion) {
      lenis.scrollTo(0);
    } else {
      window.scrollTo({
        top: 0,
        behavior: reducedMotion ? "auto" : "smooth",
      });
    }
  };

  const navRoutes: Array<{ id: FooterRouteId; href: string; label: string }> = [
    { id: "home", href: isEs ? "/es/" : "/", label: isEs ? "Inicio" : "Home" },
    {
      id: "projects",
      href: isEs ? "/es/projects" : "/projects",
      label: isEs ? "Proyectos" : "Projects",
    },
    {
      id: "labs",
      href: isEs ? "/es/experimentos" : "/experiments",
      label: "Labs",
    },
    {
      id: "about",
      href: isEs ? "/es/about" : "/about",
      label: isEs ? "Sobre mí" : "About",
    },
    { id: "blog", href: isEs ? "/es/blog" : "/blog", label: "Blog" },
  ];

  const localizedCountry =
    rankData?.status === "ranked"
      ? formatCountryName(rankData.countryCode, rankData.countryName, lang)
      : null;

  const copyLabel = copied
    ? isEs
      ? "Copiado"
      : "Copied"
    : data.contact.email;

  return (
    <footer
      ref={footerRef}
      className="site-footer relative bg-[#0a0a0a] text-[#f5f5f5]"
      style={
        {
          "--dh-bg": "#0a0a0a",
          "--dh-fg": "#f5f5f5",
          "--dh-accent": "#0085ff",
          "--dh-muted": "#f5f5f594",
        } as CSSProperties
      }
    >
      <DitherField variant="footer" className="site-footer-field">
        <div
          className="work-col-header mx-auto px-6 sm:px-0 pt-12 sm:pt-14 border-t border-white/[0.08]"
          style={{ paddingBottom: "calc(var(--footer-dither-h) + 28px)" }}
        >
          {/* Layer 1: Personal sign-off & direct actions */}
          <div className="flex flex-col items-start">
            <h2
              ref={headingRef}
              className="font-hero-serif text-[28px] sm:text-[32px] leading-[1.08] tracking-[-0.01em] text-[#f5f5f5] text-balance"
            >
              {isEs ? "Llegaste hasta el final." : "You made it to the bottom."}
            </h2>

            <p
              ref={sublineRef}
              className="mt-2.5 max-w-[44ch] font-hero-sans text-[14px] leading-[1.6] text-[#f5f5f599] text-pretty"
            >
              {isEs
                ? "Si algo de aquí te llamó la atención, o quieres hablar de interfaces e ingeniería, escríbeme."
                : "If something here caught your eye, or you want to talk interfaces and engineering, write me."}
            </p>

            <div className="mt-5 flex w-full flex-col items-start gap-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
              <button
                type="button"
                onClick={handleCopyEmail}
                data-cuelume-press="tick"
                aria-label={
                  isEs
                    ? `Copiar correo ${data.contact.email}`
                    : `Copy email ${data.contact.email}`
                }
                className="site-footer-copy max-w-full font-mono text-[12.5px] leading-none"
              >
                <CopyCheckIcon copied={copied} />
                <span
                  ref={setSizerNode}
                  aria-hidden="true"
                  className="pointer-events-none invisible absolute left-0 top-0 whitespace-nowrap font-mono text-[12.5px] leading-[18px]"
                >
                  {copyLabel}
                </span>
                <motion.span
                  aria-hidden="true"
                  initial={false}
                  animate={{ width: labelWidth > 0 ? labelWidth : "auto" }}
                  transition={
                    reducedMotion
                      ? { duration: 0 }
                      : { duration: 0.34, ease: [0.23, 1, 0.32, 1] }
                  }
                  className={`inline-flex h-[18px] min-w-0 items-center overflow-hidden whitespace-nowrap transition-colors duration-200 ${
                    copied ? "text-[#34d399]" : "text-inherit"
                  }`}
                >
                  <SlotText
                    text={copyLabel}
                    options={{
                      direction: copied ? "up" : "down",
                      stagger: reducedMotion ? 0 : 10,
                      duration: reducedMotion ? 0 : 220,
                      easing: "cubic-bezier(0.23, 1, 0.32, 1)",
                      bounce: 0,
                      skipUnchanged: false,
                      interrupt: true,
                    }}
                  />
                </motion.span>
                <span role="status" className="sr-only">
                  {copied
                    ? isEs
                      ? "Correo copiado al portapapeles"
                      : "Email copied to clipboard"
                    : ""}
                </span>
              </button>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 font-hero-sans text-[13.5px] leading-none">
                <a
                  href={data.contact.github}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-cuelume-press="page"
                  className="site-footer-link"
                >
                  <span>GitHub</span>
                  <DiagonalArrowIcon />
                </a>
                <a
                  href={data.contact.linkedin}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-cuelume-press="page"
                  className="site-footer-link"
                >
                  <span>LinkedIn</span>
                  <DiagonalArrowIcon />
                </a>
                <a
                  href={data.contact.twitter}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-cuelume-press="page"
                  className="site-footer-link"
                >
                  <span>Twitter</span>
                  <DiagonalArrowIcon />
                </a>
              </div>
            </div>
          </div>

          {/* Layer 2: Centered Real PostHog GeoIP Visitor Counter */}
          <div className="mt-8 flex min-h-[52px] items-center justify-center text-center">
            {isLoading || (hasLiveData && rankData.status === "ranked") ? (
              <div
                ref={rankBlockRef}
                data-visible={rankVisible ? "true" : "false"}
                className="site-footer-rank-block site-footer-telemetry-line"
              >
                <span className="inline-flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1 font-hero-sans text-[13px] leading-[1.45] text-[#f5f5f5b8]">
                  <span>
                    {isEs ? "Eres el visitante " : "You're visitor "}
                    <span className="relative inline-flex items-center align-baseline font-mono tabular-nums text-[#f5f5f5]">
                      <span>#</span>
                      <span className="relative inline-flex items-center">
                        <span
                          className={
                            isLoading
                              ? "opacity-0 select-none"
                              : "inline-flex items-center"
                          }
                          aria-hidden={isLoading || undefined}
                        >
                          <SlotText
                            text={
                              !isLoading && isRanked && (rankVisible || reducedMotion)
                                ? String(rankData.rank)
                                : "--"
                            }
                            options={{
                              direction: "up",
                              stagger: reducedMotion ? 0 : 18,
                              duration: reducedMotion ? 0 : 280,
                              easing: "cubic-bezier(0.23, 1, 0.32, 1)",
                              bounce: 0,
                              skipUnchanged: true,
                              interrupt: true,
                            }}
                          />
                        </span>
                        {isLoading ? (
                          <span
                            aria-hidden="true"
                            className="absolute inset-0 my-auto h-[13px] w-full rounded bg-white/[0.1] animate-pulse motion-reduce:animate-none"
                          />
                        ) : null}
                      </span>
                    </span>
                    {isEs ? " de" : " from"}
                  </span>

                  {isLoading ? (
                    <span
                      aria-hidden="true"
                      className="inline-block h-[13px] w-[76px] rounded bg-white/[0.08] animate-pulse motion-reduce:animate-none"
                    />
                  ) : (
                    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[#f5f5f5]">
                      <CountryFlag code={rankData!.countryCode} />
                      <span>{localizedCountry}</span>
                    </span>
                  )}
                </span>

                <span className="site-footer-rank-sub">
                  <svg
                    viewBox="0 0 24 18"
                    width={24}
                    height={18}
                    fill="none"
                    aria-hidden="true"
                    className="site-footer-rank-branch"
                  >
                    <path
                      pathLength={1}
                      d="M 1.5 1 L 1.5 8.5 Q 1.5 14.5 7.5 14.5 L 22.5 14.5"
                      stroke="currentColor"
                      strokeWidth="1.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="site-footer-rank-branch-path"
                    />
                  </svg>
                  <span className="site-footer-rank-global inline-flex items-center gap-1 font-mono text-[11px] leading-none tabular-nums tracking-[0.02em] text-[#f5f5f594] pb-[1px]">
                    <span>{isEs ? "y" : "and"}</span>
                    <span className="inline-flex items-center">
                      <span>#</span>
                      <span className="relative inline-flex items-center">
                        <span
                          className={
                            isLoading
                              ? "opacity-0 select-none"
                              : "inline-flex items-center"
                          }
                          aria-hidden={isLoading || undefined}
                        >
                          <SlotText
                            text={
                              !isLoading && isRanked && (rankVisible || reducedMotion)
                                ? String(rankData.globalRank)
                                : "---"
                            }
                            options={{
                              direction: "up",
                              stagger: reducedMotion ? 0 : 18,
                              duration: reducedMotion ? 0 : 280,
                              easing: "cubic-bezier(0.23, 1, 0.32, 1)",
                              bounce: 0,
                              skipUnchanged: true,
                              interrupt: true,
                            }}
                          />
                        </span>
                        {isLoading ? (
                          <span
                            aria-hidden="true"
                            className="absolute inset-0 my-auto h-[11px] w-full rounded bg-white/[0.1] animate-pulse motion-reduce:animate-none"
                          />
                        ) : null}
                      </span>
                    </span>
                    <span>{isEs ? "en el mundo" : "in the world"}</span>
                    {!isLoading && isRanked && typeof rankData.totalViews === "number" ? (
                      <>
                        <span>,</span>
                        <SlotText
                          text={
                            rankVisible || reducedMotion
                              ? rankData.totalViews.toLocaleString(isEs ? "es-CR" : "en-US")
                              : "---"
                          }
                          options={{
                            direction: "up",
                            stagger: reducedMotion ? 0 : 18,
                            duration: reducedMotion ? 0 : 280,
                            easing: "cubic-bezier(0.23, 1, 0.32, 1)",
                            bounce: 0,
                            skipUnchanged: true,
                            interrupt: true,
                          }}
                        />
                        <span>{isEs ? "vistas" : "views"}</span>
                      </>
                    ) : null}
                  </span>
                </span>

                {isLoading ? (
                  <span className="sr-only">
                    {isEs ? "Cargando visitas" : "Loading visitor count"}
                  </span>
                ) : null}
              </div>
            ) : hasLiveData && rankData.status === "global" ? (
              <span
                key="global"
                className="site-footer-telemetry-line inline-flex flex-wrap items-center justify-center gap-x-2 gap-y-1 font-hero-sans text-[13px] leading-[1.45] text-[#f5f5f5b8]"
              >
                {isEs ? (
                  <span>
                    <span className="font-mono tabular-nums text-[#f5f5f5]">
                      {rankData.totalVisitors}
                    </span>{" "}
                    visitantes únicos de{" "}
                    <span className="font-mono tabular-nums text-[#f5f5f5]">
                      {rankData.totalCountries}
                    </span>{" "}
                    países
                    {typeof rankData.totalViews === "number" ? (
                      <>
                        {", "}
                        <span className="font-mono tabular-nums text-[#f5f5f5]">
                          {rankData.totalViews.toLocaleString("es-CR")}
                        </span>{" "}
                        vistas
                      </>
                    ) : null}
                  </span>
                ) : (
                  <span>
                    <span className="font-mono tabular-nums text-[#f5f5f5]">
                      {rankData.totalVisitors}
                    </span>{" "}
                    unique visitors from{" "}
                    <span className="font-mono tabular-nums text-[#f5f5f5]">
                      {rankData.totalCountries}
                    </span>{" "}
                    countries
                    {typeof rankData.totalViews === "number" ? (
                      <>
                        {", "}
                        <span className="font-mono tabular-nums text-[#f5f5f5]">
                          {rankData.totalViews.toLocaleString("en-US")}
                        </span>{" "}
                        views
                      </>
                    ) : null}
                  </span>
                )}
              </span>
            ) : (
              <span
                key="fallback"
                className="site-footer-telemetry-line font-hero-sans text-[13px] leading-[1.45] text-[#f5f5f594]"
              >
                {isEs
                  ? "Hecho en Limón, Costa Rica"
                  : "Made in Limón, Costa Rica"}
              </span>
            )}
          </div>

          {/* Layer 3: Secondary Route Navigation, Locale Switch & Source */}
          <div className="mt-8 border-t border-white/[0.08] pt-5">
            <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
              <nav
                aria-label={isEs ? "Navegación del pie" : "Footer navigation"}
                className="flex flex-wrap items-center gap-x-4 gap-y-2.5"
              >
                {navRoutes.map((route) => (
                  <FooterNavItem
                    key={route.id}
                    href={route.href}
                    label={route.label}
                    active={activeRoute === route.id}
                  />
                ))}
              </nav>

              <div className="flex items-center gap-4 font-mono text-[11px] uppercase tracking-[0.1em] text-[#f5f5f594]">
                <button
                  type="button"
                  onClick={handleSwitchLang}
                  data-cuelume-press="tick"
                  aria-label={isEs ? "Cambiar a inglés" : "Switch to Spanish"}
                  className="site-footer-utility"
                >
                  <span>{isEs ? "EN" : "ES"}</span>
                </button>

                <button
                  type="button"
                  onClick={handleBackToTop}
                  data-cuelume-press="page"
                  className="site-footer-utility"
                >
                  <span>{isEs ? "Arriba" : "Top"}</span>
                  <svg
                    viewBox="0 0 16 16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                    className="site-footer-top-arrow h-3 w-3"
                  >
                    <path d="M8 12V4M4.5 7.5L8 4l3.5 3.5" />
                  </svg>
                </button>
              </div>
            </div>

            <div className="mt-5 font-mono text-[11px] text-[#f5f5f58f]">
              <span>© {year} Kirian Luna</span>
            </div>
          </div>
        </div>
      </DitherField>
    </footer>
  );
}
