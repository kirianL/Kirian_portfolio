import { useEffect, useRef, type ReactNode } from "react";
import "./dither-field.css";

/**
 * Dither field.
 *
 * Slow clouds of tone drawn as patterns of small squares on a WebGL canvas,
 * the way an early screen would render a photograph. The shader is opaque only
 * where it draws: every other pixel stays transparent, so the canvas can sit on
 * any surface without a box of its own.
 *
 * Colours come from the CSS variables on a parent (`--dh-accent` and friends),
 * so the component never hardcodes a palette.
 */

const FRAGMENT = `precision highp float;
uniform vec2 u_size;
uniform float u_time;
uniform vec3 u_colour;
uniform float u_field;
uniform float u_mode;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p) {
  float value = 0.0;
  float weight = 0.5;
  for (int i = 0; i < 5; i++) {
    value += weight * noise(p);
    p = p * 2.02 + vec2(17.1, 9.2);
    weight *= 0.5;
  }
  return value;
}

float bayer2(vec2 a) {
  a = mod(a, 2.0);
  return 2.0 * a.x + 3.0 * a.y - 4.0 * a.x * a.y;
}
float bayer4(vec2 a) {
  return (4.0 * bayer2(a) + bayer2(floor(a / 2.0)) + 0.5) / 16.0;
}

vec4 footerScene(vec2 uv, float t) {
  float pitch = 3.0;
  vec2 cell = floor(gl_FragCoord.xy / pitch);
  vec2 centre = cell * pitch / u_field;

  float drift = t * 0.14;
  float ridge = fbm(vec2(centre.x * 1.35 + drift * 0.25, centre.y * 0.9 - drift * 0.45));
  float detail = noise(centre * 3.6 + vec2(-drift * 0.2, drift * 0.3));
  float field = ridge * 0.72 + detail * 0.28;

  // Inverted horizon mirror of RedDitherBanner: strongest along bottom edge,
  // organically breaking into cobalt Bayer dots before fading cleanly to 0 alpha
  // into #0a0a0a with zero rectangular seam on iOS Safari.
  float vEnv = smoothstep(0.96, 0.0, uv.y);
  float density = clamp(vEnv * 0.90 + (field - 0.42) * 0.56 * smoothstep(1.0, 0.12, uv.y), 0.0, 1.0);
  float threshold = bayer4(cell);
  float dotHit = step(threshold, density * 0.92);

  vec3 deepBlue = vec3(0.015, 0.065, 0.200);
  vec3 midBlue = vec3(0.039, 0.220, 0.600);
  vec3 brightBlue = vec3(0.00, 0.52, 1.00);

  vec3 dotColor = mix(midBlue, brightBlue, smoothstep(0.35, 0.85, density));
  float glowAlpha = vEnv * field * 0.36;
  float dotAlpha = dotHit * 0.82 * smoothstep(0.03, 0.16, density);
  float alpha = clamp(max(glowAlpha, dotAlpha), 0.0, 1.0);
  vec3 col = mix(deepBlue, dotColor, dotAlpha);

  return vec4(col * alpha, alpha);
}

float cloudScene(float t) {
  float size = max(3.0, floor(u_size.y / 140.0));
  vec2 grid = gl_FragCoord.xy / size;
  vec2 cell = floor(grid);
  vec2 centre = cell * size / u_field;
  float tone = noise(centre * 1.4 + vec2(t * 0.06, 0.0)) * 0.6 + noise(centre * 3.0 - vec2(0.0, t * 0.05)) * 0.4;
  tone = smoothstep(0.3, 0.74, tone);
  return step(bayer4(cell), tone) * 0.62;
}

void main() {
  vec2 uv = gl_FragCoord.xy / max(u_size, vec2(1.0));
  if (u_mode > 0.5) {
    gl_FragColor = footerScene(uv, u_time);
    return;
  }
  float ink = clamp(cloudScene(u_time), 0.0, 1.0);
  gl_FragColor = vec4(u_colour * ink, ink);
}`;

const VERTEX = `attribute vec2 corner;
void main() { gl_Position = vec4(corner, 0.0, 1.0); }`;

interface DitherFieldProps {
  children?: ReactNode;
  className?: string;
  /**
   * `footer` trims the height and fades the drawing from the bottom edge of the
   * block upwards, so the field grows out of the page instead of sitting in a
   * rectangle.
   */
  variant?: "field" | "footer";
}

export default function DitherField({
  children,
  className = "",
  variant = "field",
}: DitherFieldProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl = canvas.getContext("webgl", { antialias: false });
    if (!gl) return;

    gl.clearColor(0, 0, 0, 0);

    const compile = (type: number, source: string) => {
      const part = gl.createShader(type);
      if (!part) return null;
      gl.shaderSource(part, source);
      gl.compileShader(part);
      return part;
    };

    const program = gl.createProgram();
    const vertex = compile(gl.VERTEX_SHADER, VERTEX);
    const fragment = compile(gl.FRAGMENT_SHADER, FRAGMENT);
    if (!program || !vertex || !fragment) return;

    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    gl.useProgram(program);

    const vertexBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 3, -1, -1, 3]),
      gl.STATIC_DRAW,
    );

    const corner = gl.getAttribLocation(program, "corner");
    gl.enableVertexAttribArray(corner);
    gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);

    const size = gl.getUniformLocation(program, "u_size");
    const time = gl.getUniformLocation(program, "u_time");
    const tone = gl.getUniformLocation(program, "u_colour");
    const field = gl.getUniformLocation(program, "u_field");
    const mode = gl.getUniformLocation(program, "u_mode");

    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isFooter = variant === "footer";
    let frame = 0;
    let seen = true;
    let lastDraw = 0;

    const getRenderDpr = () =>
      isFooter ? 1 : Math.min(window.devicePixelRatio || 1, 2);

    // The canvas colour is inherited from CSS and only changes with the theme,
    // so it is read on mount and on resize. getComputedStyle inside the draw
    // loop forced a style recalculation on every single frame.
    const readColour = () => {
      const css = getComputedStyle(canvas).color;
      const parts = (css.match(/[\d.]+/g) ?? ["255", "255", "255"])
        .slice(0, 3)
        .map(Number);
      return css.startsWith("color(") ? parts : parts.map((part) => part / 255);
    };
    let colour = readColour();

    const visible = () => seen && !document.hidden;

    const draw = (now: number) => {
      frame = 0;
      // Half rate is indistinguishable here: the field drifts at t * 0.14.
      if (!still && now - lastDraw < 32) {
        if (visible()) frame = requestAnimationFrame(draw);
        return;
      }
      lastDraw = now;
      gl.uniform3fv(tone, colour);
      gl.uniform2f(size, canvas.width, canvas.height);
      gl.uniform1f(time, still ? 8 : now / 1000);
      gl.uniform1f(mode, isFooter ? 1 : 0);
      // `u_field` is how many device pixels one cloud cell spans. Keeping a fixed
      // CSS-pixel cell scale prevents wide footers from stretching into blobs.
      const dpr = getRenderDpr();
      gl.uniform1f(field, isFooter ? 140 * dpr : canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (visible() && !still) frame = requestAnimationFrame(draw);
    };

    const start = () => {
      if (!frame && visible()) frame = requestAnimationFrame(draw);
    };

    const sized = new ResizeObserver(() => {
      const dpr = getRenderDpr();
      canvas.width = Math.max(1, Math.floor(canvas.clientWidth * dpr));
      canvas.height = Math.max(1, Math.floor(canvas.clientHeight * dpr));
      gl.viewport(0, 0, canvas.width, canvas.height);
      // Clear on every resize: on iOS the canvas can show its default buffer
      // for one frame, which reads as a grey box over the page colour.
      gl.clear(gl.COLOR_BUFFER_BIT);
      colour = readColour();
      start();
    });

    const watched = new IntersectionObserver(([entry]) => {
      seen = entry.isIntersecting;
      if (seen) start();
    });

    const onVisibility = () => {
      if (!document.hidden) start();
    };

    sized.observe(canvas);
    watched.observe(canvas);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      cancelAnimationFrame(frame);
      sized.disconnect();
      watched.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      gl.deleteBuffer(vertexBuffer);
      gl.deleteProgram(program);
      gl.deleteShader(vertex);
      gl.deleteShader(fragment);
      // Release the context explicitly: a kept context counts against the
      // browser's ~16 context budget after the component unmounts.
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    };
  }, [variant]);

  return (
    <section
      className={[
        "dh-dither",
        variant === "footer" ? "dh-dither--footer" : "",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <canvas ref={canvasRef} className="dh-dither-art" aria-hidden="true" />
      <div className="dh-dither-content">{children}</div>
    </section>
  );
}
