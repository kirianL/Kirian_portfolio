// V2.2-RC: post-build selective prerender of Home (/) and /es only.
// Imports the production SSR bundle (dist-ssr/entry-server.js, built by
// `vite build --ssr`) so shipped HTML comes from production React, then
// injects the rendered tree into the built template, tagged with the route
// it was baked for. Fails loudly if any streaming segment markup survives.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const root = process.cwd();
const distDir = process.env.DIST_DIR || "dist";
const ssrBundle = path.join(root, process.env.SSR_DIR || "dist-ssr", "entry-server.js");
const template = fs.readFileSync(path.join(root, distDir, "index.html"), "utf8");
if (!template.includes("data-static-fallback")) {
  throw new Error("template does not contain the static fallback to replace");
}

const { render } = await import(pathToFileURL(ssrBundle).href);

const FORBIDDEN = ["$RC(", 'id="S:', 'id="B:', "<template", "$!--", "<div hidden id="];
const ES_DESCRIPTION =
  "Portafolio profesional de Kirian Luna, Ingeniero de Software basado en Costa Rica. Especialista en React, Next.js, Astro y desarrollo full-stack moderno.";
const EN_DESCRIPTION =
  "Professional portfolio of Kirian Luna, Software Engineer based in Costa Rica. Full-stack web engineering with TypeScript, React, Next.js and Astro.";
const routes = [
  {
    url: "/",
    file: path.join(root, distDir, "index.html"),
    lang: null,
    prerenderRoute: "/",
    intro: "Currently working",
    footer: "You made it to the bottom",
  },
  {
    url: "/es/",
    file: path.join(root, distDir, "es/index.html"),
    lang: "es",
    prerenderRoute: "/es/",
    intro: "Actualmente trabajando",
    footer: "Llegaste hasta el final",
  },
];

for (const route of routes) {
  const appHtml = await render(route.url);
  let out = template.replace(
    /<div id="root">[\s\S]*?<\/main>\s*<\/div>/,
    () =>
      `<div id="root" data-prerendered="true" data-prerendered-route="${route.prerenderRoute}">${appHtml}</div>`,
  );
  if (!out.includes('data-prerendered="true"')) {
    throw new Error(`prerender injection failed for ${route.url}`);
  }
  if (route.lang === "es") {
    out = out
      .replace('<html lang="en"', '<html lang="es"')
      .replaceAll(
        "<title>Kirian Luna | Software Engineer</title>",
        "<title>Kirian Luna | Ingeniero de Software</title>",
      )
      .replaceAll('content="Kirian Luna | Software Engineer"', 'content="Kirian Luna | Ingeniero de Software"')
      .replaceAll(EN_DESCRIPTION, ES_DESCRIPTION)
      .replace(
        '<link rel="canonical" href="https://kirian.dev/" />',
        '<link rel="canonical" href="https://kirian.dev/es/" />',
      )
      .replace(
        '<meta property="og:url" content="https://kirian.dev/" />',
        '<meta property="og:url" content="https://kirian.dev/es/" />',
      )
      .replace(
        '<meta property="og:locale" content="en_US" />',
        '<meta property="og:locale" content="es_ES" />',
      )
      .replace(
        '<meta property="og:locale:alternate" content="es_ES" />',
        '<meta property="og:locale:alternate" content="en_US" />',
      )
      .replace(
        '<meta name="twitter:url" content="https://kirian.dev/" />',
        '<meta name="twitter:url" content="https://kirian.dev/es/" />',
      )
      .replace('"url": "https://kirian.dev/"', '"url": "https://kirian.dev/es/"')
      .replace(
        '"description": "Software Engineer based in Costa Rica. Full-stack web engineering with TypeScript, React, Next.js and Astro."',
        '"description": "Ingeniero de Software basado en Costa Rica. Ingeniería web full-stack con TypeScript, React, Next.js y Astro."',
      );

    for (const expected of [
      '<html lang="es"',
      "<title>Kirian Luna | Ingeniero de Software</title>",
      '<link rel="canonical" href="https://kirian.dev/es/" />',
      '<meta property="og:url" content="https://kirian.dev/es/" />',
      '<meta property="og:locale" content="es_ES" />',
      '<meta name="twitter:url" content="https://kirian.dev/es/" />',
      '"url": "https://kirian.dev/es/"',
      ES_DESCRIPTION,
    ]) {
      if (!out.includes(expected)) {
        throw new Error(`prerender /es head baking failed: missing ${expected.slice(0, 60)}`);
      }
    }
  }

  for (const token of FORBIDDEN) {
    if (out.includes(token)) {
      throw new Error(
        `prerender output for ${route.url} contains streaming segment markup (${token}); refusing to ship hidden content`,
      );
    }
  }
  const introIdx = out.indexOf(route.intro);
  const footerIdx = out.indexOf(route.footer);
  if (introIdx === -1 || footerIdx === -1 || introIdx > footerIdx) {
    throw new Error(`prerender output for ${route.url} is missing inline intro/footer content in order`);
  }

  fs.mkdirSync(path.dirname(route.file), { recursive: true });
  fs.writeFileSync(route.file, out);
  console.log(`prerendered ${route.url} -> ${path.relative(root, route.file)} (${out.length} bytes)`);
}
