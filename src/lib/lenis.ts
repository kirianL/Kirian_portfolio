export interface LenisLike {
  scrollTo(
    target: number | HTMLElement,
    options?: {
      offset?: number;
      duration?: number;
      immediate?: boolean;
      force?: boolean;
    },
  ): void;
  resize?: () => void;
  stop?: () => void;
  start?: () => void;
}

declare global {
  interface Window {
    __lenis?: LenisLike | null;
  }
}

export function getLenis(): LenisLike | undefined {
  if (typeof window === "undefined") return undefined;
  return window.__lenis ?? undefined;
}

export function setLenis(instance: LenisLike | null): void {
  if (typeof window === "undefined") return;
  window.__lenis = instance;
}
