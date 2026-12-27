// Terrain generation for the campaign world map.
// Dunia: koordinat -50..50 pada X dan Z (ukuran 100x100 unit).
// Deterministik: tinggi & warna sama di setiap render.
import { CAMPAIGN_KINGDOMS, kingdomWorld } from '../campaignKingdoms.js';

export const MAP_SIZE = 100;

// ── Deterministic hash noise ─────────────────────────────────────
function hash2(ix: number, iz: number): number {
  let h = ix * 374761393 + iz * 668265263 + 1442695041;
  h = (h ^ (h >>> 13)) * 1274126177;
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967295;
}

function smooth(t: number) {
  return t * t * (3 - 2 * t);
}

function valueNoise(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = smooth(x - ix);
  const fz = smooth(z - iz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
}

function fbm(x: number, z: number, octaves = 5): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += (valueNoise(x * freq, z * freq) * 2 - 1) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.02;
  }
  return sum / norm;
}

function ridged(x: number, z: number, octaves = 4): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    const n = 1 - Math.abs(valueNoise(x * freq, z * freq) * 2 - 1);
    sum += n * n * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.05;
  }
  return sum / norm;
}

// Tinggi mentah (tanpa perataan lokasi kerajaan)
function rawHeight(x: number, z: number): number {
  // Domain warp agar bentuk tidak seperti kertas kusut
  const wx = x + fbm(x * 0.014, z * 0.014, 3) * 14;
  const wz = z + fbm(x * 0.014 + 41, z * 0.014 - 17, 3) * 14;

  // Bentuk daratan: pusat lebih tinggi, tepi turun ke laut
  const radial = Math.sqrt(wx * wx + wz * wz);
  const continent = Math.max(0, 1 - radial / 68);
  const base = fbm(wx * 0.018, wz * 0.018, 5) * 9;
  const ridges = ridged(wx * 0.04, wz * 0.04, 4) * 10;

  let h = (base + 6) * continent + ridges * continent * continent;
  h -= 4.5; // permukaan laut di y = 0
  return h;
}

// Perataan di sekitar tiap kerajaan supaya benteng berdiri di tanah datar
const FLAT_RADIUS = 9;
const FLAT_INNER = 3.5;

export function getTerrainHeight(x: number, z: number): number {
  let h = rawHeight(x, z);

  for (const k of CAMPAIGN_KINGDOMS) {
    const w = kingdomWorld(k);
    const dx = x - w.x;
    const dz = z - w.z;
    const d = Math.sqrt(dx * dx + dz * dz);
    if (d < FLAT_RADIUS) {
      const t = Math.max(0, Math.min(1, (d - FLAT_INNER) / (FLAT_RADIUS - FLAT_INNER)));
      const blend = smooth(t); // 0 di pusat, 1 di tepi
      const target = rawHeight(w.x, w.z);
      h = target + (h - target) * blend;
    }
  }
  return h;
}

// Warna vertex: elevasi + kemiringan + sentuhan warna bioma terdekat
type RGB = [number, number, number];

const COLOR_LOW: RGB = [0.18, 0.26, 0.2];     // lembah hijau gelap
const COLOR_MID: RGB = [0.34, 0.3, 0.22];     // dataran coklat keemasan
const COLOR_HIGH: RGB = [0.5, 0.44, 0.34];    // pegunungan batu
const COLOR_PEAK: RGB = [0.72, 0.68, 0.58];   // puncak terang
const COLOR_SHORE: RGB = [0.28, 0.25, 0.18];  // garis pantai

function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.replace('#', ''), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

export function getTerrainColor(x: number, z: number, height: number, slope: number): [number, number, number] {
  let c: [number, number, number];
  if (height < -1.5) {
    c = [...COLOR_SHORE] as [number, number, number];
  } else if (height < 4) {
    const t = Math.max(0, (height + 1.5) / 5.5);
    c = mix3(COLOR_LOW, COLOR_MID, t);
  } else if (height < 11) {
    const t = (height - 4) / 7;
    c = mix3(COLOR_MID, COLOR_HIGH, t);
  } else {
    const t = Math.max(0, Math.min(1, (height - 11) / 9));
    c = mix3(COLOR_HIGH, COLOR_PEAK, t);
  }

  // Lereng curam jadi batu
  const rock = Math.max(0, Math.min(1, (slope - 0.55) * 1.6));
  c = mix3(c, COLOR_HIGH, rock * 0.7);

  // Sentuhan warna kerajaan di sekitar wilayahnya
  let best = 0.001;
  let tint: [number, number, number] | null = null;
  for (const k of CAMPAIGN_KINGDOMS) {
    const w = kingdomWorld(k);
    const d = Math.hypot(x - w.x, z - w.z);
    if (d < 20) {
      const strength = (1 - d / 20) * 0.38;
      if (strength > best) {
        best = strength;
        tint = hexToRgb(k.aiColor);
      }
    }
  }
  if (tint) c = mix3(c, tint, best);

  // Variasi halus agar tidak banding
  const grain = (valueNoise(x * 0.35, z * 0.35) - 0.5) * 0.05;
  return [
    Math.max(0, Math.min(1, c[0] + grain)),
    Math.max(0, Math.min(1, c[1] + grain)),
    Math.max(0, Math.min(1, c[2] + grain)),
  ];
}

function mix3(
  a: [number, number, number],
  b: [number, number, number],
  t: number
): [number, number, number] {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
}

export interface TerrainField {
  /** Jumlah segmen per sisi (vertex grid = segments + 1). */
  segments: number;
  /** Tinggi per vertex, urutan baris: iy * (segments+1) + ix, z dari -50..50. */
  heights: Float32Array;
  /** Warna RGB per vertex (3 angka per vertex). */
  colors: Float32Array;
}

/**
 * Hitung seluruh heightfield + warna vertex sekali jalan (deterministik).
 * Dipakai CampaignMap agar tidak memanggil getTerrainHeight berkali-kali per vertex.
 */
export function buildTerrainField(segments: number): TerrainField {
  const n = segments + 1;
  const heights = new Float32Array(n * n);
  const colors = new Float32Array(n * n * 3);
  const step = MAP_SIZE / segments;
  const half = -MAP_SIZE / 2;

  for (let iy = 0; iy < n; iy++) {
    const z = half + iy * step;
    for (let ix = 0; ix < n; ix++) {
      heights[iy * n + ix] = getTerrainHeight(half + ix * step, z);
    }
  }

  for (let iy = 0; iy < n; iy++) {
    const z = half + iy * step;
    const iyMin = Math.max(0, iy - 1);
    const iyMax = Math.min(n - 1, iy + 1);
    const dz = (iyMax - iyMin) * step;
    for (let ix = 0; ix < n; ix++) {
      const x = half + ix * step;
      const ixMin = Math.max(0, ix - 1);
      const ixMax = Math.min(n - 1, ix + 1);
      const dx = (ixMax - ixMin) * step;

      const idx = iy * n + ix;
      const h = heights[idx];
      const sx = (heights[iy * n + ixMax] - heights[iy * n + ixMin]) / dx;
      const sz = (heights[iyMax * n + ix] - heights[iyMin * n + ix]) / dz;
      const slope = Math.sqrt(sx * sx + sz * sz);
      const c = getTerrainColor(x, z, h, slope);

      const o = idx * 3;
      colors[o] = c[0];
      colors[o + 1] = c[1];
      colors[o + 2] = c[2];
    }
  }

  return { segments, heights, colors };
}