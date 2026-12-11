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

const DEFAULT_SOUND_VOLUME = 0.38;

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
function unlockSound(): void {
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
      const ctx = getPencilContext();
      if (ctx) {
        // Pre-generate the 1.4s pencil buffer during idle time so the first
        // hover stroke never pays the sample loop on the gesture path.
        const generateBuffer = () => {
          try {
            getPencilBuffer(ctx);
          } catch {
            /* a later stroke will generate it on demand */
          }
        };
        const winIdle = window as unknown as {
          requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
        };
        if (typeof winIdle.requestIdleCallback === "function") {
          winIdle.requestIdleCallback(generateBuffer, { timeout: 2000 });
        } else {
          window.setTimeout(generateBuffer, 800);
        }
      }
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

  let prevWhite = 0;
  let grainStart = 0.78;
  let grainTarget = 0.55 + Math.random() * 0.45;
  let maxAbs = 0;
  const grainStep = Math.max(1, Math.floor(sampleRate * 0.006));

  for (let i = 0; i < length; i += 1) {
    const stepOffset = i % grainStep;
    if (stepOffset === 0 && i > 0) {
      grainStart = grainTarget;
      grainTarget = 0.55 + Math.random() * 0.45;
    }

    const white = Math.random() * 2 - 1;
    // Differentiated high-frequency noise models dry friction over toothy paper.
    const diff = white - prevWhite * 0.85;
    prevWhite = white;

    // Aperiodic linear micro-envelope (every ~6ms) avoids any vocal periodicity.
    const grain =
      grainStart + (grainTarget - grainStart) * (stepOffset / grainStep);

    const fiberCatch =
      Math.random() < 0.004 ? (Math.random() * 2 - 1) * 0.22 : 0;

    const sample = diff * grain + fiberCatch;
    data[i] = sample;
    const abs = Math.abs(sample);
    if (abs > maxAbs) maxAbs = abs;
  }

  if (maxAbs > 0) {
    const norm = 0.8 / maxAbs;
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
    const attackEnd = start + Math.min(0.035, dur * 0.12);
    const crestTime = start + dur * 0.48;
    const tailStart = start + dur * 0.78;
    const end = start + dur;

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    src.playbackRate.setValueAtTime(0.96 + Math.random() * 0.08, start);
    const maxOffset = Math.max(0.05, buffer.duration - dur);
    const offset = Math.random() * maxOffset;

    // Non-resonant Butterworth chain yields dry graphite friction with zero formants.
    const highpass = ctx.createBiquadFilter();
    highpass.type = "highpass";
    highpass.frequency.setValueAtTime(2300, start);
    highpass.Q.setValueAtTime(0.707, start);

    const lowpass = ctx.createBiquadFilter();
    lowpass.type = "lowpass";
    lowpass.Q.setValueAtTime(0.707, start);
    lowpass.frequency.setValueAtTime(5600, start);
    lowpass.frequency.exponentialRampToValueAtTime(7600, crestTime);
    lowpass.frequency.exponentialRampToValueAtTime(4800, end);

    const shelf = ctx.createBiquadFilter();
    shelf.type = "highshelf";
    shelf.frequency.setValueAtTime(4500, start);
    shelf.gain.setValueAtTime(-3, start);

    const gain = ctx.createGain();
    const peak = Math.min(
      0.24,
      Math.max(0.03, 0.34 * DEFAULT_SOUND_VOLUME * intensity),
    );
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.exponentialRampToValueAtTime(peak * 0.78, attackEnd);
    gain.gain.exponentialRampToValueAtTime(peak, crestTime);
    gain.gain.exponentialRampToValueAtTime(peak * 0.72, tailStart);
    gain.gain.exponentialRampToValueAtTime(0.001, end);

    src.connect(highpass);
    highpass.connect(lowpass);
    lowpass.connect(shelf);
    shelf.connect(gain);
    gain.connect(ctx.destination);

    src.onended = () => {
      ended = true;
      try {
        src.disconnect();
        highpass.disconnect();
        lowpass.disconnect();
        shelf.disconnect();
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

/**
 * Plays a subtle, crisp polycarbonate card-flip sound (tactile tap + soft turn
 * air brush) with zero extra audio assets. Respects user sound settings.
 */
export function playCardFlip(toBack: boolean): void {
  if (typeof window === "undefined" || !enabled || !hasActivation()) return;

  let ctx: AudioContext | null;
  try {
    ctx = getPencilContext();
  } catch {
    return;
  }
  if (!ctx || ctx.state === "closed") return;

  const now = ctx.currentTime;
  const vol = DEFAULT_SOUND_VOLUME;

  // Component A: Subtle polycarbonate tactile tap (~22ms)
  const osc = ctx.createOscillator();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(toBack ? 520 : 440, now);
  osc.frequency.exponentialRampToValueAtTime(toBack ? 260 : 220, now + 0.022);

  const clickGain = ctx.createGain();
  clickGain.gain.setValueAtTime(0.0001, now);
  clickGain.gain.linearRampToValueAtTime(0.055 * vol, now + 0.003);
  clickGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.024);

  osc.connect(clickGain);
  clickGain.connect(ctx.destination);
  osc.onended = () => {
    try {
      osc.disconnect();
      clickGain.disconnect();
    } catch {
      /* already disconnected */
    }
  };
  osc.start(now);
  osc.stop(now + 0.026);

  // Component B: Whisper-soft card-turn air brush (~75ms)
  const buffer = getPencilBuffer(ctx);
  const noiseSrc = ctx.createBufferSource();
  noiseSrc.buffer = buffer;

  const bandpass = ctx.createBiquadFilter();
  bandpass.type = "bandpass";
  bandpass.Q.setValueAtTime(0.85, now);
  bandpass.frequency.setValueAtTime(toBack ? 1350 : 2050, now);
  bandpass.frequency.exponentialRampToValueAtTime(
    toBack ? 2150 : 1250,
    now + 0.075,
  );

  const airGain = ctx.createGain();
  airGain.gain.setValueAtTime(0.0001, now);
  airGain.gain.linearRampToValueAtTime(0.07 * vol, now + 0.016);
  airGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.082);

  noiseSrc.connect(bandpass);
  bandpass.connect(airGain);
  airGain.connect(ctx.destination);
  noiseSrc.onended = () => {
    try {
      noiseSrc.disconnect();
      bandpass.disconnect();
      airGain.disconnect();
    } catch {
      /* already disconnected */
    }
  };
  noiseSrc.start(now, 0.08, 0.085);
}
