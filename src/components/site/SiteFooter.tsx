import type { CSSProperties } from "react";
import { dictionaries } from "@/data/data";
import DitherField from "@/components/ui/DitherField";

interface SiteFooterProps {
  lang: "en" | "es";
}

/**
 * Site footer.
 *
 * A single line of type over the dither field: the drawing grows from the
 * bottom edge of the page and clears towards the content above, so the footer
 * reads as part of the page instead of a panel pinned to it.
 */
export default function SiteFooter({ lang }: SiteFooterProps) {
  const isEs = lang === "es";
  const data = dictionaries[isEs ? "ES" : "EN"];
  const year = new Date().getFullYear();

  return (
    <footer
      className="site-footer relative bg-[#0a0a0a] text-[#f5f5f5]"
      style={
        {
          "--dh-bg": "#0a0a0a",
          "--dh-fg": "#f5f5f5",
          "--dh-accent": "#2563ff",
          "--dh-muted": "#f5f5f5a6",
        } as CSSProperties
      }
    >
      <DitherField variant="footer" className="site-footer-field">
        <div className="mx-auto flex w-full max-w-[1040px] flex-col justify-between gap-12 pt-40 text-left">
          <div className="flex flex-col justify-between gap-10 md:flex-row md:items-start">
            <div className="max-w-[34ch]">
              <p className="font-hero-serif text-[28px] leading-[1.1] tracking-[-0.02em] text-[#f5f5f5]">
                Kirian Luna
              </p>
              <p className="mt-3 font-hero-sans text-[13.5px] leading-[1.6] text-[#f5f5f5b3]">
                {isEs
                  ? "Ingeniero de software y design engineer. Construyo productos digitales desde Limón, Costa Rica."
                  : "Software engineer and design engineer. Building digital products from Limón, Costa Rica."}
              </p>
            </div>

            <div className="flex flex-wrap gap-12 sm:gap-16 font-hero-mono text-[11.5px] uppercase tracking-[0.12em]">
              <div>
                <p className="text-[#f5f5f580] mb-3">
                  {isEs ? "Páginas" : "Pages"}
                </p>
                <ul className="space-y-2 text-[#f5f5f5]">
                  <li>
                    <a href={isEs ? "/es/" : "/"} className="hover:opacity-70 transition-opacity">
                      {isEs ? "Inicio" : "Home"}
                    </a>
                  </li>
                  <li>
                    <a href={isEs ? "/es/projects" : "/projects"} className="hover:opacity-70 transition-opacity">
                      {isEs ? "Proyectos" : "Projects"}
                    </a>
                  </li>
                  <li>
                    <a href={isEs ? "/es/experimentos" : "/experiments"} className="hover:opacity-70 transition-opacity">
                      Labs
                    </a>
                  </li>
                  <li>
                    <a href={isEs ? "/es/about" : "/about"} className="hover:opacity-70 transition-opacity">
                      {isEs ? "Sobre mí" : "About"}
                    </a>
                  </li>
                  <li>
                    <a href={isEs ? "/es/blog" : "/blog"} className="hover:opacity-70 transition-opacity">
                      Blog
                    </a>
                  </li>
                </ul>
              </div>

              <div>
                <p className="text-[#f5f5f580] mb-3">
                  {isEs ? "Contacto" : "Connect"}
                </p>
                <ul className="space-y-2 text-[#f5f5f5]">
                  <li>
                    <a href={`mailto:${data.contact.email}`} className="hover:opacity-70 transition-opacity">
                      Email
                    </a>
                  </li>
                  <li>
                    <a href={data.contact.github} target="_blank" rel="noopener noreferrer" className="hover:opacity-70 transition-opacity">
                      GitHub
                    </a>
                  </li>
                  <li>
                    <a href={data.contact.linkedin} target="_blank" rel="noopener noreferrer" className="hover:opacity-70 transition-opacity">
                      LinkedIn
                    </a>
                  </li>
                </ul>
              </div>
            </div>
          </div>

          <div className="flex w-full flex-col items-start justify-between gap-2 border-t border-white/15 pt-5 font-hero-mono text-[10.5px] uppercase tracking-[0.14em] text-[#f5f5f580] sm:flex-row sm:items-center">
            <span>© {year} Kirian Luna</span>
            <span>Limón, Costa Rica — GMT-6</span>
          </div>
        </div>
      </DitherField>
    </footer>
  );
}
