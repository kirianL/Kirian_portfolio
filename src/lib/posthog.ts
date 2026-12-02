interface PostHogClient {
  capture: (event: string, properties?: Record<string, unknown>) => unknown;
  get_distinct_id: () => string;
}

const BOT_OR_LIGHTHOUSE_RE =
  /bot|crawl|spider|googlebot|chrome-lighthouse|lighthouse|pagespeed|headlesschrome/i;

const DISTINCT_ID_TIMEOUT_MS = 1800;

let posthogInstance: PostHogClient | null = null;
let loadPromise: Promise<string | null> | null = null;
let deferredInstalled = false;
let lastCapturedHref = "";

function isLocalHostname(): boolean {
  if (typeof window === "undefined") return true;
  const host = window.location.hostname;
  return host === "localhost" || host === "127.0.0.1" || host.endsWith(".local");
}

function isBotOrLighthouse(): boolean {
  if (typeof navigator === "undefined") return false;
  return BOT_OR_LIGHTHOUSE_RE.test(navigator.userAgent || "");
}

function readStoredDistinctId(projectKey: string): string | null {
  if (typeof window === "undefined" || !projectKey) return null;
  const storageKey = `ph_${projectKey}_posthog`;
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (raw) {
      const parsed = JSON.parse(raw) as { distinct_id?: unknown };
      if (typeof parsed?.distinct_id === "string" && parsed.distinct_id) {
        return parsed.distinct_id;
      }
    }
  } catch {
    // Ignore storage read/parse errors and check cookie fallback.
  }

  try {
    const cookiePrefix = `${storageKey}=`;
    const entry = document.cookie
      .split("; ")
      .find((part) => part.startsWith(cookiePrefix));
    if (!entry) return null;
    const rawCookie = decodeURIComponent(entry.slice(cookiePrefix.length));
    const parsed = JSON.parse(rawCookie) as { distinct_id?: unknown };
    return typeof parsed?.distinct_id === "string" && parsed.distinct_id
      ? parsed.distinct_id
      : null;
  } catch {
    return null;
  }
}

function captureCurrentPageview(ph: PostHogClient, url?: string): void {
  if (typeof window === "undefined") return;
  const href = url || window.location.href;
  if (!href || href === lastCapturedHref) return;
  lastCapturedHref = href;
  ph.capture("$pageview", { $current_url: href });
}

export function ensurePostHog(): Promise<string | null> {
  if (typeof window === "undefined") return Promise.resolve(null);

  const posthogKey = import.meta.env.PUBLIC_POSTHOG_KEY as string | undefined;
  const posthogHost =
    (import.meta.env.PUBLIC_POSTHOG_HOST as string | undefined) ||
    "https://us.i.posthog.com";

  if (!posthogKey || isBotOrLighthouse()) {
    return Promise.resolve(null);
  }

  // Keep production analytics free of local dev traffic while allowing any
  // manually persisted local distinct ID to still be read.
  if (isLocalHostname()) {
    return Promise.resolve(readStoredDistinctId(posthogKey));
  }

  if (posthogInstance) {
    return Promise.resolve(posthogInstance.get_distinct_id() || null);
  }

  if (loadPromise) {
    return loadPromise;
  }

  loadPromise = new Promise<string | null>((resolve) => {
    let settled = false;
    const finish = (id: string | null) => {
      if (settled) return;
      settled = true;
      resolve(id);
    };

    const timer = window.setTimeout(() => {
      finish(readStoredDistinctId(posthogKey));
    }, DISTINCT_ID_TIMEOUT_MS);

    import("posthog-js")
      .then(({ default: posthog }) => {
        const winPh = window as unknown as {
          __phLoaded?: boolean;
          posthog?: PostHogClient;
        };
        if (winPh.__phLoaded) {
          posthogInstance = posthog;
          winPh.posthog = posthog;
          window.clearTimeout(timer);
          finish(posthog.get_distinct_id() || readStoredDistinctId(posthogKey));
          return;
        }
        winPh.__phLoaded = true;

        posthog.init(posthogKey, {
          api_host: posthogHost,
          person_profiles: "identified_only",
          persistence: "localStorage+cookie",
          capture_pageview: false,
          autocapture: false,
          disable_surveys: true,
          capture_performance: false,
          disable_session_recording: true,
          advanced_disable_decide: true,
          loaded: (ph) => {
            posthogInstance = ph;
            winPh.posthog = ph;
            captureCurrentPageview(ph);
            window.clearTimeout(timer);
            finish(ph.get_distinct_id() || null);
          },
        });
      })
      .catch(() => {
        window.clearTimeout(timer);
        finish(readStoredDistinctId(posthogKey));
      });
  });

  return loadPromise;
}

export function initPostHogDeferred(): () => void {
  if (typeof window === "undefined") return () => {};
  const posthogKey = import.meta.env.PUBLIC_POSTHOG_KEY as string | undefined;

  if (!posthogKey || isLocalHostname() || isBotOrLighthouse()) {
    const win = window as unknown as {
      posthog?: { capture: () => void; identify: () => void; init: () => void };
    };
    win.posthog = win.posthog || {
      capture: () => {},
      identify: () => {},
      init: () => {},
    };
    return () => {};
  }

  if (deferredInstalled) return () => {};
  deferredInstalled = true;

  let idleId: number | null = null;
  let timeoutId: number | null = null;

  const trigger = () => {
    void ensurePostHog();
    cleanup();
  };

  const onVisibility = () => {
    if (document.visibilityState === "hidden") trigger();
  };

  const gestureEvents = ["scroll", "touchstart", "click", "keydown"] as const;
  gestureEvents.forEach((evt) => {
    window.addEventListener(evt, trigger, { once: true, passive: true });
  });
  document.addEventListener("visibilitychange", onVisibility, { once: true });

  // Also load during browser idle time so visitors on short pages who never
  // scroll still get counted cleanly after FCP.
  const winIdle = window as unknown as {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
    cancelIdleCallback?: (id: number) => void;
  };
  if (typeof winIdle.requestIdleCallback === "function") {
    idleId = winIdle.requestIdleCallback(trigger, { timeout: 2800 });
  } else {
    timeoutId = window.setTimeout(trigger, 2500);
  }

  function cleanup() {
    gestureEvents.forEach((evt) => {
      window.removeEventListener(evt, trigger);
    });
    document.removeEventListener("visibilitychange", onVisibility);
    if (idleId !== null && typeof winIdle.cancelIdleCallback === "function") {
      winIdle.cancelIdleCallback(idleId);
      idleId = null;
    }
    if (timeoutId !== null) {
      window.clearTimeout(timeoutId);
      timeoutId = null;
    }
  }

  return cleanup;
}

export function capturePageview(pathname: string): void {
  if (typeof window === "undefined" || !posthogInstance) return;
  const href = `${window.location.origin}${pathname}${window.location.search}`;
  captureCurrentPageview(posthogInstance, href);
}
