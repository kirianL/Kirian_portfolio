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
 */
export const ABOUT_PHOTOS: Record<AboutPhotoId, AboutPhotoSource> = {
  portrait: {
    id: "portrait",
    src: "/images/about/retrato.jpg",
    width: 1169,
    height: 1483,
    meta: "2026",
    alt: {
      en: "Kirian Luna wearing glasses inside a car.",
      es: "Kirian Luna con lentes dentro de un auto.",
    },
    caption: {
      en: "Recent portrait",
      es: "Retrato reciente",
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
      en: "Universidad Latina de Costa Rica campus building.",
      es: "Edificio de la Universidad Latina de Costa Rica.",
    },
    caption: {
      en: "Where the degree happened",
      es: "Donde pasó la carrera",
    },
  },
  graduation: {
    id: "graduation",
    src: "/images/about/graduacion-2026.jpg",
    width: 978,
    height: 1414,
    meta: "2026",
    alt: {
      en: "Kirian Luna in a graduation gown and cap, holding his bachelor's degree.",
      es: "Kirian Luna con toga y birrete, sosteniendo su título de bachillerato.",
    },
    caption: {
      en: "Graduation day",
      es: "Día de graduación",
    },
  },
  dog: {
    id: "dog",
    src: "/images/about/perro.jpg",
    width: 853,
    height: 1280,
    meta: "GPL",
    alt: {
      en: "Golden dog lying on a tiled floor beside a stone wall.",
      es: "Perro dorado acostado en un piso de cerámica junto a una pared de piedra.",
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
      en: "Costa Rica flag and Limón flag flying together by the sea.",
      es: "Bandera de Costa Rica y bandera de Limón ondeando juntas junto al mar.",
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
