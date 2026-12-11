import * as React from "react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

export type ExperimentId = "ps1" | "black-star-line" | "ornata" | "cesar-setup";
export type LightingMode = "neon" | "studio" | "flat";
export type TimeOfDay = "day" | "sunset" | "night";
export type ChromaMode = "razer" | "spectrum" | "reactive" | "miami";

export interface SpriteStackMeta {
  partsCount: number;
  totalVoxels: number;
  bounds: { w: number; l: number; h: number };
}

export interface SpriteStackCanvasProps {
  basePath?: string;
  experiment?: ExperimentId;
  autoRotate?: boolean;
  lightingMode?: LightingMode;
  explode?: number;
  lidOpen?: boolean;
  powerOn?: boolean;
  channel?: number;
  timeOfDay?: TimeOfDay;
  fireMode?: boolean;
  cesarNight?: boolean;
  chromaMode?: ChromaMode;
  wristRestAttached?: boolean;
  demoTrigger?: number;
  className?: string;
  onMetaLoaded?: (meta: SpriteStackMeta) => void;
  onKeyActivity?: (label: string) => void;
}

interface RigPartManifest {
  name: string;
  w: number;
  l: number;
  h: number;
  offset: [number, number, number];
  pivot: [number, number, number];
  axis: "x" | "y" | "z" | null;
  voxels: number;
  slices: string;
  normals?: string;
  emissive?: string;
  materials?: string;
}

interface RigDecalManifest {
  name: string;
  w: number;
  h: number;
  origin: [number, number, number];
  uAxis: [number, number, number];
  vAxis: [number, number, number];
  emissive: boolean;
  thickness: number;
  edgeColor: [number, number, number];
  part: string | null;
  image: string;
}

interface RigManifest {
  version: number;
  bounds: { w: number; l: number; h: number };
  center: [number, number, number];
  parts: RigPartManifest[];
  decals?: RigDecalManifest[];
}

interface PartSurface {
  count: number;
  x: Float32Array;
  y: Float32Array;
  z: Float32Array;
  r: Uint8Array;
  g: Uint8Array;
  b: Uint8Array;
  nx: Float32Array;
  ny: Float32Array;
  nz: Float32Array;
  emi: Uint8Array;
  mat: Uint8Array;
  bslSeat?: Float32Array;
  bslHeatRaw?: Float32Array;
  bslFlags?: Uint8Array;
  bslWinPhase?: Uint8Array;
  bslEmberPhase?: Uint8Array;
}

interface LoadedPart extends RigPartManifest {
  surf: PartSurface;
  mid: [number, number, number];
  angleDeg: number;
}

interface LoadedDecal extends RigDecalManifest {
  baseBuf: Uint32Array;
  liveBuf: Uint32Array;
  litMask: Uint8Array;
}

const BAYER4 = new Uint8Array([
  0, 8, 2, 10,
  12, 4, 14, 6,
  3, 11, 1, 9,
  15, 7, 13, 5,
]);

const BSL_FLAME_ANCHORS: ReadonlyArray<{
  x: number;
  y: number;
  z: number;
  h: number;
  part: "bsl_upper_hall" | "bsl_roof";
  phase: number;
}> = [
  { x: 49, y: 143.5, z: 38.5, h: 7, part: "bsl_upper_hall", phase: 0.4 },
  { x: 63, y: 143.5, z: 38.5, h: 9, part: "bsl_upper_hall", phase: 1.9 },
  { x: 77, y: 143.5, z: 39.0, h: 10, part: "bsl_upper_hall", phase: 3.1 },
  { x: 87.5, y: 123, z: 38.5, h: 9, part: "bsl_upper_hall", phase: 4.3 },
  { x: 87.5, y: 105, z: 38.5, h: 10, part: "bsl_upper_hall", phase: 5.4 },
  { x: 87.5, y: 87, z: 38.5, h: 11, part: "bsl_upper_hall", phase: 0.9 },
  { x: 87.5, y: 69, z: 38.5, h: 8, part: "bsl_upper_hall", phase: 2.5 },
  { x: 70, y: 120, z: 54.5, h: 10, part: "bsl_roof", phase: 1.2 },
  { x: 62, y: 86, z: 56.5, h: 12, part: "bsl_roof", phase: 3.7 },
  { x: 54, y: 54, z: 55.5, h: 9, part: "bsl_roof", phase: 5.0 },
];

const RAD_TO_LUT = 256 / (Math.PI * 2);
const SIN_LUT = new Float32Array(256);
for (let i = 0; i < 256; i++) {
  SIN_LUT[i] = Math.sin((i / 256) * Math.PI * 2);
}

const BSL_SMOKE_SOURCES: ReadonlyArray<readonly [number, number, number]> = [
  [70, 120, 56],
  [62, 86, 58],
  [54, 54, 57],
];

const FONT_3X5: Record<string, string[]> = {
  P: ["111", "101", "111", "100", "100"],
  S: ["111", "100", "111", "001", "111"],
  T: ["111", "010", "010", "010", "010"],
  O: ["111", "101", "101", "101", "111"],
  N: ["101", "111", "111", "101", "101"],
  Y: ["101", "101", "010", "010", "010"],
  "0": ["111", "101", "101", "101", "111"],
  "1": ["010", "110", "010", "010", "111"],
  "2": ["111", "001", "111", "100", "111"],
  "3": ["111", "001", "111", "001", "111"],
  "4": ["101", "101", "111", "001", "001"],
  "5": ["111", "100", "111", "001", "111"],
  "6": ["111", "100", "111", "101", "111"],
  "7": ["111", "001", "001", "010", "010"],
  "8": ["111", "101", "111", "101", "111"],
  "9": ["111", "101", "111", "001", "111"],
  ":": ["0", "1", "0", "1", "0"],
  " ": ["00", "00", "00", "00", "00"],
};

function packRgba(r: number, g: number, b: number, a = 255): number {
  return ((a & 255) << 24) | ((b & 255) << 16) | ((g & 255) << 8) | (r & 255);
}

function clamp(v: number, lo = 0, hi = 1): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function hsvToRgb(hDeg: number, s: number, v: number): [number, number, number] {
  const h = ((hDeg % 360) + 360) % 360;
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  const to255 = (value: number) => Math.round((value + m) * 255);
  if (h < 60) return [to255(c), to255(x), to255(0)];
  if (h < 120) return [to255(x), to255(c), to255(0)];
  if (h < 180) return [to255(0), to255(c), to255(x)];
  if (h < 240) return [to255(0), to255(x), to255(c)];
  if (h < 300) return [to255(x), to255(0), to255(c)];
  return [to255(c), to255(0), to255(x)];
}

function mapCodeToKeyPart(code: string, key: string): { part: string; label: string } {
  if (code === "KeyW") return { part: "key_w", label: "W" };
  if (code === "KeyA") return { part: "key_a", label: "A" };
  if (code === "KeyS") return { part: "key_s", label: "S" };
  if (code === "KeyD") return { part: "key_d", label: "D" };
  if (code === "Space") return { part: "key_space", label: "SPACE" };
  if (code === "Enter") return { part: "key_enter", label: "ENTER" };
  if (code === "Escape" || /^F\d+$/.test(code) || /PrintScreen|ScrollLock|Pause/.test(code)) {
    return { part: "keys_fn", label: key.toUpperCase() };
  }
  if (/^Digit\d$/.test(code) || /Backquote|Minus|Equal|Backspace/.test(code)) {
    return { part: "keys_nums", label: key === "Backspace" ? "BKSP" : key.toUpperCase() };
  }
  if (/^Arrow/.test(code) || /Insert|Home|PageUp|Delete|End|PageDown/.test(code)) {
    return { part: "keys_arrows", label: code.replace("Arrow", "").toUpperCase() };
  }
  if (/^Numpad/.test(code)) {
    return { part: "keys_numpad", label: code.replace("Numpad", "NUM ") };
  }
  if (
    /Tab|CapsLock|ShiftLeft|ControlLeft|AltLeft|MetaLeft|KeyQ|KeyE|KeyR|KeyT|KeyF|KeyG|KeyZ|KeyX|KeyC|KeyV/.test(
      code,
    )
  ) {
    return { part: "keys_alpha_l", label: key.length === 1 ? key.toUpperCase() : code };
  }
  return { part: "keys_alpha_r", label: key.length === 1 ? key.toUpperCase() : code };
}

function drawTextToBuf(
  buf: Uint32Array,
  w: number,
  h: number,
  text: string,
  x0: number,
  y0: number,
  packedCol: number,
) {
  let cx = x0;
  for (let i = 0; i < text.length; i++) {
    const glyph = FONT_3X5[text[i].toUpperCase()] ?? FONT_3X5[" "];
    const gw = glyph[0].length;
    for (let ry = 0; ry < 5; ry++) {
      const py = y0 + ry;
      if (py < 0 || py >= h) continue;
      const row = glyph[ry];
      for (let rx = 0; rx < gw; rx++) {
        if (row[rx] !== "1") continue;
        const px = cx + rx;
        if (px >= 0 && px < w) {
          buf[py * w + px] = packedCol;
        }
      }
    }
    cx += gw + 1;
  }
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function getImagePixels(img: HTMLImageElement): Uint8ClampedArray | null {
  const c = document.createElement("canvas");
  c.width = img.width;
  c.height = img.height;
  const g = c.getContext("2d", { willReadFrequently: true });
  if (!g) return null;
  g.imageSmoothingEnabled = false;
  g.drawImage(img, 0, 0);
  return g.getImageData(0, 0, img.width, img.height).data;
}

function decodePartVolume(
  partMeta: RigPartManifest,
  slicesImg: HTMLImageElement,
  normalsImg: HTMLImageElement | null,
  emissiveImg: HTMLImageElement | null,
  materialsImg: HTMLImageElement | null,
): PartSurface | null {
  const { w, l, h } = partMeta;
  if (slicesImg.width !== w * h || slicesImg.height !== l) {
    console.error(`Strip mismatch for part ${partMeta.name}`);
    return null;
  }

  const data = getImagePixels(slicesImg);
  if (!data) return null;
  const nData = normalsImg ? getImagePixels(normalsImg) : null;
  const eData = emissiveImg ? getImagePixels(emissiveImg) : null;
  const mData = materialsImg ? getImagePixels(materialsImg) : null;

  const sw = slicesImg.width;
  const total = w * l * h;
  const occ = new Uint8Array(total);
  const strideZ = l * w;

  for (let z = 0; z < h; z++) {
    const xOff = z * w;
    const zB = z * strideZ;
    for (let y = 0; y < l; y++) {
      const rImg = y * sw + xOff;
      const rVol = zB + y * w;
      for (let x = 0; x < w; x++) {
        if (data[(rImg + x) * 4 + 3] > 127) occ[rVol + x] = 1;
      }
    }
  }

  let count = 0;
  const edge = new Uint8Array(total);
  const keepBottom = partMeta.axis !== null;
  for (let z = 0; z < h; z++) {
    const zB = z * strideZ;
    for (let y = 0; y < l; y++) {
      const rB = zB + y * w;
      for (let x = 0; x < w; x++) {
        const vi = rB + x;
        if (!occ[vi]) continue;
        if (
          x === 0 || x === w - 1 ||
          y === 0 || y === l - 1 ||
          z === h - 1 ||
          !occ[vi - 1] || !occ[vi + 1] ||
          !occ[vi - w] || !occ[vi + w] ||
          !occ[vi + strideZ] ||
          (keepBottom && (z === 0 || !occ[vi - strideZ]))
        ) {
          edge[vi] = 1;
          count++;
        }
      }
    }
  }

  const sx = new Float32Array(count);
  const sy = new Float32Array(count);
  const sz = new Float32Array(count);
  const sr = new Uint8Array(count);
  const sg = new Uint8Array(count);
  const sb = new Uint8Array(count);
  const snx = new Float32Array(count);
  const sny = new Float32Array(count);
  const snz = new Float32Array(count);
  const semi = new Uint8Array(count);
  const smat = new Uint8Array(count);

  let k = 0;
  for (let z = 0; z < h; z++) {
    const xOff = z * w;
    const zB = z * strideZ;
    for (let y = 0; y < l; y++) {
      const rImg = y * sw + xOff;
      const rVol = zB + y * w;
      for (let x = 0; x < w; x++) {
        const vi = rVol + x;
        if (!edge[vi]) continue;
        const pi = (rImg + x) * 4;
        sx[k] = x;
        sy[k] = y;
        sz[k] = z;
        sr[k] = data[pi];
        sg[k] = data[pi + 1];
        sb[k] = data[pi + 2];
        if (nData) {
          snx[k] = nData[pi] / 127.5 - 1;
          sny[k] = nData[pi + 1] / 127.5 - 1;
          snz[k] = nData[pi + 2] / 127.5 - 1;
        } else {
          snx[k] = 0;
          sny[k] = 0;
          snz[k] = 1;
        }
        semi[k] = eData && eData[pi + 3] > 127 ? 1 : 0;
        smat[k] = mData ? Math.min(3, Math.round(mData[pi] / 85)) : 0;
        k++;
      }
    }
  }

  return { count, x: sx, y: sy, z: sz, r: sr, g: sg, b: sb, nx: snx, ny: sny, nz: snz, emi: semi, mat: smat };
}

function populateBslFireCache(partMeta: RigPartManifest, surf: PartSurface): void {
  const count = surf.count;
  const [ox, oy, oz] = partMeta.offset;
  const isBslBuilding = partMeta.name !== "street_base";
  const isBslRoof = partMeta.name === "bsl_roof";
  const bslSeat = new Float32Array(count);
  const bslHeatRaw = new Float32Array(count);
  const bslFlags = new Uint8Array(count);
  const bslWinPhase = new Uint8Array(count);
  const bslEmberPhase = new Uint8Array(count);

  for (let k = 0; k < count; k++) {
    const rx = surf.x[k] + ox;
    const ry = surf.y[k] + oy;
    const rz = surf.z[k] + oz;
    const d1 = Math.hypot((rx - 74) * 0.028, (ry - 126) * 0.028, (rz - 42) * 0.036);
    const d2 = Math.hypot((rx - 64) * 0.024, (ry - 86) * 0.022, (rz - 46) * 0.032);
    const d3 = Math.hypot((rx - 54) * 0.030, (ry - 54) * 0.028, (rz - 48) * 0.034);
    const baseSeat = Math.max(0, 1 - Math.min(d1, d2, d3));
    const cNoise =
      0.5 +
      0.28 * Math.sin(rx * 0.27 + ry * 0.19 + rz * 0.31) +
      0.22 * Math.cos(rx * 0.51 - ry * 0.43 + rz * 0.23);
    const heightBias = clamp((rz - 18) / 26, 0, 1);

    bslSeat[k] = baseSeat;
    bslHeatRaw[k] = isBslBuilding ? baseSeat * (0.68 + 0.45 * cNoise) + heightBias * 0.14 : 0;

    let flags = 0;
    if (isBslRoof && rz >= 52 && baseSeat > 0.66 && cNoise > 0.56) flags |= 1;
    if (isBslBuilding && cNoise > 0.62) flags |= 2;
    if (rz >= 28 || baseSeat > 0.22) flags |= 4;
    bslFlags[k] = flags;

    bslWinPhase[k] = Math.round((rx * 0.19 + ry * 0.17) * RAD_TO_LUT) & 255;
    bslEmberPhase[k] = Math.round((rx * 0.31 + ry * 0.29) * RAD_TO_LUT) & 255;
  }

  surf.bslSeat = bslSeat;
  surf.bslHeatRaw = bslHeatRaw;
  surf.bslFlags = bslFlags;
  surf.bslWinPhase = bslWinPhase;
  surf.bslEmberPhase = bslEmberPhase;
}

function decodeDecalImage(img: HTMLImageElement): Uint32Array {
  const data = getImagePixels(img);
  const n = img.width * img.height;
  const buf = new Uint32Array(n);
  if (!data) return buf;
  for (let i = 0; i < n; i++) {
    const pi = i * 4;
    buf[i] = data[pi + 3] > 127 ? packRgba(data[pi], data[pi + 1], data[pi + 2]) : 0;
  }
  return buf;
}

function buildAxisMatrix(axis: "x" | "y" | "z" | null, angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180;
  const rx = axis === "x" ? rad : 0;
  const ry = axis === "y" ? rad : 0;
  const rz = axis === "z" ? rad : 0;
  const cx0 = Math.cos(rx);
  const sx0 = Math.sin(rx);
  const cy0 = Math.cos(ry);
  const sy0 = Math.sin(ry);
  const cz0 = Math.cos(rz);
  const sz0 = Math.sin(rz);
  return {
    m00: cz0 * cy0,
    m01: cz0 * sy0 * sx0 - sz0 * cx0,
    m02: cz0 * sy0 * cx0 + sz0 * sx0,
    m10: sz0 * cy0,
    m11: sz0 * sy0 * sx0 + cz0 * cx0,
    m12: sz0 * sy0 * cx0 - cz0 * sx0,
    m20: -sy0,
    m21: cy0 * sx0,
    m22: cy0 * cx0,
  };
}

function updateLiveCrtDecal(
  decal: LoadedDecal,
  nowMs: number,
  channel: number,
  powerLevel: number,
  staticTimer: number,
  scratchBuf: Uint32Array,
) {
  const { w, h, baseBuf, liveBuf, litMask } = decal;
  const offGlass = packRgba(14, 17, 24);
  const beamCol = packRgba(205, 248, 255);

  if (powerLevel <= 0.02) {
    liveBuf.fill(offGlass);
    litMask.fill(0);
    return;
  }

  if (staticTimer > 0) {
    const seed = Math.floor(nowMs * 0.06);
    for (let y = 0; y < h; y++) {
      const band = ((y + seed) * 13) % 7 === 0 ? 35 : 0;
      for (let x = 0; x < w; x++) {
        if (x === 0 || x === w - 1 || y === 0 || y === h - 1) {
          scratchBuf[y * w + x] = packRgba(42, 218, 232);
          continue;
        }
        const n = ((x * 73856093) ^ (y * 19349663) ^ (seed * 83492791)) & 255;
        const v = Math.min(255, 36 + (n % 175) + band);
        scratchBuf[y * w + x] = packRgba((v * 0.85) | 0, Math.min(255, (v * 1.05) | 0), v);
      }
    }
  } else if (channel === 1) {
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < 17; x++) {
        const tx = Math.floor((x - 1) / 3);
        const ty = Math.floor((y - 1) / 3);
        scratchBuf[y * w + x] =
          (tx + ty) % 2 === 0 ? packRgba(24, 134, 146) : packRgba(38, 178, 186);
      }
      for (let x = 17; x < w - 1; x++) {
        scratchBuf[y * w + x] =
          Math.floor((x + y) / 3) % 3 === 0 ? packRgba(182, 32, 122) : packRgba(122, 18, 84);
      }
      scratchBuf[y * w + 16] = packRgba(46, 224, 238);
    }
    for (let y = 3; y < 6; y++) {
      for (let x = 32; x < 50; x++) {
        scratchBuf[y * w + x] = y === 4 ? packRgba(92, 238, 255) : packRgba(18, 176, 212);
      }
    }
    for (let y = 26; y < 31; y++) {
      for (let x = 35; x < 46; x++) {
        scratchBuf[y * w + x] = packRgba(242, 48, 136);
      }
    }
    const tSec = nowMs * 0.001;
    const jx = Math.round(30 + Math.sin(tSec * 1.7) * 9);
    const jy = Math.round(18 + Math.cos(tSec * 1.3) * 6);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        scratchBuf[(jy + dy) * w + (jx + dx)] = packRgba(255, 214, 36);
      }
    }
    scratchBuf[jy * w + (jx - 2)] = packRgba(45, 215, 255);
    scratchBuf[jy * w + (jx + 2)] = packRgba(45, 215, 255);
    scratchBuf[(jy - 1) * w + jx] = packRgba(250, 246, 238);
    scratchBuf[(jy - 2) * w + jx] = packRgba(255, 48, 82);

    if (Math.sin(tSec * 7.5) > 0.72) {
      const fx = jx + (Math.sin(tSec * 1.7) >= 0 ? 4 : -4);
      scratchBuf[jy * w + fx] = packRgba(175, 255, 255);
      scratchBuf[jy * w + fx + (fx > jx ? 1 : -1)] = packRgba(255, 72, 165);
    }

    for (let y = 1; y < 8; y++) {
      for (let x = 1; x < 21; x++) scratchBuf[y * w + x] = packRgba(14, 38, 44);
    }
    const pts = Math.floor((tSec * 25) % 99);
    const secStr = pts < 10 ? `0${pts}` : `${pts}`;
    drawTextToBuf(scratchBuf, w, h, `14:${secStr}`, 2, 2, packRgba(224, 245, 76));

    const frameCol = packRgba(42, 218, 232);
    for (let x = 0; x < w; x++) {
      scratchBuf[x] = frameCol;
      scratchBuf[(h - 1) * w + x] = frameCol;
    }
    for (let y = 0; y < h; y++) {
      scratchBuf[y * w] = frameCol;
      scratchBuf[y * w + w - 1] = frameCol;
    }
  } else if (channel === 2) {
    const pulse = 0.8 + 0.2 * Math.sin(nowMs * 0.004);
    for (let y = 1; y < h - 1; y++) {
      const grad = Math.floor((y / h) * 26);
      const bg = packRgba(14 + (grad >> 1), 16 + (grad >> 1), 32 + grad);
      for (let x = 1; x < w - 1; x++) scratchBuf[y * w + x] = bg;
    }
    const cx = Math.floor(w / 2);
    const cy = 13;
    const red = packRgba(Math.min(255, (230 * pulse) | 0), 48, 62);
    const yel = packRgba(Math.min(255, (248 * pulse) | 0), Math.min(255, (202 * pulse) | 0), 40);
    const cyn = packRgba(42, Math.min(255, (206 * pulse) | 0), Math.min(255, (230 * pulse) | 0));
    const blu = packRgba(52, 118, Math.min(255, (242 * pulse) | 0));
    for (let dy = -4; dy <= 2; dy++) {
      scratchBuf[(cy + dy) * w + cx - 1] = red;
      scratchBuf[(cy + dy) * w + cx] = red;
    }
    for (let dy = -3; dy <= 0; dy++) {
      scratchBuf[(cy + dy) * w + cx + 1] = yel;
      scratchBuf[(cy + dy) * w + cx + 2] = yel;
    }
    for (let dx = -5; dx <= -2; dx++) {
      scratchBuf[(cy + 2) * w + cx + dx] = cyn;
      scratchBuf[(cy + 3) * w + cx + dx] = cyn;
    }
    for (let dx = 1; dx <= 5; dx++) {
      scratchBuf[(cy + 2) * w + cx + dx] = blu;
      scratchBuf[(cy + 3) * w + cx + dx] = blu;
    }
    drawTextToBuf(scratchBuf, w, h, "SONY", 19, 20, packRgba(235, 240, 250));
    drawTextToBuf(scratchBuf, w, h, "PS1", 21, 26, packRgba(92, 224, 242));

    const frameCol = packRgba(58, 178, 224);
    for (let x = 0; x < w; x++) {
      scratchBuf[x] = frameCol;
      scratchBuf[(h - 1) * w + x] = frameCol;
    }
    for (let y = 0; y < h; y++) {
      scratchBuf[y * w] = frameCol;
      scratchBuf[y * w + w - 1] = frameCol;
    }
  } else {
    scratchBuf.set(baseBuf);
    if (Math.floor(nowMs / 500) % 2 === 1) {
      const hudBg = packRgba(16, 48, 54);
      scratchBuf[3 * w + 10] = hudBg;
      scratchBuf[5 * w + 10] = hudBg;
    }
    const mix = 0.5 + 0.5 * Math.sin(nowMs * 0.0045);
    const borderCol = packRgba(
      Math.round(96 + (255 - 96) * mix * 0.65),
      Math.round(238 - 170 * mix * 0.65),
      Math.round(248 - 60 * mix * 0.4),
    );
    for (let x = 4; x < 50; x++) {
      scratchBuf[10 * w + x] = borderCol;
      scratchBuf[23 * w + x] = borderCol;
    }
    for (let y = 10; y < 24; y++) {
      scratchBuf[y * w + 4] = borderCol;
      scratchBuf[y * w + 49] = borderCol;
    }
    const scanY = 1 + (Math.floor(nowMs * 0.016) % (h - 2));
    for (let x = 1; x < w - 1; x++) {
      const c = scratchBuf[scanY * w + x];
      scratchBuf[scanY * w + x] = packRgba(
        Math.min(255, (c & 255) + 18),
        Math.min(255, ((c >> 8) & 255) + 22),
        Math.min(255, ((c >> 16) & 255) + 24),
      );
    }
  }

  if (powerLevel >= 0.99) {
    liveBuf.set(scratchBuf);
    litMask.fill(1);
    return;
  }

  liveBuf.fill(offGlass);
  litMask.fill(0);
  const cy = (h - 1) * 0.5;

  if (powerLevel >= 0.4) {
    const vScale = (powerLevel - 0.4) / 0.6;
    const halfH = Math.max(0.5, cy * vScale);
    const y0 = Math.max(0, Math.floor(cy - halfH));
    const y1 = Math.min(h - 1, Math.ceil(cy + halfH));
    const flashEdge = 1 - vScale;

    for (let y = y0; y <= y1; y++) {
      const srcY = Math.max(0, Math.min(h - 1, Math.round(cy + (y - cy) / Math.max(0.05, vScale))));
      const isEdge = y === y0 || y === y1;
      for (let x = 0; x < w; x++) {
        litMask[y * w + x] = 1;
        liveBuf[y * w + x] = isEdge && flashEdge > 0.15 ? beamCol : scratchBuf[srcY * w + x];
      }
    }
  } else {
    const hScale = (powerLevel - 0.02) / 0.38;
    const cx = (w - 1) * 0.5;
    const halfW = Math.max(1, cx * hScale);
    const x0 = Math.max(0, Math.floor(cx - halfW));
    const x1 = Math.min(w - 1, Math.ceil(cx + halfW));
    const yMid = Math.round(cy);
    for (let x = x0; x <= x1; x++) {
      liveBuf[yMid * w + x] = beamCol;
      litMask[yMid * w + x] = 1;
    }
  }
}

export default function SpriteStackCanvas({
  basePath = "/experiments/ps1-hotline",
  experiment = "ps1",
  autoRotate = true,
  lightingMode = "neon",
  explode = 0,
  lidOpen = false,
  powerOn = true,
  channel = 0,
  timeOfDay = "day",
  fireMode = false,
  cesarNight = false,
  chromaMode = "razer",
  wristRestAttached = true,
  demoTrigger = 0,
  className = "",
  onMetaLoaded,
  onKeyActivity,
}: SpriteStackCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const offCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const onKeyActivityRef = useRef(onKeyActivity);
  useLayoutEffect(() => {
    onKeyActivityRef.current = onKeyActivity;
  }, [onKeyActivity]);
  const onMetaLoadedRef = useRef(onMetaLoaded);
  useLayoutEffect(() => {
    onMetaLoadedRef.current = onMetaLoaded;
  }, [onMetaLoaded]);

  const rigRef = useRef<{
    bounds: { w: number; l: number; h: number };
    center: [number, number, number];
    parts: LoadedPart[];
    decals: LoadedDecal[];
  } | null>(null);

  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [prevBasePath, setPrevBasePath] = useState(basePath);
  if (prevBasePath !== basePath) {
    setPrevBasePath(basePath);
    setStatus("loading");
  }
  const [size, setSize] = useState({ width: 540, height: 420 });

  const stateRef = useRef({
    experiment,
    yaw: 22,
    velYaw: 0,
    pitch: 30,
    dragging: false,
    lastX: 0,
    lastY: 0,
    targetMouseX: 0,
    targetMouseY: 0,
    parallaxYaw: 0,
    parallaxPitch: 0,
    autoRotate,
    lightingMode,
    explodeTarget: explode,
    explodeCurrent: explode,
    lidOpen,
    lidAngle: 0,
    discAngle: 0,
    discSpeed: powerOn && !lidOpen ? 520 : 0,
    powerOn,
    powerLevel: powerOn ? 1 : 0,
    channel,
    staticTimer: 0,
    remoteFlash: 0,
    timeOfDay,
    fireMode,
    fireMix: fireMode ? 1 : 0,
    cesarNight,
    cesarNightMix: cesarNight ? 1 : 0,
    cesarAutoDir: 1,
    chromaMode,
    wristRestAttached,
    wristOffset: wristRestAttached ? 0 : 13,
    reactiveGlow: 0,
    heldKeys: new Map<string, number>(),
    timedKeys: new Map<string, number>(),
    keyDepth: new Map<string, number>(),
    bloomStart: 0,
    bloomDone: false,
    reducedMotion: false,
    // Set by the render effect: restarts the loop after an interaction that
    // happened while the scene was resting or off screen.
    wake: () => {},
  });

  const prevChannelRef = useRef(channel);
  const prevPowerRef = useRef(powerOn);
  useLayoutEffect(() => {
    const st = stateRef.current;
    if (prevChannelRef.current !== channel) {
      prevChannelRef.current = channel;
      if (powerOn && experiment === "ps1") {
        st.staticTimer = 0.24;
        st.remoteFlash = 0.22;
      }
    }
    if (prevPowerRef.current !== powerOn) {
      prevPowerRef.current = powerOn;
      if (experiment === "ps1") {
        st.remoteFlash = 0.22;
        if (powerOn && lidOpen) {
          st.discSpeed = Math.max(st.discSpeed, 280);
        }
      }
    }
    st.experiment = experiment;
    st.autoRotate = autoRotate;
    st.lightingMode = lightingMode;
    st.explodeTarget = explode;
    st.lidOpen = lidOpen;
    st.powerOn = powerOn;
    st.channel = channel;
    st.timeOfDay = timeOfDay;
    st.fireMode = fireMode;
    st.cesarNight = cesarNight;
    st.chromaMode = chromaMode;
    st.wristRestAttached = wristRestAttached;
  });

  const scratchRef = useRef<{
    aw: number;
    ah: number;
    imgData: ImageData | null;
    buf32: Uint32Array;
    buf8: Uint8ClampedArray;
    zBuf: Float32Array;
    idBuf: Uint16Array;
    emiBuf: Uint8Array;
    voxIdxBuf: Int32Array;
    voxMetaBuf: Uint8Array;
    decalScratch: Uint32Array;
  }>({
    aw: 0,
    ah: 0,
    imgData: null,
    buf32: new Uint32Array(0),
    buf8: new Uint8ClampedArray(0),
    zBuf: new Float32Array(0),
    idBuf: new Uint16Array(0),
    emiBuf: new Uint8Array(0),
    voxIdxBuf: new Int32Array(0),
    voxMetaBuf: new Uint8Array(0),
    decalScratch: new Uint32Array(0),
  });

  // Reactive, not read-once: toggling the OS preference mid-session must
  // rest the loop (and wake it once so a prop change still paints).
  useEffect(() => {
    if (typeof window === "undefined") return;
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => {
      stateRef.current.reducedMotion = query.matches;
      stateRef.current.wake();
    };
    apply();
    query.addEventListener("change", apply);
    return () => query.removeEventListener("change", apply);
  }, []);

  // Reset camera pose cleanly when switching experiment
  useEffect(() => {
    const st = stateRef.current;
    st.velYaw = 0;
    st.heldKeys.clear();
    st.timedKeys.clear();
    st.keyDepth.clear();
    st.fireMix = 0;
    st.cesarAutoDir = 1;
    st.cesarNightMix = st.cesarNight ? 1 : 0;
    if (experiment === "black-star-line") {
      st.yaw = 36;
      st.pitch = 20;
    } else if (experiment === "ornata") {
      st.yaw = 10;
      st.pitch = 48;
    } else if (experiment === "cesar-setup") {
      st.yaw = -24;
      st.pitch = 20;
    } else {
      st.yaw = 22;
      st.pitch = 30;
    }
  }, [experiment, basePath]);

  // Physical keyboard reactivity when Ornata V3 X is active
  useEffect(() => {
    if (experiment !== "ornata") return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.repeat) return;
      const mapped = mapCodeToKeyPart(e.code, e.key);
      const st = stateRef.current;
      const count = (st.heldKeys.get(mapped.part) ?? 0) + 1;
      st.heldKeys.set(mapped.part, count);
      st.timedKeys.set(mapped.part, performance.now() + 130);
      st.reactiveGlow = 1.0;
      st.wake();
      onKeyActivityRef.current?.(mapped.label);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const mapped = mapCodeToKeyPart(e.code, e.key);
      const st = stateRef.current;
      const count = st.heldKeys.get(mapped.part) ?? 0;
      if (count <= 1) st.heldKeys.delete(mapped.part);
      else st.heldKeys.set(mapped.part, count - 1);
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [experiment]);

  // Demo typing cascade for Ornata V3 X
  useEffect(() => {
    if (experiment !== "ornata" || demoTrigger <= 0) return;
    const seq: Array<{ part: string; label: string; delay: number }> = [
      { part: "key_w", label: "W", delay: 0 },
      { part: "key_a", label: "A", delay: 110 },
      { part: "key_s", label: "S", delay: 220 },
      { part: "key_d", label: "D", delay: 330 },
      { part: "keys_alpha_l", label: "Q", delay: 460 },
      { part: "keys_alpha_r", label: "K", delay: 580 },
      { part: "keys_nums", label: "3", delay: 700 },
      { part: "keys_arrows", label: "UP", delay: 820 },
      { part: "keys_numpad", label: "NUM 1", delay: 940 },
      { part: "key_space", label: "SPACE", delay: 1080 },
      { part: "key_enter", label: "ENTER", delay: 1220 },
    ];
    const timers: number[] = [];
    for (const item of seq) {
      timers.push(
        window.setTimeout(() => {
          const st = stateRef.current;
          st.timedKeys.set(item.part, performance.now() + 145);
          st.reactiveGlow = 1.0;
          st.wake();
          onKeyActivityRef.current?.(item.label);
        }, item.delay),
      );
    }
    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [demoTrigger, experiment]);

  // Idle cursor parallax across viewport
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const vw = Math.max(1, window.innerWidth);
      const vh = Math.max(1, window.innerHeight);
      stateRef.current.targetMouseX = clamp((e.clientX / vw) * 2 - 1, -1, 1);
      stateRef.current.targetMouseY = clamp((e.clientY / vh) * 2 - 1, -1, 1);
      stateRef.current.wake();
    };
    const onLeave = () => {
      stateRef.current.targetMouseX = 0;
      stateRef.current.targetMouseY = 0;
      stateRef.current.wake();
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerleave", onLeave, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setSize({ width: Math.floor(rect.width), height: Math.floor(rect.height) });
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // A control can change while the scene is resting (autoRotate paused, off
  // screen, reduced motion). Wake the loop so the change is drawn immediately.
  useEffect(() => {
    stateRef.current.wake();
  }, [
    autoRotate,
    fireMode,
    cesarNight,
    experiment,
    explode,
    lidOpen,
    powerOn,
    channel,
    timeOfDay,
    chromaMode,
    wristRestAttached,
    lightingMode,
    demoTrigger,
  ]);

  useEffect(() => {
    let cancelled = false;

    const loadRig = async () => {
      try {
        const res = await fetch(`${basePath}/rig.json`);
        if (!res.ok) throw new Error(`Failed to fetch ${basePath}/rig.json`);
        const manifest: RigManifest = await res.json();

        const loadedParts: LoadedPart[] = [];
        let totalVoxels = 0;

        for (const p of manifest.parts) {
          const [sImg, nImg, eImg, mImg] = await Promise.all([
            loadImage(`${basePath}/${p.slices}`),
            p.normals ? loadImage(`${basePath}/${p.normals}`) : Promise.resolve(null),
            p.emissive ? loadImage(`${basePath}/${p.emissive}`) : Promise.resolve(null),
            p.materials ? loadImage(`${basePath}/${p.materials}`) : Promise.resolve(null),
          ]);
          if (cancelled) return;
          if (!sImg) throw new Error(`Missing slices for part ${p.name}`);
          const surf = decodePartVolume(p, sImg, nImg, eImg, mImg);
          if (!surf) throw new Error(`Failed to decode part ${p.name}`);
          if (p.name === "street_base" || p.name.startsWith("bsl_")) {
            populateBslFireCache(p, surf);
          }

          totalVoxels += p.voxels || surf.count;
          loadedParts.push({
            ...p,
            surf,
            mid: [
              p.offset[0] + p.w * 0.5,
              p.offset[1] + p.l * 0.5,
              p.offset[2] + p.h * 0.5,
            ],
            angleDeg: 0,
          });
        }

        const loadedDecals: LoadedDecal[] = [];
        for (const d of manifest.decals ?? []) {
          const dImg = await loadImage(`${basePath}/${d.image}`);
          if (cancelled) return;
          if (!dImg) continue;
          const baseBuf = decodeDecalImage(dImg);
          loadedDecals.push({
            ...d,
            baseBuf,
            liveBuf: new Uint32Array(baseBuf),
            litMask: new Uint8Array(baseBuf.length),
          });
        }

        rigRef.current = {
          bounds: manifest.bounds,
          center: manifest.center,
          parts: loadedParts,
          decals: loadedDecals,
        };

        stateRef.current.bloomStart = performance.now();
        stateRef.current.bloomDone = stateRef.current.reducedMotion;

        onMetaLoadedRef.current?.({
          partsCount: loadedParts.length,
          totalVoxels,
          bounds: manifest.bounds,
        });
        setStatus("ready");
      } catch (err) {
        if (!cancelled) {
          console.error(err);
          setStatus("error");
        }
      }
    };

    loadRig();
    return () => {
      cancelled = true;
    };
  }, [basePath]);

  useEffect(() => {
    if (status !== "ready") return;
    const canvas = canvasRef.current;
    const rig = rigRef.current;
    if (!canvas || !rig) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    if (!offCanvasRef.current) {
      offCanvasRef.current = document.createElement("canvas");
    }
    const offCanvas = offCanvasRef.current;
    const offCtx = offCanvas.getContext("2d");
    if (!offCtx) return;

    const exp = stateRef.current.experiment;
    const baseW =
      exp === "ornata"
        ? 280
        : exp === "cesar-setup"
          ? 204
          : exp === "black-star-line"
            ? 196
            : 176;
    const baseH =
      exp === "ornata"
        ? 160
        : exp === "cesar-setup"
          ? 178
          : exp === "black-star-line"
            ? 128
            : 132;
    const scaleX = Math.floor(size.width / baseW);
    const scaleY = Math.floor(size.height / baseH);
    const maxScale = exp === "ornata" || exp === "cesar-setup" ? 2 : 3;
    const minScale =
      exp === "cesar-setup" && (size.width < baseW * 2 || size.height < baseH * 2) ? 1 : 2;
    const scale = Math.max(minScale, Math.min(maxScale, Math.min(scaleX, scaleY)));

    const aw = Math.max(baseW, Math.floor(size.width / scale));
    const ah = Math.max(baseH, Math.floor(size.height / scale));
    canvas.width = size.width;
    canvas.height = size.height;

    const maxDecalPx = rig.decals.reduce((acc, d) => Math.max(acc, d.w * d.h), 1);
    if (scratchRef.current.aw !== aw || scratchRef.current.ah !== ah) {
      const totalPx = aw * ah;
      const imgData = offCtx.createImageData(aw, ah);
      scratchRef.current = {
        aw,
        ah,
        imgData,
        buf32: new Uint32Array(imgData.data.buffer),
        buf8: imgData.data,
        zBuf: new Float32Array(totalPx),
        idBuf: new Uint16Array(totalPx),
        emiBuf: new Uint8Array(totalPx),
        voxIdxBuf: new Int32Array(totalPx),
        voxMetaBuf: new Uint8Array(totalPx),
        decalScratch: new Uint32Array(maxDecalPx),
      };
      offCanvas.width = aw;
      offCanvas.height = ah;
    } else if (scratchRef.current.decalScratch.length < maxDecalPx) {
      scratchRef.current.decalScratch = new Uint32Array(maxDecalPx);
    }

    let rafId = 0;
    let onScreen = true;
    let lastTime = performance.now();
    let lastDrawnAt = 0;
    const coarsePointer = window.matchMedia("(pointer: coarse)").matches;

    /**
     * Off screen, in a hidden tab, or resting on a still scene: nothing here
     * changes on its own, so the loop stops instead of repainting the same
     * pixels 60 times per second. Any interaction or prop change calls
     * `wake()` and the loop resumes with a fresh timestamp.
     */
    const canAnimate = () => onScreen && !document.hidden;

    const isStatic = () => {
      const s = stateRef.current;
      if (s.reducedMotion && !s.dragging) return true;
      if (s.dragging || Math.abs(s.velYaw) > 0.05) return false;
      if (s.autoRotate && !s.reducedMotion) return false;
      if (!s.bloomDone) return false;
      if (s.discSpeed > 0.01) return false;
      if (s.staticTimer > 0 || s.remoteFlash > 0) return false;
      if (s.reactiveGlow > 0.01) return false;
      if (Math.abs(s.fireMix - (s.fireMode ? 1 : 0)) > 0.005) return false;
      if (Math.abs(s.cesarNightMix - (s.cesarNight ? 1 : 0)) > 0.005) return false;
      if (Math.abs(s.wristOffset - (s.wristRestAttached ? 0 : 13)) > 0.1) return false;
      for (const expiry of s.timedKeys.values()) {
        if (expiry > performance.now()) return false;
      }
      if (s.heldKeys.size > 0) return false;
      return true;
    };

    // A resting scene (reduced motion, nothing changing) still owes the
    // canvas one painted frame. forcePaint lets exactly one frame through;
    // the loop tail stops again right after because isStatic() stays true.
    // Without it, schedule() refused every frame and the canvas stayed blank
    // for reduced-motion users (and never reacted to prop changes at rest).
    let painted = false;
    let forcePaint = false;

    const schedule = (force = false) => {
      if (force) forcePaint = true;
      if (rafId || !canAnimate()) return;
      if (isStatic() && painted && !forcePaint) return;
      lastTime = performance.now();
      rafId = requestAnimationFrame(renderFrame);
    };

    const wakeState = stateRef.current;
    wakeState.wake = () => schedule(true);

    const renderFrame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) * 0.001));
      lastTime = now;

      // Cap coarse-pointer devices at 30fps: the software raster (z/id/
      // emissive buffers + putImageData) is the jank and battery cost, and
      // 30fps is smooth enough for a turntable. dt above still integrates
      // real elapsed time, so motion speed is unchanged.
      if (coarsePointer && lastDrawnAt !== 0 && now - lastDrawnAt < 33) {
        if (canAnimate() && !isStatic()) {
          rafId = requestAnimationFrame(renderFrame);
        } else {
          rafId = 0;
        }
        return;
      }
      lastDrawnAt = now;

      const st = stateRef.current;
      const expMode = st.experiment;

      if (!st.dragging) {
        if (Math.abs(st.velYaw) > 0.05) {
          st.yaw += st.velYaw * dt;
          st.velYaw *= Math.pow(0.04, dt);
        } else {
          st.velYaw = 0;
          if (st.autoRotate && !st.reducedMotion) {
            if (expMode === "cesar-setup") {
              st.yaw += st.cesarAutoDir * 6.5 * dt;
              if (st.yaw >= 4) st.cesarAutoDir = -1;
              else if (st.yaw <= -34) st.cesarAutoDir = 1;
            } else {
              st.yaw += (expMode === "ornata" ? 12 : 16) * dt;
            }
          }
        }
      }

      const targetPX = st.dragging || st.reducedMotion ? 0 : st.targetMouseX * 8;
      const targetPY = st.dragging || st.reducedMotion ? 0 : st.targetMouseY * 4;
      st.parallaxYaw += (targetPX - st.parallaxYaw) * Math.min(1, dt * 5);
      st.parallaxPitch += (targetPY - st.parallaxPitch) * Math.min(1, dt * 5);

      let bloomFrontier = rig.bounds.h + 14;
      const blendWidth = 9;
      if (!st.bloomDone) {
        const elapsed = (now - st.bloomStart) / 780;
        if (elapsed >= 1) {
          st.bloomDone = true;
        } else {
          const easeOut = 1 - Math.pow(1 - elapsed, 3);
          bloomFrontier = easeOut * (rig.bounds.h + blendWidth);
        }
      }

      st.explodeCurrent += (st.explodeTarget - st.explodeCurrent) * Math.min(1, dt * 8);

      // PS1-specific physics
      if (expMode === "ps1") {
        if (st.reducedMotion) st.powerLevel = st.powerOn ? 1 : 0;
        else if (st.powerOn) st.powerLevel = Math.min(1, st.powerLevel + dt * 2.2);
        else st.powerLevel = Math.max(0, st.powerLevel - dt * 3.0);

        if (st.staticTimer > 0) st.staticTimer = Math.max(0, st.staticTimer - dt);
        if (st.remoteFlash > 0) st.remoteFlash = Math.max(0, st.remoteFlash - dt);

        const targetLid = st.lidOpen ? -72 : 0;
        st.lidAngle += (targetLid - st.lidAngle) * Math.min(1, dt * 9);

        if (st.powerOn && !st.lidOpen) {
          st.discSpeed += (520 - st.discSpeed) * Math.min(1, dt * 3.2);
        } else if (st.powerOn && st.lidOpen) {
          st.discSpeed *= Math.pow(0.18, dt);
        } else {
          st.discSpeed *= Math.pow(0.22, dt);
        }
        st.discAngle = (st.discAngle + st.discSpeed * dt) % 360;

        for (const p of rig.parts) {
          if (p.name === "ps1_lid") p.angleDeg = st.lidAngle;
          else if (p.name === "ps1_disc") p.angleDeg = st.discAngle;
        }
      } else if (expMode === "ornata") {
        const targetWrist = st.wristRestAttached ? 0 : 13;
        st.wristOffset += (targetWrist - st.wristOffset) * Math.min(1, dt * 10);
        st.reactiveGlow = Math.max(0, st.reactiveGlow - dt * 2.2);

        for (const p of rig.parts) {
          const active =
            (st.heldKeys.get(p.name) ?? 0) > 0 || (st.timedKeys.get(p.name) ?? 0) > now;
          const targetZ = active ? -1.8 : 0;
          const currZ = st.keyDepth.get(p.name) ?? 0;
          st.keyDepth.set(p.name, currZ + (targetZ - currZ) * Math.min(1, dt * 28));
        }
      }

      if (expMode === "black-star-line") {
        const targetFire = st.fireMode ? 1 : 0;
        if (st.reducedMotion) {
          st.fireMix = targetFire;
        } else {
          st.fireMix += (targetFire - st.fireMix) * Math.min(1, dt * 1.8);
          if (Math.abs(targetFire - st.fireMix) < 0.005) st.fireMix = targetFire;
        }
      } else {
        st.fireMix = 0;
      }

      const fireMix = expMode === "black-star-line" ? st.fireMix : 0;
      if (expMode === "cesar-setup") {
        const targetNight = st.cesarNight ? 1 : 0;
        if (st.reducedMotion) {
          st.cesarNightMix = targetNight;
        } else {
          st.cesarNightMix += (targetNight - st.cesarNightMix) * Math.min(1, dt * 2.4);
          if (Math.abs(targetNight - st.cesarNightMix) < 0.005) st.cesarNightMix = targetNight;
        }
      }
      const cesarNightMix = expMode === "cesar-setup" ? st.cesarNightMix : 0;
      const fireTime = st.reducedMotion ? 4.2 : now * 0.001;
      const fireFlicker =
        0.88 +
        0.08 * Math.sin(fireTime * 7.3) +
        0.05 * Math.sin(fireTime * 13.1) * Math.cos(fireTime * 5.7);

      const scratch = scratchRef.current;
      const {
        buf32,
        buf8,
        zBuf,
        idBuf,
        emiBuf,
        voxIdxBuf,
        voxMetaBuf,
        imgData,
        decalScratch,
      } = scratch;
      if (!imgData) return;

      const totalPx = aw * ah;
      const awM1 = aw - 1;
      const ahM1 = ah - 1;
      const outCol = packRgba(14, 15, 22);
      const creaseCol = packRgba(12, 13, 18);

      buf32.fill(0);
      zBuf.fill(-1e9);
      idBuf.fill(0);
      emiBuf.fill(0);

      const yawRad = ((st.yaw + st.parallaxYaw) * Math.PI) / 180;
      const pitchRad = (clamp(st.pitch + st.parallaxPitch, 8, 65) * Math.PI) / 180;
      const squash = clamp(Math.sin(Math.max(0.18, pitchRad)), 0.22, 0.96);
      const lift = clamp(Math.cos(Math.max(0.05, pitchRad)), 0.25, 1.0);
      const sinE = squash;
      const cosE = lift;

      const ct = Math.cos(yawRad);
      const stSin = Math.sin(yawRad);

      // Environment lighting direction & tint
      let lx = -0.45;
      let ly = -0.45;
      let lz = 0.72;
      let ambMul = 0.84;
      let tintR = 1.0;
      let tintG = 1.0;
      let tintB = 1.06;
      let isNeon = st.lightingMode === "neon";
      let isStudio = st.lightingMode === "studio";
      let useLighting = st.lightingMode !== "flat";
      let bslEmisStrength = 0;

      if (expMode === "black-star-line") {
        useLighting = true;
        isNeon = st.timeOfDay !== "day";
        isStudio = st.timeOfDay === "day";
        if (st.timeOfDay === "day") {
          lx = 0.58;
          ly = 0.42;
          lz = 0.70;
          ambMul = 1.02;
          tintR = 1.04;
          tintG = 1.02;
          tintB = 0.96;
          bslEmisStrength = 0;
        } else if (st.timeOfDay === "sunset") {
          lx = -0.68;
          ly = 0.36;
          lz = 0.46;
          ambMul = 0.86;
          tintR = 1.12;
          tintG = 0.88;
          tintB = 0.84;
          bslEmisStrength = 0.72;
        } else {
          lx = -0.52;
          ly = -0.46;
          lz = 0.72;
          ambMul = 0.62;
          tintR = 0.86;
          tintG = 0.92;
          tintB = 1.15;
          bslEmisStrength = 1.0;
        }
        if (fireMix > 0.01) {
          ambMul = ambMul * (1 - fireMix) + 0.48 * fireMix;
          tintR = tintR * (1 - fireMix) + 0.90 * fireMix;
          tintG = tintG * (1 - fireMix) + 0.86 * fireMix;
          tintB = tintB * (1 - fireMix) + 1.02 * fireMix;
          bslEmisStrength = Math.max(bslEmisStrength, fireMix);
          if (fireMix > 0.1) {
            isNeon = true;
            isStudio = false;
          }
        }
      } else if (expMode === "cesar-setup") {
        useLighting = true;
        isNeon = true;
        isStudio = false;
        lx = -0.35;
        ly = 0.55;
        lz = 0.76;
        ambMul = 0.95 * (1 - cesarNightMix) + 0.36 * cesarNightMix;
        tintR = 1.02 * (1 - cesarNightMix) + 0.84 * cesarNightMix;
        tintG = 1.00 * (1 - cesarNightMix) + 0.80 * cesarNightMix;
        tintB = 0.96 * (1 - cesarNightMix) + 1.18 * cesarNightMix;
      } else if (expMode === "ornata") {
        isNeon = true;
        isStudio = false;
        useLighting = true;
        lx = -0.45;
        ly = 0.55;
        lz = 0.72;
        ambMul = 0.92;
        tintR = 1.0;
        tintG = 1.0;
        tintB = 1.04;
      } else if (isStudio) {
        ambMul = 1.0;
        tintR = 1.0;
        tintG = 1.0;
        tintB = 1.0;
      }

      const hx0 = lx;
      const hy0 = ly + cosE;
      const hz0 = lz + sinE;
      const hl = Math.hypot(hx0, hy0, hz0) || 1;
      const hx = hx0 / hl;
      const hy = hy0 / hl;
      const hz = hz0 / hl;

      const [rcx, rcy, rcz] = rig.center;
      const cx = Math.round(aw * 0.5);
      const cy = Math.round(
        ah *
          (expMode === "cesar-setup"
            ? 0.66
            : expMode === "black-star-line"
              ? 0.59
              : 0.57) +
          rig.bounds.h * 0.14 * lift,
      );
      const expK = clamp(st.explodeCurrent, 0, 1);
      const bloomScale = st.bloomDone ? 1 : clamp(bloomFrontier / rig.bounds.h, 0.15, 1);

      // Compute Ornata 1-zone Chroma RGB color
      let chromaR = 68;
      let chromaG = 214;
      let chromaB = 44;
      let chromaBrightness = 1.0;
      if (expMode === "ornata") {
        if (st.chromaMode === "spectrum") {
          [chromaR, chromaG, chromaB] = hsvToRgb((now * 0.045) % 360, 0.9, 1.0);
        } else if (st.chromaMode === "miami") {
          const m = 0.5 + 0.5 * Math.sin(now * 0.0022);
          chromaR = Math.round(255 * m);
          chromaG = Math.round(42 * m + 232 * (1 - m));
          chromaB = Math.round(138 * m + 255 * (1 - m));
        } else if (st.chromaMode === "reactive") {
          chromaR = 68;
          chromaG = 214;
          chromaB = 44;
          chromaBrightness = 0.25 + 0.85 * st.reactiveGlow;
        } else {
          chromaBrightness = 0.92 + 0.22 * st.reactiveGlow;
        }
      }

      // 1. Ground Bayer 4x4 lighting / shadow pass
      if (expMode === "ps1" && isNeon && st.powerLevel > 0.05) {
        const invSq = 1 / Math.max(0.25, squash);
        const pulse = (0.94 + 0.06 * Math.sin(now * 0.0028)) * st.powerLevel * bloomScale;
        const chTint =
          st.channel === 1 ? [110, 60, 145] : st.channel === 2 ? [38, 108, 162] : [26, 118, 142];
        for (let py = 1; py < ah - 1; py++) {
          const wy = (py - cy) * invSq;
          const bRow = (py & 3) * 4;
          for (let px = 1; px < aw - 1; px++) {
            const wx = px - cx;
            const vx = ct * wx + stSin * wy + rcx;
            const vy = -stSin * wx + ct * wy + rcy;
            if (vy < 72) continue;
            const dist = Math.hypot((vx - 106) / 42, (vy - 96) / 30);
            if (dist >= 1) continue;
            const strength = Math.pow(1 - dist, 1.35) * pulse;
            if (BAYER4[bRow + (px & 3)] < Math.floor(strength * 15)) {
              buf32[py * aw + px] = packRgba(
                chTint[0],
                chTint[1],
                chTint[2],
                Math.round(strength * 125),
              );
            }
          }
        }
      } else if (expMode === "ornata") {
        // Subtle 1-zone Chroma RGB glow underneath the Ornata chassis on the desk
        const invSq = 1 / Math.max(0.25, squash);
        const cMul = clamp(chromaBrightness, 0.2, 1.15) * bloomScale;
        for (let py = 1; py < ah - 1; py++) {
          const wy = (py - cy) * invSq;
          const bRow = (py & 3) * 4;
          for (let px = 1; px < aw - 1; px++) {
            const wx = px - cx;
            const vx = ct * wx + stSin * wy + rcx;
            const vy = -stSin * wx + ct * wy + rcy;
            const dist = Math.hypot((vx - 124) / 118, (vy - 52) / 42);
            if (dist >= 1) continue;
            const strength = Math.pow(1 - dist, 1.55) * cMul;
            if (BAYER4[bRow + (px & 3)] < Math.floor(strength * 14)) {
              buf32[py * aw + px] = packRgba(
                Math.round(chromaR * 0.55),
                Math.round(chromaG * 0.55),
                Math.round(chromaB * 0.55),
                Math.round(strength * 105),
              );
            }
          }
        }
      } else if (expMode === "cesar-setup") {
        // Subtle purple RGB floor spill from the PC front fans & rear desk LED strip
        const invSq = 1 / Math.max(0.25, squash);
        const rgbIntensity = (0.32 + 0.68 * cesarNightMix) * bloomScale;
        const cX0 = 104 - rcx;
        const cX1 = 148 - rcx;
        const cY0 = 22 - rcy;
        const cY1 = 96 - rcy;
        let minPxF = aw;
        let maxPxF = 0;
        let minPyF = ah;
        let maxPyF = 0;
        for (let ci = 0; ci < 4; ci++) {
          const ux = (ci & 1) === 0 ? cX0 : cX1;
          const uy = (ci & 2) === 0 ? cY0 : cY1;
          const pxC = cx + ct * ux - stSin * uy;
          const pyC = cy + (stSin * ux + ct * uy) * squash;
          if (pxC < minPxF) minPxF = pxC;
          if (pxC > maxPxF) maxPxF = pxC;
          if (pyC < minPyF) minPyF = pyC;
          if (pyC > maxPyF) maxPyF = pyC;
        }
        const minPx = Math.max(1, Math.floor(minPxF) - 1);
        const maxPx = Math.min(awM1 - 1, Math.ceil(maxPxF) + 1);
        const minPy = Math.max(1, Math.floor(minPyF) - 1);
        const maxPy = Math.min(ahM1 - 1, Math.ceil(maxPyF) + 1);
        const wx0 = minPx - cx;

        for (let py = minPy; py <= maxPy; py++) {
          const wy = (py - cy) * invSq;
          const bRow = (py & 3) * 4;
          const rowOff = py * aw;
          let vx = ct * wx0 + stSin * wy + rcx;
          let vy = -stSin * wx0 + ct * wy + rcy;
          for (let px = minPx; px <= maxPx; px++) {
            const dist = Math.hypot((vx - 128) / 24, (vy - 60) / 36);
            if (dist < 1) {
              const s = Math.pow(1 - dist, 1.45) * rgbIntensity;
              if (BAYER4[bRow + (px & 3)] < ((s * 14) | 0)) {
                buf32[rowOff + px] = packRgba(122, 46, 245, Math.round(s * 96));
              }
            }
            vx += ct;
            vy -= stSin;
          }
        }
      } else if (expMode === "black-star-line" && bslEmisStrength > 0.05) {
        // Subtle warm interior light spill onto corner sidewalk from ground-floor windows/doors
        const invSq = 1 / Math.max(0.25, squash);
        const spill =
          bslEmisStrength *
          bloomScale *
          (1 - 0.18 * fireMix + 0.24 * fireMix * fireFlicker);
        const spillR = Math.round(235 * (1 - fireMix) + 228 * fireMix);
        const spillG = Math.round(175 * (1 - fireMix) + 96 * fireMix);
        const spillB = Math.round(78 * (1 - fireMix) + 28 * fireMix);
        const spillAlphaMul = 0.65 * spill;
        const maxAlphaMul = 90 + 18 * fireMix;

        let minPxF = aw;
        let maxPxF = 0;
        let minPyF = ah;
        let maxPyF = 0;
        const cX0 = 28 - rcx;
        const cX1 = 104 - rcx;
        const cY0 = 30 - rcy;
        const cY1 = 160 - rcy;
        for (let ci = 0; ci < 4; ci++) {
          const ux = (ci & 1) === 0 ? cX0 : cX1;
          const uy = (ci & 2) === 0 ? cY0 : cY1;
          const pxC = cx + ct * ux - stSin * uy;
          const pyC = cy + (stSin * ux + ct * uy) * squash;
          if (pxC < minPxF) minPxF = pxC;
          if (pxC > maxPxF) maxPxF = pxC;
          if (pyC < minPyF) minPyF = pyC;
          if (pyC > maxPyF) maxPyF = pyC;
        }
        const minPx = Math.max(1, Math.floor(minPxF) - 1);
        const maxPx = Math.min(awM1 - 1, Math.ceil(maxPxF) + 1);
        const minPy = Math.max(1, Math.floor(minPyF) - 1);
        const maxPy = Math.min(ahM1 - 1, Math.ceil(maxPyF) + 1);
        const wx0 = minPx - cx;

        for (let py = minPy; py <= maxPy; py++) {
          const wy = (py - cy) * invSq;
          const bRow = (py & 3) * 4;
          const rowOff = py * aw;
          let vx = ct * wx0 + stSin * wy + rcx;
          let vy = -stSin * wx0 + ct * wy + rcy;
          for (let px = minPx; px <= maxPx; px++) {
            const onLeftSidewalk = vx >= 28 && vx <= 98 && vy >= 146 && vy <= 160;
            const onRightSidewalk = vx >= 90 && vx <= 104 && vy >= 30 && vy <= 156;
            if (onLeftSidewalk || onRightSidewalk) {
              const dEdge = onLeftSidewalk
                ? Math.max(0, 1 - (vy - 146) / 14)
                : Math.max(0, 1 - (vx - 90) / 14);
              const s = dEdge * spillAlphaMul;
              if (BAYER4[bRow + (px & 3)] < ((s * 14) | 0)) {
                buf32[rowOff + px] = packRgba(
                  spillR,
                  spillG,
                  spillB,
                  Math.round(s * maxAlphaMul),
                );
              }
            }
            vx += ct;
            vy -= stSin;
          }
        }
      } else if (isStudio) {
        const shCol1 = packRgba(0, 0, 0, 120);
        const shCol2 = packRgba(0, 0, 0, 68);
        for (let pi = 0; pi < rig.parts.length; pi++) {
          const p = rig.parts[pi];
          const surf = p.surf;
          const [ox, oy, oz] = p.offset;
          const [px0, py0, pz0] = p.pivot;
          const m = buildAxisMatrix(p.axis, p.angleDeg);
          const ex = (p.mid[0] - rcx) * expK * 0.55;
          const ey = (p.mid[1] - rcy) * expK * 0.55;
          const ez = p.mid[2] * expK * 0.65;

          for (let i = 0; i < surf.count; i += 2) {
            const lx0 = surf.x[i] + ox - px0;
            const ly0 = surf.y[i] + oy - py0;
            const lz0 = surf.z[i] + oz - pz0;
            const vx = m.m00 * lx0 + m.m01 * ly0 + m.m02 * lz0 + px0 + ex - rcx;
            const vy = m.m10 * lx0 + m.m11 * ly0 + m.m12 * lz0 + py0 + ey - rcy;
            const vz = Math.max(0, m.m20 * lx0 + m.m21 * ly0 + m.m22 * lz0 + pz0 + ez - rcz);
            if (!st.bloomDone && vz > bloomFrontier) continue;
            const wx = ct * vx - stSin * vy;
            const wy = stSin * vx + ct * vy;
            const sxp = Math.round(cx + wx - lx * vz * 0.55 + 2);
            const syp = Math.round(cy + (wy - ly * vz * 0.45 + 2) * squash);
            if (sxp < 0 || sxp >= aw || syp < 0 || syp >= ah) continue;
            const dense = vz < 10 ? 12 : 7;
            if (BAYER4[(syp & 3) * 4 + (sxp & 3)] < dense) {
              buf32[syp * aw + sxp] = vz < 10 ? shCol1 : shCol2;
            }
          }
        }
      }

      const remotePressZ =
        expMode === "ps1" && st.remoteFlash > 0
          ? -Math.sin((st.remoteFlash / 0.22) * Math.PI) * 0.7
          : 0;

      const partCount = rig.parts.length;
      const partIdentity = new Uint8Array(partCount);
      const partMats: Array<ReturnType<typeof buildAxisMatrix> | null> = new Array(partCount);
      const partIsPower = new Uint8Array(partCount);
      const partIsRemote = new Uint8Array(partCount);
      const partIsBslBuilding = new Uint8Array(partCount);
      for (let pi = 0; pi < partCount; pi++) {
        const p = rig.parts[pi];
        const isId = p.axis === null || Math.abs(p.angleDeg) < 0.01;
        partIdentity[pi] = isId ? 1 : 0;
        partMats[pi] = isId ? null : buildAxisMatrix(p.axis, p.angleDeg);
        if (expMode === "ps1") {
          if (p.name === "pvm_monitor" || p.name === "ps1_console") partIsPower[pi] = 1;
          else if (p.name === "tv_remote") partIsRemote[pi] = 1;
        } else if (expMode === "black-star-line" && p.name !== "street_base") {
          partIsBslBuilding[pi] = 1;
        }
      }

      // 2. Geometry-only depth-buffered articulated 3D G-buffer rasterizer
      const bloomDone = st.bloomDone;
      for (let pi = 0; pi < partCount; pi++) {
        const p = rig.parts[pi];
        const surf = p.surf;
        const [ox, oy, oz] = p.offset;
        const ex = (p.mid[0] - rcx) * expK * 0.55;
        const ey =
          (p.mid[1] - rcy) * expK * 0.55 +
          (expMode === "ornata" && p.name === "kb_wrist_rest" ? st.wristOffset : 0);
        const ez =
          p.mid[2] * expK * (expMode === "ornata" ? 0.9 : 0.65) +
          (partIsRemote[pi] ? remotePressZ : 0) +
          (expMode === "ornata" ? st.keyDepth.get(p.name) ?? 0 : 0);

        const partId = pi + 1;
        const metaCenter = pi | 64;
        const metaFill = pi;
        const bslFlags = surf.bslFlags;
        const checkRoofBreach =
          expMode === "black-star-line" && p.name === "bsl_roof" && fireMix > 0.45 && !!bslFlags;
        const count = surf.count;
        const sxs = surf.x;
        const sys = surf.y;
        const szs = surf.z;

        if (partIdentity[pi] && bloomDone) {
          const dxP = ox + ex - rcx;
          const dyP = oy + ey - rcy;
          const dzP = oz + ez - rcz;
          const aX = ct;
          const bX = -stSin;
          const cX = cx + ct * dxP - stSin * dyP + 0.5;
          const aY = stSin * squash;
          const bY = ct * squash;
          const cY = -lift;
          const dY = cy + (stSin * dxP + ct * dyP) * squash - dzP * lift + 0.5;
          const aD = stSin * cosE;
          const bD = ct * cosE;
          const cD = sinE;
          const dD = (stSin * dxP + ct * dyP) * cosE + dzP * sinE;

          for (let i = 0; i < count; i++) {
            if (checkRoofBreach && (bslFlags![i] & 1) !== 0) continue;
            const x = sxs[i];
            const y = sys[i];
            const z = szs[i];
            const sxp = (aX * x + bX * y + cX) | 0;
            if (sxp < 1 || sxp >= awM1) continue;
            const syp = (aY * x + bY * y + cY * z + dY) | 0;
            if (syp < 1 || syp >= ahM1) continue;
            const depth = aD * x + bD * y + cD * z + dD;
            const idx = syp * aw + sxp;
            if (depth > zBuf[idx]) {
              zBuf[idx] = depth;
              idBuf[idx] = partId;
              voxIdxBuf[idx] = i;
              voxMetaBuf[idx] = metaCenter;
            }
            const dF = depth - 1.15;
            if (dF > zBuf[idx - 1]) {
              zBuf[idx - 1] = dF;
              idBuf[idx - 1] = partId;
              voxIdxBuf[idx - 1] = i;
              voxMetaBuf[idx - 1] = metaFill;
            }
            if (dF > zBuf[idx + 1]) {
              zBuf[idx + 1] = dF;
              idBuf[idx + 1] = partId;
              voxIdxBuf[idx + 1] = i;
              voxMetaBuf[idx + 1] = metaFill;
            }
            if (dF > zBuf[idx - aw]) {
              zBuf[idx - aw] = dF;
              idBuf[idx - aw] = partId;
              voxIdxBuf[idx - aw] = i;
              voxMetaBuf[idx - aw] = metaFill;
            }
            if (dF > zBuf[idx + aw]) {
              zBuf[idx + aw] = dF;
              idBuf[idx + aw] = partId;
              voxIdxBuf[idx + aw] = i;
              voxMetaBuf[idx + aw] = metaFill;
            }
          }
        } else {
          const [px0, py0, pz0] = p.pivot;
          const m = partMats[pi];
          const m00 = m ? m.m00 : 1;
          const m01 = m ? m.m01 : 0;
          const m02 = m ? m.m02 : 0;
          const m10 = m ? m.m10 : 0;
          const m11 = m ? m.m11 : 1;
          const m12 = m ? m.m12 : 0;
          const m20 = m ? m.m20 : 0;
          const m21 = m ? m.m21 : 0;
          const m22 = m ? m.m22 : 1;

          for (let i = 0; i < count; i++) {
            if (checkRoofBreach && (bslFlags![i] & 1) !== 0) continue;
            const lx0 = sxs[i] + ox - px0;
            const ly0 = sys[i] + oy - py0;
            const lz0 = szs[i] + oz - pz0;
            const vx = m00 * lx0 + m01 * ly0 + m02 * lz0 + px0 + ex - rcx;
            const vy = m10 * lx0 + m11 * ly0 + m12 * lz0 + py0 + ey - rcy;
            let vz = m20 * lx0 + m21 * ly0 + m22 * lz0 + pz0 + ez - rcz;

            let scanBit = 0;
            if (!bloomDone) {
              if (vz > bloomFrontier) continue;
              const bt = clamp((bloomFrontier - vz) / blendWidth, 0, 1);
              vz *= bt * bt * (3 - 2 * bt);
              if (bloomFrontier - vz < 2.2) scanBit = 128;
            }

            const wx = ct * vx - stSin * vy;
            const wy = stSin * vx + ct * vy;
            const sxp = (cx + wx + 0.5) | 0;
            if (sxp < 1 || sxp >= awM1) continue;
            const syp = (cy + wy * squash - vz * lift + 0.5) | 0;
            if (syp < 1 || syp >= ahM1) continue;
            const depth = wy * cosE + vz * sinE;
            const idx = syp * aw + sxp;
            if (depth > zBuf[idx]) {
              zBuf[idx] = depth;
              idBuf[idx] = partId;
              voxIdxBuf[idx] = i;
              voxMetaBuf[idx] = metaCenter | scanBit;
            }
            const dF = depth - 1.15;
            const fillMeta = metaFill | scanBit;
            if (dF > zBuf[idx - 1]) {
              zBuf[idx - 1] = dF;
              idBuf[idx - 1] = partId;
              voxIdxBuf[idx - 1] = i;
              voxMetaBuf[idx - 1] = fillMeta;
            }
            if (dF > zBuf[idx + 1]) {
              zBuf[idx + 1] = dF;
              idBuf[idx + 1] = partId;
              voxIdxBuf[idx + 1] = i;
              voxMetaBuf[idx + 1] = fillMeta;
            }
            if (dF > zBuf[idx - aw]) {
              zBuf[idx - aw] = dF;
              idBuf[idx - aw] = partId;
              voxIdxBuf[idx - aw] = i;
              voxMetaBuf[idx - aw] = fillMeta;
            }
            if (dF > zBuf[idx + aw]) {
              zBuf[idx + aw] = dF;
              idBuf[idx + aw] = partId;
              voxIdxBuf[idx + aw] = i;
              voxMetaBuf[idx + aw] = fillMeta;
            }
          }
        }
      }

      // 2.5. Deferred per-pixel lighting, charring, and emissive shading (only visible pixels)
      const winTimeIdx = ((fireTime * 8.4 * RAD_TO_LUT) | 0) & 255;
      const emberTimeIdx = ((fireTime * 5.2 * RAD_TO_LUT) | 0) & 255;
      const oneMinusFire = 1 - fireMix;

      for (let idx = 0; idx < totalPx; idx++) {
        if (idBuf[idx] === 0) continue;
        const meta = voxMetaBuf[idx];
        const pi = meta & 63;
        const isCenter = (meta & 64) !== 0;
        const scanEdgeBoost = (meta & 128) !== 0 ? 32 : 0;
        const p = rig.parts[pi];
        const surf = p.surf;
        const i = voxIdxBuf[idx];

        let cr8 = surf.r[i];
        let cg8 = surf.g[i];
        let cb8 = surf.b[i];
        let isEmi = surf.emi[i] === 1;

        if (useLighting) {
          if (isEmi && expMode === "ornata") {
            const boost = 1.05 * chromaBrightness;
            cr8 = clamp(Math.round(chromaR * boost), 0, 255);
            cg8 = clamp(Math.round(chromaG * boost), 0, 255);
            cb8 = clamp(Math.round(chromaB * boost), 0, 255);
          } else if (isEmi && expMode === "black-star-line") {
            let normR: number;
            let normG: number;
            let normB: number;
            let normEmi: boolean;
            if (bslEmisStrength <= 0.05) {
              normEmi = false;
              normR = 34;
              normG = 44;
              normB = 54;
            } else {
              normEmi = true;
              const boost = 0.88 + bslEmisStrength * 0.38;
              normR = clamp(Math.round(cr8 * boost + bslEmisStrength * 20), 0, 255);
              normG = clamp(Math.round(cg8 * boost + bslEmisStrength * 14), 0, 255);
              normB = clamp(Math.round(cb8 * boost), 0, 255);
            }
            if (fireMix > 0.01) {
              const wPhase = surf.bslWinPhase ? surf.bslWinPhase[i] : 0;
              const wf = 0.72 + 0.28 * SIN_LUT[(winTimeIdx + wPhase) & 255];
              const hotWin = surf.bslFlags ? (surf.bslFlags[i] & 4) !== 0 : false;
              const fireR = hotWin ? 255 : 196;
              const fireG = hotWin ? Math.round(115 + 95 * wf) : 94;
              const fireB = hotWin ? Math.round(28 + 44 * wf) : 34;
              cr8 = clamp(Math.round(normR * oneMinusFire + fireR * fireMix), 0, 255);
              cg8 = clamp(Math.round(normG * oneMinusFire + fireG * fireMix), 0, 255);
              cb8 = clamp(Math.round(normB * oneMinusFire + fireB * fireMix), 0, 255);
              isEmi = normEmi || fireMix > 0.08;
            } else {
              cr8 = normR;
              cg8 = normG;
              cb8 = normB;
              isEmi = normEmi;
            }
          } else if (isEmi && expMode === "cesar-setup") {
            const pulse = 0.94 + 0.06 * SIN_LUT[((fireTime * 2.6 * RAD_TO_LUT) | 0) & 255];
            const boost = (1.12 + 0.18 * cesarNightMix) * pulse;
            cr8 = Math.min(255, Math.round(cr8 * boost + 12));
            cg8 = Math.min(255, Math.round(cg8 * boost + 10));
            cb8 = Math.min(255, Math.round(cb8 * boost + 14));
          } else if (isEmi && partIsPower[pi] && st.powerLevel < 0.22) {
            isEmi = false;
            cr8 = 22;
            cg8 = 46;
            cb8 = 32;
          } else if (isEmi) {
            const flashBoost = partIsRemote[pi] && st.remoteFlash > 0 ? 0.5 : 0;
            const pwr = partIsPower[pi] ? clamp((st.powerLevel - 0.15) / 0.85, 0.2, 1) : 1;
            const boost = (isNeon ? 1.25 : 1.12) * pwr + flashBoost;
            cr8 = Math.min(255, Math.round(cr8 * boost + 18 * pwr + flashBoost * 90));
            cg8 = Math.min(255, Math.round(cg8 * boost + 14 * pwr + flashBoost * 110));
            cb8 = Math.min(255, Math.round(cb8 * boost + 10 * pwr + flashBoost * 90));
          } else {
            const isBslBuilding = partIsBslBuilding[pi] === 1;
            const bslRawHeat =
              expMode === "black-star-line" && fireMix > 0.01 && surf.bslHeatRaw
                ? surf.bslHeatRaw[i] * fireMix
                : 0;
            const heat = bslRawHeat > 1 ? 1 : bslRawHeat;

            if (
              isBslBuilding &&
              fireMix > 0.01 &&
              heat > 0.60 &&
              surf.bslFlags &&
              (surf.bslFlags[i] & 2) !== 0
            ) {
              isEmi = true;
              const ePhase = surf.bslEmberPhase ? surf.bslEmberPhase[i] : 0;
              const ep = 0.65 + 0.35 * SIN_LUT[(emberTimeIdx + ePhase) & 255];
              cr8 = clamp(Math.round(230 * ep), 0, 255);
              cg8 = clamp(Math.round(86 * ep), 0, 255);
              cb8 = clamp(Math.round(22 * ep), 0, 255);
            } else {
              let charAmt = 0;
              if (isBslBuilding && fireMix > 0.01) {
                charAmt = clamp((heat - 0.22) * 1.35, 0, 0.86);
                if (charAmt > 0) {
                  const invChar = 1 - charAmt;
                  cr8 = Math.round(cr8 * invChar + 28 * charAmt);
                  cg8 = Math.round(cg8 * invChar + 22 * charAmt);
                  cb8 = Math.round(cb8 * invChar + 20 * charAmt);
                }
              }

              let lnx = surf.nx[i];
              let lny = surf.ny[i];
              let lnz = surf.nz[i];
              if (!partIdentity[pi]) {
                const m = partMats[pi]!;
                const rxn = m.m00 * lnx + m.m01 * lny + m.m02 * lnz;
                const ryn = m.m10 * lnx + m.m11 * lny + m.m12 * lnz;
                const rzn = m.m20 * lnx + m.m21 * lny + m.m22 * lnz;
                lnx = rxn;
                lny = ryn;
                lnz = rzn;
              }
              const wnx = ct * lnx - stSin * lny;
              const wny = stSin * lnx + ct * lny;
              const ndl = clamp(wnx * lx + wny * ly + lnz * lz, -1, 1);
              const cel =
                (ndl > 0.55 ? 1.12 : ndl > 0.12 ? 0.98 : ndl > -0.35 ? 0.84 : 0.68) * ambMul;
              const ndh = clamp(wnx * hx + wny * hy + lnz * hz, 0, 1);
              const mat = surf.mat[i];
              let spec = 0;
              if (mat === 1 && ndh > 0.84) spec = 16;
              else if (mat === 2 && ndh > 0.82) spec = ndh > 0.91 ? 52 : 24;
              else if (mat === 3 && ndh > 0.90) spec = 48;

              let rOut = cr8 * cel * tintR + spec + scanEdgeBoost * 0.4;
              let gOut = cg8 * cel * tintG + spec * 0.97 + scanEdgeBoost;
              let bOut = cb8 * cel * tintB + spec * 0.94 + scanEdgeBoost;

              if (expMode === "black-star-line" && fireMix > 0.01) {
                const baseSeat = surf.bslSeat ? surf.bslSeat[i] : 0;
                const bounce = isBslBuilding
                  ? clamp(baseSeat * 1.15 - charAmt * 0.45, 0, 1) * fireMix * fireFlicker
                  : baseSeat * 0.45 * fireMix * fireFlicker;
                rOut += 62 * bounce;
                gOut += 22 * bounce;
                bOut -= 12 * bounce;
              }

              cr8 = clamp(Math.round(rOut), 0, 255);
              cg8 = clamp(Math.round(gOut), 0, 255);
              cb8 = clamp(Math.round(bOut), 0, 255);
            }
          }
        }

        buf32[idx] = packRgba(cr8, cg8, cb8);
        if (isCenter && isEmi) emiBuf[idx] = 1;
      }

      // 3. Inverse-mapped decals (CRT live display & Ornata per-keycap backlit legends)
      if (st.bloomDone || bloomFrontier > 12) {
        const ornataCol = packRgba(
          clamp(Math.round(chromaR * 1.05 * chromaBrightness), 0, 255),
          clamp(Math.round(chromaG * 1.05 * chromaBrightness), 0, 255),
          clamp(Math.round(chromaB * 1.05 * chromaBrightness), 0, 255),
        );

        for (let di = 0; di < rig.decals.length; di++) {
          const d = rig.decals[di];
          if (expMode === "ps1" && d.name === "crt_screen") {
            updateLiveCrtDecal(d, now, st.channel, st.powerLevel, st.staticTimer, decalScratch);
          } else {
            d.liveBuf.set(d.baseBuf);
            d.litMask.fill(d.emissive ? 1 : 0);
          }

          const parent = d.part ? rig.parts.find((p) => p.name === d.part) ?? null : null;
          const m = parent
            ? buildAxisMatrix(parent.axis, parent.angleDeg)
            : buildAxisMatrix(null, 0);
          const [px0, py0, pz0] = parent ? parent.pivot : [0, 0, 0];
          const ex = parent ? (parent.mid[0] - rcx) * expK * 0.55 : 0;
          const ey =
            (parent ? (parent.mid[1] - rcy) * expK * 0.55 : 0) +
            (expMode === "ornata" && parent?.name === "kb_wrist_rest" ? st.wristOffset : 0);
          const ez =
            (parent ? parent.mid[2] * expK * (expMode === "ornata" ? 0.9 : 0.65) : 0) +
            (expMode === "ornata" && parent ? st.keyDepth.get(parent.name) ?? 0 : 0);

          const xformVec = (v: [number, number, number]): [number, number, number] => [
            m.m00 * v[0] + m.m01 * v[1] + m.m02 * v[2],
            m.m10 * v[0] + m.m11 * v[1] + m.m12 * v[2],
            m.m20 * v[0] + m.m21 * v[1] + m.m22 * v[2],
          ];
          const xformPt = (pt: [number, number, number]): [number, number, number] => {
            const lx0 = pt[0] - px0;
            const ly0 = pt[1] - py0;
            const lz0 = pt[2] - pz0;
            return [
              m.m00 * lx0 + m.m01 * ly0 + m.m02 * lz0 + px0 + ex - rcx,
              m.m10 * lx0 + m.m11 * ly0 + m.m12 * lz0 + py0 + ey - rcy,
              m.m20 * lx0 + m.m21 * ly0 + m.m22 * lz0 + pz0 + ez - rcz,
            ];
          };
          const projectVec = (v: [number, number, number]): [number, number, number] => {
            const wx = ct * v[0] - stSin * v[1];
            const wy = stSin * v[0] + ct * v[1];
            return [wx, wy * squash - v[2] * lift, wy * cosE + v[2] * sinE];
          };

          const [ux, uy, uz] = projectVec(xformVec(d.uAxis));
          const [vx, vy, vz] = projectVec(xformVec(d.vAxis));
          const det = ux * vy - uy * vx;
          if (det <= 1e-4) continue;
          const invDet = 1 / det;

          const [pSx, pSy, sz0] = projectVec(xformPt(d.origin));
          const sx0 = cx + pSx;
          const sy0 = cy + pSy;
          const c1x = sx0 + ux * d.w;
          const c1y = sy0 + uy * d.w;
          const c2x = sx0 + vx * d.h;
          const c2y = sy0 + vy * d.h;
          const c3x = c1x + vx * d.h;
          const c3y = c1y + vy * d.h;

          const minX = Math.max(1, Math.floor(Math.min(sx0, c1x, c2x, c3x)));
          const maxX = Math.min(aw - 2, Math.ceil(Math.max(sx0, c1x, c2x, c3x)));
          const minY = Math.max(1, Math.floor(Math.min(sy0, c1y, c2y, c3y)));
          const maxY = Math.min(ah - 2, Math.ceil(Math.max(sy0, c1y, c2y, c3y)));
          const decalId = rig.parts.length + di + 1;

          for (let sy = minY; sy <= maxY; sy++) {
            const dy = sy - sy0;
            const rowOff = sy * aw;
            for (let sx = minX; sx <= maxX; sx++) {
              const dx = sx - sx0;
              const u = (dx * vy - dy * vx) * invDet;
              const v = (ux * dy - uy * dx) * invDet;
              if (u < 0 || u >= d.w || v < 0 || v >= d.h) continue;
              const texIdx = (v | 0) * d.w + (u | 0);
              let col = d.liveBuf[texIdx];
              if (col === 0) continue;
              if (expMode === "ornata" && d.emissive) {
                col = ornataCol;
              } else if (!d.emissive && useLighting) {
                col = packRgba(
                  clamp(Math.round((col & 255) * ambMul * tintR), 0, 255),
                  clamp(Math.round(((col >> 8) & 255) * ambMul * tintG), 0, 255),
                  clamp(Math.round(((col >> 16) & 255) * ambMul * tintB), 0, 255),
                );
              }
              const depth = sz0 + u * uz + v * vz + 0.9;
              const idx = rowOff + sx;
              if (depth > zBuf[idx]) {
                zBuf[idx] = depth;
                buf32[idx] = col;
                idBuf[idx] = decalId;
                emiBuf[idx] = d.emissive && d.litMask[texIdx] ? 1 : 0;
              }
            }
          }
        }
      }

      // 4. Single 1px outer outline + seam crease lines
      for (let y = 1; y < ah - 1; y++) {
        const row = y * aw;
        for (let x = 1; x < aw - 1; x++) {
          const i = row + x;
          const id = idBuf[i];
          if (id === 0) {
            if (idBuf[i - 1] || idBuf[i + 1] || idBuf[i - aw] || idBuf[i + aw]) {
              buf32[i] = outCol;
            }
          } else {
            const nr = idBuf[i + 1];
            const nb = idBuf[i + aw];
            if (
              (nr && nr !== id && zBuf[i] - zBuf[i + 1] > 3.5) ||
              (nb && nb !== id && zBuf[i] - zBuf[i + aw] > 3.5)
            ) {
              buf32[i] = creaseCol;
            }
          }
        }
      }

      // 4.5. Depth-buffered subtle 3D flames for Black Star Line 2016 fire variation
      const roofPart =
        expMode === "black-star-line"
          ? rig.parts.find((p) => p.name === "bsl_roof") ?? null
          : null;
      const upperPart =
        expMode === "black-star-line"
          ? rig.parts.find((p) => p.name === "bsl_upper_hall") ?? null
          : null;

      if (expMode === "black-star-line" && fireMix > 0.08 && (st.bloomDone || bloomFrontier > 24)) {
        const coreCol = packRgba(255, 232, 138);
        const midCol = packRgba(246, 124, 30);
        const tipCol = packRgba(184, 46, 22);

        for (let ai = 0; ai < BSL_FLAME_ANCHORS.length; ai++) {
          const anchor = BSL_FLAME_ANCHORS[ai];
          const parentPart = anchor.part === "bsl_roof" ? roofPart : upperPart;
          const ex = parentPart ? (parentPart.mid[0] - rcx) * expK * 0.55 : 0;
          const ey = parentPart ? (parentPart.mid[1] - rcy) * expK * 0.55 : 0;
          const ez = parentPart ? parentPart.mid[2] * expK * 0.65 : 0;

          for (let s = 0; s <= 5; s++) {
            const frac = s / 5;
            const rise =
              frac *
              anchor.h *
              fireMix *
              (0.85 + 0.22 * Math.sin(fireTime * 7.8 + anchor.phase + s * 0.9));
            const swayX =
              Math.sin(fireTime * 6.5 + anchor.phase + frac * 4.2) * (0.9 + frac * 1.8);
            const swayY =
              Math.cos(fireTime * 5.4 + anchor.phase * 1.3 + frac * 3.6) * (0.9 + frac * 1.6);

            const vx = anchor.x + swayX + ex - rcx;
            const vy = anchor.y + swayY + ey - rcy;
            const vz = anchor.z + rise + ez - rcz;
            const wx = ct * vx - stSin * vy;
            const wy = stSin * vx + ct * vy;
            const sxp = Math.round(cx + wx);
            const syp = Math.round(cy + wy * squash - vz * lift);
            const depth = wy * cosE + vz * sinE;
            const rad = frac < 0.45 ? 1 : 0;
            const col = frac < 0.25 ? coreCol : frac < 0.65 ? midCol : tipCol;
            const isEmiFlame = frac < 0.72 ? 1 : 0;

            for (let dy = -rad; dy <= rad; dy++) {
              const py = syp + dy;
              if (py < 1 || py >= ah - 1) continue;
              const bRow = (py & 3) * 4;
              const rowOff = py * aw;
              for (let dx = -rad; dx <= rad; dx++) {
                const px = sxp + dx;
                if (px < 1 || px >= aw - 1) continue;
                if (rad === 1 && Math.abs(dx) + Math.abs(dy) === 2 && BAYER4[bRow + (px & 3)] < 10) {
                  continue;
                }
                if (frac >= 0.7 && BAYER4[bRow + (px & 3)] < 5) continue;
                const idx = rowOff + px;
                if (depth > zBuf[idx] - 1.5) {
                  zBuf[idx] = depth;
                  buf32[idx] = col;
                  idBuf[idx] = 65000;
                  emiBuf[idx] = isEmiFlame;
                }
              }
            }
          }
        }
      }

      // 5. Ordered Bayer 4x4 emissive bloom halo
      if (isNeon) {
        for (let y = 3; y < ah - 3; y++) {
          const row = y * aw;
          for (let x = 3; x < aw - 3; x++) {
            if (!emiBuf[row + x]) continue;
            const ec = buf32[row + x];
            const er = ec & 255;
            const eg = (ec >> 8) & 255;
            const eb = (ec >> 16) & 255;
            for (let dy = -3; dy <= 3; dy++) {
              const yy = y + dy;
              const bRow = (yy & 3) * 4;
              const rOff = yy * aw;
              for (let dx = -3; dx <= 3; dx++) {
                const d2 = dx * dx + dy * dy;
                if (d2 === 0 || d2 > 10) continue;
                const xx = x + dx;
                const idx = rOff + xx;
                if (idBuf[idx] !== 0) continue;
                if (BAYER4[bRow + (xx & 3)] < (d2 <= 3 ? 11 : 5)) {
                  const p = idx * 4;
                  const k = d2 <= 3 ? 0.30 : 0.14;
                  const addA = (k * 220) | 0;
                  const prevA = buf8[p + 3];
                  buf8[p] = prevA > 0 ? Math.min(255, (buf8[p] + er * k) | 0) : er;
                  buf8[p + 1] = prevA > 0 ? Math.min(255, (buf8[p + 1] + eg * k) | 0) : eg;
                  buf8[p + 2] = prevA > 0 ? Math.min(255, (buf8[p + 2] + eb * k) | 0) : eb;
                  buf8[p + 3] = Math.min(255, prevA + addA);
                }
              }
            }
          }
        }
      }

      // 6. Drifting Bayer smoke wisps & floating ember sparks (Black Star Line 2016 fire)
      if (expMode === "black-star-line" && fireMix > 0.12 && (st.bloomDone || bloomFrontier > 28)) {
        const roofEx = roofPart ? (roofPart.mid[0] - rcx) * expK * 0.55 : 0;
        const roofEy = roofPart ? (roofPart.mid[1] - rcy) * expK * 0.55 : 0;
        const roofEz = roofPart ? roofPart.mid[2] * expK * 0.65 : 0;

        // 20 rising Bayer smoke puffs
        for (let si = 0; si < 20; si++) {
          const src = BSL_SMOKE_SOURCES[si % 3];
          const u = (fireTime * 0.22 + si * 0.37) % 1;
          const threshold = Math.round(Math.sin(u * Math.PI) * 7 * fireMix);
          if (threshold <= 0) continue;

          const curlX = Math.sin(fireTime * 1.4 + si * 1.7 + u * 4.0) * (1.8 + u * 3.5);
          const curlY = Math.cos(fireTime * 1.1 + si * 2.1 + u * 3.5) * (1.5 + u * 3.0);
          const vx = src[0] - u * 9 + curlX + roofEx - rcx;
          const vy = src[1] - u * 6 + curlY + roofEy - rcy;
          const vz = src[2] + u * 26 + roofEz - rcz;
          const wx = ct * vx - stSin * vy;
          const wy = stSin * vx + ct * vy;
          const sxp = Math.round(cx + wx);
          const syp = Math.round(cy + wy * squash - vz * lift);
          const depth = wy * cosE + vz * sinE;
          const rad = u > 0.28 && u < 0.76 ? 2 : 1;
          const smR = u < 0.3 ? 64 : 46;
          const smG = u < 0.3 ? 58 : 44;
          const smB = u < 0.3 ? 56 : 48;
          const smA = Math.round(Math.sin(u * Math.PI) * 115 * fireMix);
          const invA = 1 - smA / 255;
          const blendK = smA / 255;

          for (let dy = -rad; dy <= rad; dy++) {
            const py = syp + dy;
            if (py < 1 || py >= ah - 1) continue;
            const bRow = (py & 3) * 4;
            const rowOff = py * aw;
            for (let dx = -rad; dx <= rad; dx++) {
              const px = sxp + dx;
              if (px < 1 || px >= aw - 1) continue;
              if (dx * dx + dy * dy > rad * rad + 1) continue;
              if (BAYER4[bRow + (px & 3)] >= threshold) continue;
              const idx = rowOff + px;
              if (depth <= zBuf[idx] - 2.0) continue;
              const p = idx * 4;
              const prevA = buf8[p + 3];
              buf8[p] = prevA > 0 ? Math.round(buf8[p] * invA + smR * blendK) : smR;
              buf8[p + 1] = prevA > 0 ? Math.round(buf8[p + 1] * invA + smG * blendK) : smG;
              buf8[p + 2] = prevA > 0 ? Math.round(buf8[p + 2] * invA + smB * blendK) : smB;
              buf8[p + 3] = Math.min(255, Math.round(prevA + smA * (1 - prevA / 255)));
            }
          }
        }

        // 26 floating 1px ember sparks
        for (let ei = 0; ei < 26; ei++) {
          const u = (fireTime * (0.28 + (ei % 5) * 0.05) + ei * 0.29) % 1;
          if (u < 0.04 || u > 0.88) continue;
          const src = BSL_FLAME_ANCHORS[ei % BSL_FLAME_ANCHORS.length];
          const parentPart = src.part === "bsl_roof" ? roofPart : upperPart;
          const ex = parentPart ? (parentPart.mid[0] - rcx) * expK * 0.55 : 0;
          const ey = parentPart ? (parentPart.mid[1] - rcy) * expK * 0.55 : 0;
          const ez = parentPart ? parentPart.mid[2] * expK * 0.65 : 0;

          const swayX = Math.sin(fireTime * 3.1 + ei * 1.9 + u * 6.0) * (2.0 + u * 5.0) - u * 4.5;
          const swayY = Math.cos(fireTime * 2.7 + ei * 1.3 + u * 5.5) * (2.0 + u * 4.5) - u * 3.0;
          const vx = src.x + swayX + ex - rcx;
          const vy = src.y + swayY + ey - rcy;
          const vz = src.z + u * 26 + ez - rcz;
          const wx = ct * vx - stSin * vy;
          const wy = stSin * vx + ct * vy;
          const sxp = Math.round(cx + wx);
          const syp = Math.round(cy + wy * squash - vz * lift);
          if (sxp < 1 || sxp >= aw - 1 || syp < 1 || syp >= ah - 1) continue;
          const depth = wy * cosE + vz * sinE;
          const idx = syp * aw + sxp;
          if (depth > zBuf[idx] - 1.5) {
            const col =
              u < 0.28
                ? packRgba(255, 214, 108, Math.round(235 * fireMix))
                : u < 0.62
                  ? packRgba(238, 102, 28, Math.round(215 * fireMix))
                  : packRgba(156, 44, 18, Math.round(165 * fireMix));
            zBuf[idx] = depth;
            buf32[idx] = col;
          }
        }
      }

      offCtx.putImageData(imgData, 0, 0);

      ctx.clearRect(0, 0, size.width, size.height);
      ctx.imageSmoothingEnabled = false;
      const destW = aw * scale;
      const destH = ah * scale;
      const dx = Math.round((size.width - destW) * 0.5);
      const dy = Math.round((size.height - destH) * 0.5);
      ctx.drawImage(offCanvas, 0, 0, aw, ah, dx, dy, destW, destH);

      painted = true;
      forcePaint = false;
      rafId = 0;
      if (canAnimate() && !isStatic()) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    schedule(true);

    const io = new IntersectionObserver(
      ([entry]) => {
        onScreen = entry.isIntersecting;
        if (onScreen) schedule();
      },
      { threshold: 0 },
    );
    io.observe(containerRef.current ?? canvas);

    const onVisibility = () => {
      if (!document.hidden) schedule();
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      cancelAnimationFrame(rafId);
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      wakeState.wake = () => {};
    };
  }, [status, size]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const st = stateRef.current;
    st.wake();
    st.dragging = true;
    st.lastX = e.clientX;
    st.lastY = e.clientY;
    st.velYaw = 0;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const st = stateRef.current;
    if (!st.dragging) return;
    st.wake();
    const dx = e.clientX - st.lastX;
    const dy = e.clientY - st.lastY;
    st.lastX = e.clientX;
    st.lastY = e.clientY;

    const deltaYaw = dx * 0.65;
    st.yaw += deltaYaw;
    st.velYaw = deltaYaw * 36;
    st.pitch = clamp(st.pitch + dy * 0.35, 8, 65);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    stateRef.current.dragging = false;
    stateRef.current.wake();
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  return (
    <div
      ref={containerRef}
      className={`relative w-full h-[340px] sm:h-[430px] select-none touch-none ${className}`}
    >
      {status === "loading" && (
        <div className="absolute inset-0 flex items-center justify-center font-mono text-xs text-[#f5f5f580]">
          cargando...
        </div>
      )}
      {status === "error" && (
        <div className="absolute inset-0 flex items-center justify-center font-mono text-xs text-red-400">
          error cargando rig 3D
        </div>
      )}
      <canvas
        role="img"
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        style={{ imageRendering: "pixelated" }}
        className="block w-full h-full cursor-grab active:cursor-grabbing"
        aria-label="Interactive 3D pixel art sprite stack"
      />
    </div>
  );
}
