import { useEffect, useRef, useState } from "react";
import { ensurePostHog } from "@/lib/posthog";
import { getCountryCodeFromTimeZone, getViewerTimeZone } from "@/lib/viewer-locale";

export type VisitorRankPayload =
  | {
      status: "ranked";
      provisional: boolean;
      rank: number;
      globalRank: number;
      countryCode: string;
      countryName: string;
      countryTotal: number;
      totalVisitors: number;
      totalViews?: number;
      totalCountries: number;
    }
  | {
      status: "global";
      provisional: false;
      rank: null;
      countryCode: null;
      countryName: null;
      countryTotal: null;
      totalVisitors: number;
      totalViews?: number;
      totalCountries: number;
    };

export type VisitorRankPhase = "idle" | "loading" | "ready" | "error";

interface CachedVisitorRank {
  distinctId: string;
  cachedAt: number;
  payload: VisitorRankPayload;
}

const CACHE_KEY = "kirian_visitor_rank_v5";
const CONFIRMED_TTL_MS = 12 * 60 * 60 * 1000;
const GLOBAL_TTL_MS = 60 * 60 * 1000;
const PROVISIONAL_TTL_MS = 10 * 60 * 1000;
const PROVISIONAL_UPGRADE_DELAYS_MS = [5_000, 15_000] as const;

function readCachedRank(cacheId: string): CachedVisitorRank | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedVisitorRank;
    if (
      !parsed ||
      parsed.distinctId !== cacheId ||
      !parsed.payload ||
      (parsed.payload.status !== "ranked" && parsed.payload.status !== "global") ||
      typeof parsed.payload.totalVisitors !== "number" ||
      typeof parsed.payload.totalCountries !== "number" ||
      typeof parsed.payload.totalViews !== "number"
    ) {
      return null;
    }
    const age = Date.now() - parsed.cachedAt;
    const maxAge = parsed.payload.provisional
      ? PROVISIONAL_TTL_MS
      : parsed.payload.status === "global"
        ? GLOBAL_TTL_MS
        : CONFIRMED_TTL_MS;
    if (age > maxAge) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeCachedRank(cacheId: string, payload: VisitorRankPayload): void {
  if (typeof window === "undefined") return;
  try {
    const entry: CachedVisitorRank = {
      distinctId: cacheId,
      cachedAt: Date.now(),
      payload,
    };
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(entry));
  } catch {
    // Private browsing or storage full — keep state in memory.
  }
}

async function fetchRankFromApi(
  distinctId: string | null,
  tzCountry: string | null,
  fresh: boolean,
  signal: AbortSignal,
): Promise<VisitorRankPayload | null> {
  const params = new URLSearchParams();
  if (distinctId) params.set("distinctId", distinctId);
  if (tzCountry) params.set("tzCountry", tzCountry);
  if (fresh) params.set("fresh", "1");
  const qs = params.toString();
  const url = qs ? `/api/visitor-rank?${qs}` : "/api/visitor-rank";

  const res = await fetch(url, { signal });
  if (!res.ok) return null;
  const json = (await res.json()) as VisitorRankPayload | { status: "unavailable" };
  if (!json || json.status === "unavailable") return null;
  return json;
}

// One in-flight load shared by the idle prefetch and the footer hook, so the
// API is hit once even when both fire before the footer scrolls into view.
let sharedRankLoad: Promise<VisitorRankPayload | null> | null = null;

function loadRankShared(
  distinctId: string | null,
  tzCountry: string | null,
): Promise<VisitorRankPayload | null> {
  if (sharedRankLoad) return sharedRankLoad;
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 8000);
  sharedRankLoad = fetchRankFromApi(distinctId, tzCountry, false, controller.signal)
    .catch(() => null)
    .finally(() => {
      window.clearTimeout(timer);
      sharedRankLoad = null;
    });
  return sharedRankLoad;
}

/**
 * Warms the visitor-rank cache during browser idle time so the footer can
 * paint the numbers instantly instead of waiting on the API at scroll time.
 */
export function prefetchVisitorRank(): void {
  if (typeof window === "undefined") return;
  void (async () => {
    const distinctId = await ensurePostHog().catch(() => null);
    const tzCountry = getCountryCodeFromTimeZone(getViewerTimeZone());
    const cacheId = distinctId ?? `anon_${tzCountry ?? "none"}`;
    if (readCachedRank(cacheId)) return;
    const result = await loadRankShared(distinctId, tzCountry);
    if (result) writeCachedRank(cacheId, result);
  })();
}

export function useVisitorRank(enabled: boolean): {
  phase: VisitorRankPhase;
  data: VisitorRankPayload | null;
} {
  const [phase, setPhase] = useState<VisitorRankPhase>("idle");
  const [data, setData] = useState<VisitorRankPayload | null>(null);
  const upgradeTriggeredRef = useRef(false);

  useEffect(() => {
    if (!enabled) return;

    const controller = new AbortController();
    let upgradeTimer: number | null = null;
    let disposed = false;

    const run = async () => {
      const distinctId = await ensurePostHog();
      if (disposed) return;

      const tzCountry = getCountryCodeFromTimeZone(getViewerTimeZone());
      const cacheId = distinctId ?? `anon_${tzCountry ?? "none"}`;
      const cached = readCachedRank(cacheId);

      if (cached) {
        setData(cached.payload);
        setPhase("ready");

        // Confirmed PostHog rank: authoritative, no network call needed.
        const isProvisional =
          cached.payload.status === "ranked" && cached.payload.provisional;
        if (!isProvisional || !distinctId || upgradeTriggeredRef.current) {
          return;
        }
        upgradeTriggeredRef.current = true;
        try {
          const upgraded = await fetchRankFromApi(
            distinctId,
            tzCountry,
            true,
            controller.signal,
          );
          if (!disposed && upgraded && upgraded.status === "ranked" && !upgraded.provisional) {
            writeCachedRank(cacheId, upgraded);
            setData(upgraded);
          }
        } catch {
          // Keep provisional value if background refresh fails.
        }
        return;
      }

      setPhase("loading");

      try {
        const result = await loadRankShared(distinctId, tzCountry);
        if (disposed) return;

        if (!result) {
          setPhase("error");
          return;
        }

        writeCachedRank(cacheId, result);
        setData(result);
        setPhase("ready");

        // Newly arrived visitor on production may still be ingesting into PostHog ClickHouse;
        // schedule silent confirmation checks while keeping the locked number.
        if (
          distinctId &&
          result.status === "ranked" &&
          result.provisional &&
          !upgradeTriggeredRef.current
        ) {
          upgradeTriggeredRef.current = true;
          const scheduleUpgrade = (attemptIndex: number) => {
            const delayMs = PROVISIONAL_UPGRADE_DELAYS_MS[attemptIndex];
            if (delayMs === undefined) return;
            upgradeTimer = window.setTimeout(async () => {
              try {
                const upgraded = await fetchRankFromApi(
                  distinctId,
                  tzCountry,
                  true,
                  controller.signal,
                );
                if (disposed) return;
                if (
                  upgraded &&
                  upgraded.status === "ranked" &&
                  !upgraded.provisional
                ) {
                  writeCachedRank(cacheId, upgraded);
                  setData(upgraded);
                  return;
                }
              } catch {
                // Retry on next attempt if one remains.
              }
              if (!disposed) {
                scheduleUpgrade(attemptIndex + 1);
              }
            }, delayMs);
          };
          scheduleUpgrade(0);
        }
      } catch {
        if (!disposed && !controller.signal.aborted) {
          setPhase("error");
        }
      }
    };

    void run();

    return () => {
      disposed = true;
      controller.abort();
      if (upgradeTimer !== null) {
        window.clearTimeout(upgradeTimer);
      }
    };
  }, [enabled]);

  return { phase, data };
}

export function formatOrdinalEn(n: number): string {
  try {
    const pr = new Intl.PluralRules("en", { type: "ordinal" });
    const suffixes: Record<string, string> = {
      one: "st",
      two: "nd",
      few: "rd",
      other: "th",
    };
    const rule = pr.select(n);
    return `${n}${suffixes[rule] ?? "th"}`;
  } catch {
    return `#${n}`;
  }
}

export function formatCountryName(
  countryCode: string | null,
  fallbackName: string | null,
  lang: "en" | "es",
): string | null {
  if (!countryCode) return fallbackName;
  try {
    const dn = new Intl.DisplayNames([lang === "es" ? "es" : "en"], {
      type: "region",
    });
    return dn.of(countryCode.toUpperCase()) || fallbackName || countryCode;
  } catch {
    return fallbackName || countryCode;
  }
}
