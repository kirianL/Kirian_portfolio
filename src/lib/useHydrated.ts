import { useSyncExternalStore } from "react";

/**
 * No external event drives this store: the only transition is hydration
 * itself, which React detects after the first hydrated render commits.
 */
function subscribe(): () => void {
  return () => {};
}

function getSnapshot(): boolean {
  return true;
}

function getServerSnapshot(): boolean {
  return false;
}

/**
 * `false` during server rendering and the hydration render, `true` right
 * after. Client-only portals and telemetry mount behind this flag so the
 * first client tree stays identical to the prerendered HTML.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
