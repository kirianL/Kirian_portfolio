import * as React from "react";

// ---------------------------------------------------------------------------
// Route chunk prefetcher
// ---------------------------------------------------------------------------

const routePromises = new Map<string, Promise<unknown>>();
const loadedRoutes = new Set<string>();

function normalizeRouteKey(path: string): string {
  if (typeof path !== "string" || path.length === 0) return "/";
  const base = path.split(/[?#]/, 1)[0] || "/";
  let normalized = base.replace(/\/+$/, "");
  if (normalized === "") normalized = "/";

  // Strip a leading /es prefix so /es/projects matches /projects, etc.
  if (normalized === "/es") return "/";
  if (normalized.startsWith("/es/")) {
    return normalized.slice(3) || "/";
  }
  return normalized;
}

function getRouteLoader(key: string): (() => Promise<unknown>) | null {
  if (key === "/projects") return () => import("@/pages/ProjectsPage");
  if (key === "/about") return () => import("@/pages/AboutPage");
  if (key === "/experiments" || key === "/experimentos") {
    return () => import("@/pages/ExperimentsPage");
  }
  if (key === "/experiments/voxel-art" || key === "/experimentos/voxel-art") {
    return () => import("@/pages/ExperimentsPage");
  }
  return null;
}

export function isRouteLoaded(path: string): boolean {
  const key = normalizeRouteKey(path);
  return getRouteLoader(key) === null || loadedRoutes.has(key);
}

export function preloadRoute(path: string, timeoutMs = 450): Promise<void> {
  if (typeof path !== "string" || path.length === 0) return Promise.resolve();

  const key = normalizeRouteKey(path);
  const loader = getRouteLoader(key);
  if (!loader || loadedRoutes.has(key)) return Promise.resolve();

  let promise = routePromises.get(key);
  if (!promise) {
    promise = loader().then(
      (mod) => {
        loadedRoutes.add(key);
        return mod;
      },
      (err) => {
        routePromises.delete(key);
        throw err;
      },
    );
    routePromises.set(key, promise);
  }

  const settled = promise.then(
    () => undefined,
    () => undefined,
  );
  if (typeof window === "undefined" || !Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    return settled;
  }
  return Promise.race([
    settled,
    new Promise<void>((resolve) => window.setTimeout(resolve, timeoutMs)),
  ]);
}

export function prefetchRoute(path: string): void {
  if (typeof path !== "string" || path.length === 0) return;
  void preloadRoute(path, Infinity);
}

// ---------------------------------------------------------------------------
// Trajectory prefetch (shared, passive pointermove listener)
// ---------------------------------------------------------------------------

interface TrajectoryEntry {
  onPrefetch: () => void;
  hitSlop: number;
  fired: boolean;
}

const entries = new Map<HTMLElement, TrajectoryEntry>();
let samples: { x: number; y: number; t: number }[] = [];
let listenerAttached = false;

function ensureListener() {
  if (listenerAttached) return;
  if (typeof window === "undefined") return;
  let fine = false;
  try {
    fine = window.matchMedia("(pointer: fine)").matches;
  } catch {
    fine = false;
  }
  if (!fine) return;
  listenerAttached = true;
  window.addEventListener("pointermove", handleMove, { passive: true });
}

function handleMove(e: PointerEvent) {
  const now = performance.now();
  samples.push({ x: e.clientX, y: e.clientY, t: now });
  samples = samples.filter((s) => now - s.t < 200).slice(-6);

  let vx = 0;
  let vy = 0;
  if (samples.length >= 2) {
    const first = samples[0];
    const last = samples[samples.length - 1];
    const dt = last.t - first.t;
    if (dt > 0) {
      vx = (last.x - first.x) / dt;
      vy = (last.y - first.y) / dt;
    }
  }

  // Project cursor 120ms ahead.
  const px = e.clientX + vx * 120;
  const py = e.clientY + vy * 120;

  for (const [el, entry] of entries) {
    if (entry.fired) continue;
    let rect: DOMRect;
    try {
      rect = el.getBoundingClientRect();
    } catch {
      continue;
    }
    const slop = entry.hitSlop;
    if (
      px >= rect.left - slop &&
      px <= rect.right + slop &&
      py >= rect.top - slop &&
      py <= rect.bottom + slop
    ) {
      entry.fired = true;
      try {
        entry.onPrefetch();
      } catch {
        // ignore
      }
    }
  }
}

function register(el: HTMLElement, entry: TrajectoryEntry) {
  entries.set(el, entry);
  ensureListener();
}

function unregister(el: HTMLElement) {
  entries.delete(el);
}

export function useTrajectoryPrefetch<T extends HTMLElement>(
  onPrefetch: () => void,
  options?: { hitSlop?: number; enabled?: boolean; ref?: React.RefObject<T | null> },
) {
  const hitSlop = options?.hitSlop ?? 28;
  const enabled = options?.enabled ?? true;
  const externalRef = options?.ref;

  const nodeRef = React.useRef<T | null>(null);
  const onPrefetchRef = React.useRef(onPrefetch);
  onPrefetchRef.current = onPrefetch;

  const setRef = React.useCallback(
    (node: T | null) => {
      if (nodeRef.current && nodeRef.current !== node) {
        unregister(nodeRef.current as unknown as HTMLElement);
      }
      nodeRef.current = node;

      if (node && enabled) {
        const entry: TrajectoryEntry = {
          onPrefetch: () => onPrefetchRef.current(),
          hitSlop,
          fired: false,
        };
        register(node as unknown as HTMLElement, entry);
      }

      if (externalRef) {
        if (typeof externalRef === "function") {
          (externalRef as (n: T | null) => void)(node);
        } else {
          (externalRef as React.MutableRefObject<T | null>).current = node;
        }
      }
    },
    [enabled, hitSlop, externalRef],
  );

  const fired = React.useRef(false);

  const onFocus = React.useCallback(() => {
    if (!enabled) return;
    const el = nodeRef.current;
    const entry = el ? entries.get(el as unknown as HTMLElement) : undefined;
    if (entry && entry.fired) return;
    if (entry) entry.fired = true;
    if (fired.current) return;
    fired.current = true;
    try {
      onPrefetchRef.current();
    } catch {
      // ignore
    }
  }, [enabled]);

  const onTouchStart = React.useCallback(() => {
    if (!enabled) return;
    const el = nodeRef.current;
    const entry = el ? entries.get(el as unknown as HTMLElement) : undefined;
    if (entry && entry.fired) return;
    if (entry) entry.fired = true;
    if (fired.current) return;
    fired.current = true;
    try {
      onPrefetchRef.current();
    } catch {
      // ignore
    }
  }, [enabled]);

  // Cleanup on unmount
  React.useEffect(() => {
    return () => {
      if (nodeRef.current) {
        unregister(nodeRef.current as unknown as HTMLElement);
      }
    };
  }, []);

  return { ref: setRef, onFocus, onTouchStart };
}
