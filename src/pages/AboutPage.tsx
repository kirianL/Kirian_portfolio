import { useCallback, useEffect, useState } from "react";
import AboutPolaroid, { type AboutPhotoView } from "@/components/about/AboutPolaroid";
import InteractiveIdCard from "@/components/about/InteractiveIdCard";
import RotatingContact from "@/components/hero/RotatingContact";
import { ABOUT_GALLERY, ABOUT_PHOTOS } from "@/data/aboutPhotos";
import { dictionaries } from "@/data/data";
import { useDocumentMeta } from "@/hooks/useDocumentMeta";
import { playSound } from "@/lib/sound";

interface AboutPageProps {
  lang: "en" | "es";
}

interface LenisLike {
  stop?: () => void;
  start?: () => void;
}

function getLenis(): LenisLike | undefined {
  return (window as unknown as { __lenis?: LenisLike }).__lenis;
}

const inlineLinkClass =
  "text-[#d1c5ad] hover:text-[#ede3ce] underline decoration-[#d1c5ad]/35 hover:decoration-[#ede3ce] underline-offset-4 transition-colors duration-200";

const GALLERY_IDS = ABOUT_GALLERY.filter((id) => id !== "portrait");

export default function AboutPage({ lang }: AboutPageProps) {
  const isEs = lang === "es";
  const data = dictionaries[isEs ? "ES" : "EN"];
  const locale = isEs ? "es" : "en";

  useDocumentMeta({
    title: isEs
      ? "Sobre mí | Kirian Luna, Ingeniero de Software"
      : "About | Kirian Luna, Software Engineer",
    description: isEs
      ? "Kirian Luna, ingeniero de software de Limón, Costa Rica. Desde 2023 vive en Guápiles, donde estudia y construye productos digitales de punta a punta."
      : "Kirian Luna, a software engineer from Limón, Costa Rica. Based in Guápiles since 2023, he studies and builds digital products end to end.",
    lang,
    pageType: "AboutPage",
  });

  const [openIndex, setOpenIndex] = useState<number | null>(null);

  const photos: AboutPhotoView[] = GALLERY_IDS.map((id) => {
    const item = ABOUT_PHOTOS[id];
    return {
      ...item,
      alt: item.alt[locale],
      caption: item.caption[locale],
    };
  });

  const handleOpenChange = useCallback((index: number, nextOpen: boolean) => {
    if (nextOpen) {
      setOpenIndex(index);
      return;
    }
    setOpenIndex((curr) => (curr === index ? null : curr));
  }, []);

  const stepLightbox = useCallback(
    (direction: -1 | 1) => {
      setOpenIndex((curr) => {
        if (curr === null || photos.length === 0) return curr;
        return (curr + direction + photos.length) % photos.length;
      });
    },
    [photos.length],
  );

  useEffect(() => {
    if (openIndex === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        stepLightbox(-1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        stepLightbox(1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openIndex, stepLightbox]);

  useEffect(() => {
    if (openIndex === null) return;
    const body = document.body;
    const prev = body.style.overflow;
    const lenis = getLenis();
    body.style.overflow = "hidden";
    lenis?.stop?.();
    return () => {
      body.style.overflow = prev;
      lenis?.start?.();
    };
  }, [openIndex]);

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

  const renderPolaroid = (index: number, tilt: number, className: string) => (
    <AboutPolaroid
      key={photos[index].id}
      photo={photos[index]}
      index={index}
      total={photos.length}
      open={openIndex === index}
      isEs={isEs}
      prev={photos[(index - 1 + photos.length) % photos.length]}
      next={photos[(index + 1) % photos.length]}
      onOpenChange={handleOpenChange}
      onStep={stepLightbox}
      eager={false}
      tilt={tilt}
      className={className}
    />
  );

  return (
    <main
      id="main-content"
      className="relative z-10 w-full min-h-[100svh] bg-transparent text-[#f5f5f5] overflow-x-clip"
    >
      <div
        className="mx-auto w-full max-w-[760px] px-6 sm:px-8 pb-24 sm:pb-32 flex flex-col gap-16 sm:gap-20"
        style={{ paddingTop: "calc(18px + (var(--hero-scale, 1) - 1) * 82px)" }}
      >
        {/* Hero: Interactive Holographic ID Card + Intro */}
        <section className="flex flex-col items-center text-center">
          <InteractiveIdCard lang={lang} />

          <h1 className="mt-8 font-hero-serif text-[30px] sm:text-[36px] tracking-[0.01em] leading-[1.08] text-[#f5f5f5] select-none">
            {isEs ? "Hola, soy Kirian." : "Hi, I'm Kirian."}
          </h1>

          <p className="mt-3 font-hero-sans text-[14.5px] sm:text-[15px] leading-[1.68] text-[#f5f5f5a8] text-pretty">
            {isEs ? (
              <>
                Soy un <strong className="font-medium text-[#f5f5f5]">ingeniero de software</strong> de Limón, Costa Rica. Desde 2023 vivo en Guápiles, donde diseño y construyo productos digitales de punta a punta.
              </>
            ) : (
              <>
                I'm a <strong className="font-medium text-[#f5f5f5]">software engineer</strong> from Limón, Costa Rica. Based in Guápiles since 2023, I design and build digital products end to end.
              </>
            )}
          </p>
        </section>

        <div className="border-t border-white/[0.07] pt-14 sm:pt-16 flex flex-col gap-16 sm:gap-20">
          {/* Row 2: Campus & Graduation + Path */}
          <section className="grid grid-cols-1 md:grid-cols-[240px_minmax(0,1fr)] gap-8 md:gap-12 items-center">
            <div className="relative flex items-center justify-center md:justify-end min-h-[200px] order-2 md:order-1">
              <div className="relative w-[260px] h-[210px] sm:w-[225px] sm:h-[175px]">
                {renderPolaroid(0, -5, "absolute left-0 top-1 w-[140px] sm:w-[124px] z-10")}
                {renderPolaroid(1, 4.5, "absolute right-0 top-5 w-[140px] sm:w-[124px] z-20")}
              </div>
            </div>

            <div className="flex flex-col order-1 md:order-2">
              <h2 className="font-hero-sans text-[13.5px] font-medium text-[#f5f5f5] mb-2.5 tracking-[-0.01em]">
                {isEs ? "Trayectoria:" : "My Journey:"}
              </h2>
              <p className="font-hero-sans text-[14px] sm:text-[14.5px] leading-[1.68] text-[#f5f5f59e] text-pretty">
                {isEs ? (
                  <>
                    Me gradué en Ingeniería en Sistemas en la{" "}
                    <a
                      href="https://www.ulatina.ac.cr/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className={inlineLinkClass}
                    >
                      Universidad Latina de Costa Rica
                    </a>
                    , y hoy continúo Ingeniería de Software en la UIA junto con Docencia en la UAM. En{" "}
                    <a
                      href="https://ultimatemediaproductions.com"
                      target="_blank"
                      rel="noopener noreferrer"
                      className={inlineLinkClass}
                    >
                      UMP
                    </a>{" "}
                    entrego soluciones digitales para clientes, y en{" "}
                    <a
                      href="https://sorinlabs.dev"
                      target="_blank"
                      rel="noopener noreferrer"
                      className={inlineLinkClass}
                    >
                      Sorin Labs
                    </a>{" "}
                    construyo aplicaciones web, APIs y herramientas a medida.
                  </>
                ) : (
                  <>
                    I graduated in Computer Systems Engineering from{" "}
                    <a
                      href="https://www.ulatina.ac.cr/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className={inlineLinkClass}
                    >
                      Universidad Latina de Costa Rica
                    </a>
                    , and I'm currently continuing Software Engineering at UIA alongside Education at UAM. At{" "}
                    <a
                      href="https://ultimatemediaproductions.com"
                      target="_blank"
                      rel="noopener noreferrer"
                      className={inlineLinkClass}
                    >
                      UMP
                    </a>{" "}
                    I ship digital solutions for clients, and through{" "}
                    <a
                      href="https://sorinlabs.dev"
                      target="_blank"
                      rel="noopener noreferrer"
                      className={inlineLinkClass}
                    >
                      Sorin Labs
                    </a>{" "}
                    I build full-stack web apps, APIs, and custom tools.
                  </>
                )}
              </p>
            </div>
          </section>

          {/* Row 3: Dog & Limón + Outside of work */}
          <section className="grid grid-cols-1 md:grid-cols-[240px_minmax(0,1fr)] gap-8 md:gap-12 items-center">
            <div className="relative flex items-center justify-center md:justify-end min-h-[210px] order-2 md:order-1">
              <div className="relative w-[260px] h-[215px] sm:w-[225px] sm:h-[180px]">
                {renderPolaroid(2, -4.5, "absolute left-0 top-0 w-[140px] sm:w-[124px] z-10")}
                {renderPolaroid(3, 5, "absolute right-0 top-6 w-[140px] sm:w-[124px] z-20")}
              </div>
            </div>

            <div className="flex flex-col order-1 md:order-2">
              <h2 className="font-hero-sans text-[13.5px] font-medium text-[#f5f5f5] mb-2.5 tracking-[-0.01em]">
                {isEs ? "Fuera del trabajo:" : "Outside of work:"}
              </h2>
              <ul className="font-hero-sans text-[14px] sm:text-[14.5px] leading-[1.68] text-[#f5f5f59e] flex flex-col gap-1.5 list-disc pl-4 marker:text-[#f5f5f540]">
                {isEs ? (
                  <>
                    <li>Explorar tipografía, diseño de interacción y detalles que hacen que la web se sienta rápida.</li>
                    <li>Volver a Limón para recalibrar junto al mar.</li>
                    <li>Supervisar cada deadline con mi perro en casa.</li>
                    <li>
                      Probar herramientas nuevas y construir proyectos pequeños en{" "}
                      <a
                        href={data.contact.github}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={inlineLinkClass}
                      >
                        GitHub
                      </a>
                      .
                    </li>
                  </>
                ) : (
                  <>
                    <li>Exploring typography, interaction design, and the engineering behind fast interfaces.</li>
                    <li>Going back to Limón to reset by the sea.</li>
                    <li>Having every deadline supervised by my dog at home.</li>
                    <li>
                      Testing new tools and shipping small experiments on{" "}
                      <a
                        href={data.contact.github}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={inlineLinkClass}
                      >
                        GitHub
                      </a>
                      .
                    </li>
                  </>
                )}
              </ul>

              <div className="mt-6 pt-5 border-t border-white/[0.07] flex flex-wrap items-center gap-1.5 font-hero-sans text-[14.5px] text-[#f5f5f5b8]">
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
      </div>
    </main>
  );
}
