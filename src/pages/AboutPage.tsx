import { useCallback, useEffect, useMemo, useState } from "react";
import AboutPolaroid, { type AboutPhotoView } from "@/components/about/AboutPolaroid";
import InteractiveIdCard from "@/components/about/InteractiveIdCard";
import ToolkitSection from "@/components/about/ToolkitSection";
import RotatingContact from "@/components/hero/RotatingContact";
import { ABOUT_GALLERY, ABOUT_PHOTOS } from "@/data/aboutPhotos";
import { dictionaries } from "@/data/data";
import { useDocumentMeta } from "@/hooks/useDocumentMeta";
import { useLineReveal, useRiseIn } from "@/lib/reveal";
import { playSound } from "@/lib/sound";
import { isTouchPrimary } from "@/lib/viewTransition";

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

/**
 * About owns its entrance the same way Labs does: the first visit of the
 * session plays the staggered reveal, coming back later lands at rest.
 */
let aboutRevealedOnce = false;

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
  const [activeIndex, setActiveIndex] = useState(0);
  const [slideDirection, setSlideDirection] = useState<-1 | 1>(1);

  // Same choreography as Labs and the home hero: the card, title and bio rise
  // in the order the eye travels down the column. Sections below the fold wait
  // for the viewport instead of playing before they are seen.
  // The entrance animation always plays, on every device and on every visit,
  // so the About page feels consistent with Labs and the rest of the site.
  const skipReveal = useMemo(() => false, []);
  useEffect(() => {
    aboutRevealedOnce = true;
  }, []);

  const idCardRef = useRiseIn<HTMLDivElement>({
    start: "now",
    delay: 40,
    distance: 14,
    duration: 720,
    disabled: skipReveal,
    bypassSessionGate: true,
  });
  const titleRef = useLineReveal<HTMLHeadingElement>({
    unit: "words",
    mask: true,
    start: "now",
    delay: 200,
    stagger: 55,
    duration: 760,
    disabled: skipReveal,
    bypassSessionGate: true,
  });
  const bioRef = useRiseIn<HTMLParagraphElement>({
    start: "now",
    delay: 430,
    distance: 10,
    duration: 720,
    disabled: skipReveal,
    bypassSessionGate: true,
  });

  const journeyPhotosRef = useRiseIn<HTMLDivElement>({
    start: "view",
    selector: "figure",
    stagger: 90,
    distance: 14,
    duration: 720,
    disabled: skipReveal,
    bypassSessionGate: true,
  });
  const journeyTitleRef = useLineReveal<HTMLHeadingElement>({
    unit: "words",
    mask: true,
    start: "view",
    delay: 60,
    stagger: 55,
    duration: 760,
    disabled: skipReveal,
    bypassSessionGate: true,
  });
  const journeyBioRef = useLineReveal<HTMLParagraphElement>({
    start: "view",
    delay: 140,
    stagger: 55,
    duration: 720,
    disabled: skipReveal,
    bypassSessionGate: true,
  });
  const journeyPathRef = useLineReveal<HTMLParagraphElement>({
    start: "view",
    delay: 200,
    stagger: 55,
    duration: 720,
    disabled: skipReveal,
    bypassSessionGate: true,
  });

  const outsidePhotosRef = useRiseIn<HTMLDivElement>({
    start: "view",
    selector: "figure",
    stagger: 90,
    distance: 14,
    duration: 720,
    disabled: skipReveal,
    bypassSessionGate: true,
  });
  const outsideTitleRef = useLineReveal<HTMLHeadingElement>({
    unit: "words",
    mask: true,
    start: "view",
    delay: 60,
    stagger: 55,
    duration: 760,
    disabled: skipReveal,
    bypassSessionGate: true,
  });
  const outsideListRef = useRiseIn<HTMLUListElement>({
    start: "view",
    selector: "li",
    stagger: 75,
    distance: 10,
    duration: 700,
    disabled: skipReveal,
    bypassSessionGate: true,
  });
  const outsideExtra1Ref = useLineReveal<HTMLParagraphElement>({
    start: "view",
    delay: 140,
    stagger: 55,
    duration: 720,
    disabled: skipReveal,
    bypassSessionGate: true,
  });
  const outsideExtra2Ref = useLineReveal<HTMLParagraphElement>({
    start: "view",
    delay: 200,
    stagger: 55,
    duration: 720,
    disabled: skipReveal,
    bypassSessionGate: true,
  });
  const contactRef = useRiseIn<HTMLDivElement>({
    start: "view",
    delay: 240,
    distance: 8,
    duration: 700,
    disabled: skipReveal,
    bypassSessionGate: true,
  });
  const closingRef = useRiseIn<HTMLParagraphElement>({
    start: "view",
    delay: 280,
    distance: 8,
    duration: 700,
    disabled: skipReveal,
    bypassSessionGate: true,
  });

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
      setActiveIndex(index);
      setSlideDirection(1);
      return;
    }
    setOpenIndex((curr) => (curr === index ? null : curr));
  }, []);

  // The open Root stays mounted while stepping, so the modal slides the photo
  // horizontally instead of morphing back to another polaroid in the grid.
  const stepLightbox = useCallback(
    (direction: -1 | 1) => {
      if (photos.length === 0) return;
      setSlideDirection(direction);
      setActiveIndex(
        (curr) => (curr + direction + photos.length) % photos.length,
      );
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
    window.addEventListener("keydown", onKey, { capture: true });
    return () =>
      window.removeEventListener("keydown", onKey, { capture: true });
  }, [openIndex, stepLightbox]);

  useEffect(() => {
    if (openIndex === null) return;
    const body = document.body;
    const prev = body.style.overflow;
    const lenis = getLenis();
    if (!isTouchPrimary()) {
      body.style.overflow = "hidden";
    }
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
      activePhoto={photos[activeIndex]}
      direction={slideDirection}
      index={index}
      total={photos.length}
      open={openIndex === index}
      isEs={isEs}
      prev={photos[(activeIndex - 1 + photos.length) % photos.length]}
      next={photos[(activeIndex + 1) % photos.length]}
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
          <div ref={idCardRef} className="w-full">
            <InteractiveIdCard lang={lang} />
          </div>

          <h1
            ref={titleRef}
            className="mt-8 font-hero-serif text-[30px] sm:text-[36px] tracking-[0.01em] leading-[1.08] text-[#f5f5f5] select-none"
          >
            {isEs ? "Hola, soy Kirian." : "Hi, I'm Kirian."}
          </h1>

          <p
            ref={bioRef}
            className="mt-3 font-hero-sans text-[14.5px] sm:text-[15px] leading-[1.68] text-[#f5f5f5a8] text-pretty"
          >
            {isEs ? (
              <>
                Soy un <strong className="font-medium text-[#f5f5f5]">ingeniero de software</strong> de Limón,{" "}
                <span className="whitespace-nowrap">Costa Rica</span>. Desde 2023 vivo en Guápiles, donde{" "}
                <span className="whitespace-nowrap">diseño y</span> construyo productos digitales de{" "}
                <span className="whitespace-nowrap">punta a punta</span>.
              </>
            ) : (
              <>
                I'm a <strong className="font-medium text-[#f5f5f5]">software engineer</strong> from Limón,{" "}
                <span className="whitespace-nowrap">Costa Rica</span>. Based in Guápiles since 2023,{" "}
                <span className="whitespace-nowrap">I design</span> and build digital products{" "}
                <span className="whitespace-nowrap">end to end</span>.
              </>
            )}
          </p>
        </section>

        <div className="border-t border-white/[0.07] pt-14 sm:pt-16 flex flex-col gap-16 sm:gap-20">
          {/* Row 2: Campus & Graduation + Path */}
          <section className="flex flex-col md:grid md:grid-cols-[240px_minmax(0,1fr)] gap-6 md:gap-12 items-stretch md:items-center">
            {/* Photos - clean 2-col grid on mobile, overlapping stack on desktop */}
            <div className="order-2 md:order-1 w-full md:flex md:items-center md:justify-end">
              <div
                ref={journeyPhotosRef}
                className="grid grid-cols-2 gap-3.5 items-center w-full md:block md:relative md:w-[225px] md:h-[175px]"
              >
                {renderPolaroid(0, -5, "w-full md:w-[124px] md:absolute md:left-0 md:top-1 md:z-10")}
                {renderPolaroid(1, 4.5, "w-full md:w-[124px] md:absolute md:right-0 md:top-5 md:z-20")}
              </div>
            </div>

            <div className="flex flex-col order-1 md:order-2">
              <h2
                ref={journeyTitleRef}
                className="font-hero-sans text-[13.5px] font-medium text-[#f5f5f5] mb-2.5 tracking-[-0.01em]"
              >
                {isEs ? "Trayectoria:" : "My Journey:"}
              </h2>
              <p
                ref={journeyBioRef}
                className="font-hero-sans text-[14px] sm:text-[14.5px] leading-[1.68] text-[#f5f5f59e] text-pretty"
              >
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
              <p
                ref={journeyPathRef}
                className="mt-3 font-hero-sans text-[14px] sm:text-[14.5px] leading-[1.68] text-[#f5f5f59e] text-pretty"
              >
                {isEs ? (
                  <>
                    Trabajo a lo largo de todo el stack: desde el diseño de sistemas backend y modelos de datos hasta la creación de interfaces responsivas y el perfeccionamiento de las interacciones con el usuario. Me interesa especialmente la intersección entre la ingeniería de software y el diseño de producto.
                  </>
                ) : (
                  <>
                    I work across the stack, from designing backend systems and data models to building responsive interfaces and refining user interactions. I'm especially interested in the intersection of software engineering and product design: not just making things work, but making them work well.
                  </>
                )}
              </p>
            </div>
          </section>

          <ToolkitSection lang={lang} />

          {/* Row 3: Dog & Limón + Outside of work */}
          <section className="flex flex-col md:grid md:grid-cols-[240px_minmax(0,1fr)] gap-6 md:gap-12 items-stretch md:items-center">
            {/* Photos - clean 2-col grid on mobile, overlapping stack on desktop */}
            <div className="order-2 md:order-1 w-full md:flex md:items-center md:justify-end">
              <div
                ref={outsidePhotosRef}
                className="grid grid-cols-2 gap-3.5 items-center w-full md:block md:relative md:w-[225px] md:h-[180px]"
              >
                {renderPolaroid(2, -4.5, "w-full md:w-[124px] md:absolute md:left-0 md:top-0 md:z-10")}
                {renderPolaroid(3, 5, "w-full md:w-[124px] md:absolute md:right-0 md:top-6 md:z-20")}
              </div>
            </div>

            <div className="flex flex-col order-1 md:order-2">
              <h2
                ref={outsideTitleRef}
                className="font-hero-sans text-[13.5px] font-medium text-[#f5f5f5] mb-2.5 tracking-[-0.01em]"
              >
                {isEs ? "Fuera del trabajo:" : "Outside of work:"}
              </h2>
              <ul
                ref={outsideListRef}
                className="font-hero-sans text-[14px] sm:text-[14.5px] leading-[1.68] text-[#f5f5f59e] flex flex-col gap-1.5 list-disc pl-4 marker:text-[#f5f5f540]"
              >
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

              {/* Extra personal content */}
              <div className="mt-6 pt-5 border-t border-white/[0.07] flex flex-col gap-3">
                <p
                  ref={outsideExtra1Ref}
                  className="font-hero-sans text-[14px] sm:text-[14.5px] leading-[1.68] text-[#f5f5f59e] text-pretty"
                >
                  {isEs ? (
                    <>
                      Fuera del código también me interesan los libros, la música y la comida caribeña. Me gusta entender cómo funcionan las cosas por dentro, ya sea un framework, un motor de base de datos o un instrumento musical. Cuando no estoy programando, probablemente estoy cocinando algo con coco o caminando con mi perro.
                    </>
                  ) : (
                    <>
                      Outside of code I'm also into books, music, and Caribbean food. I like understanding how things work under the hood, whether it's a framework, a database engine, or a musical instrument. When I'm not coding, I'm probably cooking something with coconut or walking my dog.
                    </>
                  )}
                </p>
                <p
                  ref={outsideExtra2Ref}
                  className="font-hero-sans text-[14px] sm:text-[14.5px] leading-[1.68] text-[#f5f5f59e] text-pretty"
                >
                  {isEs ? (
                    <>
                      Me mudé a Guápiles en 2023 porque quería estar más cerca de la universidad y de las oportunidades que estaba construyendo. Fue la primera vez que armé una rutina lejos de casa y aprendí a sostener proyectos largos por mi cuenta. Esa experiencia cambió mi forma de ver el trabajo y la vida.
                    </>
                  ) : (
                    <>
                      I moved to Guápiles in 2023 because I wanted to be closer to the university and the opportunities I was building. It was the first time I built a routine away from home and learned to carry long projects on my own. That experience changed how I see work and life.
                    </>
                  )}
                </p>
              </div>

              <div
                ref={contactRef}
                className="mt-6 pt-5 border-t border-white/[0.07] flex flex-wrap items-center gap-1.5 font-hero-sans text-[14.5px] text-[#f5f5f5b8]"
              >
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

              <p
                ref={closingRef}
                className="mt-7 max-w-[52ch] font-hero-serif text-[17px] sm:text-[18.5px] leading-[1.55] tracking-[-0.005em] text-[#f5f5f5c7] text-pretty"
              >
                {isEs
                  ? "Ahora mismo busco un nuevo rol como ingeniero de software en un equipo ambicioso y con ganas. Me encantaría conversar: estoy abierto a todas las oportunidades."
                  : "I'm currently looking for a new software engineering role with an ambitious, passionate team. I'd love to chat, and I'm open to all opportunities."}
              </p>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
