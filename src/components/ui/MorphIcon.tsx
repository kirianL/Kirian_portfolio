import {
  motion,
  useReducedMotion,
  type TargetAndTransition,
  type Transition,
} from "motion/react";

export type MorphIconName =
  | "copy"
  | "check"
  | "plus"
  | "cross"
  | "play"
  | "pause";

interface IconLine {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  opacity?: number;
}

interface MorphIconProps {
  name: MorphIconName;
  className?: string;
}

const CENTER = 7;

/** Unused strokes collapse to a point at the centre and fade out. */
const collapsed: IconLine = {
  x1: CENTER,
  y1: CENTER,
  x2: CENTER,
  y2: CENTER,
  opacity: 0,
};

/** Every icon has exactly three lines, so any pair can morph cleanly. */
const ICONS: Record<MorphIconName, [IconLine, IconLine, IconLine]> = {
  copy: [
    { x1: 4.5, y1: 2.5, x2: 11, y2: 2.5 },
    { x1: 4.5, y1: 2.5, x2: 4.5, y2: 9.5 },
    { x1: 2.5, y1: 5, x2: 2.5, y2: 11.5 },
  ],
  check: [
    { x1: 2.5, y1: 7.5, x2: 5.5, y2: 10.5 },
    { x1: 5.5, y1: 10.5, x2: 11.5, y2: 3.5 },
    collapsed,
  ],
  plus: [
    { x1: 2.5, y1: 7, x2: 11.5, y2: 7 },
    { x1: 7, y1: 2.5, x2: 7, y2: 11.5 },
    collapsed,
  ],
  cross: [
    { x1: 3, y1: 3, x2: 11, y2: 11 },
    { x1: 11, y1: 3, x2: 3, y2: 11 },
    collapsed,
  ],
  play: [
    { x1: 4, y1: 2.5, x2: 11, y2: 7 },
    { x1: 11, y1: 7, x2: 4, y2: 11.5 },
    { x1: 4, y1: 11.5, x2: 4, y2: 2.5 },
  ],
  pause: [
    { x1: 5, y1: 3, x2: 5, y2: 11 },
    { x1: 9, y1: 3, x2: 9, y2: 11 },
    collapsed,
  ],
};

export default function MorphIcon({ name, className }: MorphIconProps) {
  const reducedMotion = useReducedMotion() ?? false;
  const transition: Transition = reducedMotion
    ? { duration: 0 }
    : { type: "spring", stiffness: 420, damping: 30 };
  const lines = ICONS[name];

  return (
    <svg
      viewBox="0 0 14 14"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      aria-hidden="true"
      className={className}
    >
      {lines.map((line, index) => (
        <motion.line
          key={index}
          initial={false}
          animate={{ opacity: 1, ...line } as TargetAndTransition}
          transition={transition}
        />
      ))}
    </svg>
  );
}
