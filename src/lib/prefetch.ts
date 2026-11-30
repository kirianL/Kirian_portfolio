import * as React from "react";

// ---------------------------------------------------------------------------
// Route chunk prefetcher
// ---------------------------------------------------------------------------

const prefetchedRoutes = new Set<string>();

export function prefetchRoute(path: string): void {
  if (typeof path !== "string" || path.length === 0) return;

  let normalized = path.replace(/\/+$/, "");
  if (normalized === "") normalized = "/";

  // Strip a leading /es prefix so /es/projects matches /projects, etc.
  let p = normalized;
  if (p === "/es") p = "/";
  else if (p.startsWith("/es/")) p = p.slice(3);

  let loader: (() => Promise<unknown>) | null = null;
  if (p === "/projects") loader = () => import("@/pages/ProjectsPage");
  else if (p === "/about") loader = () => import("@/pages/AboutPage");
  else if (p === "/experiments" || p === "/experimentos")
    loader = () => import("@/pages/ExperimentsPage");

  if (!loader) return;
  if (prefetchedRoutes.has(p)) return;
  prefetchedRoutes.add(p);
  loader().catch(() => {
    prefetchedRoutes.delete(p);
  });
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
