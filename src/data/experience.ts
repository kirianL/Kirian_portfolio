export interface ExperienceItem {
  company: string;
  role: string;
  period: string;
  shortImprovements: string[];
  stack: string[];
}

export const EXPERIENCE_LIST: Record<"ES" | "EN", ExperienceItem[]> = {
  ES: [
  {
    "company": "Sorin Labs",
    "role": "Ingeniero de Software",
    "period": "2025 – presente",
    "shortImprovements": [
      "Productos digitales: Desarrollo frontend y backend de plataformas web para clientes de Sorin Labs.",
      "Arquitectura e interfaces: Construcción de flujos interactivos, componentes accesibles y sistemas de diseño.",
      "Trabajo en equipo: Colaboración directa con ingeniería y producto en entregas continuas."
    ],
    "stack": [
      "React",
      "TypeScript",
      "Next.js",
      "Node.js",
      "Tailwind CSS"
    ]
  },
  {
    "company": "Ultimate Media Productions",
    "role": "Ingeniero de Software",
    "period": "ene. 2026 – presente",
    "shortImprovements": [
      "Soluciones a medida: Liderazgo técnico desde el levantamiento de requerimientos hasta el despliegue.",
      "Aplicaciones escalables: Desarrollo de plataformas web con arquitectura moderna en Next.js, React 19 y PostgreSQL.",
      "Automatización e integraciones: Conexión de APIs de terceros y flujos operativos para clientes."
    ],
    "stack": [
      "Next.js",
      "TypeScript",
      "React 19",
      "Node.js",
      "PostgreSQL",
      "Tailwind CSS",
      "Prisma ORM",
      "Docker"
    ]
  },
  {
    "company": "WebMasterCR",
    "role": "Desarrollador full-stack",
    "period": "oct. 2025 - feb. 2026",
    "shortImprovements": [
      "Aplicaciones completas: Diseño e implementación de plataformas web end-to-end en frontend y backend.",
      "Rendimiento y UX: Optimización de tiempos de carga, accesibilidad e interfaces modernas.",
      "APIs y servicios: Desarrollo de endpoints REST e integraciones de servicios externos."
    ],
    "stack": [
      "React",
      "TypeScript",
      "Node.js",
      "REST APIs",
      "Tailwind CSS"
    ]
  },
  {
    "company": "Liceo Experimental Bilingüe de Pococí",
    "role": "Práctica Profesional: Sistema de Gestión Académica",
    "period": "ene. 2026 – abr. 2026",
    "shortImprovements": [
      "Sistema integral full-stack para gestión académica",
      "Centralización de estudiantes, matrículas y asistencia",
      "Construido con Next.js, React 19, TypeScript, PostgreSQL y Prisma ORM"
    ],
    "stack": [
      "Next.js",
      "React 19",
      "TypeScript",
      "PostgreSQL",
      "Prisma ORM",
      "JWT / RBAC"
    ]
  }
],
  EN: [
  {
    "company": "Sorin Labs",
    "role": "Software Engineer",
    "period": "2025 - Present",
    "shortImprovements": [
      "Digital products: End-to-end frontend and backend delivery of web platforms for Sorin Labs.",
      "Interfaces & systems: Built interactive product flows, accessible components, and design systems.",
      "Team delivery: Worked directly alongside engineering and product on continuous releases."
    ],
    "stack": [
      "React",
      "TypeScript",
      "Next.js",
      "Node.js",
      "Tailwind CSS"
    ]
  },
  {
    "company": "Ultimate Media Productions",
    "role": "Software Engineer",
    "period": "Jan. 2026 - Present",
    "shortImprovements": [
      "Custom solutions: Led client projects from requirements gathering through production deployment.",
      "Scalable apps: Built web platforms with Next.js, React 19, PostgreSQL, and Prisma ORM.",
      "Automation & APIs: Integrated third-party APIs and automated operational workflows for clients."
    ],
    "stack": [
      "Next.js",
      "TypeScript",
      "React 19",
      "Node.js",
      "PostgreSQL",
      "Tailwind CSS",
      "Prisma ORM",
      "Docker"
    ]
  },
  {
    "company": "WebMasterCR",
    "role": "Full-Stack Developer",
    "period": "Oct. 2025 - Feb. 2026",
    "shortImprovements": [
      "End-to-end apps: Designed and shipped full-stack web applications across frontend and backend.",
      "Performance & UX: Improved load speed, responsiveness, and modern UI polish.",
      "APIs & integrations: Built REST endpoints and connected external service providers."
    ],
    "stack": [
      "React",
      "TypeScript",
      "Node.js",
      "REST APIs",
      "Tailwind CSS"
    ]
  },
  {
    "company": "Liceo Experimental Bilingüe de Pococí",
    "role": "Professional Internship: Academic Management System",
    "period": "Jan. 2026 - Apr. 2026",
    "shortImprovements": [
      "Comprehensive full-stack academic management system",
      "Centralized students, enrollment and attendance",
      "Built with Next.js, React 19, TypeScript, PostgreSQL and Prisma ORM"
    ],
    "stack": [
      "Next.js",
      "React 19",
      "TypeScript",
      "PostgreSQL",
      "Prisma ORM",
      "JWT / RBAC"
    ]
  }
],
};
