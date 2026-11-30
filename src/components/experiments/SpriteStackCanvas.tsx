import * as React from "react";
import { useEffect, useRef, useState } from "react";

export type LightingMode = "neon" | "studio" | "flat";

export interface SpriteStackMeta {
  partsCount: number;
  totalVoxels: number;
  bounds: { w: number; l: number; h: number };
}

export interface SpriteStackCanvasProps {
  basePath?: string;
  autoRotate?: boolean;
  lightingMode?: LightingMode;
  explode?: number;
  lidOpen?: boolean;
  powerOn?: boolean;
  channel?: number;
  className?: string;
  onMetaLoaded?: (meta: SpriteStackMeta) => void;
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

const FONT_3X5: Record<string, string[]> = {
  P: ["111", "101", "111", "100", "100"],
  S: ["111", "100", "111", "001", "111"],
  T: ["111", "010", "010", "010", "010"],
  O: ["111", "101", "101", "101", "111"],
  N: ["101", "111", "111", "101", "101"],
  Y: ["101", "101", "010", "010", "010"],
  L: ["100", "100", "100", "100", "111"],
  I: ["111", "010", "010", "010", "111"],
  V: ["101", "101", "101", "101", "010"],
  E: ["111", "100", "110", "100", "111"],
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
          z === 0 || z === h - 1 ||
          !occ[vi - 1] || !occ[vi + 1] ||
          !occ[vi - w] || !occ[vi + w] ||
          !occ[vi - strideZ] || !occ[vi + strideZ]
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

  // Render target channel into scratchBuf first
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
    // Channel 1: Live animated Hotline Miami top-down room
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
    // VIP bar & room accents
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
    // Jacket patrolling character (yellow varsity jacket + cyan sleeves + white/red mask)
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

    // Enemy / neon action flash
    const flash = Math.sin(tSec * 7.5) > 0.72;
    if (flash) {
      const fx = jx + (Math.sin(tSec * 1.7) >= 0 ? 4 : -4);
      scratchBuf[jy * w + fx] = packRgba(175, 255, 255);
      scratchBuf[jy * w + fx + (fx > jx ? 1 : -1)] = packRgba(255, 72, 165);
    }

    // HUD top-left live score/timer
    for (let y = 1; y < 8; y++) {
      for (let x = 1; x < 21; x++) scratchBuf[y * w + x] = packRgba(14, 38, 44);
    }
    const pts = Math.floor((tSec * 25) % 99);
    const secStr = pts < 10 ? `0${pts}` : `${pts}`;
    drawTextToBuf(scratchBuf, w, h, `14:${secStr}`, 2, 2, packRgba(224, 245, 76));

    // Outer cyan frame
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
    // Channel 2: Classic PlayStation 1 boot screen
    const pulse = 0.8 + 0.2 * Math.sin(nowMs * 0.004);
    for (let y = 1; y < h - 1; y++) {
      const grad = Math.floor((y / h) * 26);
      const bg = packRgba(14 + (grad >> 1), 16 + (grad >> 1), 32 + grad);
      for (let x = 1; x < w - 1; x++) scratchBuf[y * w + x] = bg;
    }
    // Pulsing 4-color PS1 logo in center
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
    // Channel 0: Original STAGE CLEAR / 14200 PTS + live subtle CRT animations
    scratchBuf.set(baseBuf);

    // Blinking colon in 14:06 every 500ms
    if (Math.floor(nowMs / 500) % 2 === 1) {
      const hudBg = packRgba(16, 48, 54);
      scratchBuf[3 * w + 10] = hudBg;
      scratchBuf[5 * w + 10] = hudBg;
    }

    // Subtle cyan <-> magenta border pulse on modal box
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

    // Slow CRT scan bar sweeping down
    const scanY = 1 + (Math.floor(nowMs * 0.016) % (h - 2));
    for (let x = 1; x < w - 1; x++) {
      const c = scratchBuf[scanY * w + x];
      const r = Math.min(255, (c & 255) + 18);
      const g = Math.min(255, ((c >> 8) & 255) + 22);
      const b = Math.min(255, ((c >> 16) & 255) + 24);
      scratchBuf[scanY * w + x] = packRgba(r, g, b);
    }
  }

  // CRT Power On / Off collapse animation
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
        if (isEdge && flashEdge > 0.15) {
          liveBuf[y * w + x] = beamCol;
        } else {
          liveBuf[y * w + x] = scratchBuf[srcY * w + x];
        }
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
  autoRotate = true,
  lightingMode = "neon",
  explode = 0,
  lidOpen = false,
  powerOn = true,
  channel = 0,
  className = "",
  onMetaLoaded,
}: SpriteStackCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const offCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const rigRef = useRef<{
    bounds: { w: number; l: number; h: number };
    center: [number, number, number];
    parts: LoadedPart[];
    decals: LoadedDecal[];
  } | null>(null);

  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [size, setSize] = useState({ width: 540, height: 420 });

  const stateRef = useRef({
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
    bloomStart: 0,
    bloomDone: false,
    reducedMotion: false,
  });

  // Trigger CRT static & remote flash on channel change
  const prevChannelRef = useRef(channel);
  if (prevChannelRef.current !== channel) {
    prevChannelRef.current = channel;
    if (powerOn) {
      stateRef.current.staticTimer = 0.24;
      stateRef.current.remoteFlash = 0.22;
    }
  }

  // Trigger remote flash & disc spin pulse on power toggle
  const prevPowerRef = useRef(powerOn);
  if (prevPowerRef.current !== powerOn) {
    prevPowerRef.current = powerOn;
    stateRef.current.remoteFlash = 0.22;
    if (powerOn && lidOpen) {
      stateRef.current.discSpeed = Math.max(stateRef.current.discSpeed, 280);
    }
  }

  stateRef.current.autoRotate = autoRotate;
  stateRef.current.lightingMode = lightingMode;
  stateRef.current.explodeTarget = explode;
  stateRef.current.lidOpen = lidOpen;
  stateRef.current.powerOn = powerOn;
  stateRef.current.channel = channel;

  const scratchRef = useRef<{
    aw: number;
    ah: number;
    imgData: ImageData | null;
    buf32: Uint32Array;
    buf8: Uint8ClampedArray;
    zBuf: Float32Array;
    idBuf: Uint16Array;
    emiBuf: Uint8Array;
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
    decalScratch: new Uint32Array(0),
  });

  useEffect(() => {
    stateRef.current.reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }, []);

  // Subtle idle cursor parallax across viewport
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const vw = Math.max(1, window.innerWidth);
      const vh = Math.max(1, window.innerHeight);
      stateRef.current.targetMouseX = clamp((e.clientX / vw) * 2 - 1, -1, 1);
      stateRef.current.targetMouseY = clamp((e.clientY / vh) * 2 - 1, -1, 1);
    };
    const onLeave = () => {
      stateRef.current.targetMouseX = 0;
      stateRef.current.targetMouseY = 0;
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

  useEffect(() => {
    let cancelled = false;
    setStatus("loading");

    const loadRig = async () => {
      try {
        const res = await fetch(`${basePath}/rig.json`);
        if (!res.ok) throw new Error("Failed to fetch rig.json");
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
            liveBuf: new Uint32Array(baseBuf.length),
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

        onMetaLoaded?.({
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
  }, [basePath, onMetaLoaded]);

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

    const scaleX = Math.floor(size.width / 176);
    const scaleY = Math.floor(size.height / 132);
    const scale = Math.max(2, Math.min(3, Math.min(scaleX, scaleY)));

    const aw = Math.max(176, Math.floor(size.width / scale));
    const ah = Math.max(128, Math.floor(size.height / scale));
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
        decalScratch: new Uint32Array(maxDecalPx),
      };
      offCanvas.width = aw;
      offCanvas.height = ah;
    } else if (scratchRef.current.decalScratch.length < maxDecalPx) {
      scratchRef.current.decalScratch = new Uint32Array(maxDecalPx);
    }

    let rafId = 0;
    let lastTime = performance.now();

    const renderFrame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) * 0.001));
      lastTime = now;

      const st = stateRef.current;
      if (!st.dragging) {
        if (Math.abs(st.velYaw) > 0.05) {
          st.yaw += st.velYaw * dt;
          st.velYaw *= Math.pow(0.04, dt);
        } else {
          st.velYaw = 0;
          if (st.autoRotate && !st.reducedMotion) {
            st.yaw += 18 * dt;
          }
        }
      }

      // Idle cursor parallax
      const targetPX = st.dragging || st.reducedMotion ? 0 : st.targetMouseX * 8;
      const targetPY = st.dragging || st.reducedMotion ? 0 : st.targetMouseY * 4;
      st.parallaxYaw += (targetPX - st.parallaxYaw) * Math.min(1, dt * 5);
      st.parallaxPitch += (targetPY - st.parallaxPitch) * Math.min(1, dt * 5);

      // Slice-bloom entrance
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

      // CRT + PS1 power level interpolation
      if (st.reducedMotion) {
        st.powerLevel = st.powerOn ? 1 : 0;
      } else if (st.powerOn) {
        st.powerLevel = Math.min(1, st.powerLevel + dt * 2.2);
      } else {
        st.powerLevel = Math.max(0, st.powerLevel - dt * 3.0);
      }

      if (st.staticTimer > 0) st.staticTimer = Math.max(0, st.staticTimer - dt);
      if (st.remoteFlash > 0) st.remoteFlash = Math.max(0, st.remoteFlash - dt);

      // Smooth lid hinge & explode
      const targetLid = st.lidOpen ? -72 : 0;
      st.lidAngle += (targetLid - st.lidAngle) * Math.min(1, dt * 9);
      st.explodeCurrent += (st.explodeTarget - st.explodeCurrent) * Math.min(1, dt * 8);

      // Physical CD disc spin / brake physics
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

      const scratch = scratchRef.current;
      const { buf32, buf8, zBuf, idBuf, emiBuf, imgData, decalScratch } = scratch;
      if (!imgData) return;

      const isNeon = st.lightingMode === "neon";
      const isStudio = st.lightingMode === "studio";
      const useLighting = st.lightingMode !== "flat";
      const outCol = packRgba(16, 16, 24);
      const creaseCol = packRgba(12, 13, 18);

      buf32.fill(0);
      zBuf.fill(-1e9);
      idBuf.fill(0);
      emiBuf.fill(0);

      const yawRad = ((st.yaw + st.parallaxYaw) * Math.PI) / 180;
      const pitchRad = (clamp(st.pitch + st.parallaxPitch, 8, 62) * Math.PI) / 180;
      const squash = clamp(Math.sin(Math.max(0.18, pitchRad)), 0.22, 0.96);
      const lift = clamp(Math.cos(Math.max(0.05, pitchRad)), 0.25, 1.0);
      const sinE = squash;
      const cosE = lift;

      const ct = Math.cos(yawRad);
      const stSin = Math.sin(yawRad);

      const lAz = (225 * Math.PI) / 180;
      const lx = Math.cos(lAz) * 0.68;
      const ly = Math.sin(lAz) * 0.68;
      const lz = 0.72;
      const hx0 = lx;
      const hy0 = ly + cosE;
      const hz0 = lz + sinE;
      const hl = Math.hypot(hx0, hy0, hz0) || 1;
      const hx = hx0 / hl;
      const hy = hy0 / hl;
      const hz = hz0 / hl;

      const [rcx, rcy, rcz] = rig.center;
      const cx = Math.round(aw * 0.5);
      const cy = Math.round(ah * 0.54 + rig.bounds.h * 0.14 * lift);
      const expK = clamp(st.explodeCurrent, 0, 1);
      const bloomScale = st.bloomDone ? 1 : clamp(bloomFrontier / rig.bounds.h, 0.15, 1);

      // 1. Cyan Bayer 4x4 floor light cone coupled to CRT powerLevel
      if (isNeon && st.powerLevel > 0.05) {
        const invSq = 1 / Math.max(0.25, squash);
        const pulse = (0.94 + 0.06 * Math.sin(now * 0.0028)) * st.powerLevel * bloomScale;
        const chTint =
          st.channel === 1
            ? [110, 60, 145]
            : st.channel === 2
              ? [38, 108, 162]
              : [26, 118, 142];
        for (let py = 1; py < ah - 1; py++) {
          const wy = (py - cy) * invSq;
          const bRow = (py & 3) * 4;
          for (let px = 1; px < aw - 1; px++) {
            const wx = px - cx;
            const vx = ct * wx + stSin * wy + rcx;
            const vy = -stSin * wx + ct * wy + rcy;
            if (vy < 72) continue;
            const dx = (vx - 106) / 42;
            const dy = (vy - 96) / 30;
            const dist = Math.hypot(dx, dy);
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
        st.remoteFlash > 0 ? -Math.sin((st.remoteFlash / 0.22) * Math.PI) * 0.7 : 0;

      // 2. Depth-buffered articulated 3D part splat
      for (let pi = 0; pi < rig.parts.length; pi++) {
        const p = rig.parts[pi];
        const surf = p.surf;
        const [ox, oy, oz] = p.offset;
        const [px0, py0, pz0] = p.pivot;
        const m = buildAxisMatrix(p.axis, p.angleDeg);
        const ex = (p.mid[0] - rcx) * expK * 0.55;
        const ey = (p.mid[1] - rcy) * expK * 0.55;
        const ez = p.mid[2] * expK * 0.65 + (p.name === "tv_remote" ? remotePressZ : 0);
        const partId = pi + 1;
        const isPowerPart = p.name === "pvm_monitor" || p.name === "ps1_console";
        const isRemote = p.name === "tv_remote";

        for (let i = 0; i < surf.count; i++) {
          const lx0 = surf.x[i] + ox - px0;
          const ly0 = surf.y[i] + oy - py0;
          const lz0 = surf.z[i] + oz - pz0;
          const vx = m.m00 * lx0 + m.m01 * ly0 + m.m02 * lz0 + px0 + ex - rcx;
          const vy = m.m10 * lx0 + m.m11 * ly0 + m.m12 * lz0 + py0 + ey - rcy;
          let vz = m.m20 * lx0 + m.m21 * ly0 + m.m22 * lz0 + pz0 + ez - rcz;

          let scanEdgeBoost = 0;
          if (!st.bloomDone) {
            if (vz > bloomFrontier) continue;
            const bt = clamp((bloomFrontier - vz) / blendWidth, 0, 1);
            const btEase = bt * bt * (3 - 2 * bt);
            vz *= btEase;
            if (bloomFrontier - vz < 2.2) {
              scanEdgeBoost = 32;
            }
          }

          const wx = ct * vx - stSin * vy;
          const wy = stSin * vx + ct * vy;
          const sxp = Math.round(cx + wx);
          const syp = Math.round(cy + wy * squash - vz * lift);
          if (sxp < 1 || sxp >= aw - 1 || syp < 1 || syp >= ah - 1) continue;
          const depth = wy * cosE + vz * sinE;

          let cr8 = surf.r[i];
          let cg8 = surf.g[i];
          let cb8 = surf.b[i];
          let isEmi = surf.emi[i] === 1;

          if (useLighting) {
            if (isEmi && isPowerPart && st.powerLevel < 0.22) {
              // Power off: LEDs turn dark green
              isEmi = false;
              cr8 = 22;
              cg8 = 46;
              cb8 = 32;
            } else if (isEmi) {
              const flashBoost = isRemote && st.remoteFlash > 0 ? 0.5 : 0;
              const pwr = isPowerPart ? clamp((st.powerLevel - 0.15) / 0.85, 0.2, 1) : 1;
              const boost = (isNeon ? 1.25 : 1.12) * pwr + flashBoost;
              cr8 = Math.min(255, Math.round(cr8 * boost + 18 * pwr + flashBoost * 90));
              cg8 = Math.min(255, Math.round(cg8 * boost + 14 * pwr + flashBoost * 110));
              cb8 = Math.min(255, Math.round(cb8 * boost + 10 * pwr + flashBoost * 90));
            } else {
              const lnx = m.m00 * surf.nx[i] + m.m01 * surf.ny[i] + m.m02 * surf.nz[i];
              const lny = m.m10 * surf.nx[i] + m.m11 * surf.ny[i] + m.m12 * surf.nz[i];
              const lnz = m.m20 * surf.nx[i] + m.m21 * surf.ny[i] + m.m22 * surf.nz[i];
              const wnx = ct * lnx - stSin * lny;
              const wny = stSin * lnx + ct * lny;
              const wnz = lnz;
              const ndl = clamp(wnx * lx + wny * ly + wnz * lz, -1, 1);
              const amb = isNeon ? 0.84 : 1.0;
              const cel =
                (ndl > 0.55 ? 1.12 : ndl > 0.12 ? 0.98 : ndl > -0.35 ? 0.84 : 0.68) *
                amb;
              const ndh = clamp(wnx * hx + wny * hy + wnz * hz, 0, 1);
              const mat = surf.mat[i];
              let spec = 0;
              if (mat === 1 && ndh > 0.84) spec = 16;
              else if (mat === 2 && ndh > 0.82) spec = ndh > 0.91 ? 52 : 24;
              else if (mat === 3 && ndh > 0.90) spec = 48;

              cr8 = clamp(Math.round(cr8 * cel + spec + scanEdgeBoost * 0.4), 0, 255);
              cg8 = clamp(Math.round(cg8 * cel + spec * 0.97 + scanEdgeBoost), 0, 255);
              cb8 = clamp(
                Math.round(cb8 * cel * (isNeon ? 1.06 : 1.0) + spec * 0.94 + scanEdgeBoost),
                0,
                255,
              );
            }
          }

          const packed = packRgba(cr8, cg8, cb8);
          const idx = syp * aw + sxp;
          if (depth > zBuf[idx]) {
            zBuf[idx] = depth;
            buf32[idx] = packed;
            idBuf[idx] = partId;
            emiBuf[idx] = isEmi ? 1 : 0;
          }
          const dF = depth - 1.15;
          if (dF > zBuf[idx - 1]) {
            zBuf[idx - 1] = dF;
            buf32[idx - 1] = packed;
            idBuf[idx - 1] = partId;
          }
          if (dF > zBuf[idx + 1]) {
            zBuf[idx + 1] = dF;
            buf32[idx + 1] = packed;
            idBuf[idx + 1] = partId;
          }
          if (dF > zBuf[idx - aw]) {
            zBuf[idx - aw] = dF;
            buf32[idx - aw] = packed;
            idBuf[idx - aw] = partId;
          }
          if (dF > zBuf[idx + aw]) {
            zBuf[idx + aw] = dF;
            buf32[idx + aw] = packed;
            idBuf[idx + aw] = partId;
          }
        }
      }

      // 3. Animated inverse-mapped CRT screen decal into shared zBuf
      if (st.bloomDone || bloomFrontier > 24) {
        for (let di = 0; di < rig.decals.length; di++) {
          const d = rig.decals[di];
          updateLiveCrtDecal(d, now, st.channel, st.powerLevel, st.staticTimer, decalScratch);

          const parent = d.part ? rig.parts.find((p) => p.name === d.part) ?? null : null;
          const m = parent
            ? buildAxisMatrix(parent.axis, parent.angleDeg)
            : buildAxisMatrix(null, 0);
          const [px0, py0, pz0] = parent ? parent.pivot : [0, 0, 0];
          const ex = parent ? (parent.mid[0] - rcx) * expK * 0.55 : 0;
          const ey = parent ? (parent.mid[1] - rcy) * expK * 0.55 : 0;
          const ez = parent ? parent.mid[2] * expK * 0.65 : 0;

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
              const col = d.liveBuf[texIdx];
              if (col === 0) continue;
              const depth = sz0 + u * uz + v * vz + 0.6;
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

      // 5. Ordered Bayer 4x4 emissive bloom halo around lit screen & LEDs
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
                  const addA = Math.round(k * 220);
                  const prevA = buf8[p + 3];
                  buf8[p] = prevA > 0 ? Math.min(255, Math.round(buf8[p] + er * k)) : er;
                  buf8[p + 1] = prevA > 0 ? Math.min(255, Math.round(buf8[p + 1] + eg * k)) : eg;
                  buf8[p + 2] = prevA > 0 ? Math.min(255, Math.round(buf8[p + 2] + eb * k)) : eb;
                  buf8[p + 3] = Math.min(255, prevA + addA);
                }
              }
            }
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

      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, [status, size]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const st = stateRef.current;
    st.dragging = true;
    st.lastX = e.clientX;
    st.lastY = e.clientY;
    st.velYaw = 0;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const st = stateRef.current;
    if (!st.dragging) return;
    const dx = e.clientX - st.lastX;
    const dy = e.clientY - st.lastY;
    st.lastX = e.clientX;
    st.lastY = e.clientY;

    const deltaYaw = dx * 0.65;
    st.yaw += deltaYaw;
    st.velYaw = deltaYaw * 36;
    st.pitch = clamp(st.pitch + dy * 0.35, 8, 62);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    stateRef.current.dragging = false;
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
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        style={{ imageRendering: "pixelated" }}
        className="block w-full h-full cursor-grab active:cursor-grabbing"
        aria-label="Interactive 3D articulated PS1 and Sony PVM sprite stack"
      />
    </div>
  );
}
