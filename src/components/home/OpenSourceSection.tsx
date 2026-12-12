import * as React from "react";
import { useLineReveal, useRiseIn } from "@/lib/reveal";

interface OpenSourceSectionProps {
  lang: "en" | "es";
}

interface OpenSourceRepo {
  owner: string;
  repo: string;
  npmPackage?: string;
  href: string;
  stars: number;
  downloads?: number;
  avatarUrl?: string;
}

const OPEN_SOURCE_REPOS: OpenSourceRepo[] = [
  {
    owner: "kirianL",
    repo: "dithervatar",
    npmPackage: "dithervatar",
    href: "https://github.com/kirianL/dithervatar",
    stars: 0,
    downloads: 0,
    avatarUrl: "/icons/dithervatar.svg",
  },
];

const INITIAL_VISIBLE = 4;

const STATS_CACHE_KEY = "opensource-stats-v1";

function readCachedRepos(): OpenSourceRepo[] | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(STATS_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) && parsed.length > 0
      ? (parsed as OpenSourceRepo[])
      : null;
  } catch {
    return null;
  }
}

function formatCount(count: number): string {
  if (count >= 1000) {
    const k = count / 1000;
    return `${k >= 10 ? Math.round(k) : k.toFixed(1).replace(/\.0$/, "")}K`;
  }
  return String(count);
}

// Server and first client render both use OPEN_SOURCE_REPOS; after hydration
// the session cache seeds the snapshot. Fetch results publish through the same
// store so remounts in the same session keep the freshest stats.
let reposSnapshot: OpenSourceRepo[] = OPEN_SOURCE_REPOS;
let cacheRead = false;
const reposListeners = new Set<() => void>();

function subscribeRepos(listener: () => void): () => void {
  reposListeners.add(listener);
  return () => reposListeners.delete(listener);
}

function getReposSnapshot(): OpenSourceRepo[] {
  if (!cacheRead) {
    cacheRead = true;
    const cached = readCachedRepos();
    if (cached) reposSnapshot = cached;
  }
  return reposSnapshot;
}

function getServerReposSnapshot(): OpenSourceRepo[] {
  return OPEN_SOURCE_REPOS;
}

function publishRepos(next: OpenSourceRepo[]): void {
  reposSnapshot = next;
  reposListeners.forEach((listener) => listener());
}

export default function OpenSourceSection({ lang }: OpenSourceSectionProps) {
  const isEs = lang === "es";
  const [showAll, setShowAll] = React.useState(false);
  // RC: first render must match the server fallback exactly; the store reads
  // the sessionStorage cache only after hydration (server snapshot above).
  const repos = React.useSyncExternalStore(
    subscribeRepos,
    getReposSnapshot,
    getServerReposSnapshot,
  );
  const sectionRef = React.useRef<HTMLElement | null>(null);
  const [nearViewport, setNearViewport] = React.useState(false);

  // The GitHub/npm stats are far below the fold: only fetch them once the
  // section approaches the viewport instead of competing with LCP bandwidth.
  React.useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setNearViewport(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setNearViewport(true);
          observer.disconnect();
        }
      },
      { rootMargin: "600px 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  React.useEffect(() => {
    if (!nearViewport) return;
    let cancelled = false;

    Promise.all(
      OPEN_SOURCE_REPOS.map(async (item) => {
        let stars = item.stars;
        let downloads = item.downloads;

        try {
          const ghRes = await fetch(
            `https://api.github.com/repos/${item.owner}/${item.repo}`,
          );
          if (ghRes.ok) {
            const ghData = await ghRes.json();
            if (typeof ghData?.stargazers_count === "number") {
              stars = ghData.stargazers_count;
            }
          }
        } catch {
          // Keep fallback stars if GitHub API is unreachable
        }

        if (item.npmPackage) {
          try {
            const npmRes = await fetch(
              `https://api.npmjs.org/downloads/point/last-year/${encodeURIComponent(item.npmPackage)}`,
            );
            if (npmRes.ok) {
              const npmData = await npmRes.json();
              if (typeof npmData?.downloads === "number") {
                downloads = npmData.downloads;
              }
            }
          } catch {
            // Keep fallback downloads if npm API is unreachable
          }
        }

        return { ...item, stars, downloads };
      }),
    ).then((updated) => {
      if (cancelled) return;
      publishRepos(updated);
      try {
        window.sessionStorage.setItem(STATS_CACHE_KEY, JSON.stringify(updated));
      } catch {
        /* private mode — stats still render for this visit */
      }
    });

    return () => {
      cancelled = true;
    };
  }, [nearViewport]);

  const heading = isEs
    ? "Open source que hice con un poco de café"
    : "Open source I made with a bit of coffee";

  const headingRef = useLineReveal<HTMLHeadingElement>({
    mask: true,
    start: "view",
    duration: 760,
  });

  const listRef = useRiseIn<HTMLUListElement>({
    start: "view",
    selector: "li",
    delay: 50,
    stagger: 55,
    distance: 12,
    duration: 640,
  });

  const visibleRepos = showAll ? repos : repos.slice(0, INITIAL_VISIBLE);
  const remaining = repos.length - INITIAL_VISIBLE;

  return (
    <section
      ref={sectionRef}
      id="open-source"
      aria-label={isEs ? "Proyectos Open Source" : "Open Source Projects"}
      className="work-history work-col-header mx-auto px-6 sm:px-0 pb-24 sm:pb-32"
    >
      <div className="work-history-panel">
        <h2 ref={headingRef} className="work-history-heading">
          {heading}
        </h2>

        <ul ref={listRef} className="mt-6 divide-y divide-white/[0.08] border-b border-white/[0.08]">
          {visibleRepos.map((item) => (
            <li key={`${item.owner}/${item.repo}`}>
              <a
                href={item.href}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-center justify-between gap-4 py-3.5 transition-colors duration-200 hover:bg-white/[0.02] -mx-2 px-2 rounded-[6px] active:scale-[0.99] transition-[background-color,transform] duration-150"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {item.avatarUrl ? (
                    <img
                      src={item.avatarUrl}
                      alt=""
                      aria-hidden="true"
                      width={18}
                      height={18}
                      loading="lazy"
                      className="h-[18px] w-[18px] shrink-0 rounded-[4px] object-cover ring-1 ring-white/[0.12]"
                    />
                  ) : (
                    <span
                      aria-hidden="true"
                      className="inline-flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[4px] bg-white/[0.08] font-hero-mono text-[10px] text-[#f5f5f5]"
                    >
                      {item.repo.charAt(0).toUpperCase()}
                    </span>
                  )}

                  <span className="truncate font-hero-mono text-[12px] sm:text-[13px] tracking-[0.04em] uppercase">
                    <span className="text-[#f5f5f570] transition-colors group-hover:text-[#f5f5f599]">
                      {item.owner} |{" "}
                    </span>
                    <span className="font-semibold text-[#f5f5f5] transition-colors group-hover:text-white">
                      {item.repo}
                    </span>
                  </span>
                </div>

                <span className="inline-flex shrink-0 items-center gap-3.5 font-hero-mono text-[12px] sm:text-[13px] tabular-nums text-[#f5f5f5cc] transition-colors group-hover:text-white">
                  {typeof item.downloads === "number" && (
                    <span
                      className="inline-flex items-center gap-1 text-[#f5f5f580] transition-colors group-hover:text-[#f5f5f5cc]"
                      title={isEs ? "Descargas en npm (último año)" : "npm downloads (last year)"}
                    >
                      <svg
                        className="h-3.5 w-3.5"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M12 4v12m0 0l-4-4m4 4l4-4M4 20h16" />
                      </svg>
                      <span>{formatCount(item.downloads)} npm</span>
                    </span>
                  )}

                  <span
                    className="inline-flex items-center gap-1.5"
                    title={isEs ? "Estrellas en GitHub" : "GitHub stars"}
                  >
                    <svg
                      className="h-3.5 w-3.5 text-[#f5f5f5]"
                      viewBox="0 0 24 24"
                      fill="currentColor"
                      aria-hidden="true"
                    >
                      <path d="M12 2.5l2.93 5.94 6.56.95-4.74 4.62 1.12 6.53L12 17.45l-5.87 3.09 1.12-6.53-4.74-4.62 6.56-.95L12 2.5z" />
                    </svg>
                    <span>{formatCount(item.stars)}</span>
                  </span>
                </span>
              </a>
            </li>
          ))}
        </ul>

        {remaining > 0 && (
          <button
            type="button"
            onClick={() => setShowAll((prev) => !prev)}
            className="mt-4 inline-flex items-center font-hero-mono text-[12px] tracking-[0.05em] uppercase text-[#f5f5f580] transition-colors hover:text-[#f5f5f5] cursor-pointer active:scale-[0.99] transition-[background-color,transform] duration-150"
          >
            {showAll
              ? isEs
                ? "Mostrar menos"
                : "Show less"
              : isEs
                ? `Ver ${remaining} más`
                : `Show ${remaining} more`}
          </button>
        )}
      </div>
    </section>
  );
}
