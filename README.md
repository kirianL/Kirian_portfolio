# Portfolio — Kirian Luna

Portafolio personal de Kirian Luna (Software Engineer, Limón, Costa Rica). SPA construida con React 19, TypeScript, Vite 8 y Tailwind CSS v4.

## Rutas

| Ruta | Contenido |
| --- | --- |
| `/` y `/es` | Home editorial: hero, trabajo seleccionado, trayectoria y open source |
| `/projects` y `/es/projects` | Archivo de proyectos + caso de estudio (`/work/:slug`) |
| `/experiments` y `/es/experimentos` | Labs: escenas interactivas de sprite stacking |
| `/about` y `/es/about` | Sobre mí, ID card holográfica y galería de fotos |

`/work` sin slug redirige a home (`/` o `/es`). Cualquier otra URL cae en `NotFoundPage`.

## Stack

- **Core:** React 19, React Router 7, TypeScript, Vite 8.
- **Estilos:** Tailwind CSS v4 (`src/styles/global.css`, `theme.css`, `colors.css`).
- **Motion:** `motion`, Lenis, View Transitions API, Cambio (lightbox), `kugiri` (reveal de texto).
- **UI propia:** `src/components/ui` (GridRevealImage, PillButton, SoundToggle, TransitionLink).
- **Audio:** sintetizador procedural con Web Audio (`src/lib/sound.ts`, `cuelume`).
- **Analytics:** Vercel Analytics, Speed Insights y PostHog (carga diferida tras el primer gesto).

## Comandos

```bash
npm install        # dependencias
npm run dev        # servidor de desarrollo (puerto 4322)
npm run build      # build de producción en dist/
npm run preview    # sirve el build
npm run typecheck  # tsc --noEmit
npm run lint       # eslint
```

Scripts de mantenimiento:

```bash
npm run fetch:contributions   # snapshot del calendario de GitHub
npm run work:colors           # regenera src/data/workColors.ts
```

## Estructura

```text
api/                     # funciones serverless (visitor-rank)
public/                  # assets estáticos, CVs, llms.txt, agent instructions
src/
  App.tsx                # router + shell editorial persistente
  pages/                 # HomePage, ProjectsPage, ExperimentsPage, AboutPage, NotFoundPage
  components/
    hero/                # CentralHero, EditorialHeroHeader, notas del bio
    home/                # carrusel, trayectoria, open source
    about/               # polaroid, ID card, shader holográfico
    experiments/         # SpriteStackCanvas
    work/                # WorkDetail y badges
    ui/                  # primitivas compartidas
  data/                  # diccionarios, proyectos, secciones y colores
  lib/                   # sonido, reveal, view transitions, SEO, prefetch
  styles/                # Tailwind + CSS global
```

## Contenido y datos

- Copia y traducciones: `src/data/contact.ts`, `src/data/experience.ts` y `src/data/archiveProjects.ts`.
- Proyectos del carrusel: `src/data/workItems.ts`.
- Casos de estudio: `src/data/experience.ts`, `src/data/archiveProjects.ts`, `src/data/workItems.ts` y `src/data/workSections.ts`.
- Fotos de About: `src/data/aboutPhotos.ts` + `public/images/about/`.
- Labs: `public/experiments/<slug>/` (slices, materiales, normales y `rig.json`).

## Deploy

Vercel. `vercel.json` reescribe todas las rutas (excepto `/api/*`) a `index.html` y define cabeceras de caché y seguridad.
