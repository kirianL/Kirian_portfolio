export interface SelectedWorkItem {
  id: string;
  title: string;
  titleEs: string;
  role: string;
  roleEs: string;
  year: string;
  imageEn: string;
  imageEs: string;
  firstSectionImageEn: string;
  firstSectionImageEs: string;
  href?: string;
  soon?: boolean;
}

export const WORK_ITEMS: SelectedWorkItem[] = [
  {
    id: "koragrid",
    title: "KoraGrid — Real-time Energy Telemetry & ESG Control",
    titleEs: "KoraGrid — Telemetría energética y control ESG",
    role: "Design & Full-Stack Engineering",
    roleEs: "Diseño e Ingeniería Full-Stack",
    year: "2026",
    imageEn: "/work/koragrid-en.webp",
    imageEs: "/work/koragrid-es.webp",
    firstSectionImageEn: "/work/koragrid/en/02.webp",
    firstSectionImageEs: "/work/koragrid/es/02.webp",
    href: "https://kora-grid-website.vercel.app/",
  },
  {
    id: "customerup",
    title: "Customerup — First-Party Data Platform in Costa Rica",
    titleEs: "Customerup — Plataforma de datos de primera mano",
    role: "Design & Frontend Engineering",
    roleEs: "Diseño e Ingeniería Frontend",
    year: "2026",
    imageEn: "/work/customerup-en.webp",
    imageEs: "/work/customerup-es.webp",
    firstSectionImageEn: "/work/customerup/en/02.webp",
    firstSectionImageEs: "/work/customerup/es/02.webp",
    href: "https://data-website-sandy.vercel.app/",
  },
  {
    id: "kora-finance",
    title: "Kora — Multi-Bank Treasury, Colones & SINPE",
    titleEs: "Kora — Tesorería multibanco, colones y SINPE",
    role: "Product Design & Engineering",
    roleEs: "Diseño de Producto e Ingeniería",
    year: "2026",
    imageEn: "/work/kora-finance-en.webp",
    imageEs: "/work/kora-finance-es.webp",
    firstSectionImageEn: "/work/kora-finance/en/02.webp",
    firstSectionImageEs: "/work/kora-finance/es/02.webp",
    href: "https://financewebsite-three.vercel.app/",
  },
  {
    id: "alder-psicologia",
    title: "Alder Psicología — Clinical Care in Costa Rica",
    titleEs: "Alder Psicología — Atención clínica en Costa Rica",
    role: "Design & Web Engineering",
    roleEs: "Diseño e Ingeniería Web",
    year: "2026",
    imageEn: "/work/alder-psicologia-en.webp",
    imageEs: "/work/alder-psicologia-es.webp",
    firstSectionImageEn: "/work/alder-psicologia/en/02.webp",
    firstSectionImageEs: "/work/alder-psicologia/es/02.webp",
    href: "https://psychologywebsite.vercel.app/",
  },
  {
    id: "mp-legal",
    title: "M&P — Méndez & Palacios Private Advisory",
    titleEs: "M&P — Méndez & Palacios Asesoría Privada",
    role: "Design & Web Engineering",
    roleEs: "Diseño e Ingeniería Web",
    year: "2026",
    imageEn: "/work/mp-legal-en.webp",
    imageEs: "/work/mp-legal-es.webp",
    firstSectionImageEn: "/work/mp-legal/en/02.webp",
    firstSectionImageEs: "/work/mp-legal/es/02.webp",
    href: "https://legalwebsite-69vd.vercel.app/",
  },
];
