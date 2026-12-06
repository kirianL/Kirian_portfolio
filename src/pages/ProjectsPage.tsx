import * as React from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import GridRevealImage from "@/components/ui/GridRevealImage";
import MetaBadges from "@/components/work/MetaBadges";
import { WORK_ITEMS, type SelectedWorkItem } from "@/components/home/SelectedWorkCarousel";
import { dictionaries } from "@/data/data";
import { workImageColor } from "@/data/workColors";
import { getWorkSections } from "@/data/workSections";
import { useDocumentMeta } from "@/hooks/useDocumentMeta";
import { useTrajectoryPrefetch } from "@/lib/prefetch";
import { useLineReveal, useRiseIn } from "@/lib/reveal";
import { rememberScrollNow } from "@/lib/scrollMemory";
import { projectItemListSchema } from "@/lib/seo";
import { playSound } from "@/lib/sound";
import {
  isPendingSharedCard,
  markSharedElement,
  navigateWithTransition,
} from "@/lib/viewTransition";
import { coverSrcSet, warmImage } from "@/lib/warmImage";
import { workOpenedFromProjects } from "@/lib/workNav";

interface ProjectsPageProps {
  lang: "en" | "es";
}

type ArchiveFilter = "All" | "Personal" | "SorinLabs";

const TITLE_SEPARATOR = /\s\u2014\s/;

interface ProjectWorkCardProps {
  item: SelectedWorkItem;
  isEs: boolean;
  index: number;
  onOpen: (event: React.MouseEvent, to: string) => void;
}

function ProjectWorkCard({ item, isEs, index, onOpen }: ProjectWorkCardProps) {
  const to = isEs ? `/es/work/${item.id}` : `/work/${item.id}`;
  const isFlightTarget = isPendingSharedCard(to);
  const coverSrc = isEs ? item.imageEs : item.imageEn;
  const fullTitle = isEs ? item.titleEs : item.title;
  const role = isEs ? item.roleEs : item.role;
  const [name, summary] = fullTitle.split(TITLE_SEPARATOR);
  // Same entrance as the Home carousel: each card rises when it enters the
  // viewport; a card in flight keeps its primed canvas instead of rising.
  const riseRef = useRiseIn<HTMLElement>({
    start: "view",
    delay: 40 + index * 60,
    distance: 16,
    duration: 700,
    disabled: isFlightTarget,
  });

  const {
    ref: cardRef,
    onFocus: onCardFocus,
    onTouchStart: onCardTouchStart,
  } = useTrajectoryPrefetch<HTMLAnchorElement>(
    () => {
      warmImage(coverSrc, "high");
      const firstSection = getWorkSections(item.id)[1];
      if (firstSection) {
        warmImage(
          isEs ? firstSection.imageEs : firstSection.imageEn,
          "low",
        );
      }
    },
    { enabled: true },
  );

  const mergedRef = React.useCallback(
    (node: HTMLAnchorElement | null) => {
      cardRef(node);
      riseRef.current = node;
    },
    [cardRef, riseRef],
  );

  return (
    <a
      ref={mergedRef as React.Ref<HTMLAnchorElement>}
      data-work-card=""
      href={to}
      onClick={(e) => onOpen(e, to)}
      onPointerEnter={() => warmImage(coverSrc)}
      onFocus={onCardFocus}
      onTouchStart={onCardTouchStart}
      draggable={false}
      data-cuelume-press="page"
      className="group block select-none rounded-[18px] active:scale-[0.99] transition-transform duration-150 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#d1c5ad]"
    >
      <div className="rounded-[18px] p-2 sm:p-2.5 bg-white/[0.035] border border-white/[0.07] transition-[border-color,background-color] duration-200 group-hover:border-white/[0.15] group-hover:bg-white/[0.05]">
        <div className="relative aspect-[16/10] w-full overflow-hidden rounded-[10px] bg-[#141414] ring-1 ring-white/[0.06] work-thumb">
          <GridRevealImage
            src={coverSrc}
            srcSet={coverSrcSet(coverSrc)}
            sizes="(max-width: 640px) 92vw, (max-width: 1280px) 46vw, 560px"
            alt={fullTitle}
            aspect={16 / 10}
            className="work-thumb-reveal work-shared-image"
            prime={isFlightTarget}
            fetchPriority={index < 2 ? "high" : "auto"}
            dominantColor={workImageColor(coverSrc)}
          />
          <span
            className="work-view-icon pointer-events-none absolute bottom-2.5 right-2.5 inline-flex items-center gap-1.5 text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)] translate-y-1 opacity-0 transition-[opacity,transform] duration-200 ease-out group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100"
            aria-hidden="true"
          >
            <span className="font-hero-sans text-[12px] font-medium tracking-[-0.01em]">
              {isEs ? "Ver caso" : "View case"}
            </span>
            <svg
              className="h-3.5 w-3.5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M7 17L17 7M7 7h10v10" />
            </svg>
          </span>
        </div>
      </div>

      <div className="mt-3 px-0.5 flex flex-col gap-1">
        <h3 className="font-hero-sans text-[14.5px] font-medium text-[#f5f5f5] tracking-[-0.01em] leading-snug transition-colors duration-200 group-hover:text-[#eadfca]">
          {name}
        </h3>
        {summary && (
          <p className="font-hero-sans text-[13px] leading-[1.55] text-[#f5f5f58c] text-pretty">
            {summary}
          </p>
        )}
        <MetaBadges
          role={role}
          year={item.year}
          size="sm"
          className="mt-1.5"
        />
      </div>
    </a>
  );
}

export default function ProjectsPage({ lang }: ProjectsPageProps) {
  const isEs = lang === "es";
  const navigate = useNavigate();
  const location = useLocation();
  const data = dictionaries[isEs ? "ES" : "EN"];

  const [filter, setFilter] = useState<ArchiveFilter>("All");
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const skipReveal = useMemo(() => false, []);

  const titleRef = useLineReveal<HTMLHeadingElement>({
    unit: "words",
    mask: true,
    start: "now",
    delay: 40,
    stagger: 55,
    duration: 760,
    disabled: skipReveal,
    bypassSessionGate: true,
  });
  const subtitleRef = useRiseIn<HTMLParagraphElement>({
    start: "now",
    delay: 200,
    distance: 8,
    disabled: skipReveal,
    bypassSessionGate: true,
  });

  useDocumentMeta({
    title: isEs ? "Proyectos | Kirian Luna" : "Projects | Kirian Luna",
    description: isEs
      ? "Proyectos seleccionados de Kirian Luna: trabajo seleccionado, plataformas full-stack, productos SaaS y sitios web."
      : "Selected projects by Kirian Luna: featured case studies, full-stack platforms, SaaS products, and websites.",
    lang,
    pageType: "CollectionPage",
    schema: projectItemListSchema,
  });

  useEffect(() => {
    // See SelectedWorkCarousel: mount warm stays on the responsive variants.
    WORK_ITEMS.slice(0, 2).forEach((item) => {
      const src = isEs ? item.imageEs : item.imageEn;
      warmImage(
        src,
        "auto",
        coverSrcSet(src),
        "(max-width: 640px) 92vw, (max-width: 1280px) 46vw, 560px",
      );
    });
  }, [isEs]);

  const handleOpenWork = (e: React.MouseEvent, to: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    e.preventDefault();
    rememberScrollNow();
    const anchor = e.currentTarget as HTMLElement;
    markSharedElement(anchor.querySelector(".work-shared-image"));
    navigateWithTransition(() =>
      navigate(to, { state: workOpenedFromProjects(location.pathname) }),
    );
  };

  const archiveProjects = useMemo(() => {
    const list = data.projects.list || [];
    return list.map((p) => {
      const isPersonal = p.company.toLowerCase().includes("personal");
      let github = "";
      if (p.slug === "puerto-limon") {
        github = "https://github.com/kirianL/landing-puerto-lim-n";
      } else if (p.slug === "brisas-del-rio") {
        github = "https://github.com/kirianL/landind-page-brisas-del-rio";
      } else if (p.slug === "young-legends") {
        github = "https://github.com/kirianL/landing-young-legends-web";
      } else if (p.slug === "ump-music") {
        github = "https://github.com/kirianL/ump-landing-page";
      }
      return {
        ...p,
        category: (isPersonal ? "Personal" : "SorinLabs") as Exclude<
          ArchiveFilter,
          "All"
        >,
        github,
      };
    });
  }, [data.projects.list]);

  const visibleArchive = useMemo(
    () =>
      filter === "All"
        ? archiveProjects
        : archiveProjects.filter((p) => p.category === filter),
    [archiveProjects, filter],
  );

  const filterTabs: Array<{ id: ArchiveFilter; label: string }> = [
    { id: "All", label: isEs ? "Todos" : "All" },
    { id: "Personal", label: "Personal" },
    { id: "SorinLabs", label: "Sorin Labs" },
  ];

  const selectFilter = (next: ArchiveFilter) => {
    if (next === filter) return;
    playSound("tick");
    setFilter(next);
  };

  const handleFilterKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const delta = e.key === "ArrowRight" ? 1 : -1;
    const nextIndex = (index + delta + filterTabs.length) % filterTabs.length;
    selectFilter(filterTabs[nextIndex].id);
    tabRefs.current[nextIndex]?.focus();
  };

  return (
    <main
      id="main-content"
      className="relative z-10 w-full min-h-[100svh] bg-transparent text-[#f5f5f5] overflow-x-clip"
    >
      {/* Top Hero Header anchored cleanly beneath persistent top bar */}
      <section
        className="hero-section relative w-full flex flex-col justify-start items-center"
        style={{ paddingTop: "calc((var(--hero-scale, 1) - 1) * 82px)" }}
      >
        <div className="bio-focus-scope bio-focus-scope--hero hero-responsive-scale relative z-10 w-full mx-auto px-6 sm:px-0 pb-4 sm:pb-6 flex flex-col">
          <div className="flex flex-col items-start">
            <h1 ref={titleRef} className="font-hero-serif tracking-[0.01em] select-none leading-[1.08]">
              {isEs ? "Proyectos" : "Projects"}
            </h1>
            <p ref={subtitleRef} className="mt-1.5 font-hero-sans text-[13.5px] text-[#f5f5f566]">
              {isEs
                ? "Trabajo seleccionado, productos digitales y sitios web."
                : "Selected work, digital products, and websites."}
            </p>
          </div>
        </div>
      </section>

      {/* Editorial Work + Archive Column */}
      <div
        className="work-col-header mx-auto px-6 sm:px-0 pb-24 sm:pb-32 flex flex-col gap-14"
        style={{ paddingTop: "calc(16px + (var(--hero-scale, 1) - 1) * 84px)" }}
      >
        <section id="projects-work" aria-labelledby="projects-work-heading">
          <div className="flex items-center justify-between gap-4 mb-5">
            <h2
              id="projects-work-heading"
              className="font-hero-sans text-[13.5px] font-medium text-[#f5f5f5] tracking-[-0.01em] select-none"
            >
              {isEs ? "Trabajo seleccionado" : "Selected work"}
            </h2>
            <span className="font-mono text-[11px] tabular-nums text-[#f5f5f547]">
              {String(WORK_ITEMS.length).padStart(2, "0")}
            </span>
          </div>

          <div className="flex flex-col gap-8">
            {WORK_ITEMS.map((item, index) => (
              <ProjectWorkCard
                key={item.id}
                item={item}
                isEs={isEs}
                index={index}
                onOpen={handleOpenWork}
              />
            ))}
          </div>
        </section>

        <section
          aria-labelledby="projects-archive-heading"
          className="border-t border-white/[0.07] pt-9"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
            <h2
              id="projects-archive-heading"
              className="font-hero-sans text-[13.5px] font-medium text-[#f5f5f5] tracking-[-0.01em] select-none"
            >
              {isEs ? "Más proyectos" : "More projects"}
            </h2>

            <div
              role="tablist"
              aria-label={
                isEs
                  ? "Filtrar archivo de proyectos"
                  : "Filter project archive"
              }
              className="flex items-center gap-4"
            >
              {filterTabs.map((tab, index) => {
                const active = filter === tab.id;
                return (
                  <button
                    key={tab.id}
                    id={`projects-filter-${tab.id}`}
                    ref={(el) => {
                      tabRefs.current[index] = el;
                    }}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    aria-controls="projects-archive-list"
                    tabIndex={active ? 0 : -1}
                    onClick={() => selectFilter(tab.id)}
                    onKeyDown={(e) => handleFilterKeyDown(e, index)}
                    className={`font-mono text-[11.5px] relative py-1 px-0.5 after:content-[''] after:absolute after:-inset-x-1.5 after:-inset-y-2 active:scale-[0.96] transition-[color,transform] duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d1c5ad] rounded-[3px] ${
                      active
                        ? "text-[#d1c5ad]"
                        : "text-[#f5f5f547] hover:text-[#f5f5f59e]"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div
            id="projects-archive-list"
            role="tabpanel"
            aria-labelledby={`projects-filter-${filter}`}
            className="flex flex-col divide-y divide-white/[0.06]"
          >
            {visibleArchive.map((project) => (
              <article key={project.slug} className="py-4 first:pt-2">
                <div className="flex items-baseline justify-between gap-4">
                  <div className="flex items-baseline gap-2.5 min-w-0">
                    <h3 className="font-hero-sans text-[14.5px] font-medium text-[#f5f5f5] leading-snug truncate">
                      {project.name}
                    </h3>
                    <span className="font-mono text-[11px] tabular-nums text-[#f5f5f547] shrink-0">
                      {project.year}
                    </span>
                  </div>

                  <div className="flex items-center gap-3.5 shrink-0">
                    {project.link && (
                      <a
                        href={project.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={
                          isEs
                            ? `Sitio web de ${project.name}`
                            : `Visit ${project.name} website`
                        }
                        className="inline-flex items-center gap-1 font-mono text-[11px] text-[#f5f5f57a] hover:text-[#d1c5ad] transition-colors duration-150 relative py-1 after:content-[''] after:absolute after:-inset-x-1.5 after:-inset-y-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d1c5ad] rounded-[3px]"
                      >
                        <span>{isEs ? "Sitio web" : "Website"}</span>
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className="w-[11px] h-[11px]"
                          aria-hidden="true"
                        >
                          <path d="M7 7h10v10" />
                          <path d="M7 17 17 7" />
                        </svg>
                      </a>
                    )}

                    {project.github && (
                      <a
                        href={project.github}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={
                          isEs
                            ? `Código fuente de ${project.name} en GitHub`
                            : `View ${project.name} source code on GitHub`
                        }
                        className="inline-flex items-center gap-1 font-mono text-[11px] text-[#f5f5f57a] hover:text-[#d1c5ad] transition-colors duration-150 relative py-1 after:content-[''] after:absolute after:-inset-x-1.5 after:-inset-y-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d1c5ad] rounded-[3px]"
                      >
                        <span>GitHub</span>
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className="w-[11px] h-[11px]"
                          aria-hidden="true"
                        >
                          <path d="M7 7h10v10" />
                          <path d="M7 17 17 7" />
                        </svg>
                      </a>
                    )}
                  </div>
                </div>

                <p className="mt-1.5 font-hero-sans text-[13.5px] leading-[1.6] text-[#f5f5f58f] text-pretty">
                  {project.description}
                </p>

                {project.stack.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-[#f5f5f547]">
                    {project.stack.slice(0, 4).map((tech) => (
                      <span key={tech}>{tech}</span>
                    ))}
                  </div>
                )}
              </article>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
