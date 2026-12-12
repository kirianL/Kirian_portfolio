import { StrictMode } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import "@/styles/global.css";
import App from "@/App";
import ErrorBoundary from "@/components/site/ErrorBoundary";

const container = document.getElementById("root")!;
const app = (
  <StrictMode>
    {/*
      React Router wraps every history update in `startTransition` by default,
      and no `flushSync` can flush that: the route landed a frame or two after
      the view-transition callback resolved, so the incoming page was captured
      before it existed. Turning the wrapper off makes the navigation commit
      inside the callback, which is what a shared-element flight needs.
    */}
    <BrowserRouter useTransitions={false}>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </BrowserRouter>
  </StrictMode>
);

// RC: hydrate only when this document was prerendered for the exact route
// and locale being visited. Any other document (SPA fallback on routes the
// prerender does not cover) mounts client-side exactly as the stable SPA.
const prerenderRoute = container.dataset.prerenderedRoute;
const routePath = prerenderRoute
  ? prerenderRoute.replace(/\/+$/, "") || "/"
  : null;
const path = window.location.pathname.replace(/\/+$/, "") || "/";
const locale = routePath === "/es" ? "es" : "en";
const localeOk = document.documentElement.lang === locale;
if (
  prerenderRoute &&
  container.hasChildNodes() &&
  path === routePath &&
  localeOk
) {
  hydrateRoot(container, app, {
    onRecoverableError: (error) => {
      console.error("[hydration]", error);
    },
  });
} else {
  container.removeAttribute("data-prerendered");
  container.removeAttribute("data-prerendered-route");
  createRoot(container).render(app);
}
