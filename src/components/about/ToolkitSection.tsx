import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  siAstro,
  siClaude,
  siCursor,
  siDocker,
  siFigma,
  siFramer,
  siGithub,
  siGooglegemini,
  siHtml5,
  siJira,
  siLinear,
  siNextdotjs,
  siNodedotjs,
  siNotion,
  siObsidian,
  siOpencode,
  siPostgresql,
  siPosthog,
  siPrisma,
  siRaycast,
  siReact,
  siStripe,
  siSupabase,
  siTailwindcss,
  siTypescript,
  siVercel,
  siVite,
  siWebgl,
} from "simple-icons";
import { playSound } from "@/lib/sound";
import "@/styles/toolkit.css";

type ToolkitCategory = "all" | "frontend" | "backend" | "design" | "ai";

interface ToolkitItem {
  id: string;
  label: string;
  category: Exclude<ToolkitCategory, "all">;
  path: string;
  color: string;
  noteEn: string;
  noteEs: string;
}

const TOOLKIT_ITEMS: ToolkitItem[] = [
  // Frontend
  {
    id: "ts",
    label: "TypeScript",
    category: "frontend",
    path: siTypescript.path,
    color: `#${siTypescript.hex}`,
    noteEn: "My default for keeping large apps predictable.",
    noteEs: "Mi base para que proyectos grandes no se rompan.",
  },
  {
    id: "react",
    label: "React 19",
    category: "frontend",
    path: siReact.path,
    color: `#${siReact.hex}`,
    noteEn: "Where I build interactive UIs and product flows.",
    noteEs: "Donde armo interfaces interactivas y flujos de producto.",
  },
  {
    id: "next",
    label: "Next.js",
    category: "frontend",
    path: siNextdotjs.path,
    color: "#f5f5f5",
    noteEn: "Full-stack web apps, SSR, and production routing.",
    noteEs: "Apps web full-stack, SSR y rutas en producción.",
  },
  {
    id: "vite",
    label: "Vite",
    category: "frontend",
    path: siVite.path,
    color: `#${siVite.hex}`,
    noteEn: "Instant dev server and clean builds, like this portfolio.",
    noteEs: "Dev server instantáneo y builds limpios, como este portafolio.",
  },
  {
    id: "tailwind",
    label: "Tailwind CSS",
    category: "frontend",
    path: siTailwindcss.path,
    color: `#${siTailwindcss.hex}`,
    noteEn: "Fast UI iteration without fighting CSS files.",
    noteEs: "Iteración rápida de UI sin pelear con hojas de estilo.",
  },
  {
    id: "astro",
    label: "Astro",
    category: "frontend",
    path: siAstro.path,
    color: "#ff5d01",
    noteEn: "Content-first sites where speed matters most.",
    noteEs: "Sitios de contenido donde la velocidad manda.",
  },
  {
    id: "motion",
    label: "Motion",
    category: "frontend",
    path: siFramer.path,
    color: "#f5f5f5",
    noteEn: "Springs, layout transitions, and micro-interactions.",
    noteEs: "Resortes, transiciones de layout y microinteracciones.",
  },
  {
    id: "htmlcss",
    label: "HTML / CSS",
    category: "frontend",
    path: siHtml5.path,
    color: `#${siHtml5.hex}`,
    noteEn: "Semantic markup, custom grids, and CSS details.",
    noteEs: "HTML semántico, grids propios y detalles finos en CSS.",
  },

  // Backend
  {
    id: "node",
    label: "Node.js",
    category: "backend",
    path: siNodedotjs.path,
    color: `#${siNodedotjs.hex}`,
    noteEn: "APIs, automation scripts, and backend services.",
    noteEs: "APIs, scripts de automatización y servicios backend.",
  },
  {
    id: "postgres",
    label: "PostgreSQL",
    category: "backend",
    path: siPostgresql.path,
    color: "#60a5fa",
    noteEn: "Relational data modeling, queries, and migrations.",
    noteEs: "Modelado relacional, consultas y migraciones.",
  },
  {
    id: "supabase",
    label: "Supabase",
    category: "backend",
    path: siSupabase.path,
    color: `#${siSupabase.hex}`,
    noteEn: "Auth, Postgres, RLS policies, and edge functions.",
    noteEs: "Auth, Postgres, políticas RLS y edge functions.",
  },
  {
    id: "prisma",
    label: "Prisma ORM",
    category: "backend",
    path: siPrisma.path,
    color: "#f5f5f5",
    noteEn: "Type-safe database access in Node and Next.js.",
    noteEs: "Acceso tipado a base de datos en Node y Next.js.",
  },
  {
    id: "stripe",
    label: "Stripe",
    category: "backend",
    path: siStripe.path,
    color: `#${siStripe.hex}`,
    noteEn: "Checkouts, subscriptions, and payment webhooks.",
    noteEs: "Checkouts, suscripciones y webhooks de pago.",
  },
  {
    id: "docker",
    label: "Docker",
    category: "backend",
    path: siDocker.path,
    color: `#${siDocker.hex}`,
    noteEn: "Consistent local environments and deployments.",
    noteEs: "Entornos locales consistentes y despliegues.",
  },

  // Design
  {
    id: "figma",
    label: "Figma",
    category: "design",
    path: siFigma.path,
    color: `#${siFigma.hex}`,
    noteEn: "Wireframes, design systems, and UI handoff.",
    noteEs: "Wireframes, sistemas de diseño y prototipos.",
  },
  {
    id: "photoshop",
    label: "Photoshop",
    category: "design",
    path: "M3 3h18v18H3V3zm4.8 4.4v9.2h1.8v-3.5h1.3c1.9 0 3.2-1 3.2-2.8 0-1.9-1.2-2.9-3.1-2.9H7.8zm1.8 1.5h1.2c1 0 1.6.5 1.6 1.4 0 .9-.6 1.4-1.6 1.4H9.6V8.9zm7.2 1.6c-1.3 0-2.2.7-2.2 1.8 0 .9.6 1.4 1.7 1.8.8.3 1.1.5 1.1.9 0 .4-.4.7-1 .7-.7 0-1.3-.3-1.8-.6l-.4 1.3c.5.3 1.3.6 2.2.6 1.5 0 2.5-.8 2.5-1.9 0-.9-.5-1.4-1.7-1.8-.8-.3-1.1-.5-1.1-.9 0-.4.3-.6.8-.6.6 0 1.1.2 1.5.4l.4-1.2c-.5-.3-1.2-.5-2-.5z",
    color: "#31a8ff",
    noteEn: "Photo retouching, mockups, and web assets.",
    noteEs: "Retoque de fotos, mockups y assets para web.",
  },
  {
    id: "illustrator",
    label: "Illustrator",
    category: "design",
    path: "M3 3h18v18H3V3zm6.9 4.4-2.8 9.2h1.9l.6-2.2h2.7l.6 2.2h2l-2.9-9.2H9.9zm.9 2.1.9 3.4H10l.8-3.4zm5.4-.1c-.6 0-1 .4-1 1s.4 1 1 1 1-.4 1-1-.4-1-1-1zm-.9 2.9v4.3h1.8v-4.3h-1.8z",
    color: "#ff9a00",
    noteEn: "Custom vectors, icons, and brand marks.",
    noteEs: "Vectores propios, íconos y marcas.",
  },
  {
    id: "powerbi",
    label: "Power BI",
    category: "design",
    path: "M13 3h4a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1h-4V3zm-4.5 5h3.5v13H8.5a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1zM4 13h3v8H5a1 1 0 0 1-1-1v-7z",
    color: "#f2c811",
    noteEn: "Dashboards and turning raw data into clear visuals.",
    noteEs: "Dashboards y datos crudos convertidos en visuales claros.",
  },
  {
    id: "webgl",
    label: "WebGL",
    category: "design",
    path: siWebgl.path,
    color: "#f87171",
    noteEn: "Shaders, dither fields, and holographic effects.",
    noteEs: "Shaders, campos dither y efectos holográficos.",
  },

  // AI & Tools
  {
    id: "claude",
    label: "Claude",
    category: "ai",
    path: siClaude.path,
    color: `#${siClaude.hex}`,
    noteEn: "Architecture reviews, refactoring, and pair coding.",
    noteEs: "Revisiones de arquitectura, refactors y pair coding.",
  },
  {
    id: "gemini",
    label: "Gemini",
    category: "ai",
    path: siGooglegemini.path,
    color: "#7cc0ff",
    noteEn: "Fast multimodal workflows and UI iteration.",
    noteEs: "Flujos multimodales rápidos e iteración de UI.",
  },
  {
    id: "opencode",
    label: "OpenCode",
    category: "ai",
    path: siOpencode.path,
    color: "#f5f5f5",
    noteEn: "My daily terminal agent for shipping features.",
    noteEs: "Mi agente diario en terminal para sacar features.",
  },
  {
    id: "t3",
    label: "T3 Code",
    category: "ai",
    path: "M4 5h16v3.2h-6.4V19h-3.2V8.2H4V5z",
    color: "#f5f5f5",
    noteEn: "Multi-agent workspace where I orchestrate builds.",
    noteEs: "Workspace multi-agente donde orquesto mis proyectos.",
  },
  {
    id: "cursor",
    label: "Cursor",
    category: "ai",
    path: siCursor.path,
    color: "#f5f5f5",
    noteEn: "Editing codebases with context-aware assistance.",
    noteEs: "Edición de código con contexto del proyecto.",
  },
  {
    id: "obsidian",
    label: "Obsidian",
    category: "ai",
    path: siObsidian.path,
    color: `#${siObsidian.hex}`,
    noteEn: "Project memory, technical notes, and second brain.",
    noteEs: "Memoria de proyectos, notas técnicas y segundo cerebro.",
  },
  {
    id: "jira",
    label: "Jira",
    category: "ai",
    path: siJira.path,
    color: `#${siJira.hex}`,
    noteEn: "Sprint planning and team delivery tracking.",
    noteEs: "Planificación de sprints y seguimiento en equipo.",
  },
  {
    id: "office365",
    label: "Office 365",
    category: "ai",
    path: "M3 3h8.5v8.5H3V3zm9.5 0H21v8.5h-8.5V3zM3 12.5h8.5V21H3v-8.5zm9.5 0H21V21h-8.5v-8.5z",
    color: "#eb3c00",
    noteEn: "Docs, spreadsheets, and client communication.",
    noteEs: "Documentos, hojas de cálculo y comunicación con clientes.",
  },
  {
    id: "notion",
    label: "Notion",
    category: "ai",
    path: siNotion.path,
    color: "#f5f5f5",
    noteEn: "Product specs, roadmaps, and client wikis.",
    noteEs: "Specs de producto, roadmaps y wikis para clientes.",
  },
  {
    id: "linear",
    label: "Linear",
    category: "ai",
    path: siLinear.path,
    color: `#${siLinear.hex}`,
    noteEn: "Clean issue tracking when moving fast.",
    noteEs: "Seguimiento limpio de issues cuando toca ir rápido.",
  },
  {
    id: "raycast",
    label: "Raycast",
    category: "ai",
    path: siRaycast.path,
    color: `#${siRaycast.hex}`,
    noteEn: "Quick scripts, clipboard history, and shortcuts.",
    noteEs: "Scripts rápidos, historial de portapapeles y atajos.",
  },
  {
    id: "github",
    label: "GitHub",
    category: "ai",
    path: siGithub.path,
    color: "#f5f5f5",
    noteEn: "Version control, PRs, and CI/CD workflows.",
    noteEs: "Control de versiones, PRs y flujos de CI/CD.",
  },
  {
    id: "vercel",
    label: "Vercel",
    category: "ai",
    path: siVercel.path,
    color: "#f5f5f5",
    noteEn: "Zero-friction deploys and serverless functions.",
    noteEs: "Despliegues sin fricción y funciones serverless.",
  },
  {
    id: "posthog",
    label: "PostHog",
    category: "ai",
    path: siPosthog.path,
    color: "#fbbf24",
    noteEn: "Product analytics, like the visitor counter below.",
    noteEs: "Analítica de producto, como el contador de visitas abajo.",
  },
];

export default function ToolkitSection({ lang }: { lang: "en" | "es" }) {
  const isEs = lang === "es";
  const reducedMotion = useReducedMotion() ?? false;
  const [activeTab, setActiveTab] = useState<ToolkitCategory>("all");
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [tooltipAlign, setTooltipAlign] = useState<"left" | "center" | "right">("center");
  const [tooltipSide, setTooltipSide] = useState<"top" | "bottom">("bottom");
  const panelRef = useRef<HTMLDivElement | null>(null);
  const gridRef = useRef<HTMLDivElement | null>(null);
  const leaveTimerRef = useRef<number | null>(null);
  const [allGridHeight, setAllGridHeight] = useState<number>(0);

  useEffect(() => {
    return () => {
      if (leaveTimerRef.current) window.clearTimeout(leaveTimerRef.current);
    };
  }, []);

  const updateTooltipAlign = (el: HTMLElement) => {
    const panel = panelRef.current;
    if (!panel) {
      setTooltipAlign("center");
      setTooltipSide("bottom");
      return;
    }
    const panelRect = panel.getBoundingClientRect();
    const itemRect = el.getBoundingClientRect();
    const itemCenter = itemRect.left + itemRect.width / 2;
    const distLeft = itemCenter - panelRect.left;
    const distRight = panelRect.right - itemCenter;
    const distBottom = panelRect.bottom - itemRect.bottom;
    setTooltipSide(distBottom < 72 ? "top" : "bottom");
    if (distLeft < 130) {
      setTooltipAlign("left");
    } else if (distRight < 130) {
      setTooltipAlign("right");
    } else {
      setTooltipAlign("center");
    }
  };

  useLayoutEffect(() => {
    const node = gridRef.current;
    if (!node || activeTab !== "all") return;
    const measure = () => {
      const h = Math.ceil(node.scrollHeight);
      if (h > 0) setAllGridHeight(h);
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(node);
    return () => ro.disconnect();
  }, [activeTab]);

  const tabs: Array<{ id: ToolkitCategory; label: string }> = [
    { id: "all", label: isEs ? "todo" : "all" },
    { id: "frontend", label: "frontend" },
    { id: "backend", label: "backend" },
    { id: "design", label: isEs ? "diseño" : "design" },
    { id: "ai", label: isEs ? "ia y tools" : "ai & tools" },
  ];

  const visibleItems =
    activeTab === "all"
      ? TOOLKIT_ITEMS
      : TOOLKIT_ITEMS.filter((item) => item.category === activeTab);

  const handleSelect = (id: ToolkitCategory) => {
    if (id === activeTab) return;
    playSound("tick");
    setActiveTab(id);
  };

  return (
    <section aria-labelledby="about-toolkit-heading" className="w-full">
      <h2
        id="about-toolkit-heading"
        className="font-hero-sans text-[13.5px] font-medium text-[#f5f5f59e] mb-3.5 tracking-[-0.01em]"
      >
        {isEs ? "qué hay en mi toolkit" : "what's in my toolkit"}
      </h2>

      <div className="w-full">
        <div
          role="tablist"
          aria-label={isEs ? "Categorías de herramientas" : "Toolkit categories"}
          className="toolkit-tabs"
        >
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => handleSelect(tab.id)}
                className="toolkit-tab"
              >
                {isActive && (
                  <motion.span
                    layoutId="toolkit-active-tab"
                    aria-hidden="true"
                    className="toolkit-tab-active-bg"
                    transition={
                      reducedMotion
                        ? { duration: 0 }
                        : { type: "spring", stiffness: 460, damping: 36 }
                    }
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div ref={panelRef} role="tabpanel" className="toolkit-panel">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={activeTab}
              ref={gridRef}
              initial={reducedMotion ? false : { opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
              transition={
                reducedMotion
                  ? { duration: 0 }
                  : { duration: 0.14, ease: [0.23, 1, 0.32, 1] }
              }
              className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 content-start gap-x-4 gap-y-3.5"
              style={allGridHeight > 0 ? { minHeight: `${allGridHeight}px` } : undefined}
            >
              {visibleItems.map((item) => (
                <div
                  key={item.id}
                  tabIndex={0}
                  data-dimmed={hoveredId !== null && hoveredId !== item.id ? "true" : undefined}
                  onMouseEnter={(e) => {
                    if (leaveTimerRef.current) {
                      window.clearTimeout(leaveTimerRef.current);
                      leaveTimerRef.current = null;
                    }
                    updateTooltipAlign(e.currentTarget);
                    setHoveredId(item.id);
                    playSound("whisper");
                  }}
                  onMouseLeave={() => {
                    if (leaveTimerRef.current) window.clearTimeout(leaveTimerRef.current);
                    leaveTimerRef.current = window.setTimeout(() => {
                      setHoveredId((prev) => (prev === item.id ? null : prev));
                    }, 65);
                  }}
                  onFocus={(e) => {
                    updateTooltipAlign(e.currentTarget);
                    setHoveredId(item.id);
                  }}
                  onBlur={() => setHoveredId((prev) => (prev === item.id ? null : prev))}
                  className="toolkit-item"
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="currentColor"
                    aria-hidden="true"
                    className="h-[15px] w-[15px] shrink-0"
                    style={{ color: item.color }}
                  >
                    <path d={item.path} />
                  </svg>
                  <span>{item.label}</span>

                  <AnimatePresence>
                    {hoveredId === item.id && (
                      <motion.div
                        role="tooltip"
                        initial={reducedMotion ? false : { opacity: 0, y: tooltipSide === "top" ? 3 : -3 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: tooltipSide === "top" ? 2 : -2 }}
                        transition={
                          reducedMotion
                            ? { duration: 0 }
                            : { duration: 0.14, ease: [0.23, 1, 0.32, 1] }
                        }
                        className={`pointer-events-none absolute z-40 w-max max-w-[210px] whitespace-normal text-center text-balance rounded-[8px] border border-white/[0.15] bg-[#1a1a1a] px-2.5 py-1.5 font-hero-sans text-[11.5px] font-normal leading-[1.35] text-[#f5f5f5eb] shadow-[0_12px_32px_rgba(0,0,0,0.75)] ${
                          tooltipSide === "top" ? "bottom-full mb-2.5" : "top-full mt-2.5"
                        } ${
                          tooltipAlign === "left"
                            ? "left-0"
                            : tooltipAlign === "right"
                              ? "right-0"
                              : "left-1/2 -translate-x-1/2"
                        }`}
                      >
                        {isEs ? item.noteEs : item.noteEn}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              ))}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
