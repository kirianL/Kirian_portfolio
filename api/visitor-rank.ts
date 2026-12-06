interface ApiRequest {
  method?: string;
  query?: Record<string, string | string[] | undefined>;
  headers?: Record<string, string | string[] | undefined>;
}

interface ApiResponse {
  setHeader(name: string, value: string | string[]): void;
  status(code: number): ApiResponse;
  json(payload: unknown): void;
  end(payload?: string): void;
}

interface VisitorEntry {
  rank: number;
  globalRank: number;
  countryCode: string;
  countryName: string;
}

interface VisitorSnapshot {
  fetchedAt: number;
  byDistinctId: Map<string, VisitorEntry>;
  countryCounts: Map<string, number>;
  countryNames: Map<string, string>;
  totalVisitors: number;
  totalViews: number;
  totalCountries: number;
}

export type VisitorRankResponse =
  | {
      status: "ranked";
      provisional: boolean;
      rank: number;
      globalRank: number;
      countryCode: string;
      countryName: string;
      countryTotal: number;
      totalVisitors: number;
      totalViews: number;
      totalCountries: number;
    }
  | {
      status: "global";
      provisional: false;
      rank: null;
      countryCode: null;
      countryName: null;
      countryTotal: null;
      totalVisitors: number;
      totalViews: number;
      totalCountries: number;
    }
  | {
      status: "unavailable";
    };

const DISTINCT_ID_RE = /^[A-Za-z0-9._:@-]{1,128}$/;
const COUNTRY_CODE_RE = /^[A-Z]{2}$/;
const SNAPSHOT_TTL_MS = 90_000;
const FRESH_THROTTLE_MS = 10_000;
const FETCH_TIMEOUT_MS = 7_500;

// Single-scan chronological query: collapses duplicate $pageview events into
// one record per persistent distinct_id ordered by first_seen UTC timestamp.
const HOGQL_VISITOR_SNAPSHOT = `
  SELECT
    distinct_id,
    toUnixTimestamp(min(timestamp)) AS first_ts,
    argMin(properties.$geoip_country_code, timestamp) AS cc,
    argMin(properties.$geoip_country_name, timestamp) AS cn,
    count() AS views
  FROM events
  WHERE event = '$pageview'
    AND properties.$host IN ('www.kirian.dev', 'kirian.dev')
    AND timestamp >= toDateTime('2025-01-01 00:00:00')
    AND properties.$geoip_country_code IS NOT NULL
    AND properties.$geoip_country_code != ''
  GROUP BY distinct_id
  ORDER BY first_ts ASC, distinct_id ASC
  LIMIT 50000
`;

let cachedSnapshot: VisitorSnapshot | null = null;
let inFlightSnapshot: Promise<VisitorSnapshot | null> | null = null;
let lastFreshFetchAt = 0;

function readFirstHeader(
  headers: Record<string, string | string[] | undefined> | undefined,
  name: string,
): string | null {
  if (!headers) return null;
  const direct = headers[name] ?? headers[name.toLowerCase()];
  if (typeof direct === "string") return direct;
  if (Array.isArray(direct) && typeof direct[0] === "string") return direct[0];
  return null;
}

function readValidDistinctId(
  query: Record<string, string | string[] | undefined> | undefined,
): string | null {
  const raw = query?.distinctId;
  const value = typeof raw === "string" ? raw.trim() : "";
  return DISTINCT_ID_RE.test(value) ? value : null;
}

function readValidCountryHeader(
  headers: Record<string, string | string[] | undefined> | undefined,
): string | null {
  const raw = readFirstHeader(headers, "x-vercel-ip-country");
  if (!raw) return null;
  const code = raw.trim().toUpperCase();
  if (!COUNTRY_CODE_RE.test(code)) return null;
  if (code === "XX" || code === "T1") return null;
  return code;
}

function readValidTzCountry(
  query: Record<string, string | string[] | undefined> | undefined,
): string | null {
  const raw = query?.tzCountry;
  const code = typeof raw === "string" ? raw.trim().toUpperCase() : "";
  if (!COUNTRY_CODE_RE.test(code)) return null;
  if (code === "XX" || code === "T1") return null;
  return code;
}

function buildSnapshot(rows: unknown[]): VisitorSnapshot {
  const byDistinctId = new Map<string, VisitorEntry>();
  const countryCounts = new Map<string, number>();
  const countryNames = new Map<string, string>();

  let totalViews = 0;
  for (const row of rows) {
    if (!Array.isArray(row) || row.length < 4) continue;
    const distinctId = typeof row[0] === "string" ? row[0] : "";
    const cc = typeof row[2] === "string" ? row[2].trim().toUpperCase() : "";
    const cn = typeof row[3] === "string" ? row[3].trim() : "";
    if (!distinctId || !COUNTRY_CODE_RE.test(cc)) continue;
    totalViews += Number(row[4] ?? 1) || 1;

    const nextRank = (countryCounts.get(cc) ?? 0) + 1;
    const nextGlobalRank = byDistinctId.size + 1;
    countryCounts.set(cc, nextRank);
    if (cn && !countryNames.has(cc)) {
      countryNames.set(cc, cn);
    }

    byDistinctId.set(distinctId, {
      rank: nextRank,
      globalRank: nextGlobalRank,
      countryCode: cc,
      countryName: countryNames.get(cc) ?? (cn || cc),
    });
  }

  return {
    fetchedAt: Date.now(),
    byDistinctId,
    countryCounts,
    countryNames,
    totalVisitors: byDistinctId.size,
    totalViews,
    totalCountries: countryCounts.size,
  };
}

async function fetchSnapshotFromPostHog(): Promise<VisitorSnapshot | null> {
  const apiKey = process.env.POSTHOG_PERSONAL_API_KEY;
  if (!apiKey || !apiKey.startsWith("phx_")) {
    return null;
  }

  const projectId = process.env.POSTHOG_PROJECT_ID || "657608";
  const rawHost = process.env.PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com";
  const queryHost = rawHost.replace(".i.posthog.com", ".posthog.com").replace(/\/+$/, "");

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const response = await fetch(`${queryHost}/api/projects/${projectId}/query/`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        query: {
          kind: "HogQLQuery",
          query: HOGQL_VISITOR_SNAPSHOT,
        },
        refresh: "force_blocking",
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      return null;
    }

    const data = (await response.json()) as { results?: unknown[] };
    if (!Array.isArray(data?.results)) {
      return null;
    }

    return buildSnapshot(data.results);
  } catch {
    return null;
  } finally {
    clearTimeout(timeoutId);
  }
}

async function getSnapshot(forceFresh: boolean): Promise<VisitorSnapshot | null> {
  const now = Date.now();
  const isCacheValid =
    cachedSnapshot !== null && now - cachedSnapshot.fetchedAt < SNAPSHOT_TTL_MS;

  const canForceFresh = forceFresh && now - lastFreshFetchAt >= FRESH_THROTTLE_MS;

  if (isCacheValid && !canForceFresh) {
    return cachedSnapshot;
  }

  if (inFlightSnapshot) {
    return inFlightSnapshot;
  }

  if (canForceFresh) {
    lastFreshFetchAt = now;
  }

  inFlightSnapshot = fetchSnapshotFromPostHog()
    .then((fresh) => {
      if (fresh) {
        cachedSnapshot = fresh;
        return fresh;
      }
      return cachedSnapshot;
    })
    .finally(() => {
      inFlightSnapshot = null;
    });

  return inFlightSnapshot;
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  // Browsers always revalidate (max-age=0) so a visitor never sees a stale
  // count after their own refresh, while the shared edge cache collapses the
  // expensive PostHog snapshot query to roughly one run per minute instead of
  // one cold query per serverless instance.
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Cache-Control", "public, max-age=0, s-maxage=60, stale-while-revalidate=300");

  if (req.method === "OPTIONS") {
    res.status(204).end();
    return;
  }

  if (req.method && req.method !== "GET") {
    res.status(405).json({ error: "Method Not Allowed" });
    return;
  }

  const distinctId = readValidDistinctId(req.query);
  const headerCountry = readValidCountryHeader(req.headers);
  const tzCountry = readValidTzCountry(req.query);
  const forceFresh = req.query?.fresh === "1";

  const snapshot = await getSnapshot(forceFresh);
  if (!snapshot) {
    res.status(200).json({ status: "unavailable" } satisfies VisitorRankResponse);
    return;
  }

  // Priority 1: authoritative PostHog GeoIP match for persistent distinct_id
  if (distinctId) {
    const confirmed = snapshot.byDistinctId.get(distinctId);
    if (confirmed) {
      const payload: VisitorRankResponse = {
        status: "ranked",
        provisional: false,
        rank: confirmed.rank,
        globalRank: confirmed.globalRank,
        countryCode: confirmed.countryCode,
        countryName: confirmed.countryName,
        countryTotal: snapshot.countryCounts.get(confirmed.countryCode) ?? confirmed.rank,
        totalVisitors: snapshot.totalVisitors,
        totalViews: snapshot.totalViews,
        totalCountries: snapshot.totalCountries,
      };
      res.status(200).json(payload);
      return;
    }
  }

  // Priority 2: Vercel GeoIP edge header, then browser timezone country fallback
  const fallbackCountry = headerCountry ?? tzCountry;
  if (fallbackCountry) {
    const existingCount = snapshot.countryCounts.get(fallbackCountry) ?? 0;
    const countryName = snapshot.countryNames.get(fallbackCountry) ?? fallbackCountry;
    const payload: VisitorRankResponse = {
      status: "ranked",
      provisional: true,
      rank: existingCount + 1,
      globalRank: snapshot.totalVisitors + 1,
      countryCode: fallbackCountry,
      countryName,
      countryTotal: existingCount + 1,
      totalVisitors: snapshot.totalVisitors + 1,
      totalViews: snapshot.totalViews + 1,
      totalCountries:
        existingCount === 0 ? snapshot.totalCountries + 1 : snapshot.totalCountries,
    };
    res.status(200).json(payload);
    return;
  }

  // Priority 3: country could not be determined anywhere -> global summary
  const globalPayload: VisitorRankResponse = {
    status: "global",
    provisional: false,
    rank: null,
    countryCode: null,
    countryName: null,
    countryTotal: null,
    totalVisitors: snapshot.totalVisitors,
    totalViews: snapshot.totalViews,
    totalCountries: snapshot.totalCountries,
  };
  res.status(200).json(globalPayload);
}
