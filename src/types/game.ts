export type TowerType =
  | 'pulse'
  | 'railgun'
  | 'cryo'
  | 'mortar'
  | 'tesla'
  | 'laser'
  | 'vulcan'
  | 'nova';

export type MapId = 'circuit' | 'switchback' | 'spiral' | 'canyon' | 'gauntlet' | 'desert';

export type EnemyType = 'scout' | 'drone' | 'juggernaut' | 'swarm' | 'boss';

export type GameSpeed = 1 | 2 | 3;

export type GameStatus = 'playing' | 'victory' | 'defeat';

export type TargetingMode = 'first' | 'strongest' | 'closest';

export interface GridCoord {
  col: number;
  row: number;
}

export interface Point {
  x: number;
  y: number;
}

export interface MapConfig {
  id: MapId;
  name: string;
  subtitle: string;
  theme: 'neon' | 'desert';
  waypoints: GridCoord[];
  points: Point[];
  pathTileSet: Set<string>;
  spawnTile: GridCoord;
  coreTile: GridCoord;
}

export interface TowerLevelStats {
  damage: number;
  range: number; // in tiles
  fireRate: number; // shots per second
  projectileSpeed: number; // px per second (0 for instant beam / pulse)
  splashRadius?: number; // in tiles
  slowFactor?: number; // e.g., 0.45 means 45% speed reduction
  slowDuration?: number; // seconds
  chainTargets?: number; // max enemies hit by chain lightning
  chainRange?: number; // in tiles
  upgradeCost?: number; // cost to reach this level (undefined for level 1)
}

export interface TowerConfig {
  type: TowerType;
  name: string;
  shortName: string;
  hotkey: string;
  description: string;
  role: string;
  cost: number;
  color: string;
  glowColor: string;
  levels: [TowerLevelStats, TowerLevelStats, TowerLevelStats];
}

export interface EnemyConfig {
  type: EnemyType;
  name: string;
  maxHp: number;
  speed: number; // px per second
  bounty: number;
  coreDamage: number;
  radius: number;
  color: string;
  glowColor: string;
  isBoss?: boolean;
}

export interface WaveGroup {
  enemyType: EnemyType;
  count: number;
  interval: number; // seconds between spawns
  delay: number; // seconds after wave start before this group begins
}

export interface WaveConfig {
  waveNumber: number;
  title: string;
  clearBonus: number;
  groups: WaveGroup[];
}

export interface WavePreviewItem {
  enemyType: EnemyType;
  name: string;
  count: number;
  color: string;
  isBoss: boolean;
}

export interface PlacedTower {
  id: string;
  type: TowerType;
  col: number;
  row: number;
  x: number;
  y: number;
  level: 1 | 2 | 3;
  totalInvested: number;
  cooldown: number;
  angle: number;
  recoil: number;
  kills: number;
  totalDamage: number;
  targeting: TargetingMode;
}

export interface EnemyEntity {
  id: string;
  type: EnemyType;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  baseSpeed: number;
  bounty: number;
  coreDamage: number;
  radius: number;
  color: string;
  glowColor: string;
  isBoss: boolean;
  waypointIndex: number;
  distanceTraveled: number;
  slowTimer: number;
  slowFactor: number;
  hitFlash: number;
  rotation: number;
}

export interface Projectile {
  id: string;
  towerId: string;
  towerType: TowerType;
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetId: string;
  targetX: number;
  targetY: number;
  speed: number;
  damage: number;
  splashRadius: number;
  color: string;
  trail: Point[];
}

export interface BeamEffect {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  life: number;
  maxLife: number;
  width: number;
}

export interface Shockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  life: number;
  maxLife: number;
  fillAlpha: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface SelectedTowerInfo {
  id: string;
  type: TowerType;
  level: 1 | 2 | 3;
  damage: number;
  range: number;
  fireRate: number;
  splashRadius?: number;
  slowFactor?: number;
  chainTargets?: number;
  chainRange?: number;
  upgradeCost: number | null;
  nextLevelStats: TowerLevelStats | null;
  sellRefund: number;
  kills: number;
  totalDamage: number;
  targeting: TargetingMode;
}

export interface GameHudState {
  mapId: MapId;
  credits: number;
  coreHp: number;
  maxCoreHp: number;
  wave: number;
  totalWaves: number;
  waveActive: boolean;
  waveEnemiesRemaining: number;
  isPaused: boolean;
  speed: GameSpeed;
  autoWave: boolean;
  status: GameStatus;
  selectedBuildTower: TowerType | null;
  pendingPlacement: {
    col: number;
    row: number;
    type: TowerType;
    valid: boolean;
    cost: number;
  } | null;
  selectedTower: SelectedTowerInfo | null;
  upgradableCount: number;
  upgradableTotalCost: number;
  nextWaveTitle: string | null;
  nextWaveBonus: number;
  nextWavePreview: WavePreviewItem[];
  bossInfo: { name: string; hp: number; maxHp: number } | null;
  sfxMuted: boolean;
  musicMuted: boolean;
  activeLyric: string | null;
  matchNumber: number;
  matchHpMultiplier: number;
  stats: {
    enemiesDefeated: number;
    towersBuilt: number;
    totalCreditsEarned: number;
    wavesCleared: number;
  };
}
