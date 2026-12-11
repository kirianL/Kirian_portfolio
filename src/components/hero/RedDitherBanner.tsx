import * as React from "react";
import { useLayoutEffect, useRef } from "react";
import { compileShader, createProgram } from "@/lib/webgl";

const SHADER_EPOCH = typeof performance !== "undefined" ? performance.now() : 0;

// The shader compile (~17 noise evals/pixel) used to run one rAF after mount,
// squarely on the first-paint path. First boot of the session now waits for
// idle so hero text paints first; later mounts (returning from a detail page)
// boot on the next frame because the flight capture needs live pixels.
let firstBootDone = false;

const VS = `#version 300 es
in vec2 aPosition;
out vec2 vUV;
void main() {
  vUV = aPosition * 0.5 + 0.5;
  gl_Position = vec4(aPosition, 0.0, 1.0);
}`;

const FS = `#version 300 es
precision highp float;

in vec2 vUV;
out vec4 finalColor;

uniform float uTime;
uniform vec2 uResolution;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < 5; i++) {
    v += a * noise(p);
    p = rot * p * 2.02 + vec2(17.1, 31.7);
    a *= 0.5;
  }
  return v;
}

// Coarse 3-octave variant for the domain-warping calls: q and r only bend the
// field, so the two finest octaves are invisible there. Cuts 8 of 25 noise
// evals per pixel with no visible change.
float fbmWarp(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < 3; i++) {
    v += a * noise(p);
    p = rot * p * 2.02 + vec2(17.1, 31.7);
    a *= 0.5;
  }
  return v;
}

// Closed-form 4x4 Bayer threshold: interleaved bits of the cell coords.
// Replaces a 16-branch if-chain with a handful of ALU ops.
float bayer4x4(vec2 pos) {
  int x = int(mod(pos.x, 4.0));
  int y = int(mod(pos.y, 4.0));
  int v = (((x & 1) ^ (y & 1)) << 3)
        | ((y & 1) << 2)
        | ((((x >> 1) & 1) ^ ((y >> 1) & 1)) << 1)
        | ((y >> 1) & 1);
  return float(v) / 16.0;
}

void main() {
  vec2 fragCoord = vUV * uResolution;
  float aspect = uResolution.x / max(uResolution.y, 1.0);
  float t = uTime * 0.28;
  vec2 p = vec2((vUV.x - 0.5) * aspect, vUV.y) * 2.8 + vec2(t * 0.06, 0.0);

  vec2 q = vec2(
    fbmWarp(p + vec2(0.0, 0.0) + t * 0.4),
    fbmWarp(p + vec2(5.2, 1.3) - t * 0.3)
  );
  vec2 r = vec2(
    fbmWarp(p + 3.2 * q + vec2(1.7, 9.2) + t * 0.25),
    fbmWarp(p + 3.2 * q + vec2(8.3, 2.8) - t * 0.2)
  );
  float f = fbm(p + 2.6 * r);

  // Shape intensity with subtle vertical attenuation near bottom
  float vFade = smoothstep(0.0, 0.55, vUV.y);
  float intensity = clamp(pow(f * 1.25, 1.35) * (0.45 + 0.65 * vFade), 0.0, 1.0);

  // 4px-pitch dithered halftone cell matching reference
  vec2 cellCoord = floor(fragCoord / 3.0);
  float threshold = bayer4x4(cellCoord);
  float quantized = step(threshold, intensity * 0.92);

  // Subtle continuous glow underneath dots + crisp dithered cobalt/electric blue
  vec3 bg = vec3(0.039, 0.039, 0.039);       // #0a0a0a
  vec3 deepBlue = vec3(0.015, 0.065, 0.200); // #041033
  vec3 midBlue = vec3(0.039, 0.220, 0.600);  // #0a3899
  vec3 brightBlue = vec3(0.00, 0.52, 1.00);  // #0085ff

  vec3 glow = mix(bg, deepBlue, intensity * 0.78);
  vec3 dotColor = mix(midBlue, brightBlue, smoothstep(0.45, 0.88, intensity));
  vec3 col = mix(glow, dotColor, quantized * 0.92);

  finalColor = vec4(col, 1.0);
}`;

/**
 * Atmospheric dithered/halftone WebGL2 banner.
 * Renders an organic multi-octave noise field quantized through a 4x4 Bayer matrix
 * fading seamlessly into #0a0a0a.
 */
export default function RedDitherBanner() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useLayoutEffect(() => {
    let cancelBoot: (() => void) | undefined;
    let cleanupInit: (() => void) | undefined;

    const init = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const isFlyingBoot = document.documentElement.dataset.vt === "flying";
    if (!isFlyingBoot) canvas.style.opacity = "0";

    const gl = canvas.getContext("webgl2", {
      alpha: false,
      antialias: false,
      powerPreference: "low-power",
    });
    if (!gl) return;

    // Renderer-aware quality: the fbm stack is ~17 noise evals per fragment.
    // On a real GPU that is trivial; on software rasterizers (SwiftShader in
    // headless Chrome/Lighthouse, llvmpipe) it becomes sustained CPU load.
    // The shader works in CSS pixels (uResolution), so a smaller backing
    // store keeps the exact dither pitch and only softens the glow gradient.
    let renderScale = window.matchMedia("(pointer: coarse)").matches ? 0.75 : 1;
    let frameIntervalMs = 33;
    try {
      const debugInfo = gl.getExtension("WEBGL_debug_renderer_info");
      const renderer = debugInfo
        ? String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL))
        : "";
      if (/swiftshader|llvmpipe|software/i.test(renderer)) {
        renderScale = 0.5;
        frameIntervalMs = 66;
      }
    } catch {
      // Renderer string unavailable — coarse-pointer defaults above stand.
    }

    const vs = compileShader(gl, gl.VERTEX_SHADER, VS);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FS);
    if (!vs || !fs) {
      if (vs) gl.deleteShader(vs);
      if (fs) gl.deleteShader(fs);
      return;
    }

    const prog = createProgram(gl, vs, fs);
    if (!prog) {
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      return;
    }

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW,
    );

    const posLoc = gl.getAttribLocation(prog, "aPosition");
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    const uTime = gl.getUniformLocation(prog, "uTime");
    const uRes = gl.getUniformLocation(prog, "uResolution");

    // CSS-pixel size drives the shader's dither pitch and aspect, so cells stay
    // exactly 3px on screen regardless of render resolution.
    let cssW = 1;
    let cssH = 1;

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const start = performance.now();

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      // Cap at 1x times the adaptive renderScale: the fbm stack repeats its
      // full cost per device pixel, and the dithered look upscales cleanly.
      const dpr = Math.min(window.devicePixelRatio || 1, 1) * renderScale;
      const w = Math.max(1, Math.floor(rect.width * dpr));
      const h = Math.max(1, Math.floor(rect.height * dpr));
      cssW = Math.max(1, rect.width);
      cssH = Math.max(1, rect.height);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        gl.viewport(0, 0, w, h);
        if (reducedMotion) {
          gl.useProgram(prog);
          gl.uniform1f(uTime, 12.0);
          gl.uniform2f(uRes, cssW, cssH);
          gl.drawArrays(gl.TRIANGLES, 0, 6);
        }
      }
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    let rafId = 0;
    let lastDraw = 0;
    let visible = true;

    const draw = (now: number) => {
      if (!visible) return;
      if (!reducedMotion) {
        rafId = requestAnimationFrame(draw);
        // ~30fps is plenty for a slow fbm drift and halves the GPU cost
        // (15fps on software rasterizers, see renderScale above).
        if (now - lastDraw < frameIntervalMs) return;
      }
      lastDraw = now;
      gl.useProgram(prog);
      gl.uniform1f(uTime, reducedMotion ? 12.0 : (now - SHADER_EPOCH) * 0.001);
      gl.uniform2f(uRes, cssW, cssH);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    };

    const io = new IntersectionObserver(
      (entries) => {
        visible = entries[0]?.isIntersecting ?? true;
        if (visible && !reducedMotion && !rafId) {
          rafId = requestAnimationFrame(draw);
        } else if (!visible && rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      },
      { threshold: 0 },
    );
    io.observe(canvas);

    const onVisibility = () => {
      if (document.hidden) {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
        return;
      }
      if (!document.hidden && visible && !reducedMotion && !rafId) {
        rafId = requestAnimationFrame(draw);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    // Render the opening frame synchronously before first paint so View Transition
    // snapshots capture the live shader instead of an empty black canvas.
    gl.useProgram(prog);
    gl.uniform1f(uTime, reducedMotion ? 12.0 : (start - SHADER_EPOCH) * 0.001);
    gl.uniform2f(uRes, cssW, cssH);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    if (!reducedMotion) {
      rafId = requestAnimationFrame(draw);
    }

    // Fade the freshly compiled shader in instead of popping it over the
    // already-painted hero (skipped for VT flights and reduced motion).
    if (!isFlyingBoot) {
      if (!reducedMotion) {
        canvas.style.transition = "opacity 700ms ease-out";
        requestAnimationFrame(() => {
          canvas.style.opacity = "1";
        });
      } else {
        canvas.style.opacity = "1";
      }
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    };
    };

    if (document.documentElement.dataset.vt === "flying") {
      cleanupInit = init();
    } else if (firstBootDone) {
      const bootRaf = requestAnimationFrame(() => {
        cleanupInit = init();
      });
      cancelBoot = () => cancelAnimationFrame(bootRaf);
    } else {
      const runInit = () => {
        firstBootDone = true;
        cleanupInit = init();
      };
      const winIdle = window as unknown as {
        requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
        cancelIdleCallback?: (id: number) => void;
      };
      if (typeof winIdle.requestIdleCallback === "function") {
        const idleId = winIdle.requestIdleCallback(runInit, { timeout: 1500 });
        cancelBoot = () => winIdle.cancelIdleCallback?.(idleId);
      } else {
        const timerId = window.setTimeout(runInit, 1000);
        cancelBoot = () => window.clearTimeout(timerId);
      }
    }

    return () => {
      cancelBoot?.();
      cleanupInit?.();
    };
  }, []);

  return (
    <div
      className="red-dither-banner pointer-events-none absolute inset-x-0 top-0 z-0 h-[22svh] min-h-[140px] max-h-[280px] overflow-hidden select-none"
      aria-hidden="true"
    >
      <canvas ref={canvasRef} className="js-red-dither-canvas block w-full h-full" />
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(to bottom, rgba(10, 10, 10, 0) 0%, rgba(10, 10, 10, 0.12) 38%, rgba(10, 10, 10, 0.65) 72%, #0a0a0a 100%)",
        }}
      />
    </div>
  );
}
