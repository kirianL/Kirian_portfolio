import { useMemo, useState, type CSSProperties } from "react";
import {
  formatCost,
  formatDay,
  formatFullNumber,
  formatMonthDay,
  formatPercent,
  formatRelative,
  formatTokens,
  sumDaily,
  type T3DailyPoint,
  type T3ModelEntry,
  type T3ProviderEntry,
  type T3UsageSnapshot,
} from "@/lib/t3Usage";
import { useT3Usage } from "@/hooks/useT3Usage";
import { useDocumentMeta } from "@/hooks/useDocumentMeta";
import { useLineReveal, useRiseIn } from "@/lib/reveal";
import "@/styles/t3-usage.css";

interface T3PageProps {
  lang: "en" | "es";
}

type RangeDays = 7 | 30 | 90;

const RANGE_OPTIONS: RangeDays[] = [7, 30, 90];

// One hue, stepped down in opacity: reads as a single system instead of a
// rainbow of arbitrary categories.
const MODEL_SHADES = [1, 0.8, 0.63, 0.5, 0.4, 0.32, 0.25, 0.2, 0.15, 0.11, 0.07];

function modelColor(index: number, id: string): string {
  if (id === "other") return "rgba(245, 245, 245, 0.2)";
  const shade = MODEL_SHADES[Math.min(index, MODEL_SHADES.length - 1)];
  return `rgba(0, 133, 255, ${shade})`;
}

function LiveTick() {
  return <span className="t3-live-tick" aria-hidden="true" />;
}

interface StatProps {
  label: string;
  value: string;
  hint: string;
  amount?: string;
}

function Stat({ label, value, hint, amount }: StatProps) {
  return (
    <div className="t3-stat">
      <span className="t3-stat-label">{label}</span>
      <span className="t3-stat-value" title={amount}>
        {value}
      </span>
      <span className="t3-stat-hint">{hint}</span>
    </div>
  );
}

interface DailyChartProps {
  points: T3DailyPoint[];
  range: RangeDays;
  locale: "en" | "es";
  max: number;
}

function DailyChart({ points, range, locale, max }: DailyChartProps) {
  return (
    <div className="t3-chart">
      <div className="t3-chart-grid" aria-hidden="true">
        <span />
        <span />
        <span />
        <span />
      </div>

      <div className="t3-bars" role="img" aria-label={`${points.length} ${locale === "es" ? "días" : "days"}`}>
        {points.map((point, index) => {
          const height = max > 0 ? (point.tokens / max) * 100 : 0;
          const isToday = index === points.length - 1;
          return (
            <div
              key={`${range}-${point.day}`}
              className="t3-bar-slot"
              data-today={isToday ? "true" : undefined}
            >
              <span
                className="t3-bar"
                style={
                  {
                    "--h": `${height}`,
                    "--i": index,
                  } as CSSProperties
                }
              />
              <span className="t3-bar-tip">
                <span className="t3-bar-tip-day">{formatDay(point.day, locale)}</span>
                <span className="t3-bar-tip-value">{formatTokens(point.tokens, locale)}</span>
                <span className="t3-bar-tip-meta">
                  {point.sessions} {locale === "es" ? "sesiones" : "sessions"}
                </span>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

interface ModelShareProps {
  models: T3ModelEntry[];
  locale: "en" | "es";
}

function ModelShare({ models, locale }: ModelShareProps) {
  return (
    <div className="t3-models">
      <div className="t3-share" aria-hidden="true">
        {models.map((model, index) => (
          <span
            key={model.id}
            style={{
              flexGrow: Math.max(model.share, 0.004),
              background: modelColor(index, model.id),
            }}
          />
        ))}
      </div>

      <ul className="t3-model-list">
        {models.map((model, index) => {
          const isOther = model.id === "other";
          return (
            <li key={model.id} className="t3-model-row" data-other={isOther ? "true" : undefined}>
              <span
                className="t3-model-dot"
                style={{ background: modelColor(index, model.id) }}
                aria-hidden="true"
              />
              <span className="t3-model-name" title={model.id}>
                {isOther ? (locale === "es" ? "Otros" : "Others") : model.id}
                {!isOther && model.provider ? (
                  <span className="t3-model-provider">{model.provider}</span>
                ) : null}
              </span>
              <span className="t3-model-tokens" title={formatFullNumber(model.tokens, locale)}>
                {formatTokens(model.tokens, locale)}
              </span>
              <span className="t3-model-share">{formatPercent(model.share, locale, 1)}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

interface ProvidersProps {
  providers: T3ProviderEntry[];
  totalTokens: number;
  locale: "en" | "es";
}

function Providers({ providers, totalTokens, locale }: ProvidersProps) {
  return (
    <ul className="t3-provider-list">
      {providers.map((provider) => {
        const share = totalTokens > 0 ? provider.tokens / totalTokens : 0;
        return (
          <li key={provider.id} className="t3-provider-row">
            <div className="t3-provider-head">
              <span className="t3-provider-name">{provider.id}</span>
              <span className="t3-provider-tokens" title={formatFullNumber(provider.tokens, locale)}>
                {formatTokens(provider.tokens, locale)}
              </span>
              <span className="t3-provider-cost">
                {provider.cost > 0
                  ? formatCost(provider.cost, locale)
                  : locale === "es"
                    ? "gratis"
                    : "free"}
              </span>
            </div>
            <span className="t3-provider-track" aria-hidden="true">
              <span
                className="t3-provider-fill"
                style={{ width: `${Math.max(share * 100, 1.5)}%` }}
              />
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function UsageSkeleton({ locale }: { locale: "en" | "es" }) {
  return (
    <div className="t3-skeleton-wrap" aria-live="polite" aria-busy="true">
      <span className="sr-only">
        {locale === "es" ? "Cargando datos de uso" : "Loading usage data"}
      </span>
      <div className="t3-stats">
        {[0, 1, 2, 3].map((index) => (
          <div className="t3-stat" key={index}>
            <span className="t3-skeleton t3-skeleton-label" />
            <span className="t3-skeleton t3-skeleton-value" />
            <span className="t3-skeleton t3-skeleton-hint" />
          </div>
        ))}
      </div>
      <div className="t3-skeleton-chart" aria-hidden="true">
        {Array.from({ length: 30 }).map((_, index) => (
          <span
            key={index}
            className="t3-skeleton t3-skeleton-bar"
            style={{ height: `${18 + ((index * 37) % 62)}%` }}
          />
        ))}
      </div>
    </div>
  );
}

interface EmptyProps {
  locale: "en" | "es";
  onRetry: () => void;
}

function EmptyState({ locale, onRetry }: EmptyProps) {
  return (
    <div className="t3-empty">
      <p className="t3-empty-title">
        {locale === "es" ? "Esperando la primera sincronización." : "Waiting for the first sync."}
      </p>
      <p className="t3-empty-body">
        {locale === "es"
          ? "El colector corre en mi máquina y publica un resumen cada pocos minutos. Si esto sigue vacío, probablemente esté apagada."
          : "The collector runs on my machine and publishes a summary every few minutes. If this stays empty, it is probably off."}
      </p>
      <button type="button" onClick={onRetry} className="t3-retry">
        {locale === "es" ? "Reintentar" : "Retry"}
      </button>
    </div>
  );
}

function UsageBody({
  snapshot,
  locale,
  stale,
  refresh,
}: {
  snapshot: T3UsageSnapshot;
  locale: "en" | "es";
  stale: boolean;
  refresh: () => void;
}) {
  const [range, setRange] = useState<RangeDays>(30);

  const points = useMemo(
    () => snapshot.daily.slice(-range),
    [snapshot.daily, range],
  );
  const rangeTotals = useMemo(() => sumDaily(points), [points]);
  const peak = useMemo(
    () =>
      points.reduce(
        (best, point) => (point.tokens > best.tokens ? point : best),
        points[0] ?? { day: "", tokens: 0, cost: 0, sessions: 0 },
      ),
    [points],
  );

  const max = Math.max(1, ...points.map((point) => point.tokens));
  const cacheShare =
    snapshot.totals.tokens > 0 ? snapshot.totals.cacheRead / snapshot.totals.tokens : 0;
  const freeShare =
    snapshot.totals.tokens > 0 ? snapshot.totals.freeTokens / snapshot.totals.tokens : 0;
  const syncLabel = formatRelative(snapshot.generatedAt, locale);

  return (
    <div className="t3-usage">
      <div className="t3-usage-top">
        <div className="t3-sync">
        <span className="t3-live">
          <LiveTick />
          {locale === "es" ? "En vivo" : "Live"}
        </span>
        <span className="t3-sync-text">
          {locale === "es" ? "Sincronizado" : "Synced"} {syncLabel}
          {snapshot.host ? ` ${locale === "es" ? "desde" : "from"} ${snapshot.host}` : ""}
        </span>
        {stale ? (
          <span className="t3-sync-stale">
            {locale === "es" ? "sin conexión con el colector" : "collector unreachable"}
          </span>
        ) : null}
      </div>

      <section className="t3-stats" aria-label={locale === "es" ? "Totales" : "Totals"}>
        <Stat
          label={locale === "es" ? "Tokens procesados" : "Tokens processed"}
          value={formatTokens(snapshot.totals.tokens, locale)}
          amount={formatFullNumber(snapshot.totals.tokens, locale)}
          hint={
            locale === "es"
              ? `desde ${formatMonthDay(snapshot.coverage.firstAt, locale)}`
              : `since ${formatMonthDay(snapshot.coverage.firstAt, locale)}`
          }
        />
        <Stat
          label={locale === "es" ? "Entrada cacheada" : "Cached input"}
          value={formatPercent(cacheShare, locale, 1)}
          hint={`${formatTokens(snapshot.totals.cacheRead, locale)} ${
            locale === "es" ? "reutilizados" : "reused"
          }`}
        />
        <Stat
          label={locale === "es" ? "Sesiones" : "Sessions"}
          value={formatFullNumber(snapshot.totals.sessions, locale)}
          hint={`${snapshot.models.filter((model) => model.id !== "other").length}${
            locale === "es" ? " modelos" : " models"
          }`}
        />
        <Stat
          label={locale === "es" ? "Coste facturado" : "Billed cost"}
          value={formatCost(snapshot.totals.cost, locale)}
          hint={`${formatPercent(freeShare, locale, 1)} ${
            locale === "es" ? "en planes gratis" : "ran on free tiers"
          }`}
        />
      </section>

      <div className="t3-breakdown" aria-label={locale === "es" ? "Desglose" : "Breakdown"}>
        <span>
          <em>{locale === "es" ? "Entrada" : "Input"}</em>
          {formatTokens(snapshot.totals.input, locale)}
        </span>
        <span>
          <em>{locale === "es" ? "Salida" : "Output"}</em>
          {formatTokens(snapshot.totals.output, locale)}
        </span>
        <span>
          <em>{locale === "es" ? "Caché leída" : "Cache read"}</em>
          {formatTokens(snapshot.totals.cacheRead, locale)}
        </span>
        <span>
          <em>{locale === "es" ? "Razonamiento" : "Reasoning"}</em>
          {formatTokens(snapshot.totals.reasoning, locale)}
        </span>
      </div>
      </div>

      <section className="t3-section" aria-labelledby="t3-daily-heading">
        <div className="t3-section-head">
          <div>
            <h2 id="t3-daily-heading" className="t3-section-title">
              {locale === "es" ? "Tokens por día" : "Daily tokens"}
            </h2>
            <p className="t3-section-sub">
              {locale === "es"
                ? "Procesados cada día, incluyendo lecturas cacheadas."
                : "Processed per day, including cached reads."}
            </p>
          </div>

          <div className="t3-range" role="group" aria-label={locale === "es" ? "Rango" : "Range"}>
            {RANGE_OPTIONS.map((option) => (
              <button
                key={option}
                type="button"
                data-active={range === option ? "true" : undefined}
                aria-pressed={range === option}
                onClick={() => setRange(option)}
              >
                {option}d
              </button>
            ))}
          </div>
        </div>

        <DailyChart points={points} range={range} locale={locale} max={max} />

        <div className="t3-chart-foot">
          <span>
            {locale === "es" ? "Total del rango" : "Range total"}{" "}
            <strong>{formatTokens(rangeTotals.tokens, locale)}</strong>
          </span>
          <span>
            {locale === "es" ? "Pico" : "Peak"} <strong>{formatTokens(peak.tokens, locale)}</strong>{" "}
            {peak.day ? formatDay(peak.day, locale) : ""}
          </span>
        </div>
      </section>

      <div className="t3-split">
        <section className="t3-section" aria-labelledby="t3-models-heading">
          <div className="t3-section-head">
            <div>
              <h2 id="t3-models-heading" className="t3-section-title">
                {locale === "es" ? "Reparto por modelo" : "Model share"}
              </h2>
              <p className="t3-section-sub">
                {locale === "es"
                  ? "Proporción de todos los tokens, histórico completo."
                  : "Share of all tokens, all time."}
              </p>
            </div>
          </div>

          <ModelShare models={snapshot.models} locale={locale} />
        </section>

        <section className="t3-section" aria-labelledby="t3-providers-heading">
          <div className="t3-section-head">
            <div>
              <h2 id="t3-providers-heading" className="t3-section-title">
                {locale === "es" ? "Proveedores" : "Providers"}
              </h2>
              <p className="t3-section-sub">
                {locale === "es" ? "De dónde salieron esos tokens." : "Where those tokens came from."}
              </p>
            </div>
          </div>

          <Providers
            providers={snapshot.providers}
            totalTokens={snapshot.totals.tokens}
            locale={locale}
          />

          <p className="t3-provider-note">
            {locale === "es"
              ? "El coste solo cuenta uso facturado: la mayoría de estas sesiones corrieron en modelos gratuitos."
              : "Cost only counts billed usage: most of these sessions ran on free models."}
          </p>
        </section>
      </div>

      <footer className="t3-source">
        <p>
          {locale === "es"
            ? "Fuente: la base de datos local de OpenCode, agregada por un script en mi máquina y servida desde Redis. La página se refresca cada minuto; los huecos significan que el colector estaba apagado."
            : "Source: OpenCode's local usage database, aggregated by a script on my machine and served from Redis. The page refreshes every minute; gaps mean the collector was off."}
        </p>
        <p>
          {locale === "es"
            ? "Solo se publican agregados. Ni prompts, ni archivos, ni IDs de sesión."
            : "Only aggregates are published. No prompts, files or session IDs."}
        </p>
        <button type="button" className="t3-retry t3-retry--quiet" onClick={refresh}>
          {locale === "es" ? "Actualizar ahora" : "Refresh now"}
        </button>
      </footer>
    </div>
  );
}

export default function T3Page({ lang }: T3PageProps) {
  const isEs = lang === "es";
  const locale = isEs ? "es" : "en";
  const { snapshot, phase, stale, refresh } = useT3Usage();

  const titleRef = useLineReveal<HTMLHeadingElement>({
    unit: "words",
    mask: true,
    start: "now",
    delay: 40,
    stagger: 55,
    duration: 760,
    bypassSessionGate: true,
  });

  const subtitleRef = useRiseIn<HTMLParagraphElement>({
    start: "now",
    delay: 200,
    distance: 8,
    bypassSessionGate: true,
  });

  useDocumentMeta({
    title: isEs
      ? "Uso de T3, Kirian Luna"
      : "T3 usage, Kirian Luna",
    description: isEs
      ? "Uso en vivo del stack de agentes con el que Kirian Luna construye este sitio: tokens, modelos y coste, medidos en T3."
      : "Live usage from the agent stack Kirian Luna uses to build this site: tokens, models and cost, measured in T3.",
    lang,
    breadcrumbs: [
      { name: isEs ? "Inicio" : "Home", path: isEs ? "/es/" : "/" },
      { name: "T3", path: isEs ? "/es/t3" : "/t3" },
    ],
  });

  return (
    <main
      id="main-content"
      className="relative z-10 w-full min-h-[100svh] bg-transparent text-[#f5f5f5] overflow-x-clip"
    >
      <div
        className="t3-shell mx-auto w-full max-w-[980px] px-6 sm:px-8 pb-24 sm:pb-32 flex flex-col gap-12 sm:gap-16"
        style={{ paddingTop: "calc(18px + (var(--hero-scale, 1) - 1) * 82px)" }}
      >
        <header className="flex flex-col items-start">
          <span className="t3-kicker">T3 / Usage</span>

          <h1
            ref={titleRef}
            className="mt-3 font-hero-serif text-[36px] sm:text-[46px] leading-[1.02] tracking-[0.01em] text-[#f5f5f5] select-none text-balance"
          >
            {isEs ? "El registro de tokens." : "The token ledger."}
          </h1>

          <p
            ref={subtitleRef}
            className="mt-4 max-w-[62ch] font-hero-sans text-[14.5px] sm:text-[15px] leading-[1.68] text-[#f5f5f5a8] text-pretty"
          >
            {isEs
              ? "Uso en vivo del stack de agentes con el que construyo este sitio. Prompts, llamadas a herramientas y contexto cacheado, medidos en T3 en mi máquina. Sin estimaciones ni capturas de dashboard."
              : "Live usage from the agent stack that builds this site. Prompts, tool calls and cached context, measured in T3 on my machine. No estimates, no dashboard screenshots."}
          </p>
        </header>

        {phase === "loading" ? <UsageSkeleton locale={locale} /> : null}

        {phase === "unavailable" ? <EmptyState locale={locale} onRetry={refresh} /> : null}

        {snapshot ? (
          <UsageBody snapshot={snapshot} locale={locale} stale={stale} refresh={refresh} />
        ) : null}
      </div>
    </main>
  );
}
