import { play, setEnabled, setVolume, type SoundName } from "cuelume";

/**
 * cuelume drops any sound while `navigator.userActivation.hasBeenActive` is
 * false (browser autoplay policy). A first hover is NOT an activation gesture
 * in Chrome, so the earliest `tick`s are silently lost and the shared
 * AudioContext stays suspended until the first click.
 *
 * This module owns the user preference and mirrors it into cuelume, so the
 * declarative `data-cuelume-*` attributes stay muted as well.
 */

export const DEFAULT_SOUND_VOLUME = 0.38;

const STORAGE_KEY = "portfolio_sound_enabled";
const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

const pending: SoundName[] = [];
const listeners = new Set<(enabled: boolean) => void>();
let unlocked = false;
let listening = false;
let enabled = readInitialEnabled();
let removeReducedMotionListener: (() => void) | null = null;
let pencilContext: AudioContext | null = null;
let pencilBuffer: AudioBuffer | null = null;
let activePencilStop: (() => void) | null = null;

export interface PencilStrokeOptions {
  durationMs?: number;
  delayMs?: number;
  intensity?: number;
}

function hasActivation(): boolean {
  if (typeof navigator === "undefined") return true;
  return navigator.userActivation?.hasBeenActive !== false;
}

function hasStoredPreference(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(STORAGE_KEY) !== null;
  } catch {
    return false;
  }
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  try {
    return window.matchMedia(REDUCED_MOTION_QUERY).matches;
  } catch {
    return false;
  }
}

/** Explicit choice wins. Otherwise reduced motion opts the user out. */
function readInitialEnabled(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === "true") return true;
    if (stored === "false") return false;
  } catch {
    /* storage unavailable — fall through to the media query */
  }
  return !prefersReducedMotion();
}

function applyEnabled(next: boolean, persist: boolean): void {
  enabled = next;
  setEnabled(next);
  if (persist) {
    try {
      window.localStorage.setItem(STORAGE_KEY, String(next));
    } catch {
      /* private mode — the toggle still works for this session */
    }
  }
  if (!next) {
    pending.length = 0;
    stopPencilStroke();
  }
  listeners.forEach((listener) => listener(next));
}

/**
 * Apply the stored preference, set the subtle default volume and follow the
 * reduced-motion preference until the user makes an explicit choice.
 * Returns a cleanup function suitable for a React effect.
 */
export function initSound(): () => void {
  enabled = readInitialEnabled();
  setVolume(DEFAULT_SOUND_VOLUME);
  setEnabled(enabled);

  if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
    const query = window.matchMedia(REDUCED_MOTION_QUERY);
    const onChange = (event: MediaQueryListEvent) => {
      if (hasStoredPreference()) return;
      applyEnabled(!event.matches, false);
    };

    if (typeof query.addEventListener === "function") {
      query.addEventListener("change", onChange);
      removeReducedMotionListener = () =>
        query.removeEventListener("change", onChange);
    } else {
      query.addListener(onChange);
      removeReducedMotionListener = () => query.removeListener(onChange);
    }
  }

  return () => {
    removeReducedMotionListener?.();
    removeReducedMotionListener = null;
  };
}

export function isSoundEnabled(): boolean {
  return enabled;
}

export function setSoundEnabled(next: boolean): void {
  applyEnabled(next, true);
}

export function toggleSound(): boolean {
  setSoundEnabled(!enabled);
  return enabled;
}

export function subscribeSound(listener: (enabled: boolean) => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Play through cuelume, queueing until the browser allows audio. */
export function playSound(sound: SoundName = "tick"): void {
  if (!enabled) return;
  if (!hasActivation()) {
    pending.push(sound);
    return;
  }
  play(sound);
}

/**
 * Called on the first user gesture. Creates/resumes the shared AudioContext
 * with a near-silent blip, then flushes anything queued before the gesture.
 */
export function unlockSound(): void {
  if (!enabled) return;
  if (!hasActivation()) return;
  if (unlocked) return;
  unlocked = true;
  try {
    // volume ~0 so the wake-up itself is imperceptible; cuelume still
    // creates and resumes the context this way.
    play("tick", { volume: 0.0001 });
  } catch {
    // Web Audio blocked — cuelume is a no-op, never throw into a gesture.
  }
  if (!enabled) return;
  if (hasActivation()) {
    try {
      getPencilContext();
    } catch {
      /* ignore — pencil audio will try again on hover if available */
    }
  }
  const queued = pending.splice(0);
  queued.forEach((sound) => {
    try {
      play(sound);
    } catch {
      /* ignore */
    }
  });
}

/**
 * Installs one-shot listeners for the first activation gesture. Safe to call
 * repeatedly; only the first call wires anything up.
 */
export function installSoundUnlock(): () => void {
  if (typeof window === "undefined" || listening) return () => {};
  listening = true;

  const events = ["pointerdown", "touchstart", "keydown", "click"] as const;
  const handler = () => {
    // Defer a frame so the browser has marked userActivation for this event.
    requestAnimationFrame(() => unlockSound());
  };

  events.forEach((evt) =>
    window.addEventListener(evt, handler, { once: true, passive: true }),
  );

  return () => {
    events.forEach((evt) => window.removeEventListener(evt, handler));
    listening = false;
  };
}

function getPencilContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctx =
    window.AudioContext ??
    (window as Window & { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctx) return null;
  if (!pencilContext || pencilContext.state === "closed") {
    pencilContext = new Ctx();
    pencilBuffer = null;
  }
  if (pencilContext.state === "suspended") {
    pencilContext.resume().catch(() => {});
  }
  return pencilContext;
}

/**
 * Generates and caches a reusable 1.4s mono graphite-on-paper texture buffer
 * so repeated hover strokes allocate zero audio buffers.
 */
function getPencilBuffer(ctx: AudioContext): AudioBuffer {
  if (pencilBuffer && pencilBuffer.sampleRate === ctx.sampleRate) {
    return pencilBuffer;
  }

  const sampleRate = ctx.sampleRate;
  const length = Math.max(1, Math.floor(sampleRate * 1.4));
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);

  let pink = 0;
  let grain = 0.7;
  let maxAbs = 0;

  for (let i = 0; i < length; i += 1) {
    const t = i / sampleRate;
    const white = Math.random() * 2 - 1;
    // 1-pole pink tilt softens static hiss into a papery noise floor.
    pink = pink * 0.72 + white * 0.28;

    // Smoothed random walk models irregular paper fiber peaks.
    grain = Math.min(1, Math.max(0.38, grain + (Math.random() - 0.5) * 0.14));

    const ripple =
      0.72 +
      0.14 * Math.sin(2 * Math.PI * 19 * t) +
      0.09 * Math.sin(2 * Math.PI * 43 * t + 1.1) +
      0.05 * Math.sin(2 * Math.PI * 79 * t + 2.3);

    const fiberCatch =
      Math.random() < 0.015 ? (Math.random() * 2 - 1) * 0.35 : 0;

    const sample = pink * grain * ripple + fiberCatch;
    data[i] = sample;
    const abs = Math.abs(sample);
    if (abs > maxAbs) maxAbs = abs;
  }

  if (maxAbs > 0) {
    const norm = 0.85 / maxAbs;
    for (let i = 0; i < length; i += 1) {
      data[i] *= norm;
    }
  }

  pencilBuffer = buffer;
  return buffer;
}

/** Fades out and stops any active or delayed procedural pencil stroke. */
export function stopPencilStroke(): void {
  const stop = activePencilStop;
  activePencilStop = null;
  stop?.();
}

/**
 * Plays a procedural graphite-on-paper stroke synchronized with the bio
 * hand-drawn SVG mark timing. Never queues before browser activation.
 */
export function playPencilStroke(options?: PencilStrokeOptions): () => void {
  const durationMs = options?.durationMs ?? 660;
  const delayMs = options?.delayMs ?? 150;
  const intensity = options?.intensity ?? 1;

  if (typeof window === "undefined" || !enabled || !hasActivation()) {
    return () => {};
  }

  stopPencilStroke();

  let stopped = false;
  let started = false;
  let ended = false;
  let delayTimer: number | null = null;
  let ctx: AudioContext | null = null;
  let source: AudioBufferSourceNode | null = null;
  let masterGain: GainNode | null = null;

  const stop = () => {
    if (stopped) return;
    stopped = true;
    if (delayTimer !== null) {
      window.clearTimeout(delayTimer);
      delayTimer = null;
    }
    if (activePencilStop === stop) {
      activePencilStop = null;
    }
    if (!started || ended || !ctx || !source || !masterGain) return;
    try {
      const now = ctx.currentTime;
      const currentGain = Math.max(masterGain.gain.value, 0.001);
      masterGain.gain.cancelScheduledValues(now);
      masterGain.gain.setValueAtTime(currentGain, now);
      masterGain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
      source.stop(now + 0.055);
    } catch {
      /* ignore if context closed or source already stopped */
    }
  };

  activePencilStop = stop;

  const startStroke = () => {
    delayTimer = null;
    if (stopped || !enabled || !hasActivation()) return;

    try {
      ctx = getPencilContext();
    } catch {
      return;
    }
    if (!ctx || ctx.state === "closed") return;

    const buffer = getPencilBuffer(ctx);
    const dur = Math.max(0.14, durationMs / 1000);
    const start = ctx.currentTime + 0.005;
    const attackEnd = start + Math.min(0.055, dur * 0.16);
    const crestTime = start + dur * 0.48;
    const tailStart = start + dur * 0.78;
    const end = start + dur;

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    src.playbackRate.setValueAtTime(0.94 + Math.random() * 0.14, start);
    const maxOffset = Math.max(0.05, buffer.duration - dur);
    const offset = Math.random() * maxOffset;

    const highpass = ctx.createBiquadFilter();
    highpass.type = "highpass";
    highpass.frequency.setValueAtTime(850, start);
    highpass.Q.setValueAtTime(0.7, start);

    // Parallel bands separate subtle paper warmth from dry graphite tip friction.
    const bodyFilter = ctx.createBiquadFilter();
    bodyFilter.type = "bandpass";
    bodyFilter.Q.setValueAtTime(2.3, start);
    bodyFilter.frequency.setValueAtTime(1450, start);
    bodyFilter.frequency.exponentialRampToValueAtTime(1950, crestTime);
    bodyFilter.frequency.exponentialRampToValueAtTime(1350, end);

    const bodyGain = ctx.createGain();
    bodyGain.gain.setValueAtTime(0.38, start);

    const tipFilter = ctx.createBiquadFilter();
    tipFilter.type = "bandpass";
    tipFilter.Q.setValueAtTime(3.1, start);
    tipFilter.frequency.setValueAtTime(2550, start);
    tipFilter.frequency.exponentialRampToValueAtTime(4150, crestTime);
    tipFilter.frequency.exponentialRampToValueAtTime(2400, end);

    const tipGain = ctx.createGain();
    tipGain.gain.setValueAtTime(0.62, start);

    const gain = ctx.createGain();
    const peak = Math.min(
      0.45,
      Math.max(0.05, 0.68 * DEFAULT_SOUND_VOLUME * intensity),
    );
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.exponentialRampToValueAtTime(peak * 0.78, attackEnd);
    gain.gain.exponentialRampToValueAtTime(peak, crestTime);
    gain.gain.exponentialRampToValueAtTime(peak * 0.72, tailStart);
    gain.gain.exponentialRampToValueAtTime(0.001, end);

    src.connect(highpass);
    highpass.connect(bodyFilter);
    bodyFilter.connect(bodyGain);
    bodyGain.connect(gain);
    highpass.connect(tipFilter);
    tipFilter.connect(tipGain);
    tipGain.connect(gain);
    gain.connect(ctx.destination);

    src.onended = () => {
      ended = true;
      try {
        src.disconnect();
        highpass.disconnect();
        bodyFilter.disconnect();
        bodyGain.disconnect();
        tipFilter.disconnect();
        tipGain.disconnect();
        gain.disconnect();
      } catch {
        /* already disconnected */
      }
      if (activePencilStop === stop) {
        activePencilStop = null;
      }
    };

    source = src;
    masterGain = gain;
    started = true;
    src.start(start, offset);
    src.stop(end + 0.02);
  };

  if (delayMs > 0) {
    delayTimer = window.setTimeout(startStroke, delayMs);
  } else {
    startStroke();
  }

  return stop;
}
