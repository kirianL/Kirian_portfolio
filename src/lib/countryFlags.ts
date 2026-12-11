// Flag SVGs ship as static assets in `public/flags/` (generated from the
// country-flag-icons package by `scripts/generate-flag-assets.mjs`), so a
// single Costa Rica flag on Home no longer downloads a 37.7 KB JS chunk
// holding all 55 flags. Countries outside this list render a text fallback.
export const SUPPORTED_FLAG_CODES = [
  "AR", "AT", "AU", "BE", "BO", "BR", "CA", "CH", "CL", "CN", "CO", "CR",
  "CZ", "DE", "DK", "DO", "EC", "ES", "FI", "FR", "GB", "GR", "GT", "HN",
  "ID", "IE", "IL", "IN", "IT", "JP", "KR", "MX", "NG", "NI", "NL", "NO",
  "NZ", "PA", "PE", "PH", "PK", "PL", "PT", "PY", "RO", "SE", "SG", "SV",
  "TW", "UA", "US", "UY", "VE", "VN", "ZA",
] as const;

const SUPPORTED = new Set<string>(SUPPORTED_FLAG_CODES);

export function normalizeCountryCode(
  code: string | null | undefined,
): string {
  return code ? code.trim().toUpperCase() : "";
}

export function isSupportedCountryFlag(
  code: string | null | undefined,
): boolean {
  return SUPPORTED.has(normalizeCountryCode(code));
}

export function flagAssetUrl(code: string | null | undefined): string {
  return `/flags/${normalizeCountryCode(code)}.svg`;
}
