export interface ArchiveProject {
  slug: string;
  company: string;
  name: string;
  year: string;
  link: string;
  description: string;
  stack: string[];
}

export const ARCHIVE_PROJECTS: Record<"ES" | "EN", ArchiveProject[]> = {
  ES: [
  {
    "slug": "gigblades",
    "company": "GigBlades",
    "name": "GigBlades",
    "year": "2026",
    "link": "https://www.gigblades.com",
    "description": "Presencia digital y plataforma web para DJs con bookings, panel autoadministrable, hosting y temas personalizados.",
    "stack": [
      "Next.js",
      "React 19",
      "TypeScript",
      "Tailwind CSS",
      "Turbopack",
      "Node.js"
    ]
  },
  {
    "slug": "puerto-limon",
    "company": "Personal",
    "name": "Puerto Limón",
    "year": "2025-2026",
    "link": "https://archivopuertolimon.vercel.app/",
    "description": "Una experiencia digital que documenta y celebra la identidad viva del Caribe costarricense.",
    "stack": [
      "React / Next.js",
      "TailwindCSS",
      "Framer Motion",
      "Leaflet + OpenStreetMap"
    ]
  },
  {
    "slug": "mantenimiento",
    "company": "Personal",
    "name": "Mantenimiento",
    "year": "2026",
    "link": "https://procesosing.vercel.app/",
    "description": "Sistema web de gestión y resolución de solicitudes de mantenimiento interno.",
    "stack": [
      "Next.js",
      "React",
      "TypeScript",
      "Tailwind CSS"
    ]
  },
  {
    "slug": "brisas-del-rio",
    "company": "Personal / Cliente",
    "name": "Brisas del Rio",
    "year": "2024-2025",
    "link": "#",
    "description": "Desarrollo de plataforma web para el proyecto residencial Brisas del Rio.",
    "stack": [
      "React / Next.js",
      "TailwindCSS",
      "Framer Motion"
    ]
  },
  {
    "slug": "young-legends",
    "company": "Colectivo Young Legends",
    "name": "Young Legends",
    "year": "2024",
    "link": "https://landing-young-legends-web.vercel.app/es",
    "description": "Plataforma digital para el colectivo de arte urbano Young Legends.",
    "stack": [
      "React / Next.js",
      "TailwindCSS",
      "Framer Motion",
      "TypeScript"
    ]
  },
  {
    "slug": "ump-music",
    "company": "Underground Music Platform",
    "name": "UMP Music",
    "year": "2024",
    "link": "https://ultimatemediaproductions.com",
    "description": "Landing page de alto impacto visual y rendimiento optimizado para UMP.",
    "stack": [
      "Next.js 16",
      "TypeScript",
      "Tailwind CSS",
      "Supabase"
    ]
  }
],
  EN: [
  {
    "slug": "gigblades",
    "company": "GigBlades",
    "name": "GigBlades",
    "year": "2026",
    "link": "https://www.gigblades.com",
    "description": "Digital presence and web platform for DJs featuring bookings, self-managed dashboard, hosting, and custom club themes.",
    "stack": [
      "Next.js",
      "React 19",
      "TypeScript",
      "Tailwind CSS",
      "Turbopack",
      "Node.js"
    ]
  },
  {
    "slug": "puerto-limon",
    "company": "Personal",
    "name": "Puerto Limón",
    "year": "2025-2026",
    "link": "https://archivopuertolimon.vercel.app/",
    "description": "A digital experience characterizing and celebrating the living identity of the Costa Rican Caribbean.",
    "stack": [
      "React / Next.js",
      "TailwindCSS",
      "Framer Motion",
      "Leaflet + OpenStreetMap"
    ]
  },
  {
    "slug": "mantenimiento",
    "company": "Personal",
    "name": "Mantenimiento",
    "year": "2026",
    "link": "https://procesosing.vercel.app/",
    "description": "Web system for managing and resolving internal maintenance requests.",
    "stack": [
      "Next.js",
      "React",
      "TypeScript",
      "Tailwind CSS"
    ]
  },
  {
    "slug": "brisas-del-rio",
    "company": "Personal / Client",
    "name": "Brisas del Rio",
    "year": "2024-2025",
    "link": "https://landind-page-brisas-del-rio.vercel.app/",
    "description": "Web platform development for the Brisas del Rio residential project.",
    "stack": [
      "React / Next.js",
      "TailwindCSS",
      "Framer Motion"
    ]
  },
  {
    "slug": "young-legends",
    "company": "Young Legends Collective",
    "name": "Young Legends",
    "year": "2024",
    "link": "https://landing-young-legends-web.vercel.app/en",
    "description": "Digital platform for the Young Legends urban art collective.",
    "stack": [
      "React / Next.js",
      "TailwindCSS",
      "Framer Motion",
      "TypeScript"
    ]
  },
  {
    "slug": "ump-music",
    "company": "Underground Music Platform",
    "name": "UMP Music",
    "year": "2024",
    "link": "https://ultimatemediaproductions.com",
    "description": "High-impact visual landing page with optimized performance for UMP.",
    "stack": [
      "Next.js 16",
      "TypeScript",
      "Tailwind CSS",
      "Supabase"
    ]
  }
],
};
