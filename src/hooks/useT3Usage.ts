import { useCallback, useEffect, useRef, useState } from "react";
import type { T3UsageResponse, T3UsageSnapshot } from "@/lib/t3Usage";

const CACHE_KEY = "kirian_t3_usage_v1";
const POLL_MS = 60_000;

export type T3UsagePhase = "loading" | "ready" | "unavailable";

function readCachedSnapshot(): T3UsageSnapshot | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as T3UsageSnapshot;
    if (parsed?.v !== 1 || !parsed?.totals || !Array.isArray(parsed?.daily)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function isSnapshot(value: unknown): value is T3UsageSnapshot {
  if (!value || typeof value !== "object") return false;
  const candidate = value as T3UsageSnapshot;
  return (
    candidate.v === 1 &&
    typeof candidate.generatedAt === "string" &&
    typeof candidate.totals?.tokens === "number" &&
    Array.isArray(candidate.daily) &&
    Array.isArray(candidate.models)
  );
}

/**
 * Reads the aggregate snapshot from /api/t3-usage. The cached copy paints the
 * charts immediately on repeat visits, while a fresh poll every minute keeps
 * the page honest without hammering the endpoint when the tab is hidden.
 */
export function useT3Usage(enabled = true) {
  const [snapshot, setSnapshot] = useState<T3UsageSnapshot | null>(readCachedSnapshot);
  const [phase, setPhase] = useState<T3UsagePhase>(() =>
    readCachedSnapshot() ? "ready" : "loading",
  );
  const [stale, setStale] = useState(false);

  const inFlightRef = useRef(false);

  const load = useCallback(async () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;

    try {
      const response = await fetch("/api/t3-usage", {
        headers: { Accept: "application/json" },
        cache: "no-store",
      });
      const payload = (await response.json()) as T3UsageResponse;

      if (payload?.status === "ok" && isSnapshot(payload.snapshot)) {
        setSnapshot(payload.snapshot);
        setPhase("ready");
        setStale(false);
        try {
          window.localStorage.setItem(CACHE_KEY, JSON.stringify(payload.snapshot));
        } catch {
          // Storage can be full or blocked; the live data still renders.
        }
      } else {
        setPhase((current) => (current === "ready" ? "ready" : "unavailable"));
        setStale(true);
      }
    } catch {
      setPhase((current) => (current === "ready" ? "ready" : "unavailable"));
      setStale(true);
    } finally {
      inFlightRef.current = false;
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;

    let cancelled = false;
    let timer: number | null = null;

    const run = () => {
      if (cancelled) return;
      void load();
    };

    const startPolling = () => {
      if (timer !== null) return;
      timer = window.setInterval(run, POLL_MS);
    };

    const stopPolling = () => {
      if (timer === null) return;
      window.clearInterval(timer);
      timer = null;
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        stopPolling();
        return;
      }
      run();
      startPolling();
    };

    run();
    startPolling();
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      cancelled = true;
      stopPolling();
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [enabled, load]);

  return { snapshot, phase, stale, refresh: load };
}
