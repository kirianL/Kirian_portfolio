import * as React from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  CONTRIBUTION_SNAPSHOT,
  fetchContributions,
  loadSnapshot,
  type ContributionDay,
  type ContributionsData,
} from "@/lib/github-contributions";
import "@/styles/github-activity.css";

/**
 * Seating-plan layout: blocks of seats separated by aisles, rows labelled A–F/H,
 * the last row's centre block trimmed. Every seat is one real day from the
 * GitHub calendar, oldest top-left, today bottom-right. Desktop gets a wide
 * rectangle, small screens a compact one.
 */
const CELL = 15;
const GAP = 6;
const GROUP_GAP = 20;
const STEP = CELL + GAP;
const LABEL_OFFSET = 14;
const WIDE_QUERY = "(min-width: 1100px)";
const ALL_LABELS = ["A", "B", "C", "D", "E", "F", "G", "H"] as const;
/** Fraction of its distance to the grid origin each cell folds back on exit. */
const EXIT_MORPH = 0.12;

interface Layout {
  groups: readonly number[];
  rows: number;
}

interface Slot {
  x: number;
  y: number;
}

interface Plan {
  slots: Slot[];
  labels: readonly string[];
  planWidth: number;
  planHeight: number;
  svgWidth: number;
}

const groupWidth = (seats: number) => seats * CELL + (seats - 1) * GAP;

function buildPlan({ groups, rows }: Layout): Plan {
  const groupX: number[] = [];
  let cursor = 0;
  groups.forEach((size) => {
    groupX.push(cursor);
    cursor += groupWidth(size) + GROUP_GAP;
  });
  const planWidth = cursor - GROUP_GAP;
  const centre = Math.floor(groups.length / 2);

  const slots: Slot[] = [];
  for (let row = 0; row < rows; row += 1) {
    const isLastRow = row === rows - 1;
    groups.forEach((size, group) => {
      for (let seat = 0; seat < size; seat += 1) {
        // The back row of the centre block drops its two outer seats.
        if (isLastRow && group === centre && (seat === 0 || seat === size - 1)) continue;
        slots.push({ x: groupX[group] + seat * STEP, y: row * STEP });
      }
    });
  }

  return {
    slots,
    labels: ALL_LABELS.slice(0, rows),
    planWidth,
    planHeight: rows * STEP - GAP,
    svgWidth: planWidth + LABEL_OFFSET + 8,
  };
}

const PLANS = {
  compact: buildPlan({ groups: [2, 6, 2], rows: 8 }),
  wide: buildPlan({ groups: [3, 8, 3], rows: 6 }),
};

function useWideLayout(): boolean {
  const [wide, setWide] = useState(
    () => typeof window !== "undefined" && window.matchMedia(WIDE_QUERY).matches,
  );

  useEffect(() => {
    const query = window.matchMedia(WIDE_QUERY);
    const sync = () => setWide(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);

  return wide;
}

/** Rounded square as one closed path, so the stroke can be traced in with a dash offset. */
function roundedSquare(x: number, y: number, size: number): string {
  const f = (value: number) => Number(value.toFixed(2));
  const r = size * 0.22;
  const x2 = x + size;
  const y2 = y + size;

  return [
    `M${f(x + r)} ${f(y)}`,
    `L${f(x2 - r)} ${f(y)}`,
    `Q${f(x2)} ${f(y)} ${f(x2)} ${f(y + r)}`,
    `L${f(x2)} ${f(y2 - r)}`,
    `Q${f(x2)} ${f(y2)} ${f(x2 - r)} ${f(y2)}`,
    `L${f(x + r)} ${f(y2)}`,
    `Q${f(x)} ${f(y2)} ${f(x)} ${f(y2 - r)}`,
    `L${f(x)} ${f(y + r)}`,
    `Q${f(x)} ${f(y)} ${f(x + r)} ${f(y)}`,
    "Z",
  ].join(" ");
}

/** Diagonal distance from the top-left corner (0–1): drives the corner-to-corner wave. */
function waveAt(x: number, y: number, plan: Plan): number {
  const across = x / Math.max(plan.planWidth, 1);
  const down = y / Math.max(plan.planHeight, 1);
  return Math.min(1, across * 0.62 + down * 0.38);
}

interface Seat {
  key: string;
  date: string;
  count: number;
  level: ContributionDay["level"];
  x: number;
  y: number;
  wave: number;
  path: string;
  /** How far the cell travels toward the grid origin while closing (user units). */
  mx: number;
  my: number;
  /** Wave quantized into exit bands so cells close in readable diagonal steps. */
  exitWave: number;
}

interface GitHubActivityNoteProps {
  lang: "EN" | "ES";
  /** True while the parent word is hovered or focused, used to fetch lazily. */
  active: boolean;
}

export default function GitHubActivityNote({ lang, active }: GitHubActivityNoteProps) {
  const [data, setData] = useState<ContributionsData>(CONTRIBUTION_SNAPSHOT);
  const hasRequestedRef = useRef(false);
  const wide = useWideLayout();
  const plan = wide ? PLANS.wide : PLANS.compact;
  const daysShown = plan.slots.length;

  // Skip the state update when the fetch resolves to identical data — a
  // mid-animation re-render of ~90 SVG paths is a visible hitch.
  const applyData = (next: ContributionsData) => {
    setData((prev) =>
      JSON.stringify(prev) === JSON.stringify(next) ? prev : next,
    );
  };

  // Load the snapshot and network calendar only the first time the note is
  // activated, matching LifePhotosNote: nothing fetches on mount while inactive.
  useEffect(() => {
    if (!active || hasRequestedRef.current) return;
    hasRequestedRef.current = true;
    let cancelled = false;
    loadSnapshot().then((snapshot) => {
      if (cancelled) return;
      applyData(snapshot);
    });
    fetchContributions().then((next) => {
      if (cancelled) return;
      applyData(next);
    });
    return () => {
      cancelled = true;
    };
  }, [active]);

  const { seats, total, busiest, today } = useMemo(() => {
    const recent = data.days.slice(-daysShown);
    const offset = plan.slots.length - recent.length;

    const built: Seat[] = [];
    recent.forEach((day, i) => {
      const slot = plan.slots[offset + i];
      if (!slot) return;
      built.push({
        key: day.date,
        date: day.date,
        count: day.count,
        level: day.level,
        x: slot.x,
        y: slot.y,
        wave: waveAt(slot.x, slot.y, plan),
        path: roundedSquare(slot.x, slot.y, CELL),
        mx: slot.x * EXIT_MORPH,
        my: slot.y * EXIT_MORPH,
        exitWave: Math.round(waveAt(slot.x, slot.y, plan) * 4) / 4,
      });
    });

    let best: Seat | null = null;
    for (const seat of built) {
      if (seat.count > 0 && (!best || seat.count > best.count)) best = seat;
    }

    return {
      seats: built,
      total: built.reduce((sum, seat) => sum + seat.count, 0),
      busiest: best,
      today: built[built.length - 1] ?? null,
    };
  }, [data.days, plan, daysShown]);

  const highlighted = useMemo(() => {
    const list: Seat[] = [];
    if (busiest) list.push(busiest);
    if (today && today !== busiest) list.push(today);
    return list;
  }, [busiest, today]);

  const totalLabel = total.toLocaleString(lang === "ES" ? "es-CR" : "en-US");
  const label =
    lang === "ES" ? `${totalLabel} contribuciones` : `${totalLabel} contributions`;
  const range = lang === "ES" ? `últimos ${daysShown} días` : `last ${daysShown} days`;

  return (
    <span className="gh-activity">
      <span className="sr-only">
        {lang === "ES"
          ? `${label} en los últimos ${daysShown} días`
          : `${label} in the last ${daysShown} days`}
      </span>
      <span className="gh-card">
        <span className="gh-card-head">
          <span className="gh-total">{label}</span>
        </span>

        <span className="gh-card-body">
          <svg
            className="gh-grid"
            width={plan.svgWidth}
            height={plan.planHeight + 2}
            viewBox={`-1 -1 ${plan.svgWidth + 2} ${plan.planHeight + 2}`}
            aria-hidden="true"
            focusable="false"
          >
            {seats.map((seat) => (
              <path
                key={seat.key}
                className="gh-grid-cell"
                data-level={seat.level}
                style={
                  {
                    "--wave": seat.wave,
                    "--wave-exit": seat.exitWave,
                    "--mx": `${seat.mx}px`,
                    "--my": `${seat.my}px`,
                  } as React.CSSProperties
                }
                d={seat.path}
                pathLength={1}
              >
                <title>{`${seat.date}: ${seat.count}`}</title>
              </path>
            ))}

            {highlighted.map((seat) => (
              <g key={`hl-${seat.key}`}>
                <path
                  className="gh-grid-ring"
                  style={
                    {
                      "--wave": seat.wave,
                      "--wave-exit": seat.exitWave,
                      "--mx": `${seat.mx}px`,
                      "--my": `${seat.my}px`,
                    } as React.CSSProperties
                  }
                  d={roundedSquare(seat.x - 1.6, seat.y - 1.6, CELL + 3.2)}
                  pathLength={1}
                />
                {seat.count > 0 ? (
                  <text
                    className="gh-grid-badge"
                    style={
                      {
                        "--wave": seat.wave,
                        "--wave-exit": seat.exitWave,
                        "--mx": `${seat.mx}px`,
                        "--my": `${seat.my}px`,
                      } as React.CSSProperties
                    }
                    x={seat.x + CELL / 2}
                    y={seat.y + CELL / 2 + 3}
                    textAnchor="middle"
                  >
                    {seat.count}
                  </text>
                ) : null}
              </g>
            ))}

            {plan.labels.map((rowLabel, row) => (
              <text
                key={rowLabel}
                className="gh-grid-row"
                style={
                  {
                    "--wave": (row / Math.max(plan.labels.length - 1, 1)) * 0.38,
                  } as React.CSSProperties
                }
                x={plan.planWidth + LABEL_OFFSET}
                y={row * STEP + CELL / 2 + 3.2}
                textAnchor="middle"
              >
                {rowLabel}
              </text>
            ))}
          </svg>
        </span>

        <span className="gh-card-foot">
          <span className="gh-range">{range}</span>
          <span className="gh-legend">
            <span>{lang === "ES" ? "Menos" : "Less"}</span>
            {[0, 1, 2, 3, 4].map((level) => (
              <i key={level} className="gh-legend-cell" data-level={level} />
            ))}
            <span>{lang === "ES" ? "Más" : "More"}</span>
          </span>
        </span>
      </span>
    </span>
  );
}
