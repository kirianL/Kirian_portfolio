import * as React from "react";
import { useLineReveal, useRiseIn } from "@/lib/reveal";
import { useDocumentMeta } from "@/hooks/useDocumentMeta";

interface BlogPageProps {
  lang: "en" | "es";
}

export default function BlogPage({ lang }: BlogPageProps) {
  const isEs = lang === "es";

  useDocumentMeta({
    title: isEs ? "Blog | Kirian Luna" : "Blog | Kirian Luna",
    description: isEs
      ? "Artículos, tutoriales y notas técnicas sobre ingeniería de software, arquitectura web y desarrollo full-stack."
      : "Articles, tutorials and technical notes on software engineering, web architecture and full-stack development.",
    lang,
    pageType: "CollectionPage",
    noindex: true,
  });

  // Entrance animation consistent with other editorial pages
  const skipReveal = React.useMemo(() => false, []);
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
  const listRef = useRiseIn<HTMLDivElement>({
    start: "now",
    delay: 280,
    distance: 12,
    duration: 720,
    disabled: skipReveal,
    bypassSessionGate: true,
  });

  return (
    <main
      id="main-content"
      className="relative z-10 w-full bg-transparent text-[#f5f5f5] overflow-x-clip"
    >
      <section
        className="hero-section relative w-full flex flex-col justify-start items-center pb-12"
        style={{ paddingTop: "calc((var(--hero-scale, 1) - 1) * 82px)" }}
      >
        <div className="bio-focus-scope bio-focus-scope--hero hero-responsive-scale relative z-10 w-full mx-auto px-6 sm:px-0 pb-4 sm:pb-6 flex flex-col">
          <div className="flex flex-col items-start">
            <h1
              ref={titleRef}
              className="font-hero-serif tracking-[0.01em] select-none leading-[1.08]"
            >
              {isEs ? "Blog" : "Blog"}
            </h1>
            <p
              ref={subtitleRef}
              className="mt-1.5 font-hero-sans text-[13.5px] text-[#f5f5f566]"
            >
              {isEs
                ? "Próximamente artículos, tutoriales y notas técnicas."
                : "Articles, tutorials and technical notes coming soon."}
            </p>

            <div
              ref={listRef}
              className="mt-8 w-full max-w-[760px] mx-auto px-2"
            >
              <div className="text-center py-16 text-[#f5f5f540] font-hero-sans text-[14px] leading-[1.6]">
                {isEs
                  ? "No hay publicaciones todavía. Vuelve más tarde."
                  : "No posts yet. Check back later."}
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}