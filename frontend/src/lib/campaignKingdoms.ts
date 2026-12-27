// Campaign kingdom presets with map coordinates and biome info.
// Data terpakai di Campaign.svelte untuk peta dunia 3D.
import type { CampaignPreset } from './gameState.svelte.js';

export interface KingdomSpec extends CampaignPreset {
  /** Koordinat lokasi di peta (dalam satuan terrain 0-100) */
  x: number;
  z: number;
  /** Warna relief/terrain untuk wilayah ini */
  biomeColor: string;
  /** Tipe perdesaan untuk efek visual */
  biome: 'forest' | 'desert' | 'highland' | 'valley' | 'peak';
}

// Posisi map: grid 0-100, pemain berada di tengah (50, 50).
// 5 kerajaan ditempatkan di arah compass dengan jarak yang cukup.
export const CAMPAIGN_KINGDOMS: KingdomSpec[] = [
  {
    title: 'Benteng Solidaritas',
    aiKingdomName: 'Kerajaan Solidaritas',
    aiColor: '#2ecc71',
    topic: 'Media sosial membawa lebih banyak kerugian daripada manfaat bagi keutuhan sosial masyarakat',
    desc: 'Kerajaan yang menjunjung tinggi moralitas tradisional dan kebersamaan, menolak keras isolasi digital era modern.',
    x: 25, z: 70,
    biomeColor: '#1e472e', biome: 'forest',
  },
  {
    title: 'Pusat Perdagangan Emas',
    aiKingdomName: 'Kesultanan Merkantil',
    aiColor: '#f39c12',
    topic: 'Cryptocurrency dan keuangan desentralisasi akan menggantikan total mata uang fiat dalam 20 tahun ke depan',
    desc: 'Para penguasa pasar bebas dan kapitalis radikal yang percaya bahwa emas digital adalah masa depan peradaban.',
    x: 75, z: 80,
    biomeColor: '#7a421e', biome: 'desert',
  },
  {
    title: 'Benteng Masa Depan',
    aiKingdomName: 'Kekaisaran Tekno',
    aiColor: '#3498db',
    topic: 'Kecerdasan buatan (AI) akan menggantikan lebih banyak pekerjaan manusia daripada lapangan kerja baru yang diciptakannya',
    desc: 'Kekaisaran otomatisasi yang dipimpin oleh algoritma super cerdas, menganggap kerja manual manusia telah usang.',
    x: 80, z: 30,
    biomeColor: '#1a3c5e', biome: 'highland',
  },
  {
    title: 'Suaka Alam Liar',
    aiKingdomName: 'Aliansi Ekologi',
    aiColor: '#16a085',
    topic: 'Energi nuklir adalah satu-satunya solusi nyata dan rasional untuk menghentikan krisis iklim global saat ini',
    desc: 'Para penjaga keselarasan alam yang berdebat sengit mengenai transisi energi dan kelangsungan hidup bumi.',
    x: 20, z: 45,
    biomeColor: '#0e4a3f', biome: 'valley',
  },
  {
    title: 'Istana Hukum Mutlak',
    aiKingdomName: 'Tahta Suprema',
    aiColor: '#9b59b6',
    topic: 'Pendidikan universitas formal tidak lagi relevan dan efisien bagi generasi muda di era digital dan otomatisasi',
    desc: 'Tahta tertinggi para filsuf dan hakim agung yang menguji batas norma, pendidikan, dan hukum tertinggi benua.',
    x: 45, z: 20,
    biomeColor: '#3a245e', biome: 'peak',
  },
];

export const CAMPAIGN_COUNT = CAMPAIGN_KINGDOMS.length;

/** Konversi koordinat peta 0..100 ke koordinat dunia terrain -50..50. */
export function kingdomWorld(k: KingdomSpec): { x: number; z: number } {
  return { x: k.x - 50, z: k.z - 50 };
}

export function getConqueredKingdomNames() {
  return CAMPAIGN_KINGDOMS.map(k => k.aiKingdomName);
}