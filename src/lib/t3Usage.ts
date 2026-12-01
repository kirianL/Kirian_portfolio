/**
 * Types and formatting helpers for the /t3 usage page.
 *
 * The numbers come from a snapshot that `scripts/sync-t3-usage.mjs` aggregates
 * from the local OpenCode database and publishes to Upstash. Nothing here
 * touches a provider API or a database: the page only reads the API route.
 */

export interface T3DailyPoint {
  day: string;
  tokens: number;
  cost: number;
  sessions: number;
}

export interface T3ModelEntry {
  id: string;
  provider: string;
  sessions: number;
  tokens: number;
  cost: number;
  share: number;
}

export interface T3ProviderEntry {
  id: string;
  sessions: number;
  tokens: number;
  cost: number;
}

export interface T3UsageSnapshot {
  v: number;
  generatedAt: string;
  host: string;
  source: string;
  windowDays: number;
  totals: {
    tokens: number;
    input: number;
    output: number;
    reasoning: number;
    cacheRead: number;
    cacheWrite: number;
    freeTokens: number;
    cost: number;
    sessions: number;
  };
  coverage: {
    firstAt: string | null;
    lastAt: string | null;
  };
  today: T3DailyPoint;
  daily: T3DailyPoint[];
  models: T3ModelEntry[];
  providers: T3ProviderEntry[];
}

export type T3UsageResponse =
  | { status: "ok"; fetchedAt: string; snapshot: T3UsageSnapshot }
  | { status: "unavailable" };

const compactNumber = new Map<string, Intl.NumberFormat>();

function compactFormatter(locale: "en" | "es") {
  const cached = compactNumber.get(locale);
  if (cached) return cached;
  const formatter = new Intl.NumberFormat(locale === "es" ? "es-CR" : "en-US", {
    notation: "compact",
    compactDisplay: "short",
    maximumFractionDigits: 2,
  });
  compactNumber.set(locale, formatter);
  return formatter;
}

/** 1_220_000_000 -> "1.22B" (en) / "1220 M" (es). */
export function formatTokens(value: number, locale: "en" | "es"): string {
  if (!Number.isFinite(value) || value <= 0) return "0";
  return compactFormatter(locale).format(value);
}

export function formatFullNumber(value: number, locale: "en" | "es"): string {
  return new Intl.NumberFormat(locale === "es" ? "es-CR" : "en-US").format(
    Math.round(value),
  );
}

/** Cost of billed usage, never a subscription estimate. */
export function formatCost(value: number, locale: "en" | "es"): string {
  const digits = value > 0 && value < 1 ? 3 : 2;
  return new Intl.NumberFormat(locale === "es" ? "es-CR" : "en-US", {
    style: "currency",
    currency: "USD",
    currencyDisplay: "narrowSymbol",
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}

export function formatPercent(ratio: number, locale: "en" | "es", digits = 1): string {
  if (!Number.isFinite(ratio)) return "0%";
  return new Intl.NumberFormat(locale === "es" ? "es-CR" : "en-US", {
    style: "percent",
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(ratio);
}

export function formatDay(isoDay: string, locale: "en" | "es"): string {
  const date = new Date(`${isoDay}T12:00:00`);
  if (Number.isNaN(date.getTime())) return isoDay;
  return new Intl.DateTimeFormat(locale === "es" ? "es-CR" : "en-US", {
    month: "short",
    day: "numeric",
  }).format(date);
}

export function formatMonthDay(iso: string | null, locale: "en" | "es"): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(locale === "es" ? "es-CR" : "en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

/** "hace 4 minutos" / "4 minutes ago", clamped to whole units. */
export function formatRelative(iso: string, locale: "en" | "es", now = Date.now()): string {
  const then = new Date(iso).getTime();
  if (!Number.isFinite(then)) return "";
  const seconds = Math.max(0, Math.round((now - then) / 1000));
  const formatter = new Intl.RelativeTimeFormat(locale === "es" ? "es" : "en", {
    numeric: "auto",
    style: "long",
  });

  if (seconds < 45) return formatter.format(-seconds, "second");
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return formatter.format(-minutes, "minute");
  const hours = Math.round(minutes / 60);
  if (hours < 36) return formatter.format(-hours, "hour");
  const days = Math.round(hours / 24);
  return formatter.format(-days, "day");
}

export function totalTokensOf(point: T3DailyPoint): number {
  return point.tokens;
}

/** Sum a slice of daily points. */
export function sumDaily(points: T3DailyPoint[]): {
  tokens: number;
  cost: number;
  sessions: number;
} {
  return points.reduce(
    (acc, point) => ({
      tokens: acc.tokens + point.tokens,
      cost: acc.cost + point.cost,
      sessions: acc.sessions + point.sessions,
    }),
    { tokens: 0, cost: 0, sessions: 0 },
  );
}
