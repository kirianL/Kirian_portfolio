import * as React from "react";
import CR from "country-flag-icons/react/3x2/CR";
import RotatingContact from "@/components/hero/RotatingContact";
import { dictionaries } from "@/data/data";
import { useDocumentMeta } from "@/hooks/useDocumentMeta";
import { playSound } from "@/lib/sound";

interface AboutPageProps {
  lang: "en" | "es";
}

const inlineLinkClass =
  "text-[#d1c5ad] hover:text-[#ede3ce] underline decoration-[#d1c5ad]/35 hover:decoration-[#ede3ce] underline-offset-4 transition-colors duration-200";

export default function AboutPage({ lang }: AboutPageProps) {
  const isEs = lang === "es";
  const data = dictionaries[isEs ? "ES" : "EN"];

  useDocumentMeta({
    title: isEs
      ? "Sobre mí | Kirian Luna — Ingeniero de Software"
      : "About | Kirian Luna — Software Engineer",
    description: isEs
      ? "Soy Kirian Luna, ingeniero de software en Limón, Costa Rica. Construyo productos digitales con un enfoque en diseño reflexivo, arquitectura sólida y experiencia de usuario."
      : "I'm Kirian Luna, a software engineer based in Limón, Costa Rica. I build digital products with a focus on thoughtful design, sound architecture, and user experience.",
    lang,
    pageType: "AboutPage",
  });

  const handleCopyEmail = async (email: string): Promise<boolean> => {
    if (!email) return false;

    let copied = false;
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(email);
        copied = true;
      } catch {
        copied = false;
      }
    }

    if (!copied) {
      try {
        const textarea = document.createElement("textarea");
        textarea.value = email;
        textarea.setAttribute("readonly", "");
        textarea.style.position = "fixed";
        textarea.style.top = "-9999px";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.select();
        textarea.setSelectionRange(0, email.length);
        copied = document.execCommand("copy");
        document.body.removeChild(textarea);
      } catch {
        copied = false;
      }
    }

    if (copied) playSound("success");
    return copied;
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
            <h1 className="font-hero-serif tracking-[0.01em] select-none leading-[1.08]">
              {isEs ? "Sobre mí" : "About"}
            </h1>
            <p className="mt-2 inline-flex items-center gap-1.5 font-hero-sans text-[13.5px] text-[#f5f5f59e]">
              <CR
                className="inline-block w-[16px] h-[11px] rounded-[2px] shrink-0 shadow-[0_0_0_1px_rgba(255,255,255,0.15)]"
                aria-hidden="true"
              />
              <span>Limón, Costa Rica</span>
            </p>
          </div>
        </div>
      </section>

      {/* Editorial Prose Column */}
      <div
        className="work-col-header mx-auto px-6 sm:px-0 pb-24 sm:pb-32 flex flex-col gap-10"
        style={{ paddingTop: "calc(16px + (var(--hero-scale, 1) - 1) * 84px)" }}
      >
        <div className="font-hero-sans text-[15px] sm:text-[15.5px] leading-[1.68] text-[#f5f5f5c2] flex flex-col gap-3.5 text-pretty">
          {isEs ? (
            <>
              <p>
                Soy Kirian Luna, ingeniero de software con base en Limón, Costa Rica. Construyo productos digitales con un enfoque en diseño reflexivo, arquitectura sólida y los detalles que hacen que el software se sienta intuitivo y natural de usar.
              </p>
              <p>
                Trabajo a lo largo de todo el stack, desde el diseño de sistemas backend y modelos de datos hasta la creación de interfaces responsivas y el perfeccionamiento de las interacciones con el usuario. Me interesa la intersección entre la ingeniería de software y el diseño de producto: no solo hacer que las cosas funcionen, sino que funcionen bien.
              </p>
            </>
          ) : (
            <>
              <p>
                I'm Kirian Luna, a software engineer based in Limón, Costa Rica. I build digital products with a focus on thoughtful design, sound architecture, and the details that make software feel effortless to use.
              </p>
              <p>
                I work across the stack, from designing backend systems and data models to building responsive interfaces and refining user interactions. I'm interested in the intersection of software engineering and product design: not just making things work, but making them work well.
              </p>
            </>
          )}
        </div>

        <section className="border-t border-white/[0.07] pt-8">
          <h2 className="font-hero-sans text-[15.5px] font-medium text-[#f5f5f5] mb-3.5 tracking-[0.01em]">
            {isEs ? "Trayectoria" : "Path"}
          </h2>
          <div className="font-hero-sans text-[14.5px] sm:text-[15px] leading-[1.7] text-[#f5f5f5a8] flex flex-col gap-3.5 text-pretty">
            {isEs ? (
              <>
                <p>
                  Cuento con un Bachillerato en Ingeniería de Sistemas de Computación por la{" "}
                  <a
                    href="https://www.ulatina.ac.cr/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className={inlineLinkClass}
                  >
                    Universidad Latina de Costa Rica
                  </a>
                  . Actualmente continúo mi formación académica en ingeniería de software en la Universidad Internacional de las Américas (UIA), al tiempo que curso una carrera en Educación en la Universidad Americana (UAM).
                </p>
                <p>
                  Mi formación académica y experiencia profesional se complementan: disfruto resolver problemas técnicos, comprender cómo las personas interactúan con el software y construir sistemas confiables, fáciles de mantener e intuitivos.
                </p>
                <p>
                  En{" "}
                  <a
                    href="https://ultimatemediaproductions.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className={inlineLinkClass}
                  >
                    UMP
                  </a>{" "}
                  desarrollo soluciones digitales que respaldan a la empresa y a sus clientes. A través de{" "}
                  <a
                    href="https://sorinlabs.dev"
                    target="_blank"
                    rel="noopener noreferrer"
                    className={inlineLinkClass}
                  >
                    Sorin Labs
                  </a>
                  , mi estudio de software independiente, diseño y construyo aplicaciones full-stack, sitios web corporativos, herramientas internas y APIs a medida. Mi trabajo combina tecnologías web modernas con un fuerte énfasis en usabilidad, rendimiento y mantenibilidad a largo plazo.
                </p>
              </>
            ) : (
              <>
                <p>
                  I hold a Bachelor's Degree in Computer Systems Engineering from{" "}
                  <a
                    href="https://www.ulatina.ac.cr/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className={inlineLinkClass}
                  >
                    Universidad Latina de Costa Rica
                  </a>
                  . I'm currently continuing my academic journey in software engineering at Universidad Internacional de las Américas (UIA), while also pursuing a degree in Education at Universidad Americana (UAM).
                </p>
                <p>
                  My academic background and professional experience complement each other: I enjoy solving technical problems, understanding how people use software, and building systems that are reliable, maintainable, and intuitive.
                </p>
                <p>
                  At{" "}
                  <a
                    href="https://ultimatemediaproductions.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className={inlineLinkClass}
                  >
                    UMP
                  </a>
                  , I work on digital solutions that support the company and its clients. Through{" "}
                  <a
                    href="https://sorinlabs.dev"
                    target="_blank"
                    rel="noopener noreferrer"
                    className={inlineLinkClass}
                  >
                    Sorin Labs
                  </a>
                  , my independent software studio, I design and build full-stack applications, business websites, internal tools, and custom APIs. My work combines modern web technologies with a strong focus on usability, performance, and long-term maintainability.
                </p>
              </>
            )}
          </div>
        </section>

        <section className="border-t border-white/[0.07] pt-8">
          <h2 className="font-hero-sans text-[15.5px] font-medium text-[#f5f5f5] mb-3.5 tracking-[0.01em]">
            {isEs ? "Más allá del trabajo" : "Beyond the work"}
          </h2>
          <div className="font-hero-sans text-[14.5px] sm:text-[15px] leading-[1.7] text-[#f5f5f5a8] flex flex-col gap-3.5 text-pretty">
            {isEs ? (
              <>
                <p>
                  Fuera de los proyectos para clientes y equipos, creo herramientas independientes y exploro ideas que resuelven problemas prácticos. Me interesa especialmente el oficio de la web: tipografía, diseño de interacción, accesibilidad y las decisiones de ingeniería detrás de experiencias rápidas y confiables.
                </p>
                <p>
                  También me apasiona cómo la tecnología puede abrir oportunidades y respaldar iniciativas significativas en Costa Rica, construyendo a la vez productos capaces de alcanzar una audiencia global.
                </p>
              </>
            ) : (
              <>
                <p>
                  Outside client and team projects, I build independent tools and explore ideas that solve practical problems. I'm especially interested in the craft of the web: typography, interaction design, accessibility, and the engineering decisions behind fast, reliable experiences.
                </p>
                <p>
                  I'm also interested in how technology can create opportunities and support meaningful projects in Costa Rica, while building products that can reach a wider audience.
                </p>
              </>
            )}
          </div>
        </section>

        <section className="border-t border-white/[0.07] pt-8">
          <h2 className="font-hero-sans text-[15.5px] font-medium text-[#f5f5f5] mb-3.5 tracking-[0.01em]">
            {isEs ? "Filosofía" : "Philosophy"}
          </h2>
          <div className="font-hero-sans text-[14.5px] sm:text-[15px] leading-[1.7] text-[#f5f5f5a8] flex flex-col gap-3.5 text-pretty">
            {isEs ? (
              <>
                <p>
                  El buen software es intencional. Valoro las arquitecturas simples, los tipos explícitos, las interfaces accesibles y el rendimiento medido a través de la experiencia real del usuario.
                </p>
                <p>
                  Prefiero comprender un problema en profundidad antes de añadir complejidad innecesaria. Cada dependencia, abstracción e interacción debe tener una razón de ser.
                </p>
                <p>
                  El objetivo no es usar la mayor cantidad de tecnología, sino construir lo correcto, y construirlo bien.
                </p>
              </>
            ) : (
              <>
                <p>
                  Good software is intentional. I value simple architectures, explicit types, accessible interfaces, and performance measured by real user experience.
                </p>
                <p>
                  I prefer understanding a problem deeply over adding complexity for its own sake. Every dependency, abstraction, and interaction should have a reason to exist.
                </p>
                <p>
                  The goal isn't to use the most technology. It's to build the right thing, well.
                </p>
              </>
            )}
          </div>
        </section>

        <section className="border-t border-white/[0.07] pt-8">
          <h2 className="font-hero-sans text-[15.5px] font-medium text-[#f5f5f5] mb-3.5 tracking-[0.01em]">
            {isEs ? "Contacto" : "Connect"}
          </h2>
          <div className="font-hero-sans text-[14.5px] sm:text-[15px] leading-[1.7] text-[#f5f5f5a8] flex flex-col gap-3.5 text-pretty">
            {isEs ? (
              <>
                <p>
                  Estoy disponible para oportunidades en ingeniería de software, colaboraciones y conversaciones sobre la creación de productos útiles.
                </p>
                <p>
                  Para consultas profesionales, puedes escribirme a{" "}
                  <a href={`mailto:${data.contact.email}`} className={inlineLinkClass}>
                    {data.contact.email}
                  </a>
                  , conectar conmigo en{" "}
                  <a
                    href={data.contact.linkedin}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={inlineLinkClass}
                  >
                    LinkedIn
                  </a>{" "}
                  o explorar mis proyectos en{" "}
                  <a
                    href={data.contact.github}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={inlineLinkClass}
                  >
                    GitHub
                  </a>
                  .
                </p>
              </>
            ) : (
              <>
                <p>
                  I'm open to software engineering opportunities, collaborations, and conversations about building useful products.
                </p>
                <p>
                  For professional inquiries, feel free to reach out at{" "}
                  <a href={`mailto:${data.contact.email}`} className={inlineLinkClass}>
                    {data.contact.email}
                  </a>
                  , connect with me on{" "}
                  <a
                    href={data.contact.linkedin}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={inlineLinkClass}
                  >
                    LinkedIn
                  </a>
                  , or explore my work on{" "}
                  <a
                    href={data.contact.github}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={inlineLinkClass}
                  >
                    GitHub
                  </a>
                  .
                </p>
              </>
            )}

            <div className="pt-2 flex flex-wrap items-center gap-1.5 font-hero-sans text-[15px] text-[#f5f5f5b8]">
              <span>{isEs ? "Escríbeme a" : "Reach out to me at"}</span>
              <RotatingContact
                lang={isEs ? "ES" : "EN"}
                email={data.contact.email}
                discordUrl={data.contact.discord}
                discordUser={data.contact.discordUser}
                instagramUrl="https://www.instagram.com/kiluzie/"
                linkedinUrl={data.contact.linkedin}
                onCopyEmail={handleCopyEmail}
              />
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
