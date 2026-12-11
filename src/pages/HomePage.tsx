import { playSound } from "@/lib/sound";
import { copyText } from "@/lib/clipboard";
import CentralHero from "@/components/hero/CentralHero";
import SelectedWorkCarousel from "@/components/home/SelectedWorkCarousel";
import WorkHistorySection from "@/components/home/WorkHistorySection";
import OpenSourceSection from "@/components/home/OpenSourceSection";
import { CONTACT, SITE_OWNER_NAME } from "@/data/contact";
import { professionalServiceSchema } from "@/lib/seo";
import { useDocumentMeta } from "@/hooks/useDocumentMeta";

interface HomePageProps {
  lang: "en" | "es";
}

export default function HomePage({ lang }: HomePageProps) {
  const isEs = lang === "es";

  useDocumentMeta({
    title: isEs
      ? "Kirian Luna | Ingeniero de Software"
      : "Kirian Luna | Software Engineer",
    description: isEs
      ? "Portafolio profesional de Kirian Luna, Ingeniero de Software basado en Costa Rica. Especialista en React, Next.js, Astro y desarrollo full-stack moderno."
      : "Professional portfolio of Kirian Luna, Software Engineer based in Costa Rica. Full-stack web engineering with TypeScript, React, Next.js and Astro.",
    lang,
    pageType: "ProfilePage",
    schema: professionalServiceSchema,
  });

  const handleCopyEmail = async (email: string): Promise<boolean> => {
    const copied = await copyText(email);
    if (copied) playSound("success");
    return copied;
  };

  return (
    <main
      id="main-content"
      className="relative z-10 w-full bg-transparent text-[#f5f5f5] overflow-x-clip"
    >
      {/* First Viewport: Editorial Hero anchored cleanly beneath persistent top bar */}
      <section
        className="hero-section relative min-h-[calc(100svh-clamp(226px,21svh+82px,358px))] w-full flex flex-col justify-start items-center pb-10"
        style={{ paddingTop: "calc((var(--hero-scale, 1) - 1) * 82px)" }}
      >
        <CentralHero
          lang={isEs ? "ES" : "EN"}
          name={SITE_OWNER_NAME}
          pronunciation="/ˈkiː.ɹi.ɑːn ˈluː.nɑː/"
          roles={
            isEs
              ? ["Ingeniero de Software", "Design Engineer", "Limonense"]
              : ["Software Engineer", "Design Engineer", "Limonense"]
          }
          basedInPrefix={isEs ? "Basado en" : "Based in"}
          basedInLocation="Costa Rica"
          socialLabel="twitter"
          socialUrl={CONTACT.twitter}
          rolePrefix={
            isEs
              ? "Actualmente trabajando como ingeniero de software"
              : "Currently working as a software engineer"
          }
          companyName="UltimateMediaProductions"
          companyUrl="https://ultimatemediaproductions.com"
          lines={
            isEs
              ? [
                  "Graduado de Ingeniería en Sistemas por la Universidad Latina de Costa Rica.",
                  "De Costa Rica, con más de 2 años de experiencia construyendo productos digitales y plataformas web.",
                  "En los últimos años he desarrollado plataformas SaaS, APIs REST con RBAC e interfaces accesibles con TypeScript, React 19, Next.js, Astro y PostgreSQL.",
                  "Como diseñador, presto mucha atención a los detalles pequeños y busco visuales que se sientan cuidados, no llamativos.",
                ]
              : [
                  "Graduated in Systems Engineering from Universidad Latina de Costa Rica.",
                  "From Costa Rica with 2+ years of experience building digital products and web platforms.",
                  "Over the last few years, I've built SaaS platforms, REST APIs with RBAC, and accessible interfaces using TypeScript, React 19, Next.js, Astro, and PostgreSQL.",
                  "As a designer, I pay close attention to small details and aim for visuals that feel considered, not flashy.",
                ]
          }
          ulatinaWord="Universidad Latina de Costa Rica"
          lifeLine={
            isEs
              ? {
                  before: "Fuera del código, trato de aprovechar al máximo la",
                  word: "vida",
                  after: ".",
                }
              : {
                  before: "Outside of code, I try to make the most of",
                  word: "life",
                  after: ".",
                }
          }
          githubLine={{
            before: isEs ? "El resto de ese trabajo vive en" : "The rest of that work lives on",
            linkLabel: "GitHub",
            after: isEs ? ", un commit a la vez." : ", one commit at a time.",
            url: CONTACT.github,
          }}
          reachOutPrefix={isEs ? "Escríbeme a" : "Reach out to me at"}
          email={CONTACT.email}
          discordUrl={CONTACT.discord}
          discordUser={CONTACT.discordUser}
          instagramUrl="https://www.instagram.com/kiluzie/"
          linkedinUrl={CONTACT.linkedin}
          ctaPrimaryLabel={isEs ? "escríbeme" : "email me"}
          ctaPrimaryHref={`mailto:${CONTACT.email}`}
          ctaSecondaryLabel={isEs ? "ver mi trabajo" : "view my work"}
          ctaSecondaryHref={isEs ? "/es/projects" : "/projects"}
          onCopyEmail={handleCopyEmail}
        />
      </section>

      {/* Second Section: Selected Work Horizontal Carousel */}
      <SelectedWorkCarousel lang={lang} />

      {/* Third Section: compact Work history */}
      <WorkHistorySection lang={lang} />

      {/* Fourth Section: Open Source */}
      <OpenSourceSection lang={lang} />
    </main>
  );
}
