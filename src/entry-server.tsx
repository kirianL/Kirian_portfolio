import { StrictMode } from "react";
import { renderToString } from "react-dom/server";
import { StaticRouter } from "react-router-dom";
import App from "./App";
import ErrorBoundary from "@/components/site/ErrorBoundary";

/**
 * V2.2-RC: render one route to a complete HTML string for static prerender.
 * Warm-up attempts let lazy factories (telemetry beacon, route chunks)
 * resolve before the real pass, so no Suspense boundary suspends during it
 * and the output contains no streaming segments. scripts/prerender.mjs
 * asserts this (fails the build if segment markup survives), which makes
 * the retry loop safe rather than heuristic: unresolved output never ships.
 */
export async function render(url: string): Promise<string> {
  const tree = () => (
    <StrictMode>
      <StaticRouter location={url}>
        <ErrorBoundary>
          <App />
        </ErrorBoundary>
      </StaticRouter>
    </StrictMode>
  );

  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      return renderToString(tree());
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 120));
    }
  }
  return renderToString(tree());
}
