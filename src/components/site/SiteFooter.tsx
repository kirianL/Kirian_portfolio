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
          "--dh-accent": "#d1c5ad",
          "--dh-muted": "#f5f5f580",
        } as CSSProperties
      }
    >
      <DitherField variant="footer" className="site-footer-field">
        <p className="font-hero-mono text-[10.5px] uppercase tracking-[0.18em] text-[#f5f5f54d]">
          Costa Rica, GMT-6
        </p>

        <p className="mt-3 font-hero-serif text-[clamp(38px,7vw,72px)] leading-[1.02] tracking-[-0.02em] text-[#f5f5f5]">
          Kirian Luna
        </p>

        <p className="mt-3 max-w-[46ch] font-hero-sans text-[14px] leading-[1.6] text-[#f5f5f573]">
          {isEs
            ? "Ingeniero de software y design engineer. Construyo productos digitales desde Limón, Costa Rica."
            : "Software engineer and design engineer. I build digital products from Limón, Costa Rica."}
        </p>

        <nav
          aria-label={isEs ? "Enlaces de contacto" : "Contact links"}
          className="mt-7 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 font-hero-sans text-[13px] text-[#f5f5f5a6]"
        >
          <a
            href={`mailto:${data.contact.email}`}
            className="transition-colors duration-200 hover:text-[#f5f5f5] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#d1c5ad]"
          >
            {isEs ? "Escríbeme" : "Email me"}
          </a>
          <a
            href={data.contact.github}
            target="_blank"
            rel="noopener noreferrer"
            className="transition-colors duration-200 hover:text-[#f5f5f5] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#d1c5ad]"
          >
            GitHub
          </a>
          <a
            href={data.contact.linkedin}
            target="_blank"
            rel="noopener noreferrer"
            className="transition-colors duration-200 hover:text-[#f5f5f5] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#d1c5ad]"
          >
            LinkedIn
          </a>
        </nav>

        <div className="mt-12 flex w-full flex-col items-center justify-between gap-2 border-t border-white/[0.06] pt-4 font-hero-mono text-[10px] uppercase tracking-[0.14em] text-[#f5f5f538] sm:flex-row">
          <span>© {year} Kirian Luna</span>
          <span>Limón, Costa Rica</span>
        </div>
      </DitherField>
    </footer>
  );
}
