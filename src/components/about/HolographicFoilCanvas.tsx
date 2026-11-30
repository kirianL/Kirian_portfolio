import { useEffect, useRef } from "react";
import type { MotionValue } from "motion/react";

interface HolographicFoilCanvasProps {
  motionX: MotionValue<number>;
  motionY: MotionValue<number>;
  intensity: MotionValue<number>;
  active: MotionValue<number>;
  className?: string;
}

const VERT_SRC = `
precision highp float;
attribute vec2 aPos;
varying vec2 vUv;
varying vec3 vLocalPos;
void main() {
  vUv = (aPos + 1.0) * 0.5;
  vLocalPos = vec3(aPos * 0.5, 0.0);
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const FRAG_SRC = `
precision highp float;

#define PI 3.14159265

varying vec2 vUv;
varying vec3 vLocalPos;

uniform sampler2D envMap2D;
uniform vec2 uMouse;
uniform float uIntensity;
uniform float uRoughness;
uniform float uFlakeSize;
uniform float uFlakeReduction;

float foilHash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

vec2 dirToEquirectUv(vec3 dir) {
  dir = normalize(dir);
  float phi = atan(dir.z, dir.x);
  float theta = acos(clamp(dir.y, -1.0, 1.0));
  return vec2((phi + PI) / (2.0 * PI), theta / PI);
}

vec3 sampleEnv(vec3 R, float roughness) {
  vec2 euv = dirToEquirectUv(R);
  euv = mix(euv, vec2(0.5), roughness * 0.4);
  vec3 col = texture2D(envMap2D, euv).rgb;
  return col * mix(1.0, 0.55, roughness * roughness);
}

void main() {
  vec3 N = normalize(vec3(
    (uMouse.x - 0.5) * 2.4,
    (uMouse.y - 0.5) * 2.4,
    1.0
  ));

  vec3 V = normalize(vec3(0.0, 0.0, 1.0) - vLocalPos);
  vec3 R = reflect(-V, N);
  float cosTheta = clamp(dot(N, V), 0.0, 1.0);

  vec2 axis = normalize(vec2(0.84, 0.54));
  float diag = dot(vUv - 0.5, axis);
  float ptrDiag = dot(uMouse - 0.5, axis) * 1.45;
  float mainBand = exp(-pow((diag - ptrDiag) * 3.6, 2.0));
  float spot = 0.35 * exp(-dot(vUv - uMouse, vUv - uMouse) * 4.8);
  float sweep = clamp(mainBand + spot, 0.0, 1.0);

  float phase =
    diag * 6.4 +
    (uMouse.x - 0.5) * 8.5 +
    (uMouse.y - 0.5) * 4.5 +
    (1.0 - cosTheta) * 8.0;
  vec3 pearl = 0.78 + 0.16 * vec3(
    sin(phase),
    sin(phase + 2.094),
    sin(phase + 4.188)
  );

  vec2 cell = floor(vUv * uFlakeSize);
  float flake = foilHash(cell);
  float flakeMask = smoothstep(uFlakeReduction, 1.0, flake);
  float angleOff = (foilHash(vec2(flake, flake + 3.0)) - 0.5) * 0.35;
  vec3 pN = normalize(N + vec3(angleOff, angleOff * 0.5, 0.0));
  vec3 PR = reflect(-V, pN);
  float flakePhase = foilHash(cell + floor(PR.xy * 15.0));
  float flakeSpec = pow(clamp(dot(pN, V) * 0.5 + 0.5, 0.0, 1.0), 8.0);
  float flakeMod =
    flakeMask * flakeSpec * mix(0.5, 1.25, flakePhase) * sweep *
    (0.06 * (0.35 + 0.65 * uIntensity));

  vec3 env = sampleEnv(R, uRoughness);
  vec3 pearlCol = mix(pearl, pearl * (0.8 + 0.35 * env), 0.35);

  float strength = mix(0.05, 0.28, uIntensity) * sweep;
  vec3 tint = mix(vec3(1.0), pearlCol, clamp(strength, 0.0, 0.32));
  tint = clamp(tint - vec3(flakeMod), 0.72, 1.0);

  gl_FragColor = vec4(tint, 1.0);
}
`;

function compileShader(
  gl: WebGLRenderingContext,
  type: number,
  source: string,
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function buildEnvMapBytes(w = 256, h = 128): Uint8Array {
  const data = new Uint8Array(w * h * 4);
  const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
  for (let y = 0; y < h; y++) {
    const v = y / h;
    const fade = 0.5 + 0.5 * (1 - v);
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const idx = (y * w + x) * 4;
      const o = 12 * u + 4 * v;
      const s = 8 * u - 6 * v + 3;
      const r = 0.5 + 0.25 * Math.sin(o) + 0.25 * Math.sin(s);
      const g =
        0.5 + 0.25 * Math.sin(o + 2.094) + 0.25 * Math.sin(s + 2.094);
      const b =
        0.5 + 0.25 * Math.sin(o + 4.188) + 0.25 * Math.sin(s + 4.188);
      data[idx] = Math.round(clamp01(r * fade) * 255);
      data[idx + 1] = Math.round(clamp01(g * fade) * 255);
      data[idx + 2] = Math.round(clamp01(b * fade) * 255);
      data[idx + 3] = 255;
    }
  }
  return data;
}

export default function HolographicFoilCanvas({
  motionX,
  motionY,
  intensity,
  active,
  className = "",
}: HolographicFoilCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl = canvas.getContext("webgl", {
      alpha: true,
      antialias: false,
      premultipliedAlpha: true,
      powerPreference: "high-performance",
    });
    if (!gl) return;

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
    if (!vs || !fs) {
      if (vs) gl.deleteShader(vs);
      if (fs) gl.deleteShader(fs);
      return;
    }

    const program = gl.createProgram();
    if (!program) {
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      return;
    }

    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      return;
    }

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
      gl.STATIC_DRAW,
    );

    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      256,
      128,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      buildEnvMapBytes(256, 128),
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);

    gl.useProgram(program);
    const posLoc = gl.getAttribLocation(program, "aPos");
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    gl.uniform1i(gl.getUniformLocation(program, "envMap2D"), 0);
    gl.uniform1f(gl.getUniformLocation(program, "uRoughness"), 0.18);
    gl.uniform1f(gl.getUniformLocation(program, "uFlakeSize"), 460.0);
    gl.uniform1f(gl.getUniformLocation(program, "uFlakeReduction"), 0.62);
    const mouseLoc = gl.getUniformLocation(program, "uMouse");
    const intensityLoc = gl.getUniformLocation(program, "uIntensity");

    let rafId = 0;
    let disposed = false;

    const draw = () => {
      rafId = 0;
      if (disposed) return;
      if (canvas.width === 0 || canvas.height === 0) return;

      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(1, 1, 1, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(program);
      gl.uniform2f(mouseLoc, motionX.get(), motionY.get());
      gl.uniform1f(intensityLoc, intensity.get());
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };

    const requestRender = (force = false) => {
      if (disposed) return;
      if (!force && active.get() <= 0.5) return;
      if (!rafId) {
        rafId = requestAnimationFrame(draw);
      }
    };

    const syncSize = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const nextW = Math.max(1, Math.round(rect.width * dpr));
      const nextH = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== nextW || canvas.height !== nextH) {
        canvas.width = nextW;
        canvas.height = nextH;
      }
      requestRender(true);
    };

    syncSize();
    const ro =
      typeof ResizeObserver === "function" ? new ResizeObserver(syncSize) : null;
    ro?.observe(canvas);

    const unsubX = motionX.on("change", () => requestRender());
    const unsubY = motionY.on("change", () => requestRender());
    const unsubIntensity = intensity.on("change", () => requestRender());
    const unsubActive = active.on("change", (v) => {
      if (v > 0.5) requestRender(true);
    });

    return () => {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      unsubX();
      unsubY();
      unsubIntensity();
      unsubActive();
      ro?.disconnect();
      gl.deleteTexture(texture);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, [motionX, motionY, intensity, active]);

  return <canvas ref={canvasRef} aria-hidden="true" className={className} />;
}
