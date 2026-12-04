import * as React from "react";

interface ErrorBoundaryState {
  error: Error | null;
}

function isSpanishRoute(): boolean {
  if (typeof window === "undefined") return false;
  const path = window.location.pathname;
  return path === "/es" || path.startsWith("/es/");
}

function ErrorFallback({ error }: { error: Error | null }) {
  const isEs = isSpanishRoute();
  const headingRef = React.useRef<HTMLHeadingElement>(null);

  React.useEffect(() => {
    document.title = isEs ? "Algo se rompio - Kirian Luna" : "Something broke - Kirian Luna";
    headingRef.current?.focus();
  }, [isEs]);

  return (
    <main
      id="main-content"
      className="min-h-[100svh] bg-grayscale-1 text-grayscale-12 flex items-center justify-center px-6 py-16"
    >
      <div className="w-full max-w-xl">
        <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-grayscale-9">
          {isEs ? "Error inesperado" : "Unexpected error"}
        </p>

        <h1
          ref={headingRef}
          tabIndex={-1}
          className="mt-4 font-sans text-2xl sm:text-3xl leading-tight text-grayscale-12 outline-none"
        >
          {isEs ? "Algo se rompi\u00f3." : "Something broke."}
        </h1>

        <p className="mt-3 max-w-prose text-sm leading-relaxed text-grayscale-11">
          {isEs
            ? "La p\u00e1gina no pudo terminar de dibujarse. Recarga para intentarlo de nuevo o vuelve al inicio."
            : "The page could not finish rendering. Reload to try again, or head back home."}
        </p>

        {import.meta.env.DEV && error && (
          <pre className="mt-6 max-h-48 overflow-auto rounded-lg border border-grayscale-5 bg-grayscale-2 p-3 font-mono text-[11px] leading-relaxed text-grayscale-10">
            {error.message}
          </pre>
        )}

        <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 font-mono text-xs">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex items-center gap-2 rounded-full border border-grayscale-6 px-4 py-2 text-grayscale-12 transition-colors hover:border-grayscale-9 hover:bg-grayscale-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-9 focus-visible:ring-offset-2 focus-visible:ring-offset-grayscale-1"
          >
            {isEs ? "Recargar" : "Reload"}
          </button>

          <a
            href={isEs ? "/es/" : "/"}
            className="text-grayscale-11 underline decoration-grayscale-6 underline-offset-4 transition-colors hover:text-grayscale-12 hover:decoration-grayscale-9"
          >
            {isEs ? "Volver al inicio" : "Back home"}
          </a>
        </div>
      </div>
    </main>
  );
}

/**
 * Catches render, lifecycle and lazy-chunk failures so a single broken
 * component cannot leave the whole SPA blank.
 */
export default class ErrorBoundary extends React.Component<
  React.PropsWithChildren,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error("Unhandled render error", error, info.componentStack);
  }

  render() {
    if (this.state.error) {
      return <ErrorFallback error={this.state.error} />;
    }
    return this.props.children;
  }
}
