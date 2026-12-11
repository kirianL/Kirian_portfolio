/**
 * Viewer locale and timezone helper.
 * Used across CentralHero (visitor flag, time difference) and
 * ExperimentsPage (Costa Rica time state).
 */

export const TIMEZONE_TO_COUNTRY: Record<string, string> = {
  // United States & Canada
  "America/New_York": "US",
  "America/Chicago": "US",
  "America/Denver": "US",
  "America/Los_Angeles": "US",
  "America/Phoenix": "US",
  "America/Anchorage": "US",
  "Pacific/Honolulu": "US",
  "America/Detroit": "US",
  "America/Toronto": "CA",
  "America/Vancouver": "CA",
  "America/Montreal": "CA",
  "America/Edmonton": "CA",
  "America/Winnipeg": "CA",
  "America/Halifax": "CA",

  // Latin America & Caribbean (Hispanic)
  "America/Costa_Rica": "CR",
  "America/Mexico_City": "MX",
  "America/Cancun": "MX",
  "America/Monterrey": "MX",
  "America/Tijuana": "MX",
  "America/Bogota": "CO",
  "America/Argentina/Buenos_Aires": "AR",
  "America/Buenos_Aires": "AR",
  "America/Santiago": "CL",
  "America/Lima": "PE",
  "America/Caracas": "VE",
  "America/Guayaquil": "EC",
  "America/Guatemala": "GT",
  "America/Havana": "CU",
  "America/La_Paz": "BO",
  "America/Santo_Domingo": "DO",
  "America/Tegucigalpa": "HN",
  "America/Asuncion": "PY",
  "America/El_Salvador": "SV",
  "America/Managua": "NI",
  "America/Panama": "PA",
  "America/Montevideo": "UY",
  "America/Puerto_Rico": "PR",

  // Brazil & other Americas
  "America/Sao_Paulo": "BR",
  "America/Fortaleza": "BR",
  "America/Manaus": "BR",

  // Europe
  "Europe/Madrid": "ES",
  "Atlantic/Canary": "ES",
  "Europe/London": "GB",
  "Europe/Paris": "FR",
  "Europe/Berlin": "DE",
  "Europe/Rome": "IT",
  "Europe/Amsterdam": "NL",
  "Europe/Brussels": "BE",
  "Europe/Dublin": "IE",
  "Europe/Lisbon": "PT",
  "Europe/Zurich": "CH",
  "Europe/Stockholm": "SE",
  "Europe/Oslo": "NO",
  "Europe/Copenhagen": "DK",
  "Europe/Warsaw": "PL",

  // Asia / Pacific
  "Asia/Tokyo": "JP",
  "Asia/Seoul": "KR",
  "Asia/Shanghai": "CN",
  "Asia/Singapore": "SG",
  "Asia/Kolkata": "IN",
  "Australia/Sydney": "AU",
  "Australia/Melbourne": "AU",
  "Pacific/Auckland": "NZ",
};

/**
 * Returns the effective viewer timezone, respecting query param ?tz=
 * and falling back to the browser Intl timezone.
 */
export function getViewerTimeZone(): string {
  if (typeof window !== "undefined") {
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const tzParam = urlParams.get("tz");
      if (tzParam) return tzParam;
    } catch (err) {
      if (import.meta.env.DEV) {
        console.warn("[viewer-locale] failed to read tz query param", err);
      }
    }
  }

  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch (err) {
    if (import.meta.env.DEV) {
      console.warn("[viewer-locale] failed to resolve Intl timezone", err);
    }
    return "UTC";
  }
}

/**
 * Resolves country ISO alpha-2 code from a timezone string.
 */
export function getCountryCodeFromTimeZone(tz: string): string | null {
  if (TIMEZONE_TO_COUNTRY[tz]) return TIMEZONE_TO_COUNTRY[tz];

  // Heuristic prefix matching
  if (tz.startsWith("America/Argentina/")) return "AR";
  if (tz.startsWith("America/Indiana/")) return "US";
  if (tz.startsWith("America/Kentucky/")) return "US";
  if (tz.startsWith("America/North_Dakota/")) return "US";

  return null;
}

export function getZonedWallClockMs(date: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);

  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  const hour = map.hour === "24" ? 0 : Number(map.hour);
  return Date.UTC(
    Number(map.year),
    Number(map.month) - 1,
    Number(map.day),
    hour,
    Number(map.minute),
  );
}

export interface ZonedTime {
  hour: number;
  minute: number;
  label: string;
}

export function getTimeInZone(date: Date, timeZone: string): ZonedTime {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    hourCycle: "h23",
  }).formatToParts(date);
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  const hour = Number(map.hour === "24" ? 0 : map.hour);
  const minute = Number(map.minute ?? "0");
  const label = `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
  return { hour, minute, label };
}
