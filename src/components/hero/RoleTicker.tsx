import * as React from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { usePrefersReducedMotion } from "@/lib/usePrefersReducedMotion";

interface RoleTickerProps {
  roles: string[];
}

function useMeasuredWidth() {
  const [width, setWidth] = useState(0);
  const observerRef = useRef<ResizeObserver | null>(null);

  const ref = useCallback((node: HTMLSpanElement | null) => {
    if (observerRef.current) {
      observerRef.current.disconnect();
      observerRef.current = null;
    }

    if (node && typeof ResizeObserver !== "undefined") {
      const rectWidth = node.getBoundingClientRect().width;
      if (rectWidth > 0) {
        setWidth(rectWidth);
      }
      const observer = new ResizeObserver(([entry]) => {
        if (entry) {
          setWidth(entry.contentRect.width);
        }
      });
      observer.observe(node);
      observerRef.current = observer;
    }
  }, []);

  useEffect(() => {
    return () => {
      observerRef.current?.disconnect();
    };
  }, []);

  return [ref, width] as const;
}

const pillClassName =
  "mt-0.5 inline-flex items-center overflow-hidden rounded-[4px] bg-white/[0.05] px-2 py-[3px] font-hero-sans text-[12px] font-normal leading-[17px] text-[#f5f5f59e] whitespace-nowrap select-none";

export default function RoleTicker({ roles }: RoleTickerProps) {
  const [index, setIndex] = useState(0);
  const [hasCycled, setHasCycled] = useState(false);
  const [exitingRole, setExitingRole] = useState<string | null>(null);
  const [pillNode, setPillNode] = useState<HTMLSpanElement | null>(null);
  const [inView, setInView] = useState(true);
  const [measureRef, width] = useMeasuredWidth();
  const shouldReduceMotion = usePrefersReducedMotion();

  const shouldReset = shouldReduceMotion || roles.length <= 1;
  const [prevShouldReset, setPrevShouldReset] = useState(shouldReset);
  if (shouldReset !== prevShouldReset) {
    setPrevShouldReset(shouldReset);
    if (shouldReset) setIndex(0);
  }

  // Pause the 3s cycle while the hero is off screen or the tab is hidden:
  // advancing state and animating width/blur for an unseen pill is pure waste.
  useEffect(() => {
    if (!pillNode || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { threshold: 0 },
    );
    observer.observe(pillNode);
    return () => observer.disconnect();
  }, [pillNode]);

  useEffect(() => {
    if (shouldReduceMotion || roles.length <= 1 || !inView) {
      return;
    }

    const id = setInterval(() => {
      if (document.hidden) return;
      setHasCycled(true);
      setIndex((i) => (i + 1) % roles.length);
    }, 3000);

    return () => clearInterval(id);
  }, [roles.length, shouldReduceMotion, inView]);

  // Keep the outgoing word mounted briefly as an absolutely positioned layer
  // so it can blur/fade out over the entering one (the old popLayout exit).
  const prevIndexRef = useRef(index);
  useEffect(() => {
    if (prevIndexRef.current === index) return;
    const prevRole = roles[prevIndexRef.current % roles.length];
    prevIndexRef.current = index;
    if (!prevRole) return;
    setExitingRole(prevRole);
    const timer = window.setTimeout(() => setExitingRole(null), 260);
    return () => window.clearTimeout(timer);
  }, [index, roles]);

  if (roles.length === 0) {
    return null;
  }

  if (shouldReduceMotion || roles.length === 1) {
    return (
      <>
        <span className="sr-only">{roles.join(" / ")}</span>
        <span aria-hidden="true" className={pillClassName}>
          {roles[0]}
        </span>
      </>
    );
  }

  const currentRole = roles[index % roles.length] ?? roles[0];
  const isLimonense = currentRole.toLowerCase() === "limonense";
  const exitIsLimonense = exitingRole?.toLowerCase() === "limonense";

  return (
    <>
      <span className="sr-only">{roles.join(" / ")}</span>
      <span
        ref={setPillNode}
        aria-hidden="true"
        style={{ width: width > 0 ? width + 16 : undefined }}
        className={`${pillClassName} role-ticker-shell`}
      >
        <span className="relative inline-flex">
          <span
            key={currentRole}
            ref={measureRef}
            className={`${hasCycled ? "role-word-enter" : ""}${isLimonense ? " role-limonense-glow" : ""}`}
          >
            {currentRole}
          </span>
          {exitingRole && (
            <span
              aria-hidden="true"
              className={`role-word-exit absolute inset-0${exitIsLimonense ? " role-limonense-glow" : ""}`}
            >
              {exitingRole}
            </span>
          )}
        </span>
      </span>
    </>
  );
}
