// Keyframe kamera untuk tur peta dunia berbasis scroll.
// 1 overview + 5 kerajaan. Koordinat dunia terrain: -50..50.
import { CAMPAIGN_KINGDOMS, kingdomWorld, type KingdomSpec } from '../campaignKingdoms.js';

export interface Mood {
  sunAzimuth: number;      // radian
  sunElevation: number;    // radian
  sunColor: string;
  sunIntensity: number;
  ambientColor: string;
  ambientIntensity: number;
  fogColor: string;
  fogDensity: number;
  skyColor: string;
  seaColor: string;
}

export interface CameraKeyframe {
  chapter: string;
  kingdomIndex: number; // -1 untuk overview
  position: { x: number; y: number; z: number };
  target: { x: number; y: number; z: number };
  fov: number;
  mood: Mood;
  /** Offset sudut kamera di bab ini, untuk orbit mikro halus */
  swayPhase: number;
}

const MOODS: Record<string, Mood> = {
  overview: {
    sunAzimuth: Math.PI * 0.75,
    sunElevation: Math.PI * 0.32,
    sunColor: '#ffd98a',
    sunIntensity: 2.0,
    ambientColor: '#4b556e',
    ambientIntensity: 0.55,
    fogColor: '#0d1220',
    fogDensity: 0.0075,
    skyColor: '#0a0f1c',
    seaColor: '#0c1a26',
  },
  forest: {
    sunAzimuth: Math.PI * 0.95,
    sunElevation: Math.PI * 0.3,
    sunColor: '#d8f0b0',
    sunIntensity: 1.9,
    ambientColor: '#3f5a4a',
    ambientIntensity: 0.6,
    fogColor: '#0f1a14',
    fogDensity: 0.009,
    skyColor: '#0b1712',
    seaColor: '#0d201c',
  },
  desert: {
    sunAzimuth: Math.PI * 0.6,
    sunElevation: Math.PI * 0.24,
    sunColor: '#ffb86b',
    sunIntensity: 2.3,
    ambientColor: '#6a5137',
    ambientIntensity: 0.55,
    fogColor: '#1f150d',
    fogDensity: 0.008,
    skyColor: '#1a1109',
    seaColor: '#1d1710',
  },
  highland: {
    sunAzimuth: Math.PI * 1.1,
    sunElevation: Math.PI * 0.36,
    sunColor: '#bcd8ff',
    sunIntensity: 1.9,
    ambientColor: '#3c4c68',
    ambientIntensity: 0.6,
    fogColor: '#0c1420',
    fogDensity: 0.009,
    skyColor: '#0a101c',
    seaColor: '#0c1724',
  },
  valley: {
    sunAzimuth: Math.PI * 0.8,
    sunElevation: Math.PI * 0.3,
    sunColor: '#c8f0e0',
    sunIntensity: 1.8,
    ambientColor: '#35544e',
    ambientIntensity: 0.62,
    fogColor: '#0c1a18',
    fogDensity: 0.01,
    skyColor: '#081413',
    seaColor: '#0b1e1c',
  },
  peak: {
    sunAzimuth: Math.PI * 1.2,
    sunElevation: Math.PI * 0.28,
    sunColor: '#d9c4ff',
    sunIntensity: 2.0,
    ambientColor: '#4a3e66',
    ambientIntensity: 0.58,
    fogColor: '#130f20',
    fogDensity: 0.011,
    skyColor: '#0f0b1a',
    seaColor: '#151226',
  },
};

export function getMoodForBiome(biome: string): Mood {
  return MOODS[biome] ?? MOODS.valley;
}

export function generateCameraKeyframes(kingdoms: KingdomSpec[]): CameraKeyframe[] {
  const frames: CameraKeyframe[] = [];

  frames.push({
    chapter: 'overview',
    kingdomIndex: -1,
    position: { x: 0, y: 46, z: 68 },
    target: { x: 0, y: 0, z: 0 },
    fov: 42,
    mood: MOODS.overview,
    swayPhase: 0,
  });

  kingdoms.forEach((k, i) => {
    const w = kingdomWorld(k);
    // Kamera mendekat dari arah luar peta menuju kerajaan, sudut bergantian
    const dir = i % 2 === 0 ? 1 : -1;
    const angle = Math.atan2(w.z, w.x) + dir * 0.55;
    const dist = 21;
    const height = 12 + (i % 3) * 2;
    frames.push({
      chapter: `kingdom-${i}`,
      kingdomIndex: i,
      position: {
        x: w.x + Math.cos(angle) * dist,
        y: height,
        z: w.z + Math.sin(angle) * dist,
      },
      target: { x: w.x, y: 1.5, z: w.z },
      fov: 46,
      mood: getMoodForBiome(k.biome),
      swayPhase: i * 1.3,
    });
  });

  return frames;
}

export function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

export function easeInOutCubic(t: number) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function interpolateKeyframes(
  a: CameraKeyframe,
  b: CameraKeyframe,
  t: number
): { position: { x: number; y: number; z: number }; target: { x: number; y: number; z: number }; fov: number } {
  const e = easeInOutCubic(t);
  return {
    position: {
      x: lerp(a.position.x, b.position.x, e),
      y: lerp(a.position.y, b.position.y, e),
      z: lerp(a.position.z, b.position.z, e),
    },
    target: {
      x: lerp(a.target.x, b.target.x, e),
      y: lerp(a.target.y, b.target.y, e),
      z: lerp(a.target.z, b.target.z, e),
    },
    fov: lerp(a.fov, b.fov, e),
  };
}

export function moodColor(c: string): [number, number, number] {
  const n = parseInt(c.replace('#', ''), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}
