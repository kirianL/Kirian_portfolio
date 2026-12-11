import * as React from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from "motion/react";
import HolographicFoilCanvas from "@/components/about/HolographicFoilCanvas";
import { playCardFlip } from "@/lib/sound";
import "@/styles/id-card.css";

interface InteractiveIdCardProps {
  lang: "en" | "es";
}

const TILT_SPRING = { stiffness: 55, damping: 16, mass: 1.1 };
/* Critically damped: a card turn should read as one continuous rotation, never
   an overshoot that bounces back past the face it was aiming at. */
const FLIP_SPRING = {
  type: "spring" as const,
  stiffness: 240,
  damping: 32,
  mass: 1,
};

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

export default function InteractiveIdCard({ lang }: InteractiveIdCardProps) {
  const isEs = lang === "es";
  const reducedMotion = useReducedMotion() ?? false;
  const [isFlipped, setIsFlipped] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const backWarmedRef = useRef(false);
  const warmBackImage = useCallback(() => {
    if (backWarmedRef.current || typeof Image === "undefined") return;
    backWarmedRef.current = true;
    const small = new Image();
    small.src = "/images/about/id-back-880.webp";
    const mid = new Image();
    mid.src = "/images/about/id-back-1200.webp";
    const full = new Image();
    full.src = "/images/about/id-back.webp";
  }, []);
  const pointerTypeRef = useRef<string>("mouse");
  const pointerDownRef = useRef<boolean>(false);
  const pointerDraggedRef = useRef<boolean>(false);
  const pointerStartRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const stageRectRef = useRef<DOMRect | null>(null);
  const pointerRafRef = useRef(0);
  const pendingPointerRef = useRef<{
    x: number;
    y: number;
    isTouch: boolean;
  } | null>(null);

  const measureStage = useCallback(() => {
    const el = stageRef.current;
    if (!el) {
      stageRectRef.current = null;
      return null;
    }
    try {
      stageRectRef.current = el.getBoundingClientRect();
    } catch {
      stageRectRef.current = null;
    }
    return stageRectRef.current;
  }, []);

  const cancelPendingPointer = useCallback(() => {
    pendingPointerRef.current = null;
    if (pointerRafRef.current) {
      cancelAnimationFrame(pointerRafRef.current);
      pointerRafRef.current = 0;
    }
  }, []);

  useEffect(() => {
    const invalidate = () => {
      stageRectRef.current = null;
    };
    window.addEventListener("scroll", invalidate, { passive: true });
    window.addEventListener("resize", invalidate, { passive: true });
    return () => {
      window.removeEventListener("scroll", invalidate);
      window.removeEventListener("resize", invalidate);
      cancelPendingPointer();
    };
  }, [cancelPendingPointer]);

  const rawX = useMotionValue(0.5);
  const rawY = useMotionValue(0.5);
  const hoverRaw = useMotionValue(0);

  const springX = useSpring(rawX, TILT_SPRING);
  const springY = useSpring(rawY, TILT_SPRING);
  const hoverSpring = useSpring(hoverRaw, TILT_SPRING);

  const tiltY = useTransform(springX, [0, 1], [-8.5, 8.5]);

  const flipVal = useMotionValue(0);
  const flippingRef = useRef(false);
  const flipRunRef = useRef(0);

  // Gentle floating animation: the card breathes up and down.
  const floatY = useMotionValue(0);
  useEffect(() => {
    if (reducedMotion) return;
    const controls = animate(floatY, [0, -7, 0], {
      duration: 3.6,
      repeat: Infinity,
      ease: "easeInOut",
    });
    return () => controls.stop();
  }, [floatY, reducedMotion]);

  const flipSin = useTransform(flipVal, (f) =>
    Math.sin(clamp01(f / 180) * Math.PI),
  );

  // Hover tilt fades out as the turn passes through edge-on and fades back in
  // once the new face lands. The rotation itself is one uninterrupted sweep,
  // so pointer movement can't yank the target while the card is flipping.
  const totalRotateY = useTransform(
    [tiltY, flipVal, flipSin],
    ([t, f, s]: number[]) => (reducedMotion ? f : t * (1 - s) + f),
  );

  const rotateX = useTransform(
    [springY, flipSin],
    ([y, s]: number[]) => {
      const base = reducedMotion ? 0 : 6.5 - 13 * y;
      return base * (1 - s);
    },
  );

  // One crossover at 90 degrees, never both WebGL faces drawing at once.
  const frontActive = useTransform<number, number>(flipVal, (f) =>
    f < 90 ? 1 : 0,
  );
  const backActive = useTransform<number, number>(flipVal, (f) =>
    f >= 90 ? 1 : 0,
  );

  const cardScale = useTransform(flipSin, (s) =>
    reducedMotion ? 1 : 1 + 0.024 * Math.pow(s, 1.4),
  );

  const shadowOpacity = useTransform(flipSin, (s) => 1 - 0.72 * s);

  const foilIntensity = useTransform<number, number>(
    [hoverSpring, flipSin],
    ([h, s]: number[]) => Math.min(1, Math.max(h, s * 0.95)),
  );

  const glareOpacity = useTransform(
    [hoverSpring, flipSin],
    ([h, s]: number[]) =>
      reducedMotion ? 0 : Math.min(0.34, h * 0.15 + 0.3 * s),
  );

  const glareX = useTransform(
    [springX, flipVal, flipSin],
    ([x, f, s]: number[]) => {
      const hoverOffset = -70 + x * 140;
      const flipOffset = -90 + (f / 180) * 180;
      return `${(hoverOffset * (1 - s) + flipOffset * s).toFixed(1)}%`;
    },
  );

  const foilX = useTransform([springX, flipVal], ([x, f]: number[]) =>
    clamp01(x + ((f / 180) * 2 - 1) * Math.sin((f * Math.PI) / 180) * 0.45),
  );
  const foilBackX = useTransform(foilX, (x) => 1 - x);

  const toggleFlip = useCallback(() => {
    setIsFlipped((prev) => {
      const next = !prev;
      playCardFlip(next);
      return next;
    });
  }, []);

  const updatePointerTarget = useCallback(
    (clientX: number, clientY: number, isTouch: boolean) => {
      if (reducedMotion || flippingRef.current) return;
      const rect = stageRectRef.current ?? measureStage();
      if (!rect || !rect.width || !rect.height) return;

      const px = clamp01((clientX - rect.left) / rect.width);
      const py = clamp01((clientY - rect.top) / rect.height);

      hoverRaw.set(1);
      if (isTouch) {
        // Softer curve on mobile so the tilt follows the finger naturally
        // without over-reacting at the edges.
        const soft = (v: number) => {
          const t = 2 * v - 1;
          return 0.5 + 0.5 * Math.sign(t) * Math.pow(Math.abs(t), 1.5);
        };
        rawX.set(soft(px));
        rawY.set(soft(py));
      } else {
        rawX.set(px);
        rawY.set(py);
      }
    },
    [rawX, rawY, hoverRaw, reducedMotion, measureStage],
  );

  const resetPointerTarget = useCallback(() => {
    hoverRaw.set(0);
    rawX.set(0.5);
    rawY.set(0.5);
  }, [rawX, rawY, hoverRaw]);

  useEffect(() => {
    flippingRef.current = true;
    const run = ++flipRunRef.current;
    const controls = animate(
      flipVal,
      isFlipped ? 180 : 0,
      reducedMotion ? { duration: 0.01 } : FLIP_SPRING,
    );
    void controls.then(() => {
      if (run !== flipRunRef.current) return;
      flippingRef.current = false;
      resetPointerTarget();
    });
    return () => controls.stop();
  }, [isFlipped, reducedMotion, flipVal, resetPointerTarget]);

  const schedulePointerTarget = (clientX: number, clientY: number, isTouch: boolean) => {
    pendingPointerRef.current = { x: clientX, y: clientY, isTouch };
    if (pointerRafRef.current) return;
    pointerRafRef.current = requestAnimationFrame(() => {
      pointerRafRef.current = 0;
      const pending = pendingPointerRef.current;
      pendingPointerRef.current = null;
      if (pending) updatePointerTarget(pending.x, pending.y, pending.isTouch);
    });
  };

  const handlePointerEnter = () => {
    measureStage();
    warmBackImage();
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    measureStage();
    pointerTypeRef.current = e.pointerType;
    if (e.pointerType !== "mouse") {
      pointerDownRef.current = true;
      pointerDraggedRef.current = false;
      pointerStartRef.current = { x: e.clientX, y: e.clientY };
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        /* pointer capture unsupported */
      }
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse") {
      schedulePointerTarget(e.clientX, e.clientY, false);
      return;
    }
    if (!pointerDownRef.current) return;
    if (
      Math.hypot(
        e.clientX - pointerStartRef.current.x,
        e.clientY - pointerStartRef.current.y,
      ) > 3
    ) {
      pointerDraggedRef.current = true;
    }
    // Always follow the finger once contact is down, so the tilt feels live
    // even before the drag threshold is crossed.
    schedulePointerTarget(e.clientX, e.clientY, true);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    cancelPendingPointer();
    if (e.pointerType === "mouse") return;
    pointerDownRef.current = false;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      /* pointer release unsupported */
    }
    if (!pointerDraggedRef.current && e.type === "pointerup") {
      toggleFlip();
    }
    pointerDraggedRef.current = false;
    resetPointerTarget();
  };

  const handlePointerLeave = (e: React.PointerEvent<HTMLDivElement>) => {
    cancelPendingPointer();
    if (e.pointerType === "mouse" && !flippingRef.current) {
      resetPointerTarget();
    }
  };

  const handleCardClick = () => {
    if (pointerTypeRef.current !== "mouse") {
      pointerDraggedRef.current = false;
      return;
    }
    toggleFlip();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      toggleFlip();
    }
  };

  return (
    <div className="flex flex-col items-center w-full">
      <div
        ref={stageRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={handlePointerLeave}
        onPointerEnter={handlePointerEnter}
        onFocus={warmBackImage}
        className="id-card-stage max-w-[400px] sm:max-w-[440px]"
      >
        <motion.div
          role="button"
          tabIndex={0}
          aria-pressed={isFlipped}
          aria-label={
            isEs
              ? isFlipped
                ? "Cédula de identidad interactiva de Kirian Luna (reverso visible). Pulsa para ver el frente."
                : "Cédula de identidad interactiva de Kirian Luna (frente visible). Pulsa para voltear al reverso."
              : isFlipped
                ? "Interactive Costa Rica ID card of Kirian Luna (back side visible). Activate to flip to front."
                : "Interactive Costa Rica ID card of Kirian Luna (front side visible). Activate to flip to back."
          }
          onClick={handleCardClick}
          onKeyDown={handleKeyDown}
          style={{
            y: floatY,
            rotateX,
            rotateY: totalRotateY,
            scale: cardScale,
            transformStyle: "preserve-3d",
          }}
          className="id-card-card rounded-[15px] focus-visible:outline-2 focus-visible:outline-offset-8 focus-visible:outline-[#d1c5ad]"
        >
          {/* Front Face */}
          <div className="id-card-face id-card-face--front">
            <motion.div
              style={{ opacity: shadowOpacity }}
              className="id-card-shadow"
              aria-hidden="true"
            />
            <div className="id-card-clip">
              <img
                src="/images/about/id-front.webp"
                srcSet="/images/about/id-front-880.webp 880w, /images/about/id-front-1200.webp 1200w, /images/about/id-front.webp 1600w"
                sizes="(max-width: 640px) min(92vw, 400px), 440px"
                alt={
                  isEs
                    ? "Frente de la cédula costarricense de Kirian Ariel Luna Quirós sin datos sensibles"
                    : "Front of Kirian Ariel Luna Quirós Costa Rica ID card without sensitive fields"
                }
                width={1600}
                height={1009}
                loading="eager"
                fetchPriority="high"
                decoding="async"
                draggable={false}
                className="id-card-artwork"
              />
              <div className="id-card-tint" aria-hidden="true" />
              <HolographicFoilCanvas
                motionX={foilX}
                motionY={springY}
                intensity={foilIntensity}
                active={frontActive}
                className="id-card-foil"
              />
              <motion.div
                style={{ opacity: glareOpacity }}
                className="id-card-glare-wrap"
                aria-hidden="true"
              >
                <motion.div
                  style={{ x: glareX }}
                  className="id-card-glare"
                />
              </motion.div>
              <div className="id-card-rim" aria-hidden="true" />
            </div>
          </div>

          {/* Back Face */}
          <div className="id-card-face id-card-face--back">
            <motion.div
              style={{ opacity: shadowOpacity }}
              className="id-card-shadow"
              aria-hidden="true"
            />
            <div className="id-card-clip">
              <img
                src="/images/about/id-back.webp"
                srcSet="/images/about/id-back-880.webp 880w, /images/about/id-back-1200.webp 1200w, /images/about/id-back.webp 1600w"
                sizes="(max-width: 640px) min(92vw, 400px), 440px"
                alt={
                  isEs
                    ? "Reverso de la cédula costarricense de Kirian Ariel Luna Quirós sin datos sensibles"
                    : "Back of Kirian Ariel Luna Quirós Costa Rica ID card without sensitive fields"
                }
                width={1600}
                height={1009}
                loading="lazy"
                decoding="async"
                draggable={false}
                className="id-card-artwork"
              />
              <div className="id-card-tint" aria-hidden="true" />
              <HolographicFoilCanvas
                motionX={foilBackX}
                motionY={springY}
                intensity={foilIntensity}
                active={backActive}
                className="id-card-foil"
              />
              <motion.div
                style={{ opacity: glareOpacity }}
                className="id-card-glare-wrap"
                aria-hidden="true"
              >
                <motion.div
                  style={{ x: glareX }}
                  className="id-card-glare"
                />
              </motion.div>
              <div className="id-card-rim" aria-hidden="true" />
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
