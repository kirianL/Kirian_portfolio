export function isSpanishPath(pathname: string): boolean {
  return pathname === "/es" || pathname.startsWith("/es/");
}

export function stripLocale(pathname: string): string {
  if (pathname === "/es") return "/";
  if (pathname.startsWith("/es/")) {
    return pathname.slice(3) || "/";
  }
  return pathname;
}

export function normalizeRouteKey(path: string): string {
  if (typeof path !== "string" || path.length === 0) return "/";
  const base = path.split(/[?#]/, 1)[0] || "/";
  let normalized = base.replace(/\/+$/, "");
  if (normalized === "") normalized = "/";
  return stripLocale(normalized);
}

export function toggleLanguagePath(pathname: string, targetEs: boolean): string {
  const clean = pathname.replace(/\/+$/, "") || "/";
  if (targetEs) {
    if (isSpanishPath(clean)) return clean;
    if (clean === "/experiments") return "/es/experimentos";
    if (clean === "/experimentos") return "/es/experimentos";
    if (clean === "/") return "/es/";
    return `/es${clean}`;
  }

  if (clean === "/es") return "/";
  if (clean.startsWith("/es/")) {
    const stripped = clean.slice(3) || "/";
    if (stripped === "/experimentos") return "/experiments";
    return stripped;
  }
  if (clean === "/experimentos") return "/experiments";
  return clean;
}

export function withLocale(
  pathname: string,
  locale: boolean | "es" | "en" | "ES" | "EN",
): string {
  const targetEs =
    typeof locale === "boolean"
      ? locale
      : locale.toLowerCase().startsWith("es");
  return toggleLanguagePath(pathname, targetEs);
}
