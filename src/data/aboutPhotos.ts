export type AboutPhotoId =
  | "portrait"
  | "campus"
  | "graduation"
  | "dog"
  | "flags";

type LocalizedText = {
  en: string;
  es: string;
};

export interface AboutPhotoSource {
  id: AboutPhotoId;
  src: string;
  width: number;
  height: number;
  meta: string;
  /** Ceiling for the lightbox so a small source is never blown up past 2x. */
  maxWidth?: number;
  alt: LocalizedText;
  caption: LocalizedText;
}

/**
 * Every About photo lives in one place so the files can be swapped without
 * touching the layout. Drop a replacement with the same name in
 * `public/images/about/` and the polaroid, the caption and the Cambio lightbox
 * all keep working.
 *
 * The captions are written in first person and the alt text stays descriptive:
 * the caption carries the memory, the alt tells a screen reader what is there.
 */
export const ABOUT_PHOTOS: Record<AboutPhotoId, AboutPhotoSource> = {
  portrait: {
    id: "portrait",
    src: "/images/about/retrato.jpg",
    width: 1169,
    height: 1483,
    meta: "2026",
    alt: {
      en: "Me in glasses, sitting in a car.",
      es: "Yo con lentes, dentro del carro.",
    },
    caption: {
      en: "How I look these days",
      es: "Así ando estos días",
    },
  },
  campus: {
    id: "campus",
    src: "/images/about/universidad-latina.jpg",
    width: 480,
    height: 320,
    meta: "ULatina",
    maxWidth: 640,
    alt: {
      en: "The Universidad Latina de Costa Rica building.",
      es: "El edificio de la Universidad Latina de Costa Rica.",
    },
    caption: {
      en: "Where I did my degree",
      es: "Aquí hice la carrera",
    },
  },
  graduation: {
    id: "graduation",
    src: "/images/about/graduacion-2026.jpg",
    width: 978,
    height: 1414,
    meta: "2026",
    alt: {
      en: "Me in a gown and cap, holding my degree.",
      es: "Yo, con toga y birrete, sosteniendo mi título.",
    },
    caption: {
      en: "The day I waited for: my university graduation",
      es: "El día que tanto esperé: mi graduación de la universidad",
    },
  },
  dog: {
    id: "dog",
    src: "/images/about/perro.jpg",
    width: 853,
    height: 1280,
    meta: "GPL",
    alt: {
      en: "My golden dog resting on the tiled floor.",
      es: "Mi perro dorado descansando en el piso de cerámica.",
    },
    caption: {
      en: "The deadline supervisor",
      es: "El supervisor de deadlines",
    },
  },
  flags: {
    id: "flags",
    src: "/images/about/limon-banderas.jpg",
    width: 1647,
    height: 2726,
    meta: "LIM",
    alt: {
      en: "The Costa Rica and Limón flags flying together by the sea.",
      es: "Las banderas de Costa Rica y Limón ondeando juntas junto al mar.",
    },
    caption: {
      en: "Limón, always",
      es: "Limón, siempre",
    },
  },
};

/** Visual order on the page, also used by the lightbox for prev/next. */
export const ABOUT_GALLERY: AboutPhotoId[] = [
  "portrait",
  "campus",
  "graduation",
  "dog",
  "flags",
];
