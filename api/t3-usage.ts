interface ApiRequest {
  method?: string;
  query?: Record<string, string | string[] | undefined>;
}

interface ApiResponse {
  setHeader(name: string, value: string | string[]): void;
  status(code: number): ApiResponse;
  json(payload: unknown): void;
  end(payload?: string): void;
}

/**
 * Live agent-usage snapshot for the /t3 page.
 *
 * The snapshot is produced on the author's machine by
 * `scripts/sync-t3-usage.mjs` and stored in Upstash Redis. This endpoint only
 * reads it, so no database credentials or provider keys are ever shipped to
 * the browser.
 */

const SNAPSHOT_KEY = "t3:usage:v1";
const FETCH_TIMEOUT_MS = 5_000;

function readUpstashConfig(): { url: string; token: string } | null {
  // Vercel carries the URL under a legacy misspelled name (PSTASH_...), so both
  // spellings are accepted instead of silently disabling the page.
  const url = (
    process.env.UPSTASH_REDIS_REST_URL ||
    process.env.PSTASH_REDIS_REST_URL ||
    ""
  ).replace(/\/+$/, "");
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || "";
  if (!url || !token) return null;
  return { url, token };
}

async function readSnapshot(
  config: { url: string; token: string },
): Promise<Record<string, unknown> | null> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const response = await fetch(`${config.url}/get/${SNAPSHOT_KEY}`, {
      headers: { Authorization: `Bearer ${config.token}` },
      signal: controller.signal,
    });

    if (!response.ok) return null;

    const payload = (await response.json()) as { result?: string | null };
    if (typeof payload?.result !== "string" || payload.result.length < 2) {
      return null;
    }

    const parsed = JSON.parse(payload.result) as Record<string, unknown>;
    if (!parsed || parsed.v !== 1 || !parsed.totals) return null;
    return parsed;
  } catch {
    return null;
  } finally {
    clearTimeout(timeoutId);
  }
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Cache-Control", "public, s-maxage=60, stale-while-revalidate=240");

  if (req.method === "OPTIONS") {
    res.status(204).end();
    return;
  }

  if (req.method && req.method !== "GET") {
    res.status(405).json({ error: "Method Not Allowed" });
    return;
  }

  const config = readUpstashConfig();
  if (!config) {
    res.setHeader("Cache-Control", "private, no-store");
    res.status(200).json({ status: "unavailable" });
    return;
  }

  const snapshot = await readSnapshot(config);
  if (!snapshot) {
    res.setHeader("Cache-Control", "private, no-store");
    res.status(200).json({ status: "unavailable" });
    return;
  }

  res.status(200).json({
    status: "ok",
    fetchedAt: new Date().toISOString(),
    snapshot,
  });
}
