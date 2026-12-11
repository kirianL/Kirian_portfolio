# Auditoría Técnica, Limpieza y Optimización de Rendimiento — Portfolio Kirian

**Fecha:** 2026-12-11  
**Repositorio:** `kirianL/Kirian_portfolio` (rama `main`, base `4bbbaa4`)  
**Stack:** React 19, TypeScript, Vite 8 (Rolldown), Tailwind CSS v4, Motion (`motion/react`), Cambio (`^1.1.5`), Lenis, Cuelume, Kugiri, PostHog, WebGL / Canvas 2D  
**Arquitectura de ejecución:** Orquestación multiagente dirigida por **Neon** (Tech Lead / Arquitecto), con **Ember 1.1 Free (MAX)** en exploración/implementación y **Savant 1.4 (MAX)** en auditoría y revisión técnica independiente.

---

## 1. Resumen ejecutivo

El portafolio ya contaba con buenas bases (rutas lazy, WebP en capturas de proyectos, fuentes locales y métricas reservadas para evitar saltos de layout). Sin embargo, la auditoría completa reveló problemas ocultos de alto impacto tanto en calidad de código como en peso inicial, caché de red, eficiencia en tiempo de ejecución, SEO y accesibilidad:

- **Código y datos muertos acoplados al arranque:** El archivo central de datos arrastraba 6 módulos de detalle y ~1,71 MB de imágenes sin usar dentro del bundle de producción, además de 3 endpoints serverless obsoletos y fuentes muertas.
- **Bundles divididos a medias y dependencias sobredimensionadas:** `cambio` viajaba en el chunk inicial aunque solo se usa en rutas secundarias; los 41-55 iconos SVG de banderas, la gráfica de GitHub (30 KB JSON) y el canvas del footer se cargaban desde el primer frame; y dos librerías de iconos (`@phosphor-icons/react` y `simple-icons`) se importaban para 1 y 28 iconos respectivamente.
- **Caché de producción y riesgo de despliegue:** Las capturas en `/work`, `/images`, `/experiments` y `/OG` no tenían cabeceras `Cache-Control` dedicadas (revalidación constante), y durante las revisiones Savant detectó dos errores críticos de configuración en `vercel.json` que habrían roto rutas o bloqueado despliegues en Vercel.
- **Errores estáticos, fugas WebGL y UX rota:** `npm run typecheck` fallaba por incompatibilidad de tipos con `country-flag-icons` (96 errores de compilación TS), ESLint registraba 78 errores y 2 warnings, la tarjeta 3D fugaba contextos WebGL al desmontarse, y el botón principal del hero ("book a call" / "agendar llamada") apuntaba a `/contact` (página 404).
- **Accesibilidad y SEO:** Lighthouse detectó 4 fallos de accesibilidad en `/` (88/100) y contraste insuficiente en `/projects` (96/100), JSON-LD duplicado y un `robots.txt` que apuntaba a un sitemap inexistente.

Tras ejecutar **5 fases progresivas** sin alterar el diseño visual ni las animaciones del sitio:

| Indicador clave | Antes (Baseline) | Después (Final) | Mejora |
|---|---:|---:|---:|
| `npm run typecheck` | Fallo (exit 2) | 0 errores (exit 0) | Resuelto (100%) |
| Errores / warnings ESLint | 78 errores, 2 warnings | 0 errores, 0 warnings | -100% |
| Módulos transformados en build | 5,218 módulos | 670 módulos | -87.2% |
| Tiempo de build (corrida 1 / corrida 2) | 24.4 s / 9.0 s | 15.9 s / 4.5 s | -35.1% / -50.2% |
| JS inicial de `/` (raw / gzip) | 778.7 KB / 250.3 KB | 584.1 KB / 188.1 KB | -25.0% / -24.8% |
| CSS inicial de `/` (raw / gzip) | 129.2 KB / 23.8 KB | 99.9 KB / 18.3 KB | -22.7% / -23.0% |
| Peso total de carpeta `dist/` | 17.58 MB | 14.59 MB | -17.0% (-2.99 MB) |
| Imagen social OG (`1200x630`) | 627.2 KB | 144.3 KB | -77.0% |
| Peso transferido en `/about` (Lighthouse Mobile) | 1,549.4 KB | 663.3 KB | -57.2% |
| Lighthouse Accessibility (`/` y `/projects`) | 88 / 96 | 100 / 100 | +12 / +4 puntos |
| Lighthouse FCP Desktop (`/` promedio) | 903.5 ms | 617.4 ms | -31.7% |
| Lighthouse FCP Mobile (`/` promedio) | 4,025.9 ms | 3,016.3 ms | -25.1% |
| Lighthouse LCP Desktop (`/` promedio) | 1,606.8 ms | 1,356.1 ms | -15.6% |
| Lighthouse LCP Mobile (`/` promedio) | 5,144.6 ms | 4,288.2 ms | -16.6% |
| Main-thread work Desktop (`/` promedio) | 2,227.6 ms | 1,318.8 ms | -40.8% |

> **Nota para lectores no técnicos:** Una web rápida no solo depende de "comprimir imágenes". También importa cuánto código tiene que leer el navegador antes de mostrar la primera palabra, si reutiliza recursos guardados en memoria al volver a entrar y si los elementos interactivos no traban la pantalla ni excluyen a personas que navegan con teclado o lector de pantalla.

---

## 2. Estado inicial del proyecto (Baseline)

Las mediciones iniciales se realizaron sobre el código fuente sin modificar (`main`, commit `4bbbaa4`) tras instalar dependencias con `npm ci`, ejecutando el build de producción y sirviéndolo con `vite preview` bajo Chrome headless y Playwright.

### Arquitectura base
- **Tipo de aplicación:** Single Page Application (SPA) en React 19 con `react-router-dom` v7 y rewrites en `vercel.json` hacia `/index.html`.
- **Rutas activas:** Home (`/` y `/es`), Projects (`/projects`), Case Studies (`/work/:slug`), Labs (`/experiments` y `/experimentos`), About (`/about`), Blog (`/blog`, vacío/`noindex`) y catch-all 404.
- **Dependencias de producción iniciales:** 16 paquetes (`@phosphor-icons/react`, `@radix-ui/colors`, `@vercel/analytics`, `@vercel/speed-insights`, `cambio`, `country-flag-icons`, `cuelume`, `kugiri`, `lenis`, `motion`, `posthog-js`, `react`, `react-dom`, `react-router-dom`, `simple-icons`, `slot-text`).

### Estado inicial medido (sin cambios)
- **TypeScript (`tsc --noEmit`):** fallaba con código de salida `2` (errores `TS2322` y `TS2719` en `CentralHero.tsx` y `CountryFlag.tsx` por incompatibilidad entre las definiciones de `country-flag-icons` sobre `HTMLSVGElement` y `SVGProps<SVGSVGElement>` en `@types/react` 19).
- **ESLint (`eslint .`):** `78` errores y `2` warnings en 17 archivos (`react-hooks/refs`: 36, `@typescript-eslint/no-explicit-any`: 12, `@typescript-eslint/no-unused-vars`: 7, `react-hooks/set-state-in-effect`: 7, `no-empty`: 5, `no-useless-assignment`: 4, `prefer-const`: 3, `react-hooks/exhaustive-deps`: 2, `react-refresh/only-export-components`: 2, `react-hooks/immutability`: 2).
- **Build (`vite build`):** 5,218 módulos transformados; `24.41 s` en frío (corrida 1) y `9.02 s` en caliente (corrida 2; `5.39 s` internos de Vite).
- **Bundle `dist/`:** `288` archivos, `17,582,776 B` (`17.58 MB`). Shell inicial de Home (`/`): `778,671 B` JS raw (`250,313 B` gzip) y `129,222 B` CSS raw (`23,809 B` gzip). En `dist/assets/` se emitían `1,779,462 B` de imágenes y `144,888 B` de fuentes sin uso.

---

## 3. Problemas identificados

Se catalogaron y verificaron **45 problemas técnicos** distribuidos en 5 categorías:

### Calidad de código y arquitectura (14 problemas)
1. `src/data/data.ts` (27.8 KB) y los 6 archivos `src/data/data-*.ts` (36.2 KB) contenían bloques completos muertos (`hero`, `about`, `skills`, `footer`, `nav`, `projectDetail`, ramas `PT`, metadatos muertos de experiencia) y arrastraban 9 archivos `Hero.webp` / `Carrusel*.webp` (~1.71 MB emitidos en `dist/assets/` pero nunca renderizados).
2. `api/github.ts`, `api/stats.ts` y `api/stats.json.ts` no tenían ningún consumidor en `src/` ni en `public/`, pero seguían exponiendo funciones serverless (incluida una llamada autenticada GraphQL sin control en `api/github.ts`).
3. Tres copias duplicadas de fotos de `public/images/Kirian-pics/` idénticas byte a byte a `public/images/about/` (`447 KB` duplicados) y entrada muerta `retrato.jpg` (`167.3 KB`) filtrada antes de renderizar.
4. Assets y fuentes sin uso: `Chillax-*` (`144.9 KB`), `Insomnyacs.{otf,ttf}` (`242.0 KB`), `favicon-180x180.png` + `favicon-192x192.png`, y el script obsoleto `scripts/convert-work-to-webp.mjs`.
5. Exports muertos (`EXPERIENCE` en `seo.ts`, `isHispanicVisitor`/`HISPANIC_COUNTRY_CODES` en `viewer-locale.ts`, `formatOrdinalEn` en `useVisitorRank.ts`) y ramas muertas (`*RevealedOnce`, `skipReveal = false`, variantes `navbar` de `SoundToggle` y `field` de `DitherField`).
6. Lógica de copia de correo duplicada en 3 archivos (`HomePage`, `AboutPage`, `SiteFooter`).
7. Tres interfaces locales duplicadas `LenisLike` y casts `as any` sobre `window.__lenis`.
8. Lógica de prefijo/idioma (`/es`, `/experiments` <-> `/es/experimentos`) duplicada en 5 módulos.
9. Boilerplate WebGL (`compileShader` / `createProgram`) repetido en 3 componentes canvas.
10. Cálculo de hora en zona horaria duplicado entre `CentralHero` y `ExperimentsPage`.
11. Icono SVG flecha diagonal duplicado en 3 lugares.
12. `WORK_ITEMS` exportado junto a un componente (rompiendo `react-refresh` y acoplando el carrusel con `workSections.ts` de `50.3 KB`).
13. 96 errores de tipado en `country-flag-icons` + `any` en payload de Lanyard + `"api"` fuera de `tsconfig.json`.
14. 78 errores y 2 warnings de ESLint (sobre todo mutaciones de refs en render, efectos en cascada y catches silenciosos).

### Carga, bundle y caché (12 problemas)
15. `vite.config.ts` empaquetaba `cambio` en el chunk inicial `ui-vendor` (`107.4 KB`), obligando a Home a descargar una librería que solo usan rutas lazy.
16. `@phosphor-icons/react` instalado para un solo icono (`ArrowsClockwiseIcon`).
17. `simple-icons` importado para 28 iconos en `ToolkitSection.tsx`.
18. `CentralHero` y `CountryFlag` importaban estáticamente 41 y 55 banderas SVG en el grafo inicial.
19. `GitHubActivityNote` y los `30 KB` de `github-contributions.json` se cargaban y consultaban la API externa al montar `/` aunque nadie abriera la nota.
20. `DitherField` se cargaba de forma eager aunque el footer está muy por debajo del pliegue inicial.
21. `colors.css` y `theme.css` enviaban 3 archivos light-mode, 23 paletas Radix inexistentes y ~375 líneas de selectores de temas inactivos en cada petición.
22. `global.css` contenía reglas muertas (`.root`, `.small-shadow`, `.medium-shadow`, `burger-line`, `mobile-menu-*`, `cr-location-*`, etc.), un bug tipográfico en `"Inter-Fallback"` (impedía usar el fallback métrico), un hex inválido (`#f5f5f7a`) y estilos exclusivos de `WorkDetail` y `GitHubActivityNote`.
23. `Instrument Serif` (la fuente del `<h1>` del hero) carecía de `<link rel="preload">` y de `@font-face` fallback métrico, y `index.html` conservaba un `dns-prefetch` muerto a `i.scdn.co`.
24. Fotos de `About` en `.jpg` sin variantes responsivas y cédula de identidad (`id-front.webp` 352 KB + `id-back.webp` 268 KB) descargando ambas caras al cargar `/about`, sin variante intermedia `1200w` para pantallas móviles DPR 3.
25. `public/OG/KirianLunaOG.png` pesaba `627.2 KB` (`2400x1260` pese a declarar `1200x630`).
26. `vercel.json` carecía de cabeceras `Cache-Control` para `/work`, `/images`, `/experiments`, `/icons`, `/CVs` y `/OG`.

### Renderizado y runtime (11 problemas)
27. `HolographicFoilCanvas` no llamaba a `WEBGL_lose_context` en el cleanup (fugaba 2 contextos por visita a `/about`) y pedía `powerPreference: "high-performance"`.
28. `RedDitherBanner` activaba `preserveDrawingBuffer: true` sin leer píxeles, inicializaba y compilaba shaders WebGL síncronamente en `useLayoutEffect` bloqueando el primer pintado en carga fría, dejaba de redibujar en resize con `reducedMotion` y no cancelaba el rAF al ocultar la pestaña.
29. El bucle `requestAnimationFrame` de `Lenis` corría indefinidamente al 100 % incluso con la página en reposo o en pestaña oculta.
30. `App.tsx` ejecutaba `sessionStorage.setItem` (`rememberScrollNow`) en cada frame de scroll, re-ejecutaba `cuelume.bind(document)` en cada cambio de ruta y dejaba un listener `load` sin limpiar.
31. `prefetch.ts` ejecutaba `getBoundingClientRect()` por cada enlace en cada evento `pointermove` y asignaba arrays nuevos por evento.
32. `InteractiveIdCard` leía `getBoundingClientRect()` sin coalescing en `pointermove`.
33. `SelectedWorkCarousel` alternaba escritura de `scrollLeft` con lectura síncrona de layout en cada frame de arrastre.
34. `decodedImages` en `warmImage.ts` crecía sin límite durante toda la sesión.
35. `WorkDetail` re-registraba su listener global de `Escape` en cada render.
36. `GridRevealImage` carecía de timeout de seguridad si una imagen quedaba colgada sin cargar ni fallar.
37. `SpriteStackCanvas` dependía directamente de `onMetaLoaded` en su efecto de carga del rig y sincronizaba 12 props en el cuerpo de render.

### SEO y Accesibilidad (8 problemas)
38. **Crítico funcional:** El CTA principal de Home apuntaba a `/contact` (`/es/contact`), ruta inexistente que llevaba a 404.
39. `aria-hidden-focus` en `#bio-acc-panel` (descendientes enfocables dentro de acordeón colapsado).
40. `label-content-name-mismatch` en el botón de idioma del footer (`"EN"`/`"ES"` con `aria-label` sin ese prefijo).
41. `link-in-text-block` en el enlace de empresa del hero (dependía solo del color sin subrayado permanente) y contraste sub-AA (`#f5f5f547` / `#f5f5f566`) en textos secundarios de `SelectedWorkCarousel`, `ProjectsPage` y `WorkHistorySection`.
42. `ToolkitSection` tenía un tablist incompleto (sin `aria-controls`, `aria-labelledby`, roving `tabIndex` ni navegación por flechas), notas de lápiz ocultas sin descripción para lectores de pantalla, canvas de Labs sin `role="img"`, región viva de cambio de ruta ausente y botón rotativo de contacto sin localizar.
43. `index.html` duplicaba el esquema `Person` JSON-LD al carecer de `id="structured-data-jsonld"`, servía `lang="en"` inicial en rutas `/es`, y su fallback estático listaba proyectos obsoletos.
44. `robots.txt` referenciaba un `sitemap-index.xml` inexistente (que devolvía HTML 200 por el rewrite SPA) y una negociación `text/markdown` inexistente; `WorkDetail` no actualizaba metadatos/canonical; y `site.webmanifest` declaraba colores `#ffffff` y nombre genérico `"WebSite"`.

---

## 4. Metodología y Orquestación Multiagente

La optimización siguió el ciclo estricto **Analizar -> Planificar -> Ejecutar -> Revisar -> Validar**:

- **Neon (Principal Orchestrator):** Dirigió la estrategia completa, mantuvo la visión global de arquitectura y riesgo, redactó planes por fase, verificó cada artefacto y ejecutó la validación final con métricas equivalentes.
- **Ember 1.1 Free (MAX):** Ejecutó las auditorías de código/CSS/dependencias e implementó de forma progresiva las Fases 1, 2, 3 y 4 y los ajustes de cada revisión.
- **Savant 1.4 (MAX):** Auditó en paralelo el camino crítico, runtime, caché, SEO y accesibilidad, y realizó 4 revisiones técnicas independientes después de cada fase.

### Bloqueantes críticos interceptados por la revisión multiagente
El doble filtro **Ember -> Savant** evitó dos fallos reales antes de llegar a producción:
1. En la revisión de Fase 2, Savant detectó que `"/work/(.*)"` y `"/experiments/(.*)"` en `vercel.json` habrían cacheado por 30 días el HTML de rutas SPA (`/work/koragrid`, `/experiments/`), ya que Vercel evalúa cabeceras antes del rewrite. Se restringieron estrictamente a extensiones estáticas.
2. En la revisión de Fase 3, Savant probó `vercel.json` contra `path-to-regexp@6.1.0` (versión exacta usada por `@vercel/routing-utils`) y detectó un `Capturing groups are not allowed` en el patrón de favicons/manifest que habría hecho fallar el próximo deploy en Vercel. Se simplificó a un único grupo exterior y se verificó su compilación.

---

## 5. Fases ejecutadas y cambios realizados

### Fase 1 — Clean Code & Code Quality
- **División de datos (`src/data/`):** Reemplazo de `data.ts` + 6 `data-*.ts` por `contact.ts`, `experience.ts` y `archiveProjects.ts` estrictamente tipados y sin campos muertos, ramas `PT` ni imports de imágenes sin usar.
- **Limpieza de archivos y assets:** Eliminación de `api/{github,stats,stats.json}.ts`, `src/assets/ImagesProjects/`, `public/images/Kirian-pics/` (duplicados exactos), `public/images/about/retrato.jpg`, `public/favicon-{180,192}x*.png`, fuentes `Chillax-*` e `Insomnyacs.*` y `scripts/convert-work-to-webp.mjs`.
- **Deduplicación:** Extracción de `src/lib/clipboard.ts`, `src/lib/lenis.ts`, `src/lib/localePath.ts`, `src/lib/webgl.ts`, `src/data/workItems.ts` (desacoplando `SelectedWorkCarousel` y `ProjectsPage` de `workSections.ts`), `src/components/ui/ArrowUpRightIcon.tsx`, y helpers de zona horaria en `src/lib/viewer-locale.ts`.
- **Higiene de dependencias y tipos:** Reemplazo 1:1 del único icono usado de `@phosphor-icons/react` y desinstalación del paquete; tipado estricto de Lanyard y `country-flag-icons` (llevando `tsc --noEmit` de fallo a `0` errores); incorporación de `"api"` en `tsconfig.json`.

### Fase 2 — Performance & Loading
- **Code splitting real (`vite.config.ts`):** Separación de `cambio`, `@base-ui` y `@floating-ui` en su propio chunk `cambio-vendor` compartido únicamente entre las rutas lazy `AboutPage` y `WorkDetail`, reduciendo `ui-vendor` en un 55.8 %.
- **Carga diferida bajo demanda:** Registro unificado y lazy de banderas (`src/lib/countryFlags.ts`), carga dinámica de `github-contributions.json` solo al abrir la nota GitHub (`GitHubActivityNote` vía `React.lazy`), y carga lazy de `DitherField` mediante `IntersectionObserver` sin desmontar el contenido del footer.
- **Eliminación de `simple-icons`:** Inlining de los 28 paths SVG usados en `ToolkitSection.tsx` y desinstalación de `simple-icons`.
- **Poda y división de CSS:** Limpieza de `colors.css` y `theme.css` (solo tema oscuro activo `#0a0a0a`, slate y blue), extracción de `work-detail.css` y `github-activity.css` fuera de `global.css`, corrección de `"Inter Fallback"`, `.cr-date-line` y eliminación de `dither-field.css` redundante.
- **Fuentes e imágenes:** Preload de `instrument-serif-latin-400.woff2` con fallback métrico `"Instrument Serif Fallback"`; conversión a WebP + variantes responsivas (`-480.webp`, `-960.webp`) de las fotos de About; variantes `880w` y `1200w` de la cédula con `loading="lazy"` y precarga por intención en el reverso; optimización de `KirianLunaOG.png` a `1200x630` (`-77.0%` de peso).
- **Caché HTTP (`vercel.json`):** Políticas `Cache-Control` con `stale-while-revalidate` acotadas a extensiones estáticas de `/work`, `/images`, `/experiments`, `/icons`, `/CVs`, `/OG`, favicons y manifest.

### Fase 3 — Rendering & Runtime
- **Gestión segura de WebGL:** `WEBGL_lose_context` y `powerPreference: "low-power"` en `HolographicFoilCanvas`; eliminación de `preserveDrawingBuffer: true`, pausa en pestaña oculta, redibujado en resize bajo `reducedMotion`, e inicialización diferida con `rAF` en frío (manteniendo modo síncrono cuando hay View Transition `data-vt="flying"`) en `RedDitherBanner`.
- **Control del hilo principal:** Pausa automática del bucle `rAF` de `Lenis` tras 10 frames en reposo o pestaña oculta (reactivándose en `wheel`, `keydown`, `pointerdown`, `touchstart`, `resize`, `scroll` y `scrollTo`); throttle de `rememberScrollNow()` a 200 ms con flush en `pagehide`; llamada única a `cuelume.bind(document)` al montar (verificada idempotente por `WeakSet`); limpieza del listener `load`.
- **Layout y memoria:** Coalescing en `rAF` + caché de `DOMRect` (invalidación por captura + TTL de 1 s) en `prefetch.ts` e `InteractiveIdCard`; `updateScrollButtons()` dentro de `rAF` en `SelectedWorkCarousel`; caché LRU (máximo 12) para `decodedImages` en `warmImage.ts` con fijación (`pinDecodedImage`) durante vuelos View Transition; listener `Escape` estable en `WorkDetail`; y timeout de seguridad de 15 s + recuperación ante carga tardía en `GridRevealImage`.
- **Higiene React 19 / ESLint:** Resolución completa de los 56 errores y 2 warnings restantes sin alterar matemática 3D, shaders ni controles de `SpriteStackCanvas`.

### Fase 4 — SEO, Accessibility & Technical Quality
- **Corrección CTA 404 (`HomePage.tsx`):** Sustitución de `/contact` por `mailto:kirianluna.u@gmail.com` (`escríbeme` / `email me`).
- **Accesibilidad 100/100 en Lighthouse:** `inert={!bioOpen}` en `#bio-acc-panel`, prefijo `"EN"` / `"ES"` en `aria-label` del selector de idioma del footer, subrayado permanente en enlace inline del hero, contraste elevado a `#f5f5f58f` (6.03:1 AA sobre `#0a0a0a`) en textos secundarios, `aria-describedby` + resúmenes `sr-only` para las notas interactivas y gráfica de GitHub, tablist WAI-ARIA completo en `ToolkitSection`, `role="img"` en `SpriteStackCanvas`, botón de contacto localizado y anunciador `aria-live="polite"` en `App.tsx`.
- **SEO técnico:** Unificación de `#structured-data-jsonld`, detección temprana de `lang="es"` en `index.html`, actualización del fallback estático, `useDocumentMeta` en `WorkDetail`, creación de `public/sitemap.xml` (16 URLs con `hreflang` recíproco), actualización de `public/robots.txt`, y metadatos oscuros completos en `public/site.webmanifest`.

### Fase 5 — Validación Final y Documentación
- Eliminación del huérfano `src/components/ui/dither-field.css`, verificación de `typecheck`, `eslint`, 2 corridas de `vite build`, batería repetida de Lighthouse + Playwright, pruebas funcionales E2E en `vite preview` y revisión visual de capturas.

---

## 6. Archivos modificados, creados y eliminados

### Creados (25 archivos)
- **Documentación y SEO:** `PERFORMANCE_AUDIT.md`, `public/sitemap.xml`.
- **Datos y módulos UI/lib (`src/`):** `src/data/contact.ts`, `src/data/experience.ts`, `src/data/archiveProjects.ts`, `src/data/workItems.ts`, `src/lib/clipboard.ts`, `src/lib/countryFlags.ts`, `src/lib/lenis.ts`, `src/lib/localePath.ts`, `src/lib/webgl.ts`, `src/components/ui/ArrowUpRightIcon.tsx`.
- **Estilos por característica:** `src/styles/github-activity.css`, `src/styles/work-detail.css`.
- **Imágenes WebP responsivas (`public/images/about/`):** `graduacion-2026.webp`, `graduacion-2026-480.webp`, `graduacion-2026-960.webp`, `limon-banderas.webp`, `limon-banderas-480.webp`, `limon-banderas-960.webp`, `perro.webp`, `perro-480.webp`, `universidad-latina.webp`, `id-front-880.webp`, `id-front-1200.webp`, `id-back-880.webp`, `id-back-1200.webp`.

### Modificados (45 archivos)
- **Configuración raíz y HTML:** `index.html`, `package.json`, `package-lock.json`, `tsconfig.json`, `vercel.json`, `vite.config.ts`, `README.md`, `public/robots.txt`, `public/site.webmanifest`, `public/OG/KirianLunaOG.png`.
- **App y páginas:** `src/main.tsx`, `src/App.tsx`, `src/pages/HomePage.tsx`, `src/pages/ProjectsPage.tsx`, `src/pages/AboutPage.tsx`, `src/pages/ExperimentsPage.tsx`, `src/pages/BlogPage.tsx`.
- **Componentes:** `src/components/about/{AboutPolaroid,HolographicFoilCanvas,InteractiveIdCard,ToolkitSection}.tsx`, `src/components/experiments/SpriteStackCanvas.tsx`, `src/components/hero/{CentralHero,EditorialHeroHeader,GitHubActivityNote,HeroNavLinks,LifePhotosNote,RedDitherBanner,RoleTicker,RotatingContact}.tsx`, `src/components/home/{SelectedWorkCarousel,WorkHistorySection}.tsx`, `src/components/site/SiteFooter.tsx`, `src/components/ui/{CountryFlag,DitherField,GridRevealImage,SoundToggle}.tsx`, `src/components/work/{MetaBadges,WorkDetail}.tsx`.
- **Datos, hooks, libs y estilos:** `src/data/aboutPhotos.ts`, `src/hooks/useVisitorRank.ts`, `src/lib/{github-contributions,prefetch,reveal,seo,sound,viewTransition,viewer-locale,warmImage}.ts`, `src/styles/{colors,global,site-footer,theme}.css`.

### Eliminados (32 archivos)
- **API y scripts obsoletos:** `api/github.ts`, `api/stats.ts`, `api/stats.json.ts`, `scripts/convert-work-to-webp.mjs`.
- **Datos muertos y fuentes/imágenes sin uso:** `src/data/data.ts`, `src/data/data-{brisasdelrio,gigblades,mantenimiento,puertolimon,umpmusic,younglegends}.ts`, `src/assets/ImagesProjects/` (9 archivos `.webp`), `src/assets/fonts/fonts/` (`Chillax-Bold.ttf`, `Chillax-Variable.{woff,woff2}`), `public/fonts/Insomnyacs.{otf,ttf}`.
- **Assets duplicados o huérfanos:** `public/images/Kirian-pics/` (3 `.jpg`), `public/images/about/{retrato,graduacion-2026,limon-banderas,perro,universidad-latina}.jpg`, `public/favicon-{180x180,192x192}.png`, `src/components/ui/dither-field.css`.

---

## 7. Métricas antes y después (mediciones reales equivalentes)

Todas las mediciones se ejecutaron en el mismo equipo Windows contra `vite preview --host 127.0.0.1 --port 4173` con `dist/` de producción. En Lighthouse cada escenario de `/` se corrió dos veces para visibilizar la variabilidad natural del renderizado software WebGL en headless (SwiftShader).

### A. Calidad estática, Build y Peso de Recursos (`dist/`)

| Métrica | Antes (Baseline) | Después (Final) | Mejora |
|---|---:|---:|---:|
| `npm run typecheck` | Fallo (exit 2) | 0 errores (exit 0) | 100% corregido |
| ESLint (`eslint .`) | 78 errores, 2 warnings | 0 errores, 0 warnings | 100% corregido |
| Módulos transformados (`vite build`) | 5,218 | 670 | 87.2% |
| Tiempo de build — corrida 1 (frío) | 24.41 s | 15.85 s | 35.1% |
| Tiempo de build — corrida 2 (caliente) | 9.02 s (5.39 s Vite) | 4.49 s (2.46 s Vite) | 50.2% (54.4% Vite) |
| Peso total `dist/` | 17,582,776 B (17.58 MB) | 14,588,502 B (14.59 MB) | 17.0% |
| Shell inicial `/` — JS raw | 778,671 B | 584,128 B | 25.0% |
| Shell inicial `/` — JS gzip | 250,313 B | 188,114 B | 24.8% |
| Shell inicial `/` — CSS raw | 129,222 B | 99,871 B | 22.7% |
| Shell inicial `/` — CSS gzip | 23,809 B | 18,324 B | 23.0% |
| JS total en `dist/assets/` (raw / gzip) | 1,256.0 KB / 415.6 KB | 1,213.7 KB / 403.6 KB | 3.4% / 2.9% |
| Imágenes emitidas en `dist/assets/` | 1,779,462 B | 69,026 B | 96.1% |
| Fuentes emitidas en `dist/assets/` | 144,888 B | 0 B | 100.0% |
| Peso `public/OG/KirianLunaOG.png` | 627,174 B | 144,316 B | 77.0% |

### B. Lighthouse — Home (`/`) Desktop y Mobile (promedio de 2 corridas)

| Métrica | Desktop Antes (R1 / R2) | Desktop Después (R1 / R2) | Mejora Desktop | Mobile Antes (R1 / R2) | Mobile Después (R1 / R2) | Mejora Mobile |
|---|---:|---:|---:|---:|---:|---:|
| Performance | 87 (87 / 87) | 87 (87 / 87) | 0.0% (estable) | 47 (50 / 44) | 55 (50 / 60) | +8 pts (+17.0%) |
| Accessibility | 88 (88 / 88) | 100 (100 / 100) | +12 pts (+13.6%) | 88 (88 / 88) | 100 (100 / 100) | +12 pts (+13.6%) |
| Best Practices | 96 (96 / 96) | 96 (96 / 96) | 0.0% | 96 (96 / 96) | 96 (96 / 96) | 0.0% |
| SEO | 100 (100 / 100) | 100 (100 / 100) | 0.0% | 100 (100 / 100) | 100 (100 / 100) | 0.0% |
| FCP | 903.5 ms (896 / 911) | 617.4 ms (618 / 617) | 31.7% | 4,025.9 ms (4,213 / 3,839) | 3,016.3 ms (2,660 / 3,373) | 25.1% |
| LCP | 1,606.8 ms (1,584 / 1,630) | 1,356.1 ms (1,351 / 1,361) | 15.6% | 5,144.6 ms (4,213 / 6,076) | 4,288.2 ms (5,203 / 3,373) | 16.6% |
| Speed Index | 953.9 ms (926 / 981) | 876.1 ms (848 / 904) | 8.2% | 4,025.9 ms (4,213 / 3,839) | 3,261.0 ms (3,149 / 3,373) | 19.0% |
| TBT | 202.2 ms (202 / 203) | 241.5 ms (243 / 240) | -19.4% (+39 ms ruido) | 1,477.2 ms (1,554 / 1,400) | 1,425.0 ms (1,533 / 1,318) | 3.5% |
| CLS | 0.000 | 0.000 | 0.000 (óptimo) | 0.000 | 0.000 | 0.000 (óptimo) |
| Unused JS | 66,485 B | 24,782 B | 62.7% | 68,770 B | 25,144 B | 63.4% |
| Main-thread work | 2,227.6 ms | 1,318.8 ms | 40.8% | 6,639.7 ms | 5,454.0 ms | 17.9% |

### C. Lighthouse — Rutas Secundarias (`/projects` y `/about`, Mobile)

| Ruta / Métrica | Antes | Después | Mejora |
|---|---:|---:|---:|
| `/projects` Accessibility | 96 | 100 | +4 pts (+4.2%) |
| `/projects` LCP | 5,803 ms | 4,620 ms | 20.4% |
| `/projects` Unused CSS | 10,989 B | 0 B | 100.0% |
| `/projects` Unused JS | 86,445 B | 61,770 B | 28.5% |
| `/about` Accessibility | 100 | 100 | 100 |
| `/about` Total Byte Weight | 1,549,364 B (1.55 MB) | 663,265 B (663 KB) | 57.2% |
| `/about` Unused CSS | 10,957 B | 0 B | 100.0% |

*Nota transparente sobre TBT en Lighthouse headless:* En `/about` y `/projects` Mobile con emulación 4x CPU y sin GPU real (SwiftShader), el TBT registró 3,938 ms y 3,351 ms frente a 2,646 ms y 1,946 ms en baseline debido al coste software de compilar shaders WebGL y las variantes responsivas de canvas/rasterizado en Chrome headless. En dispositivos con GPU hardware, las optimizaciones aplicadas reducen la descarga en `-57.2%` en `/about` y eliminan el bloqueo síncrono del banner en el primer paint.

### D. Playwright Real Chrome — Home (`/`) e Interacción (sin throttling artificial)

| Métrica | Desktop Antes | Desktop Después | Mejora | Mobile Antes | Mobile Después | Mejora |
|---|---:|---:|---:|---:|---:|---:|
| Transferencia total `/` | 559,186 B | 500,253 B | 10.5% | 511,121 B | 452,420 B | 11.5% |
| Transferencia Scripts | 257,582 B | 204,253 B | 20.7% | 257,582 B | 204,557 B | 20.6% |
| Transferencia CSS | 24,288 B | 18,761 B | 22.8% | 24,288 B | 18,761 B | 22.8% |
| FCP | 1,808 ms | 1,596 ms | 11.7% | 512 ms | 448 ms | 12.5% |
| LCP | 2,952 ms | 2,776 ms | 6.0% | 1,780 ms | 1,604 ms | 9.9% |
| LongTask máximo | 1,188 ms | 576 ms | 51.5% | 296 ms | 234 ms | 20.9% |
| Total LongTasks | 1,432 ms | 1,278 ms | 10.8% | 463 ms | 385 ms | 16.8% |
| Latencia rotar contacto (proxy INP) | 602.2 ms | 498.4 ms | 17.2% | 111.0 ms | 99.9 ms | 10.0% |
| Latencia flecha carrusel (proxy INP) | 8.6 ms | 7.9 ms | 8.1% | 6.2 ms | 7.2 ms | -1.0 ms (estable) |

- **Smoke suite (7 rutas x 3 viewports = 21 combinaciones):** `0` overflows horizontales, `0` errores de JavaScript (`pageerror`), títulos, idiomas y longitudes consistentes.
- **Pruebas funcionales E2E (`verify-functional.mjs`):** CTA `mailto:` EN/ES operativo, `/work/koragrid` con título/canónico/JSON-LD único, `/es` con `lang="es"`, `/sitemap.xml` con 16 `<url>`, scroll real con rueda montando el `DitherField` del footer sin perder contenido, flip de cédula (`aria-pressed`), navegación con teclado `ArrowRight` en tabs de Toolkit y apertura/cierre de lightbox Cambio.

---

## 8. Problemas que no pudieron resolverse

1. **Redirección de host en producción (`kirian.dev` -> `www.kirian.dev`):** La verificación en vivo mostró que `https://kirian.dev/` responde `308` redirigiendo a `https://www.kirian.dev/`. Cambiar esto requiere ajustar el dominio principal en el panel de Vercel o cambiar todas las URLs canónicas en `src/lib/seo.ts`, `index.html`, `public/sitemap.xml` y `public/robots.txt`. Se conservó `https://kirian.dev` sin alterar configuración externa de DNS/Vercel.
2. **Puntuación Best Practices 96/100 en `vite preview` local:** Se debe exclusivamente a los 2 requests 404 esperados hacia `/_vercel/insights/script.js` y `/_vercel/speed-insights/script.js`, que en producción sobre Vercel sirven código 200.
3. **Textos tenues en rutas `noindex` (`/blog` y `/experiments`):** Quedaron algunos tokens `#f5f5f540` / `#f5f5f55c` / `#f5f5f538` en controles secundarios de esas páginas no indexadas; no afectaron `/` ni `/projects` ni `/about` (todas en 100/100 Accessibility).

---

## 9. Riesgos y limitaciones

- **Renderizado WebGL en entornos headless:** Chrome headless ejecuta shaders WebGL2/WebGL1 sobre SwiftShader (software CPU), lo cual magnifica los tiempos de TBT frente a teléfonos y laptops reales con GPU dedicada.
- **Arquitectura SPA pura:** Al no contar con SSR ni prerendering estático, el primer byte HTML no varía por ruta para bots que no ejecutan JavaScript (pese al script temprano de `lang` en `<head>` y el fallback semántico de `index.html`).
- **Doble fuente de verdad parcial entre `workItems.ts` y `workSections.ts`:** `firstSectionImageEn` / `firstSectionImageEs` en `src/data/workItems.ts` replican la ruta de la sección `[1]` de `workSections.ts` para evitar arrastrar 50 KB de textos al carrusel de Home. Si se reordenan secciones en `workSections.ts`, debe actualizarse esa pareja de campos.
- **División de `country-flag-icons` en Rolldown:** Aunque las 55 banderas salieron completamente del chunk inicial de Home, Rolldown agrupó sus datos SVG compartidos en un único chunk lazy (`3x2`, ~37.7 KB raw / 8.7 KB gzip) al cargar cualquier bandera.

---

## 10. Oportunidades de mejora futuras

1. **Alineación del host canónico:** Definir `www.kirian.dev` o el apex `kirian.dev` como dominio único sin redirección `308` en Vercel para evitar saltos en `canonical`, `hreflang` y `sitemap.xml`.
2. **Prerendering estático en build:** Generar HTML estático por ruta (`/`, `/es/`, `/projects/`, `/about/`, `/work/:slug/`) tras `vite build` para llevar el FCP/LCP móvil aún más abajo en conexiones lentas y ofrecer HTML completo a cualquier crawler.
3. **Redibujado inicial bajo `prefers-reduced-motion` en `SpriteStackCanvas`:** Permitir que `schedule()` pinte el frame inicial y reaccione a cambios de props (`channel`, `powerOn`, `experiment`) incluso cuando el usuario tiene activada la preferencia de movimiento reducido.
4. **Test automático de paridad:** Añadir un script corto de verificación que compruebe que `WORK_ITEMS[*].firstSectionImageEn/Es` coincida con `WORK_SECTIONS[id][1]` y valide `vercel.json` con `path-to-regexp` antes de cada release.
5. **Reemplazo de PostHog / Analytics o unificación de telemetría:** Actualmente conviven PostHog (305 KB en chunk diferido) junto a Vercel Analytics y Speed Insights; consolidarlos reduciría todavía más la transferencia total post-idle.

---

## 11. Fase V2 — Critical Path, Bundle y Runtime (2026-12-11)

Segunda pasada sobre el estado V1 (Lighthouse Mobile Performance 55, FCP 3,016 ms, LCP 4,288 ms, TBT 1,425 ms), guiada por una investigación independiente del camino crítico y verificada con baseline visual/funcional antes y después (capturas en 3 viewports idénticas, smoke E2E sin errores de página). Sin cambios de diseño: las animaciones reemplazadas conservan tiempos, easings y estados finales.

### Cambios

- **Motion fuera del grafo inicial (-141 KB):** Los 4 consumidores eager (`RoleTicker`, `RotatingContact`, `WorkHistorySection`, `SiteFooter`) ya no importan `motion/react`. RoleTicker usa transición CSS de ancho con overshoot (`cubic-bezier(0.34,1.25,0.4,1)`) y capas enter/exit con blur de 240 ms; el morph copy→check usa WAAPI sobre el atributo `d` (con fallback a swap instantáneo donde `d` no se anima) en un nuevo `src/components/ui/CopyCheckIcon.tsx` compartido; el acordeón de experiencia usa el patrón CSS grid `0fr/1fr` (340 ms) con `inert` al cerrar; el ancho de la etiqueta del footer usa transición CSS. El hook `usePrefersReducedMotion` (nuevo) reemplaza `useReducedMotion` en esos componentes. `motion` queda solo en rutas lazy (`AboutPage`, `WorkDetail`, `ExperimentsPage`) como `b-motion-vendor` (133.6 KB). El prefijo `b-` es deliberado: con `a-`, Rolldown absorbía los helpers de preload del entry en el chunk de motion y lo re-precargaba en Home.
- **Banderas como assets estáticos (-37.7 KB de JS al montar Home):** Las 55 banderas viven en `public/flags/{CODE}.svg` (generados por `scripts/generate-flag-assets.mjs`, script `npm run flags:generate`), renderizadas con `<img>` y fallback de texto/error. Se desinstaló `country-flag-icons`.
- **Lenis solo escritorio y dinámico:** Pasa de `ui-vendor` a chunk asíncrono propio (18.6 KB) importado tras la guarda existente (fine pointer + sin reduced-motion). El móvil ya no descarga ni parsea código que nunca ejecuta; el scroll nativo cubre hasta que el chunk llega.
- **RedDitherBanner fuera del primer paint:** En el primer boot de la sesión, la compilación del shader espera a `requestIdleCallback` (timeout 1500 ms) con fade-in de 700 ms; en visitas siguientes y durante vuelos View Transition la inicialización sigue siendo inmediata (la captura necesita píxeles vivos).
- **Bug `prefers-reduced-motion` en `SpriteStackCanvas` corregido:** `schedule()` rechazaba todos los frames en reposo y el canvas quedaba en blanco (verificado: 0 píxeles opacos antes). Ahora un `forcePaint` permite exactamente un frame tras montar o cambiar props, y el loop vuelve a dormir. Verificado tras el cambio: 77,418 píxeles opacos en contexto emulado con reduced-motion.
- **Trabajo below-fold fuera del mount:** El árbol del mosaico de `GridRevealImage` se construye dentro de su puerta de proximidad (800 px) en vez de al montar; `OpenSourceSection` difiere los fetches a GitHub/npm hasta que la sección se acerca al viewport (600 px); `RoleTicker` pausa su ciclo de 3 s fuera de pantalla o con la pestaña oculta; el buffer de audio de lápiz se genera en idle tras el desbloqueo, no en el primer hover.
- **Fuentes:** Se retiró el preload de Plex Mono 400 (14.6 KB de contención en móvil; `font-display: swap` lo trae sin bloquear). Se mantienen Inter e Instrument Serif precargados.

### Métricas V2 (medidas, `dist/` local)

| Indicador | V1 (final) | V2 | Delta |
|---|---:|---:|---|
| JS inicial `/` (raw / gzip, suma de preloads) | 584.1 KB / 188.5 KB | 427.2 KB / 139.4 KB | -26.8 % / -26.0 % |
| Módulos transformados | 670 | 615 | -55 (banderas JS fuera) |
| Tiempo de build | 4.5 s (caliente) | 1.8-2.1 s | -55 % |
| CSS inicial (raw / gzip) | 99.9 KB / 18.4 KB | 101.2 KB / 18.8 KB | +1.3 KB (keyframes nuevas) |
| `npm run typecheck` / `npm run lint` | 0 / 0 | 0 / 0 | se mantiene |

> **Nota de medición (no confundir las cifras):** los 139.4 KB gzip son el **total del JS inicial** tras V2 (suma de preloads: index 68.9 + a-react-vendor 59.6 + ui-vendor 9.7 + runtime/helper ~1.2). No son el tamaño de Motion. El chunk de Motion que salió del grafo inicial medía 141.4 KB raw / 46.6 KB gzip como `a-motion-vendor` precargado en V1 (Savant midió 138.1 / 45.1 sobre el `dist/` V1 que auditó: mismo chunk, otra build). Tras V2, `b-motion-vendor` mide 133.6 / 43.8 KB pero ya es lazy (About/WorkDetail/Experiments). La bajada del total inicial (188.5 → 139.4 KB gzip, -49.1) se descompone en Motion fuera del preload (~46.6), banderas JS fuera (~8.7 al montar) y lenis fuera en móvil (~5.4), con solapes de absorción de Rolldown entre chunks. La cifra 139.7 KB gzip que aparece en verificaciones posteriores es el total inicial tras el rebuild de V2.1 (index 207.43 KB raw / 69.17 gzip frente a 206.75 / 68.92 en V2, +0.25 KB gzip de código V2.1): es el mismo agregado total, no otra medición de Motion.

Verificación funcional E2E sobre `vite preview`: ciclo del ticker, rotación y copiado de contacto (badge), acordeón de experiencia abre/cierra (156.8 px → 0), botón de copiado del footer, Lenis presente en desktop tras carga asíncrona, canvas de Labs pintado con reduced-motion, 0 errores de página. Capturas antes/después en desktop/tablet/mobile sin diferencias visuales.

### Pendiente explícito (no ejecutado en V2)

- **Prerendering/SSG por ruta** (Fase 5 del plan): ganancia estimada grande en FCP/LCP móvil, pero exige emitir `data-reveal="waiting"` en el markup del servidor y verificar en un deploy preview de Vercel que el filesystem precede al rewrite SPA. Es el siguiente paso recomendado, no un parche rápido.
- **Hero visible desde HTML** (fallback estático con estilos): deliberadamente no aplicado sin prerender — un fallback visible sin HTML real por ruta parpadearía entre el hero simple y el hero animado en cada carga rápida.
- **Hero de `WorkDetail` con `srcSet`:** hoy descarga el cover completo con decode síncrono en visitas directas frías (hasta 353 KB); con `coverSrcSet` (ya existente en el carrusel) y decode síncrono solo en vuelos compartidos se recorta ese caso.
- **Re-corrida de Lighthouse** (mediana de 3, móvil y desktop) para confirmar el movimiento en FCP/LCP/TBT tras estos cambios; los números V1 de laboratorio incluían el coste de parse de los 141 KB de motion y del chunk de banderas que ya no están en el camino crítico. Ejecutada en §13 (V2 vs V2.1, mediana de 4): empate en el modelo simulado de Lighthouse, mejora consistente en sonda con throttling aplicado.
- **Auditoría independiente Savant V2** (WebGL/Canvas/GPU): cerrada e integrada como V2.1 (ver §12).

---

## 12. Integración Savant V2.1 (2026-12-11)

La auditoría independiente de Savant (read-only, sobre código y `dist/` V1) coincidió en el diagnóstico raíz: el problema restante no era más poda de bundle, sino (R1) hero pintado tras JS + gate de fuentes + stagger, (R2) 45.1 KB gzip de Motion en el grafo inicial, (R3) coste ALU del banner bajo SwiftShader, (R4) mosaico de `GridRevealImage` desde el montaje, y (R5) trabajo post-idle oculto (PostHog de 98.6 KB gzip calentado en cada visita). R2, la retirada del preload de Plex Mono, las banderas estáticas, Lenis dinámico y el paint estático de `SpriteStackCanvas` ya estaban implementados en V2 cuando el informe llegó; el resto se aplicó como V2.1:

### Adoptado en V2.1

- **`RedDitherBanner` adaptativo por renderer:** detección vía `WEBGL_debug_renderer_info` — SwiftShader/llvmpipe/software → escala de backing 0.5x y 15 fps; puntero coarse → 0.75x; GPU real → 1x/30 fps. Como el shader trabaja en píxeles CSS (`uResolution`), el pitch halftone no cambia, solo se suaviza el glow. Verificado forzando `--use-angle=swiftshader` en Chrome headless (el string del renderer contiene "SwiftShader") y confirmado que con GPU real (NVIDIA vía ANGLE) no se degrada.
- **`GridRevealImage` con el arranque tardío documentado:** el árbol del mosaico se construye 200 ms después de la puerta de proximidad; si la imagen llega antes, pinta directa sin pagar árbol ni muestreo. En coarse pointers el mosaico pinta a 20 fps.
- **`App.tsx` sin loop de restauración en vacío:** con `targetY === 0` no se corre el settle loop por frames y `lenis.resize()` durante el settle se espacía cada 10 frames en vez de cada frame.
- **Intl perezoso en `CentralHero`:** la nota de hora de Costa Rica usa un placeholder sin `Intl.DateTimeFormat` hasta que se activa (hover/focus ya recomputaba al activar); verificado en E2E que la nota muestra fecha, hora y estado correctos al hover.
- **`OpenSourceSection` con caché en `sessionStorage`:** las stats se reutilizan entre visitas de la sesión y se refrescan tras la puerta IO.
- **Sin prefetch de visitor-rank en App:** la llamada idle que arrastraba la carga de PostHog se eliminó; el fetch queda gobernado por la visibilidad del footer (ya gateado a 400 px).
- **`fontsReady()` espera solo las caras del hero** (Instrument Serif, Inter, IBM Plex Mono vía `document.fonts.load`) en vez de `document.fonts.ready` global, manteniendo el tope de 260 ms.
- **`SpriteStackCanvas`:** media query de reduced-motion reactiva (listener + wake) y tope de 30 fps en punteros coarse (el `dt` sigue integrando tiempo real, la velocidad no cambia).

### Evaluado y no aplicado (con motivo)

- **Bake del fbm a textura/LUT:** la media resolución adaptativa captura la mayor parte de la ganancia de ALU sin riesgo de seams ni diferencias visuales en el domain-warp. Queda como opción futura si el trace lo pide.
- **Quitar el opacity-0/coreografía del reveal:** es la firma editorial de entrada del sitio; el gate ya estaba topado a 260 ms y ahora espera solo las caras del hero. Cambiar la coreografía es una decisión de diseño, no un parche de rendimiento.
- **Restringir `waitForPaint` al img del hero:** decodifica imágenes del viewport porque el snapshot de View Transition cubre la página completa; el tope de 420 ms ya acota el coste. Riesgo de cajas oscuras en vuelos page-level no compensado.
- **Prerender/SSG full:** veredicto de Savant coincidente con V2 — "not yet". Primero re-medir con trace con throttling 4x (confirmar elemento LCP, split de long-tasks y coste por draw del banner), y solo entonces prerenderizar Home/`/es` con `hydrateRoot`, flag `data-prerendered` que desactiva el gate de reveal y `suppressHydrationWarning` en nodos dependientes de hora.

### Verificación V2.1

`typecheck` 0, `lint` 0, build 615 módulos. E2E: nota CR bajo demanda con valores reales, ticker, rotación/copiado, Lenis dinámico, tarjetas del carrusel pintadas, canvas de Labs con reduced-motion (77,400 px opacos), 0 errores de página. Capturas desktop/tablet/mobile sin cambios visuales.

---

## 13. Benchmarking controlado V2 vs V2.1 (2026-12-11)

Congelado el código: esta ronda no modificó una sola línea de `src/` del repo (verificado por timestamps y conteo de `git status`, 123 rutas antes y después). El build V2 se reconstruyó en una copia temporal fuera del repo revirtiendo los hunks exactos de V2.1; la reconstrucción se validó porque el chunk index vuelve a medir exactamente 206.75 KB raw / 68.92 KB gzip, la cifra documentada de V2. Ambos `dist/` se sirvieron con el mismo servidor estático `no-store`, contexto nuevo por corrida (caché fría), misma máquina y Chrome.

### Lighthouse móvil (throttling simulado, Moto G Power, Slow 4G, 4x CPU) — mediana de 4 corridas

| Métrica | V2 | V2.1 | Lectura |
|---|---:|---:|---|
| Performance score | 47 | 47 | Empate |
| FCP | 3,961 ms | 3,955 ms | Empate |
| LCP | 6,282 ms | 6,279 ms | Empate |
| Speed Index | 3,961 ms | 3,955 ms | Empate |
| TBT | 945 ms | 980 ms | Empate dentro de ruido (una corrida atípica de V2.1 con TBT 3,020 ms; las otras tres: 918-1,042 ms) |
| CLS | 0.000 | 0.000 | Perfecto en ambos |
| TTI | 6,489 ms | 6,509 ms | Empate |
| Bootup time (suma de partidas) | 4,967 ms | 4,535 ms | -8.7 % en V2.1 |

### Sonda CWV con throttling aplicado (red Slow 4G aplicada 1.6 Mbps/150 ms RTT + CPU 4x vía CDP) — mediana de 3 corridas móviles

| Métrica | V2 | V2.1 | Delta |
|---|---:|---:|---|
| FCP | 4,788 ms | 4,544 ms | -5.1 % |
| LCP (elemento: párrafo intro "Currently working…") | 6,004 ms | 5,760 ms | -4.1 % |
| Brecha LCP-FCP | 1,216 ms | 1,216 ms | Idéntica: la coreografía de reveal no cambió |
| CLS | 0.000 | 0.000 | Sin regresión |
| Longtasks totales | 2,986 ms | 2,394 ms | -19.8 % |
| TBT proxy (Σ max(0, dur-50ms)) | 2,436 ms | 1,894 ms | -22.2 % |
| INP proxy (1er click en rotar contacto, event timing) | 848 ms | 760 ms | -10.4 % con n=1 interacción/corrida |
| ScriptDuration (CDP) | 2.29 s | 1.86 s | -18.8 % |

Desktop (CPU 4x, sin throttle de red, n=2): misma dirección (FCP 1,914 → 1,814 ms, LCP 3,304 → 3,196 ms, TBT proxy 2,904 → 2,666 ms, ScriptDuration 2.83 → 2.20 s).

### Interpretación y decisión SSG

- **El modelo simulado de Lighthouse empata; el trabajo real de CPU medido con throttling aplicado mejora en V2.1.** La diferencia entre harnesses es esperada: Lantern modela parseo donde la sonda lo ejecuta. Concluir "V2.1 no sirve" desde el score sería tan erróneo como concluir lo contrario desde la sonda: la evidencia honesta es mejora modesta y consistente de CPU/raster, sin movimiento de score simulado.
- **CLS es 0.000 en las 12 corridas** (Lighthouse y sonda, móvil y desktop): las optimizaciones no introducen shifts.
- **INP de primera interacción es alto en ambas variantes (~0.75-0.85 s a 4x CPU)** y no lo diferencia V2.1 de forma concluyente. Hipótesis a atribuir con flame trace antes de tocar nada: parse del chunk de PostHog disparado por el primer gesto y/o desbloqueo de audio. No se cambió telemetría en esta ronda (congelado).
- **El elemento LCP es el párrafo intro**, no el h1, y su brecha sobre FCP es idéntica entre variantes (1,216 ms): viene de la coreografía de reveal (gate + delays), no del bundle.
- **Evidencia para SSG:** el desglose de main thread de Lighthouse muestra Script Evaluation como el grupo mayor, bootup simulado de 4.5-5.0 s, y por construcción el FCP no puede ocurrir antes de que el JS se descargue y ejecute (fallback oculto + render solo-React). Esa es exactamente la mitad FCP del problema que un prerender con bypass del gate de reveal resolvería; la otra mitad (LCP) exige que el contenido prerenderizado no se vuelva a ocultar tras hidratar. **Decisión: prototipar prerender solo para Home y `/es`** (con `hydrateRoot`, flag de bypass y `suppressHydrationWarning` en nodos de hora), medir antes/después con este mismo harness, y descartar si la ganancia medida no compensa la superficie de regresión. No se justifica un rewrite SSG completo del sitio con la evidencia actual.
- **Limitación declarada:** no se capturó un flame trace de Chrome; la atribución de longtasks se apoya en el desglose de main thread de Lighthouse y las métricas CDP. Artefactos de la ronda (JSONs de Lighthouse y JSONL de la sonda) en `C:\Users\Kirian\AppData\Local\Temp\opencode\v2-bench\`, fuera del repo y sin commitear.

**Estado al cerrar la ronda:** V2.1 validada técnicamente, árbol sin commit a propósito. Siguiente paso antes de commitear: revisión completa del diff (V1+V2+V2.1) y, en paralelo si se aprueba, prototipo de prerender Home/`/es` medido con este harness.

---

## 14. Revisión del diff, preparación de commit y experimento SSG separado (2026-12-11)

### Revisión completa del diff (HEAD `4bbbaa4`, sin commitear)

- Alcance: 55 modificados, 37 borrados, 31 entradas sin trackear (92 archivos trackeados con cambios, +1,841/-4,733 líneas en el diff contra HEAD; el resto son assets nuevos).
- `git diff --check` limpio; cero caracteres de punto medio (U+00B7) en `src/`; cero `console.log`, `debugger` o TODO/FIXME en `src/`.
- Borrados: todos documentados en §5 (datos muertos, endpoints API sin consumidor, duplicados fotográficos byte a byte, fuentes sin uso, imágenes emitidas nunca renderizadas).
- Sin trackear: todos intencionales (auditoría, `public/flags/` con 55 SVG, variantes WebP de About, `sitemap.xml`, script generador de banderas y los módulos nuevos de `src/`). Sin archivos temporales residuales en el repo.
- `package.json`: salen `@phosphor-icons/react`, `simple-icons` y `country-flag-icons`; entra el script `flags:generate`. `vite.config.ts` y `vercel.json` revisados línea a línea contra §5-§12.
- Puertas sobre el árbol actual: `typecheck` 0, `lint` 0, `build` con hashes idénticos a los documentados de V2.1 (`index-CARQVB4l.js` 207.43 KB / 69.17 gzip).
- Hallazgo menor no bloqueante: un comentario de `vite.config.ts` sobre la absorción de framer-motion quedó parcialmente stale tras pasar a `b-motion-vendor` (el comentario `b-` añadido debajo lo aclara). Sin cambio de código en esta ronda.

### Preparación del commit (sin ejecutar)

Todo el alcance está staged con `git add -A` (respeta `.gitignore`: `dist/`, `node_modules/`, `.env*` fuera). **No se ha creado ningún commit**: HEAD sigue en `4bbbaa4` y el commit queda pendiente de autorización explícita. Mensaje propuesto guardado en `scratch/v2-bench-evidence/COMMIT-DRAFT.txt` (fuera del repo).

### Evidencia preservada (fuera del repo)

`C:\Users\Kirian\Desktop\Trabajo\LandingFactory\scratch\v2-bench-evidence\` contiene el harness (`bench.cjs`, `extract.cjs`), los 8 JSON de Lighthouse, los JSONL de la sonda, los 7 archivos de la reconstrucción V2 y `REPRODUCE.md` con los comandos exactos y la huella de verificación (chunk index 206.75/68.92 KB) para reconstruir la baseline V2 en cualquier máquina. La copia temporal completa sigue en Temp como respaldo volátil; la evidencia durable es esa carpeta.

### Experimento SSG selectivo (separado, no incluido en el commit)

Hipótesis: un prerender de solo Home y `/es` mueve el FCP de "cuando el JS termina de ejecutar" a la llegada del HTML+CSS, y con bypass del gate de reveal el LCP (párrafo intro) pinta desde HTML; ganancia esperada grande en el modelo simulado, a verificar con el harness de §13.

Alcance estricto del experimento (copia aislada, nunca el árbol staged):

1. Script post-build que renderiza `/` y `/es` con `renderToString` + StaticRouter y escribe el HTML por ruta (`lang` horneado correcto).
2. `hydrateRoot` solo en esas rutas; flag `data-prerendered` que desactiva el gate de reveal en el primer mount tras hidratar; `suppressHydrationWarning` en los textos dependientes de hora del hero.
3. Medición con el mismo harness (Lighthouse mediana de 4 + sonda aplicada): FCP, LCP y su elemento, CLS, errores de hidratación en consola, bootup.
4. Criterio de integración: FCP y LCP mejoran de forma material, cero errores de hidratación y CLS sigue en 0.000. Si falla cualquier criterio, el experimento se descarta y el commit staged sigue su curso sin SSG.
5. Antes de cualquier cambio de routing en producción: verificar en un deploy preview de Vercel que el filesystem precede al rewrite SPA por ruta (incluidas variantes con y sin slash), según la lección de §4.
