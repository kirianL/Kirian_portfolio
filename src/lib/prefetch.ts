import * as React from "react";
import { normalizeRouteKey } from "@/lib/localePath";

// ---------------------------------------------------------------------------
// Route chunk prefetcher
// ---------------------------------------------------------------------------

const routePromises = new Map<string, Promise<unknown>>();
const loadedRoutes = new Set<string>();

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
  rect: DOMRect | null;
  rectAt: number | null;
}

const entries = new Map<HTMLElement, TrajectoryEntry>();
const samples: { x: number; y: number; t: number }[] = [];
let listenerAttached = false;
let moveRafId = 0;
let pendingMove: { x: number; y: number; t: number } | null = null;

function invalidateRects() {
  for (const entry of entries.values()) {
    entry.rect = null;
    entry.rectAt = null;
  }
}

function cachedRect(el: HTMLElement, entry: TrajectoryEntry): DOMRect | null {
  if (
    entry.rect &&
    entry.rectAt !== null &&
    performance.now() - entry.rectAt < 1000
  ) {
    return entry.rect;
  }
  try {
    entry.rect = el.getBoundingClientRect();
    entry.rectAt = performance.now();
    return entry.rect;
  } catch {
    entry.rect = null;
    entry.rectAt = null;
    return null;
  }
}

function processMove() {
  moveRafId = 0;
  const move = pendingMove;
  pendingMove = null;
  if (!move) return;

  const now = move.t;
  samples.push({ x: move.x, y: move.y, t: now });
  while (samples.length > 0 && now - samples[0].t >= 200) samples.shift();
  if (samples.length > 6) samples.splice(0, samples.length - 6);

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
  const px = move.x + vx * 120;
  const py = move.y + vy * 120;

  for (const [el, entry] of entries) {
    if (entry.fired) continue;
    const rect = cachedRect(el, entry);
    if (!rect) continue;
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

function handleMove(e: PointerEvent) {
  pendingMove = { x: e.clientX, y: e.clientY, t: performance.now() };
  if (!moveRafId) moveRafId = requestAnimationFrame(processMove);
}

function ensureListener() {
  if (listenerAttached) return;
  if (typeof window === "undefined") return;
  let fine: boolean;
  try {
    fine = window.matchMedia("(pointer: fine)").matches;
  } catch {
    fine = false;
  }
  if (!fine) return;
  listenerAttached = true;
  window.addEventListener("pointermove", handleMove, { passive: true });
  window.addEventListener("scroll", invalidateRects, {
    passive: true,
    capture: true,
  });
  window.addEventListener("resize", invalidateRects, { passive: true });
}

function register(el: HTMLElement, entry: TrajectoryEntry) {
  try {
    entry.rect = el.getBoundingClientRect();
    entry.rectAt = performance.now();
  } catch {
    entry.rect = null;
    entry.rectAt = null;
  }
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
  React.useLayoutEffect(() => {
    onPrefetchRef.current = onPrefetch;
  }, [onPrefetch]);
  const externalRefBox = React.useRef(externalRef);
  React.useLayoutEffect(() => {
    externalRefBox.current = externalRef;
  }, [externalRef]);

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
          rect: null,
          rectAt: null,
        };
        register(node as unknown as HTMLElement, entry);
      }

      const ext = externalRefBox.current;
      if (ext) {
        if (typeof ext === "function") {
          (ext as (n: T | null) => void)(node);
        } else {
          (ext as React.MutableRefObject<T | null>).current = node;
        }
      }
    },
    [enabled, hitSlop],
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
