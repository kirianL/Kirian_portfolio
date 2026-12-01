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
#define PX (1.0 / u_size.y)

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
float grain() {
  return hash(gl_FragCoord.xy * 0.731 + floor(u_time * 12.0) * 1.37) - 0.5;
}

float bayer2(vec2 a) {
  a = mod(a, 2.0);
  return 2.0 * a.x + 3.0 * a.y - 4.0 * a.x * a.y;
}
float bayer4(vec2 a) {
  return (4.0 * bayer2(a) + bayer2(floor(a / 2.0)) + 0.5) / 16.0;
}

float scene(vec2 uv, float aspect, float t) {
  float size = max(3.0, floor(u_size.y / 140.0));
  vec2 grid = gl_FragCoord.xy / size;
  vec2 cell = floor(grid);
  vec2 centre = cell * size / u_field;
  float flame = fbm(centre * vec2(2.2, 1.05) - vec2(0.0, t * 0.08));
  float detail = noise(centre * 5.0 + vec2(t * 0.05, -t * 0.12));
  float ramp = smoothstep(0.98, 0.38, uv.y);
  float tone = clamp(ramp * 1.15 + (flame - 0.45) * 0.85 + (detail - 0.5) * 0.28, 0.0, 1.0);
  if (uv.y < 0.40) return 1.0;
  return step(bayer4(cell), tone);
}

void main() {
  vec2 uv = gl_FragCoord.xy / u_size;
  float ink = clamp(scene(uv, u_size.x / u_size.y, u_time), 0.0, 1.0);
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

    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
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

    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    let seen = true;

    const draw = (now: number) => {
      frame = 0;
      const css = getComputedStyle(canvas).color;
      const parts = (css.match(/[\d.]+/g) ?? ["255", "255", "255"])
        .slice(0, 3)
        .map(Number);
      gl.uniform3fv(
        tone,
        css.startsWith("color(") ? parts : parts.map((part) => part / 255),
      );
      gl.uniform2f(size, canvas.width, canvas.height);
      gl.uniform1f(time, still ? 8 : now / 1000);
      // `u_field` is how many device pixels one cloud cell spans. The original
      // design scales it with the canvas height, which turns a short strip into
      // one stretched blob with no tone at the bottom. The footer keeps a fixed
      // cloud size instead, so the strip always holds a few clouds and the
      // drawing reaches its bottom edge.
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      gl.uniform1f(field, variant === "footer" ? 110 * dpr : canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (seen && !still) frame = requestAnimationFrame(draw);
    };

    const start = () => {
      if (!frame) frame = requestAnimationFrame(draw);
    };

    const sized = new ResizeObserver(() => {
      canvas.width = canvas.clientWidth * Math.min(window.devicePixelRatio || 1, 2);
      canvas.height = canvas.clientHeight * Math.min(window.devicePixelRatio || 1, 2);
      gl.viewport(0, 0, canvas.width, canvas.height);
      // Clear on every resize: on iOS the canvas can show its default buffer
      // for one frame, which reads as a grey box over the page colour.
      gl.clear(gl.COLOR_BUFFER_BIT);
      start();
    });

    const watched = new IntersectionObserver(([entry]) => {
      seen = entry.isIntersecting;
      if (seen) start();
    });

    sized.observe(canvas);
    watched.observe(canvas);

    return () => {
      cancelAnimationFrame(frame);
      sized.disconnect();
      watched.disconnect();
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
