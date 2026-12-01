#!/usr/bin/env node
/**
 * Collects live agent usage from the local OpenCode database and publishes a
 * small aggregate snapshot to Upstash Redis, where /api/t3-usage reads it.
 *
 * The deployed site cannot reach this machine, so this script is the bridge:
 * run it on a schedule (T3 automation, Task Scheduler or `npm run usage:sync`)
 * and the /t3 page stays current within a minute of the last push.
 *
 * Nothing personal leaves the machine: only token totals, per-model shares,
 * per-provider shares and costs. No prompts, titles, paths or session IDs.
 */
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";

const DAYS = 90;
const SNAPSHOT_KEY = "t3:usage:v1";
const SNAPSHOT_TTL_SECONDS = 60 * 60 * 24 * 30;
const dryRun = process.argv.includes("--dry");
const projectRoot = join(dirname(fileURLToPath(import.meta.url)), "..");

function resolveDatabasePath() {
  const override = process.env.OPENCODE_DB;
  if (override && existsSync(override)) return override;

  const candidates =
    process.platform === "win32"
      ? [
          join(process.env.LOCALAPPDATA || "", "opencode", "opencode.db"),
          join(homedir(), ".local", "share", "opencode", "opencode.db"),
        ]
      : [
          join(homedir(), ".local", "share", "opencode", "opencode.db"),
          join(homedir(), "Library", "Application Support", "opencode", "opencode.db"),
        ];

  const found = candidates.find((candidate) => candidate && existsSync(candidate));
  if (!found) {
    throw new Error(
      `OpenCode database not found. Tried:\n${candidates.join("\n")}\nSet OPENCODE_DB to override.`,
    );
  }
  return found;
}

function readEnvFile(path) {
  if (!existsSync(path)) return {};
  const entries = {};
  for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
    const match = /^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/.exec(line);
    if (!match) continue;
    entries[match[1]] = match[2].replace(/^"|"$/g, "").trim();
  }
  return entries;
}

function localDateKey(ms) {
  const date = new Date(ms);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function startOfLocalDay(ms) {
  const date = new Date(ms);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

function parseModel(raw) {
  if (!raw) return { id: "unknown", provider: "unknown" };
  try {
    const parsed = JSON.parse(raw);
    const id = typeof parsed?.id === "string" ? parsed.id : "unknown";
    const provider =
      typeof parsed?.providerID === "string" ? parsed.providerID : "unknown";
    return { id, provider };
  } catch {
    return { id: String(raw).slice(0, 60), provider: "unknown" };
  }
}

const TOKENS = "(coalesce(tokens_input,0) + coalesce(tokens_output,0) + coalesce(tokens_cache_read,0))";

function collect(databasePath) {
  const db = new DatabaseSync(databasePath, { readOnly: true });
  const all = (sql, ...params) => db.prepare(sql).all(...params);
  const one = (sql, ...params) => db.prepare(sql).get(...params);

  try {
    const totalsRow = one(`
      select
        count(*) as sessions,
        coalesce(sum(cost),0) as cost,
        coalesce(sum(tokens_input),0) as input,
        coalesce(sum(tokens_output),0) as output,
        coalesce(sum(tokens_reasoning),0) as reasoning,
        coalesce(sum(tokens_cache_read),0) as cacheRead,
        coalesce(sum(tokens_cache_write),0) as cacheWrite,
        coalesce(sum(case when coalesce(cost,0) = 0 then ${TOKENS} else 0 end),0) as freeTokens,
        min(time_created) as firstAt,
        max(time_created) as lastAt
      from session_v2
    `);

    if (!totalsRow || !totalsRow.sessions) {
      return null;
    }

    const now = Date.now();
    const windowStart = startOfLocalDay(now - (DAYS - 1) * 24 * 60 * 60 * 1000);

    const dailyRows = all(
      `
      select
        date(time_created/1000, 'unixepoch', 'localtime') as day,
        count(*) as sessions,
        sum(${TOKENS}) as tokens,
        coalesce(sum(cost),0) as cost
      from session_v2
      where time_created >= ?
      group by day
      order by day asc
    `,
      windowStart,
    );

    const dailyByDay = new Map(dailyRows.map((row) => [row.day, row]));
    const daily = [];
    for (let offset = DAYS - 1; offset >= 0; offset -= 1) {
      const ms = startOfLocalDay(now - offset * 24 * 60 * 60 * 1000);
      const day = localDateKey(ms);
      const row = dailyByDay.get(day);
      daily.push({
        day,
        tokens: Number(row?.tokens ?? 0),
        cost: Number(row?.cost ?? 0),
        sessions: Number(row?.sessions ?? 0),
      });
    }

    const modelRows = all(`
      select
        model,
        count(*) as sessions,
        sum(${TOKENS}) as tokens,
        coalesce(sum(cost),0) as cost
      from session_v2
      group by model
      order by tokens desc
    `);

    const models = new Map();
    for (const row of modelRows) {
      const { id, provider } = parseModel(row.model);
      const entry = models.get(id) ?? {
        id,
        provider,
        sessions: 0,
        tokens: 0,
        cost: 0,
      };
      entry.sessions += Number(row.sessions) || 0;
      entry.tokens += Number(row.tokens) || 0;
      entry.cost += Number(row.cost) || 0;
      models.set(id, entry);
    }

    const providers = new Map();
    for (const row of modelRows) {
      const { provider } = parseModel(row.model);
      const entry = providers.get(provider) ?? {
        id: provider,
        sessions: 0,
        tokens: 0,
        cost: 0,
      };
      entry.sessions += Number(row.sessions) || 0;
      entry.tokens += Number(row.tokens) || 0;
      entry.cost += Number(row.cost) || 0;
      providers.set(provider, entry);
    }

    const sortByTokens = (a, b) => b.tokens - a.tokens;
    const tokenTotal = Number(totalsRow.input) + Number(totalsRow.output) + Number(totalsRow.cacheRead);
    const modelList = [...models.values()].sort(sortByTokens);
    const providerList = [...providers.values()].sort(sortByTokens);

    const topModels = modelList.slice(0, 10).map((entry) => ({
      id: entry.id,
      provider: entry.provider,
      sessions: entry.sessions,
      tokens: entry.tokens,
      cost: entry.cost,
      share: tokenTotal > 0 ? entry.tokens / tokenTotal : 0,
    }));
    const otherModels = modelList.slice(10);
    const otherTokens = otherModels.reduce((sum, entry) => sum + entry.tokens, 0);
    if (otherTokens > 0) {
      topModels.push({
        id: "other",
        provider: "",
        sessions: otherModels.reduce((sum, entry) => sum + entry.sessions, 0),
        tokens: otherTokens,
        cost: otherModels.reduce((sum, entry) => sum + entry.cost, 0),
        share: tokenTotal > 0 ? otherTokens / tokenTotal : 0,
      });
    }

    const round = (value) => Math.round(value * 1e6) / 1e6;

    return {
      v: 1,
      generatedAt: new Date(now).toISOString(),
      host: (process.env.COMPUTERNAME || "kirian").toLowerCase(),
      source: "opencode.db",
      windowDays: DAYS,
      totals: {
        tokens: tokenTotal,
        input: Number(totalsRow.input),
        output: Number(totalsRow.output),
        reasoning: Number(totalsRow.reasoning),
        cacheRead: Number(totalsRow.cacheRead),
        cacheWrite: Number(totalsRow.cacheWrite),
        freeTokens: Number(totalsRow.freeTokens),
        cost: round(Number(totalsRow.cost)),
        sessions: Number(totalsRow.sessions),
      },
      coverage: {
        firstAt: totalsRow.firstAt ? new Date(Number(totalsRow.firstAt)).toISOString() : null,
        lastAt: totalsRow.lastAt ? new Date(Number(totalsRow.lastAt)).toISOString() : null,
      },
      today: daily[daily.length - 1],
      daily,
      models: topModels.map((entry) => ({ ...entry, cost: round(entry.cost) })),
      providers: providerList.slice(0, 6).map((entry) => ({
        id: entry.id,
        sessions: entry.sessions,
        tokens: entry.tokens,
        cost: round(entry.cost),
      })),
    };
  } finally {
    db.close();
  }
}

async function publish(snapshot) {
  const fileEnv = readEnvFile(join(projectRoot, ".env"));
  const url = (
    process.env.UPSTASH_REDIS_REST_URL ||
    process.env.PSTASH_REDIS_REST_URL ||
    fileEnv.UPSTASH_REDIS_REST_URL ||
    fileEnv.PSTASH_REDIS_REST_URL ||
    ""
  ).replace(/\/+$/, "");
  const token =
    process.env.UPSTASH_REDIS_REST_TOKEN || fileEnv.UPSTASH_REDIS_REST_TOKEN || "";

  if (!url || !token) {
    throw new Error(
      "Missing Upstash credentials. Set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN (or define them in .env).",
    );
  }

  const payload = JSON.stringify(snapshot);
  const response = await fetch(`${url}/pipeline`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify([
      ["SET", SNAPSHOT_KEY, payload],
      ["EXPIRE", SNAPSHOT_KEY, SNAPSHOT_TTL_SECONDS],
    ]),
  });

  const body = await response.text();
  if (!response.ok || /"error"/.test(body)) {
    throw new Error(`Upstash rejected the snapshot (${response.status}): ${body.slice(0, 300)}`);
  }

  return { key: SNAPSHOT_KEY, bytes: Buffer.byteLength(payload) };
}

const compact = (value) =>
  new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 2 }).format(value);

try {
  const databasePath = resolveDatabasePath();
  const snapshot = collect(databasePath);

  if (!snapshot) {
    console.error("No sessions found in the OpenCode database; nothing published.");
    process.exit(1);
  }

  console.log(`source      ${databasePath}`);
  console.log(
    `totals      ${compact(snapshot.totals.tokens)} tokens, $${snapshot.totals.cost.toFixed(2)} across ${snapshot.totals.sessions} sessions`,
  );
  console.log(`today       ${compact(snapshot.today.tokens)} tokens, ${snapshot.today.sessions} sessions`);
  console.log(`models      ${snapshot.models.slice(0, 4).map((model) => model.id).join(", ")}`);

  if (dryRun) {
    console.log("\n--dry: snapshot not published.");
  } else {
    const result = await publish(snapshot);
    console.log(`published   ${result.key} (${result.bytes} bytes)`);
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
