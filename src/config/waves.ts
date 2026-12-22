import { EnemyType, WaveConfig, WavePreviewItem } from '../types/game';
import { ENEMY_CONFIGS } from './enemies';

export const STARTING_CREDITS = 250;
export const STARTING_CORE_HP = 20;

export const WAVES: WaveConfig[] = [
  {
    waveNumber: 1,
    title: 'Perimeter Probe',
    clearBonus: 40,
    groups: [{ enemyType: 'drone', count: 7, interval: 1.05, delay: 0 }],
  },
  {
    waveNumber: 2,
    title: 'Vector Recon',
    clearBonus: 45,
    groups: [
      { enemyType: 'drone', count: 6, interval: 0.95, delay: 0 },
      { enemyType: 'scout', count: 5, interval: 0.75, delay: 3.5 },
    ],
  },
  {
    waveNumber: 3,
    title: 'Swarm Surge',
    clearBonus: 55,
    groups: [
      { enemyType: 'swarm', count: 14, interval: 0.38, delay: 0 },
      { enemyType: 'drone', count: 6, interval: 0.85, delay: 4.5 },
    ],
  },
  {
    waveNumber: 4,
    title: 'Heavy Escort',
    clearBonus: 65,
    groups: [
      { enemyType: 'juggernaut', count: 2, interval: 2.2, delay: 0 },
      { enemyType: 'scout', count: 10, interval: 0.55, delay: 2.0 },
      { enemyType: 'drone', count: 8, interval: 0.75, delay: 5.5 },
    ],
  },
  {
    waveNumber: 5,
    title: 'BOSS // Sector Warden',
    clearBonus: 110,
    groups: [
      { enemyType: 'drone', count: 6, interval: 0.75, delay: 0 },
      { enemyType: 'boss', count: 1, interval: 1, delay: 3.0 },
      { enemyType: 'swarm', count: 12, interval: 0.35, delay: 5.0 },
    ],
  },
  {
    waveNumber: 6,
    title: 'Blitz Corridor',
    clearBonus: 75,
    groups: [
      { enemyType: 'scout', count: 16, interval: 0.45, delay: 0 },
      { enemyType: 'juggernaut', count: 3, interval: 1.8, delay: 4.0 },
    ],
  },
  {
    waveNumber: 7,
    title: 'Nano Flood',
    clearBonus: 85,
    groups: [
      { enemyType: 'swarm', count: 26, interval: 0.28, delay: 0 },
      { enemyType: 'drone', count: 12, interval: 0.65, delay: 4.0 },
    ],
  },
  {
    waveNumber: 8,
    title: 'Iron Phalanx',
    clearBonus: 95,
    groups: [
      { enemyType: 'juggernaut', count: 6, interval: 1.5, delay: 0 },
      { enemyType: 'scout', count: 12, interval: 0.48, delay: 3.0 },
    ],
  },
  {
    waveNumber: 9,
    title: 'Overclocked Assault',
    clearBonus: 105,
    groups: [
      { enemyType: 'drone', count: 14, interval: 0.55, delay: 0 },
      { enemyType: 'swarm', count: 20, interval: 0.25, delay: 3.5 },
      { enemyType: 'juggernaut', count: 5, interval: 1.4, delay: 6.5 },
    ],
  },
  {
    waveNumber: 10,
    title: 'BOSS // Twin Dreadnought',
    clearBonus: 160,
    groups: [
      { enemyType: 'juggernaut', count: 4, interval: 1.4, delay: 0 },
      { enemyType: 'boss', count: 2, interval: 5.5, delay: 3.0 },
      { enemyType: 'scout', count: 14, interval: 0.45, delay: 6.0 },
    ],
  },
  {
    waveNumber: 11,
    title: 'Hyper Swarm',
    clearBonus: 115,
    groups: [
      { enemyType: 'swarm', count: 36, interval: 0.22, delay: 0 },
      { enemyType: 'scout', count: 16, interval: 0.4, delay: 4.5 },
    ],
  },
  {
    waveNumber: 12,
    title: 'Armored Column',
    clearBonus: 125,
    groups: [
      { enemyType: 'juggernaut', count: 10, interval: 1.25, delay: 0 },
      { enemyType: 'drone', count: 16, interval: 0.5, delay: 3.5 },
    ],
  },
  {
    waveNumber: 13,
    title: 'Combined Arms',
    clearBonus: 135,
    groups: [
      { enemyType: 'scout', count: 18, interval: 0.38, delay: 0 },
      { enemyType: 'juggernaut', count: 8, interval: 1.2, delay: 2.5 },
      { enemyType: 'swarm', count: 28, interval: 0.22, delay: 5.5 },
    ],
  },
  {
    waveNumber: 14,
    title: 'Vanguard Siege',
    clearBonus: 150,
    groups: [
      { enemyType: 'boss', count: 1, interval: 1, delay: 0 },
      { enemyType: 'juggernaut', count: 9, interval: 1.1, delay: 2.5 },
      { enemyType: 'scout', count: 20, interval: 0.35, delay: 5.0 },
      { enemyType: 'swarm', count: 24, interval: 0.22, delay: 8.0 },
    ],
  },
  {
    waveNumber: 15,
    title: 'FINAL BOSS // Core Extinction',
    clearBonus: 250,
    groups: [
      { enemyType: 'juggernaut', count: 6, interval: 1.1, delay: 0 },
      { enemyType: 'boss', count: 3, interval: 4.5, delay: 2.5 },
      { enemyType: 'swarm', count: 32, interval: 0.2, delay: 5.0 },
      { enemyType: 'scout', count: 18, interval: 0.35, delay: 9.0 },
    ],
  },
];

// Increase enemy HP by 30% every wave (Wave 1 = 1.0x, Wave 2 = 1.3x, Wave 3 = 1.69x, ...)
export function getWaveHpMultiplier(waveNumber: number): number {
  return Math.pow(1.3, waveNumber - 1);
}

// Increase enemy HP by 10% after every completed match (Match 1 = 1.0x, Match 2 = 1.1x, Match 3 = 1.21x, ...)
export function getMatchHpMultiplier(matchNumber: number): number {
  return Math.pow(1.1, Math.max(0, matchNumber - 1));
}

export function buildWavePreview(wave: WaveConfig | undefined): WavePreviewItem[] {
  if (!wave) return [];
  const counts = new Map<EnemyType, number>();
  for (const group of wave.groups) {
    counts.set(group.enemyType, (counts.get(group.enemyType) ?? 0) + group.count);
  }
  const order: EnemyType[] = ['boss', 'juggernaut', 'drone', 'scout', 'swarm'];
  const items: WavePreviewItem[] = [];
  for (const type of order) {
    const count = counts.get(type);
    if (count && count > 0) {
      const cfg = ENEMY_CONFIGS[type];
      items.push({
        enemyType: type,
        name: cfg.name,
        count,
        color: cfg.color,
        isBoss: Boolean(cfg.isBoss),
      });
    }
  }
  return items;
}
