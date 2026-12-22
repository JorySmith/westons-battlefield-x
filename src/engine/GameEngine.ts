import { ENEMY_CONFIGS } from '../config/enemies';
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  GRID_COLS,
  GRID_ROWS,
  TILE_SIZE,
  getMapConfig,
  isInsideGrid,
  isPathTileOnMap,
  tileToCenter,
} from '../config/map';
import { SELL_REFUND_RATIO, TOWER_CONFIGS } from '../config/towers';
import {
  STARTING_CORE_HP,
  STARTING_CREDITS,
  WAVES,
  buildWavePreview,
  getMatchHpMultiplier,
  getWaveHpMultiplier,
} from '../config/waves';
import {
  BeamEffect,
  EnemyEntity,
  EnemyType,
  FloatingText,
  GameHudState,
  GameSpeed,
  GameStatus,
  GridCoord,
  MapConfig,
  MapId,
  Particle,
  PlacedTower,
  Point,
  Projectile,
  SelectedTowerInfo,
  Shockwave,
  TargetingMode,
  TowerLevelStats,
  TowerType,
} from '../types/game';
import { Renderer } from './Renderer';
import { SoundEngine } from './SoundEngine';

interface PendingSpawn {
  enemyType: EnemyType;
  spawnTime: number;
}

const TARGETING_CYCLE: TargetingMode[] = ['first', 'strongest', 'closest'];
const AUTO_WAVE_DELAY = 2.5;
const HUD_THROTTLE_INTERVAL = 0.1;
const MATCHES_COMPLETED_STORAGE_KEY = 'wbx_matches_completed';

function readCompletedMatches(): number {
  try {
    const raw = window.localStorage.getItem(MATCHES_COMPLETED_STORAGE_KEY);
    if (!raw) return 0;
    const parsed = Number.parseInt(raw, 10);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function writeCompletedMatches(count: number): void {
  try {
    window.localStorage.setItem(MATCHES_COMPLETED_STORAGE_KEY, String(Math.max(0, Math.floor(count))));
  } catch {
    // Ignore storage errors (e.g., Safari private browsing or disabled storage)
  }
}

const DESERT_NPC_SPEED = 45;
const DESERT_NPC_CHARGE_SPEED = 135;
const DESERT_NPC_MAX_HP = 280;
const DESERT_NPC_ENGAGE_RANGE = 240;
const DESERT_NPC_MELEE_RANGE = 28;
const DESERT_NPC_ATTACK_INTERVAL = 0.45;
const DESERT_NPC_WARRIOR_DMG = 58;
const DESERT_NPC_ENEMY_DMG = 34;
const DESERT_NPC_HEAVY_ENEMY_DMG = 55;
const DESERT_NPC_RESPAWN_TIME = 12;
const DESERT_NPC_HP_REGEN_PER_SEC = 14;
const DESERT_NPC_MEAN_MUG_DURATION = 2.8;
const DESERT_NPC_MIN_X = 60;
const DESERT_NPC_MAX_X = 900;
const DESERT_NPC_MIN_Y = 60;
const DESERT_NPC_MAX_Y = 516;
const DESERT_NPC_MEAN_MUG_LINES: readonly string[] = [
  'Hmph...',
  'You call that a turret?',
  '*mean mugs you*',
  'Not impressed.',
  "I'm watching you...",
  'Place it better.',
];
const DESERT_NPC_BATTLE_CRIES: readonly string[] = [
  '1v1 ME!',
  'FOR THE DUNES!',
  'COME HERE!',
];
const DESERT_NPC_VICTORY_QUIPS: readonly string[] = ['Too easy.', 'Next!'];

export interface DesertNpcState {
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  facing: 1 | -1;
  walkPhase: number;
  hp: number;
  maxHp: number;
  mode: 'walking' | 'mean_mug' | 'charging' | 'fighting' | 'respawning';
  modeTimer: number;
  meanMugLine: string;
  dustTimer: number;
  duelEnemyId: string | null;
  attackCooldown: number;
  duelCooldown: number;
  slashTimer: number;
  slashAngle: number;
  respawnTimer: number;
  hitFlash: number;
}

export class GameEngine {
  private readonly canvas: HTMLCanvasElement;
  private readonly onHudUpdate: (hud: GameHudState) => void;
  private readonly renderer: Renderer;
  private readonly sound = new SoundEngine();
  private activeLyric: string | null = null;

  private rafId: number | null = null;
  private lastFrameTime = 0;
  private animTime = 0;
  private hudSyncAccumulator = 0;
  private idCounter = 1;

  // Core game state
  private currentMap: MapConfig = getMapConfig('circuit');
  private credits = STARTING_CREDITS;
  private coreHp = STARTING_CORE_HP;
  private readonly maxCoreHp = STARTING_CORE_HP;
  private coreHitFlash = 0;

  private wave = 0;
  private waveActive = false;
  private waveElapsed = 0;
  private spawnQueue: PendingSpawn[] = [];
  private autoWave = false;
  private autoWaveTimer = 0;

  private isPaused = false;
  private speed: GameSpeed = 1;
  private status: GameStatus = 'playing';
  private matchNumber: number = readCompletedMatches() + 1;
  private matchRecorded = false;

  // Selection & pointer state
  private hoverTile: GridCoord | null = null;
  private pendingPlacement: { col: number; row: number } | null = null;
  private isTouchDragging = false;
  private selectedBuildTower: TowerType | null = null;
  private selectedTowerId: string | null = null;

  // World entities
  private towers: PlacedTower[] = [];
  private enemies: EnemyEntity[] = [];
  private projectiles: Projectile[] = [];
  private beams: BeamEffect[] = [];
  private shockwaves: Shockwave[] = [];
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];
  private vulcanBarrelToggle = new Map<string, number>();
  private desertNpc: DesertNpcState | null = null;
  private desertNpcLineIndex = 0;

  // Run stats
  private stats = {
    enemiesDefeated: 0,
    towersBuilt: 0,
    totalCreditsEarned: STARTING_CREDITS,
    wavesCleared: 0,
  };

  constructor(canvas: HTMLCanvasElement, onHudUpdate: (hud: GameHudState) => void) {
    this.canvas = canvas;
    this.onHudUpdate = onHudUpdate;
    this.renderer = new Renderer(canvas);
  }

  public start(): void {
    if (this.rafId !== null) return;

    this.sound.setLyricListener((line) => {
      this.activeLyric = line;
      this.emitHudState();
    });
    this.sound.setMapMusic(this.currentMap.id);

    window.addEventListener('pointerdown', this.handleAudioUnlock, { passive: true });
    window.addEventListener('keydown', this.handleAudioUnlock);

    this.canvas.addEventListener('pointermove', this.handlePointerMove);
    this.canvas.addEventListener('pointerleave', this.handlePointerLeave);
    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    this.canvas.addEventListener('pointerup', this.handlePointerUp);
    this.canvas.addEventListener('pointercancel', this.handlePointerCancel);
    this.canvas.addEventListener('contextmenu', this.handleContextMenu);

    this.emitHudState();
    this.lastFrameTime = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    window.removeEventListener('pointerdown', this.handleAudioUnlock);
    window.removeEventListener('keydown', this.handleAudioUnlock);

    this.canvas.removeEventListener('pointermove', this.handlePointerMove);
    this.canvas.removeEventListener('pointerleave', this.handlePointerLeave);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    this.canvas.removeEventListener('pointerup', this.handlePointerUp);
    this.canvas.removeEventListener('pointercancel', this.handlePointerCancel);
    this.canvas.removeEventListener('contextmenu', this.handleContextMenu);

    this.sound.destroy();
  }

  public toggleSfxMute(): void {
    this.sound.unlock();
    this.sound.setSfxMuted(!this.sound.isSfxMuted());
    this.emitHudState();
  }

  public toggleMusicMute(): void {
    this.sound.unlock();
    this.sound.setMusicMuted(!this.sound.isMusicMuted());
    this.emitHudState();
  }

  public setMap(mapId: MapId): void {
    this.sound.unlock();
    if (mapId === this.currentMap.id) return;

    const oldMap = this.currentMap;
    const newMap = getMapConfig(mapId);
    const oldTotalLength = this.computePathLength(oldMap.points);
    const newTotalLength = this.computePathLength(newMap.points);

    this.currentMap = newMap;

    // Preserve all placed towers: first claim tiles of towers already on valid spots
    const occupied = new Set<string>();
    const toRelocate: PlacedTower[] = [];

    for (const tower of this.towers) {
      const key = `${tower.col},${tower.row}`;
      if (!isPathTileOnMap(newMap, tower.col, tower.row) && !occupied.has(key)) {
        occupied.add(key);
      } else {
        toRelocate.push(tower);
      }
    }

    // Relocate displaced towers to the nearest valid unoccupied buildable tile
    for (const tower of toRelocate) {
      const targetTile = this.findNearestBuildableTile(newMap, tower.col, tower.row, occupied);
      if (targetTile) {
        occupied.add(`${targetTile.col},${targetTile.row}`);
        const prevX = tower.x;
        const prevY = tower.y;
        const center = tileToCenter(targetTile);
        tower.col = targetTile.col;
        tower.row = targetTile.row;
        tower.x = center.x;
        tower.y = center.y;

        this.spawnParticles(prevX, prevY, '#00f0ff', 6, 70);
        this.spawnShockwave(center.x, center.y, TILE_SIZE * 0.85, '#00f0ff', 0.34, 0.2);
        this.spawnParticles(center.x, center.y, '#00f0ff', 10, 90);
      }
    }

    // Reposition active enemies proportionally along the new map path
    for (const enemy of this.enemies) {
      const t =
        oldTotalLength > 0
          ? Math.min(0.99, Math.max(0, enemy.distanceTraveled / oldTotalLength))
          : 0;
      const newDist = t * newTotalLength;
      const sample = this.samplePointAlongPath(newMap.points, newDist);
      enemy.x = sample.x;
      enemy.y = sample.y;
      enemy.waypointIndex = sample.waypointIndex;
      enemy.distanceTraveled = newDist;
      enemy.rotation = sample.rotation;
    }

    // Clear in-flight projectiles and transient beams cleanly
    this.projectiles = [];
    this.beams = [];
    this.pendingPlacement = null;
    this.isTouchDragging = false;

    if (newMap.id === 'desert') {
      this.desertNpc = this.createDesertNpc();
    } else {
      this.desertNpc = null;
    }

    this.sound.setMapMusic(mapId);
    this.emitHudState();
  }

  public selectBuildTower(type: TowerType | null): void {
    this.sound.unlock();
    if (this.status !== 'playing') return;
    this.pendingPlacement = null;
    this.isTouchDragging = false;
    if (this.selectedBuildTower === type) {
      this.selectedBuildTower = null;
    } else {
      this.selectedBuildTower = type;
      if (type !== null) {
        this.selectedTowerId = null;
      }
    }
    this.emitHudState();
  }

  public confirmPendingPlacement(): void {
    this.sound.unlock();
    if (this.status !== 'playing' || !this.pendingPlacement || !this.selectedBuildTower) return;

    const { col, row } = this.pendingPlacement;
    const cfg = TOWER_CONFIGS[this.selectedBuildTower];
    if (!this.canPlaceTowerAt(col, row)) return;
    if (this.credits < cfg.cost) {
      const center = tileToCenter({ col, row });
      this.spawnFloatingText(center.x, center.y - 10, 'INSUFFICIENT CREDITS', '#ef4444');
      return;
    }

    this.placeTowerAt({ col, row }, this.selectedBuildTower);
    this.pendingPlacement = null;
    this.isTouchDragging = false;
    this.hoverTile = null;
    this.emitHudState();
  }

  public cancelPendingPlacement(): void {
    if (this.pendingPlacement === null && !this.isTouchDragging) return;
    this.pendingPlacement = null;
    this.isTouchDragging = false;
    this.hoverTile = null;
    this.emitHudState();
  }

  public startNextWave(): void {
    this.sound.unlock();
    if (this.status !== 'playing') return;
    if (this.waveActive) return;
    if (this.wave >= WAVES.length) return;

    this.wave += 1;
    const waveCfg = WAVES[this.wave - 1];
    this.waveActive = true;
    this.waveElapsed = 0;
    this.autoWaveTimer = 0;
    this.spawnQueue = [];

    for (const group of waveCfg.groups) {
      for (let i = 0; i < group.count; i++) {
        this.spawnQueue.push({
          enemyType: group.enemyType,
          spawnTime: group.delay + i * group.interval,
        });
      }
    }
    this.spawnQueue.sort((a, b) => a.spawnTime - b.spawnTime);

    const hasBoss = waveCfg.groups.some((g) => Boolean(ENEMY_CONFIGS[g.enemyType].isBoss));
    this.sound.playWaveStart(hasBoss);

    this.emitHudState();
  }

  public togglePause(): void {
    if (this.status !== 'playing') return;
    this.isPaused = !this.isPaused;
    this.emitHudState();
  }

  public setSpeed(speed: GameSpeed): void {
    this.speed = speed;
    this.emitHudState();
  }

  public cycleSpeed(): void {
    const next: GameSpeed = this.speed === 1 ? 2 : this.speed === 2 ? 3 : 1;
    this.setSpeed(next);
  }

  public toggleAutoWave(): void {
    this.autoWave = !this.autoWave;
    if (this.autoWave && !this.waveActive && this.status === 'playing' && this.wave > 0 && this.wave < WAVES.length) {
      this.autoWaveTimer = AUTO_WAVE_DELAY;
    } else if (!this.autoWave) {
      this.autoWaveTimer = 0;
    }
    this.emitHudState();
  }

  public upgradeSelectedTower(): void {
    this.sound.unlock();
    if (this.status !== 'playing' || !this.selectedTowerId) return;
    const tower = this.towers.find((t) => t.id === this.selectedTowerId);
    if (!tower || tower.level === 3) return;

    const cfg = TOWER_CONFIGS[tower.type];
    const nextStats = tower.level === 1 ? cfg.levels[1] : cfg.levels[2];
    const cost = nextStats.upgradeCost ?? 0;
    if (this.credits < cost) return;

    this.credits -= cost;
    tower.level = (tower.level + 1) as 1 | 2 | 3;
    tower.totalInvested += cost;

    this.spawnShockwave(tower.x, tower.y, TILE_SIZE * 0.9, cfg.color, 0.35, 0.2);
    this.spawnParticles(tower.x, tower.y, cfg.color, 12, 95);
    this.spawnFloatingText(tower.x, tower.y - 18, `LVL ${tower.level}`, '#fde047');
    this.sound.playUpgradeTower();

    this.emitHudState();
  }

  private getEffectiveWeaponPower(stats: TowerLevelStats): number {
    let power = stats.damage * stats.fireRate;
    if (stats.splashRadius) {
      power *= 1 + stats.splashRadius * 0.65;
    }
    if (stats.chainTargets) {
      power *= 1 + (stats.chainTargets - 1) * 0.6;
    }
    if (stats.slowFactor) {
      power += stats.slowFactor * 140 * stats.range;
    }
    return power * (0.85 + stats.range * 0.06);
  }

  private getUpgradeEffectivenessScore(tower: PlacedTower, level: 1 | 2 | 3): number {
    const cfg = TOWER_CONFIGS[tower.type];
    const currStats = cfg.levels[level - 1];
    const nextStats = level === 1 ? cfg.levels[1] : cfg.levels[2];
    const currPower = this.getEffectiveWeaponPower(currStats);
    const nextPower = this.getEffectiveWeaponPower(nextStats);
    return nextPower + (nextPower - currPower) * 1.2 + tower.totalDamage * 0.35 + tower.kills * 18;
  }

  public upgradeAllAvailable(): void {
    this.sound.unlock();
    if (this.status !== 'playing') return;

    let upgradedAny = false;
    while (true) {
      let bestTower: PlacedTower | null = null;
      let bestScore = -Infinity;
      let bestCost = -Infinity;

      for (const tower of this.towers) {
        if (tower.level >= 3) continue;
        const cfg = TOWER_CONFIGS[tower.type];
        const nextStats = tower.level === 1 ? cfg.levels[1] : cfg.levels[2];
        const cost = nextStats.upgradeCost ?? 0;
        if (cost > this.credits) continue;
        const score = this.getUpgradeEffectivenessScore(tower, tower.level);
        if (score > bestScore || (score === bestScore && cost > bestCost)) {
          bestScore = score;
          bestCost = cost;
          bestTower = tower;
        }
      }

      if (!bestTower) break;

      this.credits -= bestCost;
      bestTower.level = (bestTower.level + 1) as 1 | 2 | 3;
      bestTower.totalInvested += bestCost;

      const isMax = bestTower.level === 3;
      const fxColor = isMax ? '#fbbf24' : '#7dd3fc';
      this.spawnShockwave(bestTower.x, bestTower.y, TILE_SIZE * (isMax ? 1.05 : 0.9), fxColor, 0.38, 0.22);
      this.spawnParticles(bestTower.x, bestTower.y, fxColor, isMax ? 16 : 12, 105);
      this.spawnFloatingText(
        bestTower.x,
        bestTower.y - 20,
        isMax ? '★ MAX' : 'LVL 2',
        isMax ? '#fde047' : '#e0f2fe'
      );
      upgradedAny = true;
    }

    if (!upgradedAny) return;
    this.sound.playUpgradeTower();
    this.emitHudState();
  }

  private computeUpgradableSummary(): { count: number; totalCost: number } {
    let remaining = this.credits;
    let count = 0;
    let totalCost = 0;
    const simLevels = this.towers.map((t) => ({ tower: t, level: t.level as 1 | 2 | 3 }));

    while (true) {
      let bestIdx = -1;
      let bestScore = -Infinity;
      let bestCost = -Infinity;

      for (let i = 0; i < simLevels.length; i++) {
        const item = simLevels[i];
        if (item.level >= 3) continue;
        const cfg = TOWER_CONFIGS[item.tower.type];
        const nextStats = item.level === 1 ? cfg.levels[1] : cfg.levels[2];
        const cost = nextStats.upgradeCost ?? 0;
        if (cost > remaining) continue;
        const score = this.getUpgradeEffectivenessScore(item.tower, item.level);
        if (score > bestScore || (score === bestScore && cost > bestCost)) {
          bestScore = score;
          bestCost = cost;
          bestIdx = i;
        }
      }

      if (bestIdx === -1) break;
      remaining -= bestCost;
      totalCost += bestCost;
      count += 1;
      simLevels[bestIdx].level = (simLevels[bestIdx].level + 1) as 1 | 2 | 3;
    }

    return { count, totalCost };
  }

  public sellSelectedTower(): void {
    this.sound.unlock();
    if (this.status !== 'playing' || !this.selectedTowerId) return;
    const index = this.towers.findIndex((t) => t.id === this.selectedTowerId);
    if (index === -1) return;

    const tower = this.towers[index];
    const refund = Math.round(tower.totalInvested * SELL_REFUND_RATIO);
    this.credits += refund;
    this.towers.splice(index, 1);
    this.vulcanBarrelToggle.delete(tower.id);
    this.selectedTowerId = null;

    this.spawnParticles(tower.x, tower.y, '#facc15', 14, 100);
    this.spawnFloatingText(tower.x, tower.y - 14, `+$${refund}`, '#facc15');
    this.sound.playSellTower();

    this.emitHudState();
  }

  public cycleSelectedTowerTargeting(): void {
    if (this.status !== 'playing' || !this.selectedTowerId) return;
    const tower = this.towers.find((t) => t.id === this.selectedTowerId);
    if (!tower) return;

    const idx = TARGETING_CYCLE.indexOf(tower.targeting);
    tower.targeting = TARGETING_CYCLE[(idx + 1) % TARGETING_CYCLE.length];
    this.emitHudState();
  }

  public cancelSelection(): void {
    if (
      this.selectedBuildTower !== null ||
      this.selectedTowerId !== null ||
      this.pendingPlacement !== null
    ) {
      this.selectedBuildTower = null;
      this.selectedTowerId = null;
      this.pendingPlacement = null;
      this.isTouchDragging = false;
      this.emitHudState();
    }
  }

  public restart(): void {
    this.credits = STARTING_CREDITS;
    this.coreHp = STARTING_CORE_HP;
    this.coreHitFlash = 0;

    this.wave = 0;
    this.waveActive = false;
    this.waveElapsed = 0;
    this.spawnQueue = [];
    this.autoWave = false;
    this.autoWaveTimer = 0;

    this.isPaused = false;
    this.speed = 1;
    this.status = 'playing';
    this.matchNumber = readCompletedMatches() + 1;
    this.matchRecorded = false;

    this.selectedBuildTower = null;
    this.selectedTowerId = null;
    this.pendingPlacement = null;
    this.isTouchDragging = false;
    this.hoverTile = null;

    this.towers = [];
    this.enemies = [];
    this.projectiles = [];
    this.beams = [];
    this.shockwaves = [];
    this.particles = [];
    this.floatingTexts = [];
    this.vulcanBarrelToggle.clear();
    this.desertNpc = this.currentMap.id === 'desert' ? this.createDesertNpc() : null;

    this.stats = {
      enemiesDefeated: 0,
      towersBuilt: 0,
      totalCreditsEarned: STARTING_CREDITS,
      wavesCleared: 0,
    };

    this.emitHudState();
  }

  public resetMatchScaling(): void {
    writeCompletedMatches(0);
    this.restart();
  }

  // --- Loop & Simulation ---

  private readonly loop = (timestamp: number): void => {
    const rawDt = Math.min(Math.max((timestamp - this.lastFrameTime) / 1000, 0), 0.05);
    this.lastFrameTime = timestamp;

    this.animTime += this.isPaused ? rawDt * 0.25 : rawDt;

    if (!this.isPaused && this.status === 'playing') {
      this.update(rawDt);
    }

    this.renderFrame();
    this.rafId = requestAnimationFrame(this.loop);
  };

  private update(dt: number): void {
    const enemyDt = dt * this.speed;
    let hudDirty = false;

    if (this.coreHitFlash > 0) {
      this.coreHitFlash = Math.max(0, this.coreHitFlash - dt * 3);
    }

    // Auto-wave countdown between waves
    if (!this.waveActive && this.autoWave && this.wave > 0 && this.wave < WAVES.length) {
      this.autoWaveTimer -= dt;
      if (this.autoWaveTimer <= 0) {
        this.startNextWave();
      }
    }

    // Spawn scheduled enemies
    if (this.waveActive) {
      this.waveElapsed += enemyDt;
      while (this.spawnQueue.length > 0 && this.spawnQueue[0].spawnTime <= this.waveElapsed) {
        const next = this.spawnQueue.shift()!;
        this.spawnEnemy(next.enemyType);
        hudDirty = true;
      }
    }

    // Update enemies
    if (this.updateEnemies(dt, enemyDt)) {
      hudDirty = true;
    }

    // Update towers
    if (this.status === 'playing') {
      if (this.updateTowers(dt)) {
        hudDirty = true;
      }
    }

    // Update projectiles
    if (this.updateProjectiles(dt)) {
      hudDirty = true;
    }

    // Update roaming/dueling Desert NPC Warrior
    if (this.currentMap.id === 'desert') {
      if (this.updateDesertNpc(dt)) {
        hudDirty = true;
      }
    }

    // Update visual effects
    this.updateEffects(dt);

    // Check wave completion
    if (
      this.waveActive &&
      this.status === 'playing' &&
      this.spawnQueue.length === 0 &&
      this.enemies.length === 0
    ) {
      this.handleWaveCleared();
      hudDirty = true;
    }

    // Throttled HUD sync during active waves for smooth boss HP / damage stats
    this.hudSyncAccumulator += dt;
    if (hudDirty || (this.waveActive && this.hudSyncAccumulator >= HUD_THROTTLE_INTERVAL)) {
      this.hudSyncAccumulator = 0;
      this.emitHudState();
    }
  }

  private spawnEnemy(type: EnemyType): void {
    const cfg = ENEMY_CONFIGS[type];
    const pathPoints = this.currentMap.points;
    const start = pathPoints[0];
    const next = pathPoints[1] ?? start;
    const scaledHp = Math.round(
      cfg.maxHp * getWaveHpMultiplier(this.wave) * getMatchHpMultiplier(this.matchNumber)
    );

    const enemy: EnemyEntity = {
      id: `enemy_${this.idCounter++}`,
      type,
      x: start.x,
      y: start.y,
      hp: scaledHp,
      maxHp: scaledHp,
      baseSpeed: cfg.speed,
      bounty: cfg.bounty,
      coreDamage: cfg.coreDamage,
      radius: cfg.radius,
      color: cfg.color,
      glowColor: cfg.glowColor,
      isBoss: Boolean(cfg.isBoss),
      waypointIndex: 1,
      distanceTraveled: 0,
      slowTimer: 0,
      slowFactor: 0,
      hitFlash: 0,
      rotation: Math.atan2(next.y - start.y, next.x - start.x),
    };

    this.enemies.push(enemy);
    this.spawnParticles(start.x, start.y, cfg.color, enemy.isBoss ? 14 : 5, 70);
  }

  private updateEnemies(dt: number, enemyDt: number): boolean {
    let stateChanged = false;

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const enemy = this.enemies[i];

      if (enemy.slowTimer > 0) {
        enemy.slowTimer = Math.max(0, enemy.slowTimer - dt);
        if (enemy.slowTimer === 0) {
          enemy.slowFactor = 0;
        }
      }
      if (enemy.hitFlash > 0) {
        enemy.hitFlash = Math.max(0, enemy.hitFlash - dt * 5.5);
      }

      const pathPoints = this.currentMap.points;
      const slowMult = enemy.slowTimer > 0 ? Math.max(0.2, 1 - enemy.slowFactor) : 1;
      let remainingMove = enemy.baseSpeed * slowMult * enemyDt;

      while (remainingMove > 0 && enemy.waypointIndex < pathPoints.length) {
        const target = pathPoints[enemy.waypointIndex];
        const dx = target.x - enemy.x;
        const dy = target.y - enemy.y;
        const dist = Math.hypot(dx, dy);

        if (dist <= remainingMove) {
          enemy.x = target.x;
          enemy.y = target.y;
          enemy.distanceTraveled += dist;
          remainingMove -= dist;
          enemy.waypointIndex += 1;
        } else {
          const inv = 1 / dist;
          enemy.x += dx * inv * remainingMove;
          enemy.y += dy * inv * remainingMove;
          enemy.distanceTraveled += remainingMove;
          enemy.rotation = Math.atan2(dy, dx);
          remainingMove = 0;
        }
      }

      if (enemy.waypointIndex >= pathPoints.length) {
        this.handleEnemyReachedCore(enemy);
        this.enemies.splice(i, 1);
        stateChanged = true;
      }
    }

    return stateChanged;
  }

  private handleEnemyReachedCore(enemy: EnemyEntity): void {
    this.coreHp = Math.max(0, this.coreHp - enemy.coreDamage);
    this.coreHitFlash = 1;
    this.sound.playCoreHit();

    const coreCenter = tileToCenter(this.currentMap.coreTile);
    this.spawnShockwave(coreCenter.x, coreCenter.y, TILE_SIZE * 1.15, '#ff2a5f', 0.4, 0.25);
    this.spawnParticles(coreCenter.x, coreCenter.y, '#ff2a5f', 16, 130);
    this.spawnFloatingText(coreCenter.x, coreCenter.y - 20, `-${enemy.coreDamage} CORE`, '#ff2a5f');

    if (this.coreHp <= 0 && this.status === 'playing') {
      this.status = 'defeat';
      this.recordMatchCompletion();
      this.waveActive = false;
      this.selectedBuildTower = null;
      this.pendingPlacement = null;
      this.isTouchDragging = false;
      this.sound.playDefeat();
    }
  }

  private updateTowers(dt: number): boolean {
    let stateChanged = false;

    for (const tower of this.towers) {
      if (tower.recoil > 0) {
        tower.recoil = Math.max(0, tower.recoil - dt * 4.5);
      }
      if (tower.cooldown > 0) {
        tower.cooldown = Math.max(0, tower.cooldown - dt);
      }

      const cfg = TOWER_CONFIGS[tower.type];
      const stats = cfg.levels[tower.level - 1];
      const rangePx = stats.range * TILE_SIZE;

      if (tower.type === 'cryo') {
        if (tower.cooldown <= 0) {
          const inRange = this.getEnemiesInRange(tower.x, tower.y, rangePx);
          if (inRange.length > 0) {
            tower.cooldown = 1 / stats.fireRate;
            tower.recoil = 1;
            this.sound.playTowerFire(tower.type);
            this.fireCryoPulse(tower, inRange, stats.damage, rangePx, stats.slowFactor ?? 0.4, stats.slowDuration ?? 2.2);
            stateChanged = true;
          }
        }
        continue;
      }

      const target = this.selectTarget(tower, rangePx);
      if (!target) continue;

      const desiredAngle = Math.atan2(target.y - tower.y, target.x - tower.x);
      tower.angle = desiredAngle;

      if (tower.cooldown <= 0) {
        tower.cooldown = 1 / stats.fireRate;
        tower.recoil = 1;
        this.sound.playTowerFire(tower.type);

        if (tower.type === 'railgun') {
          this.fireRailgun(tower, target, stats.damage, cfg.color);
          stateChanged = true;
        } else if (tower.type === 'tesla') {
          this.fireTeslaChain(
            tower,
            target,
            stats.damage,
            stats.chainTargets ?? 3,
            (stats.chainRange ?? 2.4) * TILE_SIZE,
            cfg.color
          );
          stateChanged = true;
        } else if (tower.type === 'laser') {
          this.fireLaser(tower, target, stats.damage, cfg.color);
          stateChanged = true;
        } else {
          this.spawnProjectile(
            tower,
            target,
            stats.damage,
            stats.projectileSpeed,
            (stats.splashRadius ?? 0) * TILE_SIZE,
            cfg.color
          );
        }
      }
    }

    return stateChanged;
  }

  private getEnemiesInRange(x: number, y: number, rangePx: number): EnemyEntity[] {
    const rangeSq = rangePx * rangePx;
    const result: EnemyEntity[] = [];
    for (const enemy of this.enemies) {
      const dx = enemy.x - x;
      const dy = enemy.y - y;
      if (dx * dx + dy * dy <= rangeSq) {
        result.push(enemy);
      }
    }
    return result;
  }

  private selectTarget(tower: PlacedTower, rangePx: number): EnemyEntity | null {
    const rangeSq = rangePx * rangePx;
    let best: EnemyEntity | null = null;
    let bestMetric = tower.targeting === 'closest' ? Infinity : -Infinity;

    for (const enemy of this.enemies) {
      const dx = enemy.x - tower.x;
      const dy = enemy.y - tower.y;
      const distSq = dx * dx + dy * dy;
      if (distSq > rangeSq) continue;

      if (tower.targeting === 'first') {
        if (enemy.distanceTraveled > bestMetric) {
          bestMetric = enemy.distanceTraveled;
          best = enemy;
        }
      } else if (tower.targeting === 'strongest') {
        if (
          enemy.hp > bestMetric ||
          (enemy.hp === bestMetric && best && enemy.distanceTraveled > best.distanceTraveled)
        ) {
          bestMetric = enemy.hp;
          best = enemy;
        }
      } else {
        if (distSq < bestMetric) {
          bestMetric = distSq;
          best = enemy;
        }
      }
    }

    return best;
  }

  private fireRailgun(tower: PlacedTower, target: EnemyEntity, damage: number, color: string): void {
    const muzzleOffset = 18 + tower.level * 2;
    const x1 = tower.x + Math.cos(tower.angle) * muzzleOffset;
    const y1 = tower.y + Math.sin(tower.angle) * muzzleOffset;

    this.beams.push({
      x1,
      y1,
      x2: target.x,
      y2: target.y,
      color,
      life: 0.22,
      maxLife: 0.22,
      width: 2.2 + tower.level * 0.7,
    });

    this.spawnParticles(target.x, target.y, color, 8, 120);
    this.applyDamage(target, damage, tower);
  }

  private fireTeslaChain(
    tower: PlacedTower,
    primaryTarget: EnemyEntity,
    damage: number,
    maxTargets: number,
    chainRangePx: number,
    color: string
  ): void {
    const visited = new Set<string>();
    let currentTarget: EnemyEntity | null = primaryTarget;
    let prevX = tower.x;
    let prevY = tower.y;
    let currentDamage = damage;
    let hits = 0;

    while (currentTarget && hits < maxTargets) {
      visited.add(currentTarget.id);
      const tx = currentTarget.x;
      const ty = currentTarget.y;

      const beamWidth = Math.max(1.3, 2.2 + tower.level * 0.35 - hits * 0.22);
      this.spawnLightningArc(prevX, prevY, tx, ty, color, beamWidth, 0.16);
      this.spawnParticles(tx, ty, '#c084fc', hits === 0 ? 7 : 4, 95);

      this.applyDamage(currentTarget, Math.round(currentDamage), tower);

      prevX = tx;
      prevY = ty;
      currentDamage *= 0.85;
      hits += 1;

      if (hits >= maxTargets) break;

      // Find nearest unvisited alive enemy within chainRangePx of previous target
      let nextTarget: EnemyEntity | null = null;
      let bestDistSq = chainRangePx * chainRangePx;
      for (const candidate of this.enemies) {
        if (visited.has(candidate.id) || candidate.hp <= 0) continue;
        const dx = candidate.x - prevX;
        const dy = candidate.y - prevY;
        const dSq = dx * dx + dy * dy;
        if (dSq <= bestDistSq) {
          bestDistSq = dSq;
          nextTarget = candidate;
        }
      }
      currentTarget = nextTarget;
    }
  }

  private spawnLightningArc(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    color: string,
    width: number,
    duration: number
  ): void {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const dist = Math.hypot(dx, dy);
    const segments = Math.max(2, Math.min(5, Math.round(dist / 36)));
    const nx = dist > 0 ? -dy / dist : 0;
    const ny = dist > 0 ? dx / dist : 0;
    const jitterAmp = Math.min(12, Math.max(5, dist * 0.11));

    let curX = x1;
    let curY = y1;
    for (let s = 1; s <= segments; s++) {
      const t = s / segments;
      let nextX = x1 + dx * t;
      let nextY = y1 + dy * t;
      if (s < segments) {
        const offset = (Math.random() * 2 - 1) * jitterAmp;
        nextX += nx * offset;
        nextY += ny * offset;
      }
      this.beams.push({
        x1: curX,
        y1: curY,
        x2: nextX,
        y2: nextY,
        color,
        life: duration,
        maxLife: duration,
        width,
      });
      curX = nextX;
      curY = nextY;
    }
  }

  private fireLaser(tower: PlacedTower, target: EnemyEntity, damage: number, color: string): void {
    const muzzleOffset = 15 + tower.level;
    const x1 = tower.x + Math.cos(tower.angle) * muzzleOffset;
    const y1 = tower.y + Math.sin(tower.angle) * muzzleOffset;

    this.beams.push({
      x1,
      y1,
      x2: target.x,
      y2: target.y,
      color,
      life: 0.12,
      maxLife: 0.12,
      width: 1.6 + tower.level * 0.45,
    });

    this.spawnParticles(target.x, target.y, '#34d399', 4, 85);
    this.applyDamage(target, damage, tower);
  }

  private fireCryoPulse(
    tower: PlacedTower,
    targets: EnemyEntity[],
    damage: number,
    rangePx: number,
    slowFactor: number,
    slowDuration: number
  ): void {
    this.spawnShockwave(tower.x, tower.y, rangePx, '#38bdf8', 0.36, 0.16);

    for (const enemy of targets) {
      if (enemy.slowTimer <= 0 || slowFactor >= enemy.slowFactor) {
        enemy.slowFactor = slowFactor;
      }
      enemy.slowTimer = Math.max(enemy.slowTimer, slowDuration);
      this.spawnParticles(enemy.x, enemy.y, '#7dd3fc', 3, 45);
      this.applyDamage(enemy, damage, tower);
    }
  }

  private spawnProjectile(
    tower: PlacedTower,
    target: EnemyEntity,
    damage: number,
    speed: number,
    splashRadius: number,
    color: string
  ): void {
    const muzzleOffset = tower.type === 'vulcan' ? 18 : tower.type === 'nova' ? 17 : 16;
    let lateralOffset = 0;
    if (tower.type === 'vulcan') {
      const prev = this.vulcanBarrelToggle.get(tower.id) ?? 1;
      const side = prev > 0 ? -1 : 1;
      this.vulcanBarrelToggle.set(tower.id, side);
      lateralOffset = side * 4.5;
    }

    const cos = Math.cos(tower.angle);
    const sin = Math.sin(tower.angle);
    const startX = tower.x + cos * muzzleOffset - sin * lateralOffset;
    const startY = tower.y + sin * muzzleOffset + cos * lateralOffset;

    const dx = target.x - startX;
    const dy = target.y - startY;
    const dist = Math.hypot(dx, dy) || 1;

    this.projectiles.push({
      id: `proj_${this.idCounter++}`,
      towerId: tower.id,
      towerType: tower.type,
      x: startX,
      y: startY,
      vx: (dx / dist) * speed,
      vy: (dy / dist) * speed,
      targetId: target.id,
      targetX: target.x,
      targetY: target.y,
      speed,
      damage,
      splashRadius,
      color,
      trail: [{ x: startX, y: startY }],
    });
  }

  private updateProjectiles(dt: number): boolean {
    let stateChanged = false;

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const proj = this.projectiles[i];
      const liveTarget = this.enemies.find((e) => e.id === proj.targetId);

      if (liveTarget) {
        proj.targetX = liveTarget.x;
        proj.targetY = liveTarget.y;
      }

      const dx = proj.targetX - proj.x;
      const dy = proj.targetY - proj.y;
      const dist = Math.hypot(dx, dy);
      const step = proj.speed * dt;

      if (dist <= step + 6) {
        proj.x = proj.targetX;
        proj.y = proj.targetY;
        const sourceTower = this.towers.find((t) => t.id === proj.towerId) ?? null;

        if (proj.splashRadius > 0) {
          this.detonateSplash(proj, sourceTower);
        } else {
          const hitEnemy = liveTarget ?? this.findNearestEnemy(proj.x, proj.y, 18);
          if (hitEnemy) {
            this.applyDamage(hitEnemy, proj.damage, sourceTower);
          }
          this.spawnParticles(proj.x, proj.y, proj.color, 5, 85);
        }

        this.projectiles.splice(i, 1);
        stateChanged = true;
      } else {
        const inv = 1 / dist;
        proj.vx = dx * inv * proj.speed;
        proj.vy = dy * inv * proj.speed;
        proj.x += proj.vx * dt;
        proj.y += proj.vy * dt;

        proj.trail.push({ x: proj.x, y: proj.y });
        if (proj.trail.length > 7) {
          proj.trail.shift();
        }
      }
    }

    return stateChanged;
  }

  private detonateSplash(proj: Projectile, sourceTower: PlacedTower | null): void {
    this.sound.playExplosion(proj.towerType === 'nova');
    if (proj.towerType === 'nova') {
      this.spawnShockwave(proj.x, proj.y, proj.splashRadius, proj.color, 0.44, 0.28);
      this.spawnShockwave(proj.x, proj.y, proj.splashRadius * 0.62, '#fef08a', 0.28, 0.34);
      this.spawnParticles(proj.x, proj.y, proj.color, 18, 195);
      this.spawnParticles(proj.x, proj.y, '#fef08a', 10, 145);
    } else {
      this.spawnShockwave(proj.x, proj.y, proj.splashRadius, proj.color, 0.34, 0.24);
      this.spawnParticles(proj.x, proj.y, proj.color, 16, 150);
    }

    // Copy snapshot because applyDamage may remove defeated enemies
    const candidates = [...this.enemies];
    for (const enemy of candidates) {
      const dist = Math.hypot(enemy.x - proj.x, enemy.y - proj.y);
      if (dist <= proj.splashRadius + enemy.radius) {
        this.applyDamage(enemy, proj.damage, sourceTower);
      }
    }
  }

  private findNearestEnemy(x: number, y: number, maxDist: number): EnemyEntity | null {
    let best: EnemyEntity | null = null;
    let bestDistSq = maxDist * maxDist;
    for (const enemy of this.enemies) {
      const dx = enemy.x - x;
      const dy = enemy.y - y;
      const dSq = dx * dx + dy * dy;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        best = enemy;
      }
    }
    return best;
  }

  private applyDamage(enemy: EnemyEntity, amount: number, sourceTower: PlacedTower | null): void {
    if (enemy.hp <= 0) return;

    const dealt = Math.min(enemy.hp, amount);
    enemy.hp -= amount;
    enemy.hitFlash = 1;

    if (sourceTower) {
      sourceTower.totalDamage += Math.round(dealt);
    }

    if (enemy.hp <= 0) {
      const idx = this.enemies.indexOf(enemy);
      if (idx !== -1) {
        this.enemies.splice(idx, 1);
      }

      if (sourceTower) {
        sourceTower.kills += 1;
      }

      this.credits += enemy.bounty;
      this.stats.enemiesDefeated += 1;
      this.stats.totalCreditsEarned += enemy.bounty;
      this.sound.playEnemyDeath(enemy.isBoss);

      const burstCount = enemy.isBoss ? 34 : enemy.type === 'juggernaut' ? 18 : 10;
      this.spawnParticles(enemy.x, enemy.y, enemy.color, burstCount, enemy.isBoss ? 190 : 120);
      if (enemy.isBoss) {
        this.spawnShockwave(enemy.x, enemy.y, TILE_SIZE * 1.8, enemy.color, 0.55, 0.25);
      }
      this.spawnFloatingText(enemy.x, enemy.y - enemy.radius - 4, `+$${enemy.bounty}`, '#facc15');
    }
  }

  private handleWaveCleared(): void {
    this.waveActive = false;
    this.stats.wavesCleared += 1;

    const waveCfg = WAVES[this.wave - 1];
    if (waveCfg && waveCfg.clearBonus > 0) {
      this.credits += waveCfg.clearBonus;
      this.stats.totalCreditsEarned += waveCfg.clearBonus;
      const coreCenter = tileToCenter(this.currentMap.coreTile);
      this.spawnFloatingText(
        coreCenter.x - 16,
        coreCenter.y - 26,
        `+$${waveCfg.clearBonus} CLEAR`,
        '#00f0ff'
      );
    }

    if (this.wave >= WAVES.length) {
      this.status = 'victory';
      this.recordMatchCompletion();
      this.selectedBuildTower = null;
      this.pendingPlacement = null;
      this.isTouchDragging = false;
      this.sound.playVictory();
    } else if (this.autoWave) {
      this.autoWaveTimer = AUTO_WAVE_DELAY;
    }
  }

  private recordMatchCompletion(): void {
    if (this.matchRecorded) return;
    this.matchRecorded = true;
    writeCompletedMatches(this.matchNumber);
  }

  private updateEffects(dt: number): void {
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      b.life -= dt;
      if (b.life <= 0) {
        this.beams.splice(i, 1);
      }
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      if (sw.life <= 0) {
        this.shockwaves.splice(i, 1);
      } else {
        const progress = 1 - sw.life / sw.maxLife;
        sw.radius = sw.maxRadius * (0.15 + 0.85 * Math.sqrt(progress));
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
      } else {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.94;
        p.vy *= 0.94;
      }
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      if (ft.life <= 0) {
        this.floatingTexts.splice(i, 1);
      } else {
        ft.y -= 28 * dt;
      }
    }
  }

  private spawnShockwave(
    x: number,
    y: number,
    maxRadius: number,
    color: string,
    duration: number,
    fillAlpha: number
  ): void {
    this.shockwaves.push({
      x,
      y,
      radius: maxRadius * 0.15,
      maxRadius,
      color,
      life: duration,
      maxLife: duration,
      fillAlpha,
    });
  }

  private spawnParticles(x: number, y: number, color: string, count: number, maxSpeed: number): void {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = (0.25 + Math.random() * 0.75) * maxSpeed;
      const maxLife = 0.22 + Math.random() * 0.34;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 1.6 + Math.random() * 2.4,
        color,
        life: maxLife,
        maxLife,
      });
    }
  }

  private spawnFloatingText(x: number, y: number, text: string, color: string): void {
    this.floatingTexts.push({
      x,
      y,
      text,
      color,
      life: 0.95,
      maxLife: 0.95,
    });
  }

  // --- Roaming Desert NPC Warrior ---

  private createDesertNpc(): DesertNpcState {
    const startX = 320 + Math.random() * 320;
    const startY = 180 + Math.random() * 210;
    const target = this.pickDesertNpcTarget(startX, startY);
    return {
      x: startX,
      y: startY,
      targetX: target.x,
      targetY: target.y,
      facing: target.x >= startX ? 1 : -1,
      walkPhase: 0,
      hp: DESERT_NPC_MAX_HP,
      maxHp: DESERT_NPC_MAX_HP,
      mode: 'walking',
      modeTimer: 5.5 + Math.random() * 2.5,
      meanMugLine: DESERT_NPC_MEAN_MUG_LINES[0],
      dustTimer: 0.2,
      duelEnemyId: null,
      attackCooldown: 0,
      duelCooldown: 2.5,
      slashTimer: 0,
      slashAngle: 0,
      respawnTimer: 0,
      hitFlash: 0,
    };
  }

  private pickDesertNpcTarget(fromX: number, fromY: number): Point {
    for (let attempt = 0; attempt < 12; attempt++) {
      const x = DESERT_NPC_MIN_X + Math.random() * (DESERT_NPC_MAX_X - DESERT_NPC_MIN_X);
      const y = DESERT_NPC_MIN_Y + Math.random() * (DESERT_NPC_MAX_Y - DESERT_NPC_MIN_Y);
      if (Math.hypot(x - fromX, y - fromY) >= 130) {
        return { x, y };
      }
    }
    return {
      x: DESERT_NPC_MIN_X + Math.random() * (DESERT_NPC_MAX_X - DESERT_NPC_MIN_X),
      y: DESERT_NPC_MIN_Y + Math.random() * (DESERT_NPC_MAX_Y - DESERT_NPC_MIN_Y),
    };
  }

  private updateDesertNpc(dt: number): boolean {
    if (!this.desertNpc) {
      this.desertNpc = this.createDesertNpc();
    }
    const npc = this.desertNpc;

    if (npc.duelCooldown > 0) {
      npc.duelCooldown = Math.max(0, npc.duelCooldown - dt);
    }
    if (npc.slashTimer > 0) {
      npc.slashTimer = Math.max(0, npc.slashTimer - dt);
    }
    if (npc.hitFlash > 0) {
      npc.hitFlash = Math.max(0, npc.hitFlash - dt * 5);
    }

    // Respawning after falling in combat
    if (npc.mode === 'respawning') {
      npc.respawnTimer -= dt;
      if (npc.respawnTimer <= 0) {
        npc.hp = npc.maxHp;
        npc.x = 120 + Math.random() * 720;
        npc.y = 100 + Math.random() * 360;
        const nextTarget = this.pickDesertNpcTarget(npc.x, npc.y);
        npc.targetX = nextTarget.x;
        npc.targetY = nextTarget.y;
        npc.facing = nextTarget.x >= npc.x ? 1 : -1;
        npc.mode = 'walking';
        npc.modeTimer = 5 + Math.random() * 3;
        npc.duelCooldown = 4;
        npc.duelEnemyId = null;

        this.spawnShockwave(npc.x, npc.y, 34, '#fbbf24', 0.38, 0.22);
        this.spawnParticles(npc.x, npc.y, '#e6c08a', 14, 95);
        this.spawnFloatingText(npc.x, npc.y - 22, "I'M BACK!", '#fde047');
      }
      return false;
    }

    // Sprinting toward a challenged enemy
    if (npc.mode === 'charging') {
      const target = this.enemies.find((e) => e.id === npc.duelEnemyId && e.hp > 0);
      if (!target) {
        npc.duelEnemyId = null;
        npc.mode = 'walking';
        npc.modeTimer = 4 + Math.random() * 3;
        npc.duelCooldown = 3;
        return false;
      }

      const dx = target.x - npc.x;
      const dy = target.y - npc.y;
      const dist = Math.hypot(dx, dy);
      if (Math.abs(dx) > 0.5) {
        npc.facing = dx >= 0 ? 1 : -1;
      }
      npc.slashAngle = Math.atan2(dy, dx);

      if (dist <= DESERT_NPC_MELEE_RANGE) {
        npc.mode = 'fighting';
        npc.attackCooldown = 0.1;
        return false;
      }

      const step = Math.min(dist, DESERT_NPC_CHARGE_SPEED * dt);
      const inv = 1 / dist;
      const vx = dx * inv;
      const vy = dy * inv;
      npc.x += vx * step;
      npc.y += vy * step;
      npc.walkPhase += dt * 13.5;

      // Rapid sand dust cloud behind his sprint
      npc.dustTimer -= dt;
      if (npc.dustTimer <= 0) {
        npc.dustTimer = 0.09;
        for (let i = 0; i < 2; i++) {
          const maxLife = 0.28 + Math.random() * 0.18;
          this.particles.push({
            x: npc.x - vx * 7 + (Math.random() - 0.5) * 4,
            y: npc.y + 12 + (Math.random() - 0.5) * 3,
            vx: -vx * (22 + Math.random() * 20) + (Math.random() - 0.5) * 16,
            vy: -vy * (12 + Math.random() * 10) - (6 + Math.random() * 10),
            size: 2.1 + Math.random() * 1.8,
            color: i === 0 ? '#f3d5a5' : '#d97706',
            life: maxLife,
            maxLife,
          });
        }
      }
      return false;
    }

    // Trading melee blows to the death
    if (npc.mode === 'fighting') {
      const target = this.enemies.find((e) => e.id === npc.duelEnemyId && e.hp > 0);
      if (!target) {
        npc.duelEnemyId = null;
        npc.mode = 'walking';
        npc.modeTimer = 5.5 + Math.random() * 2.5;
        npc.duelCooldown = 10 + Math.random() * 5;
        return false;
      }

      const dx = target.x - npc.x;
      const dy = target.y - npc.y;
      const dist = Math.hypot(dx, dy);
      if (Math.abs(dx) > 0.5) {
        npc.facing = dx >= 0 ? 1 : -1;
      }
      npc.slashAngle = Math.atan2(dy, dx);

      // Keep melee lock if enemy drifts slightly
      if (dist > 22) {
        const step = Math.min(dist - 18, DESERT_NPC_CHARGE_SPEED * dt);
        const inv = 1 / dist;
        npc.x += dx * inv * step;
        npc.y += dy * inv * step;
        npc.walkPhase += dt * 10;
      }

      // Heavily slow dueling enemy to 0.2x speed while locked in combat
      target.slowFactor = Math.max(target.slowFactor, 0.8);
      target.slowTimer = Math.max(target.slowTimer, 0.3);

      npc.attackCooldown -= dt;
      if (npc.attackCooldown <= 0) {
        npc.attackCooldown = DESERT_NPC_ATTACK_INTERVAL;
        npc.slashTimer = 0.26;
        this.sound.playWarriorSlash();

        const clashX = (npc.x + target.x) * 0.5;
        const clashY = (npc.y + target.y) * 0.5;
        this.spawnParticles(clashX, clashY, '#fef08a', 8, 130);
        this.spawnParticles(clashX, clashY, '#f97316', 5, 105);
        this.spawnShockwave(clashX, clashY, 20, '#fbbf24', 0.18, 0.15);

        // Warrior strikes enemy
        this.applyDamage(target, DESERT_NPC_WARRIOR_DMG, null);
        this.spawnFloatingText(
          target.x + (Math.random() - 0.5) * 10,
          target.y - target.radius - 12,
          `-${DESERT_NPC_WARRIOR_DMG}`,
          '#fef08a'
        );

        if (target.hp <= 0) {
          this.sound.playWarriorWin();
          const quip =
            DESERT_NPC_VICTORY_QUIPS[
              Math.floor(Math.random() * DESERT_NPC_VICTORY_QUIPS.length)
            ];
          this.spawnFloatingText(npc.x, npc.y - 28, quip, '#fde047');
          npc.duelEnemyId = null;
          npc.mode = 'walking';
          npc.modeTimer = 5.5 + Math.random() * 2.5;
          npc.duelCooldown = 10 + Math.random() * 5;
          return true;
        }

        // Enemy counter-strikes warrior
        const enemyDmg =
          target.type === 'juggernaut' || target.isBoss
            ? DESERT_NPC_HEAVY_ENEMY_DMG
            : DESERT_NPC_ENEMY_DMG;
        npc.hp = Math.max(0, npc.hp - enemyDmg);
        npc.hitFlash = 1;
        this.spawnParticles(npc.x, npc.y - 4, '#ef4444', 7, 115);
        this.spawnFloatingText(
          npc.x + (Math.random() - 0.5) * 10,
          npc.y - 26,
          `-${enemyDmg}`,
          '#ff5c7c'
        );

        if (npc.hp <= 0) {
          this.sound.playWarriorDefeat();
          // Dramatic warrior defeat burst
          this.spawnShockwave(npc.x, npc.y, 44, '#f97316', 0.45, 0.25);
          this.spawnParticles(npc.x, npc.y, '#e6c08a', 20, 145);
          this.spawnParticles(npc.x, npc.y, '#ef4444', 12, 130);
          this.spawnParticles(npc.x, npc.y, '#fde047', 10, 120);
          this.spawnFloatingText(npc.x, npc.y - 20, "I'll be back...", '#fca5a5');
          npc.duelEnemyId = null;
          npc.mode = 'respawning';
          npc.respawnTimer = DESERT_NPC_RESPAWN_TIME;
          return false;
        }
      }
      return false;
    }

    npc.modeTimer -= dt;

    if (npc.mode === 'mean_mug') {
      if (npc.modeTimer <= 0) {
        npc.mode = 'walking';
        npc.modeTimer = 6 + Math.random() * 3;
        const nextTarget = this.pickDesertNpcTarget(npc.x, npc.y);
        npc.targetX = nextTarget.x;
        npc.targetY = nextTarget.y;
        if (Math.abs(nextTarget.x - npc.x) > 1) {
          npc.facing = nextTarget.x >= npc.x ? 1 : -1;
        }
      }
      return false;
    }

    // Slowly regenerate HP while walking
    if (npc.hp < npc.maxHp) {
      npc.hp = Math.min(npc.maxHp, npc.hp + DESERT_NPC_HP_REGEN_PER_SEC * dt);
    }

    // Look for an enemy within 240px to challenge to a duel
    if (npc.duelCooldown <= 0 && this.enemies.length > 0) {
      let nearest: EnemyEntity | null = null;
      let bestDistSq = DESERT_NPC_ENGAGE_RANGE * DESERT_NPC_ENGAGE_RANGE;
      for (const enemy of this.enemies) {
        if (enemy.hp <= 0) continue;
        const dx = enemy.x - npc.x;
        const dy = enemy.y - npc.y;
        const dSq = dx * dx + dy * dy;
        if (dSq <= bestDistSq) {
          bestDistSq = dSq;
          nearest = enemy;
        }
      }

      if (nearest) {
        npc.mode = 'charging';
        npc.duelEnemyId = nearest.id;
        this.sound.playWarriorCharge();
        if (Math.abs(nearest.x - npc.x) > 0.5) {
          npc.facing = nearest.x >= npc.x ? 1 : -1;
        }
        npc.slashAngle = Math.atan2(nearest.y - npc.y, nearest.x - npc.x);
        const cry =
          DESERT_NPC_BATTLE_CRIES[Math.floor(Math.random() * DESERT_NPC_BATTLE_CRIES.length)];
        this.spawnFloatingText(npc.x, npc.y - 26, cry, '#fbbf24');
        this.spawnParticles(npc.x, npc.y + 10, '#f3d5a5', 8, 80);
        return false;
      }
    }

    // Trigger occasional mean-mug pause
    if (npc.modeTimer <= 0) {
      npc.mode = 'mean_mug';
      npc.modeTimer = DESERT_NPC_MEAN_MUG_DURATION;
      npc.meanMugLine =
        DESERT_NPC_MEAN_MUG_LINES[this.desertNpcLineIndex % DESERT_NPC_MEAN_MUG_LINES.length];
      this.desertNpcLineIndex = (this.desertNpcLineIndex + 1) % DESERT_NPC_MEAN_MUG_LINES.length;
      this.sound.playWarriorMeanMug();
      return false;
    }

    // Walk toward patrol destination
    const dx = npc.targetX - npc.x;
    const dy = npc.targetY - npc.y;
    const dist = Math.hypot(dx, dy);

    if (dist <= 10) {
      const nextTarget = this.pickDesertNpcTarget(npc.x, npc.y);
      npc.targetX = nextTarget.x;
      npc.targetY = nextTarget.y;
    } else {
      const step = Math.min(dist, DESERT_NPC_SPEED * dt);
      const inv = 1 / dist;
      const vx = dx * inv;
      const vy = dy * inv;
      npc.x += vx * step;
      npc.y += vy * step;
      if (Math.abs(dx) > 0.5) {
        npc.facing = dx >= 0 ? 1 : -1;
      }
      npc.walkPhase += dt * 7.5;

      // Kick up tiny sand dust puffs behind his boots
      npc.dustTimer -= dt;
      if (npc.dustTimer <= 0) {
        npc.dustTimer = 0.22 + Math.random() * 0.1;
        const footX = npc.x - vx * 6 + (Math.random() - 0.5) * 4;
        const footY = npc.y + 13 + (Math.random() - 0.5) * 3;
        for (let i = 0; i < 2; i++) {
          const maxLife = 0.35 + Math.random() * 0.22;
          this.particles.push({
            x: footX,
            y: footY,
            vx: -vx * (10 + Math.random() * 14) + (Math.random() - 0.5) * 14,
            vy: -vy * (6 + Math.random() * 8) - (4 + Math.random() * 10),
            size: 1.8 + Math.random() * 1.8,
            color: i === 0 ? '#e6c08a' : '#c99356',
            life: maxLife,
            maxLife,
          });
        }
      }
    }

    return false;
  }

  // --- Pointer Input ---

  private getCanvasPointFromEvent(event: PointerEvent, yOffsetPx = 0): Point | null {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;

    const scaleX = CANVAS_WIDTH / rect.width;
    const scaleY = CANVAS_HEIGHT / rect.height;
    const x = (event.clientX - rect.left) * scaleX;
    const rawY = (event.clientY - rect.top) * scaleY;
    const y =
      yOffsetPx !== 0 && rawY >= 0 && rawY < CANVAS_HEIGHT
        ? Math.max(0, Math.min(CANVAS_HEIGHT - 1, rawY + yOffsetPx))
        : rawY + yOffsetPx;

    return { x, y };
  }

  private getGridCoordFromEvent(event: PointerEvent, yOffsetPx = 0): GridCoord | null {
    const pt = this.getCanvasPointFromEvent(event, yOffsetPx);
    if (!pt) return null;

    const col = Math.floor(pt.x / TILE_SIZE);
    const row = Math.floor(pt.y / TILE_SIZE);
    if (!isInsideGrid(col, row)) return null;
    return { col, row };
  }

  private placeTowerAt(coord: GridCoord, type: TowerType): PlacedTower {
    const cfg = TOWER_CONFIGS[type];
    const center = tileToCenter(coord);
    const newTower: PlacedTower = {
      id: `tower_${this.idCounter++}`,
      type,
      col: coord.col,
      row: coord.row,
      x: center.x,
      y: center.y,
      level: 1,
      totalInvested: cfg.cost,
      cooldown: 0,
      angle: -Math.PI / 2,
      recoil: 0,
      kills: 0,
      totalDamage: 0,
      targeting: 'first',
    };

    this.credits -= cfg.cost;
    this.stats.towersBuilt += 1;
    this.towers.push(newTower);

    this.spawnShockwave(center.x, center.y, TILE_SIZE * 0.75, cfg.color, 0.28, 0.18);
    this.spawnParticles(center.x, center.y, cfg.color, 10, 80);
    this.sound.playPlaceTower();

    // Keep build tool selected if player can still afford another; otherwise select placed tower
    if (this.credits < cfg.cost) {
      this.selectedBuildTower = null;
      this.selectedTowerId = newTower.id;
    }

    return newTower;
  }

  private canPlaceTowerAt(col: number, row: number): boolean {
    if (!isInsideGrid(col, row)) return false;
    if (isPathTileOnMap(this.currentMap, col, row)) return false;
    return !this.towers.some((t) => t.col === col && t.row === row);
  }

  private computePathLength(points: Point[]): number {
    let total = 0;
    for (let i = 0; i < points.length - 1; i++) {
      total += Math.hypot(points[i + 1].x - points[i].x, points[i + 1].y - points[i].y);
    }
    return total;
  }

  private samplePointAlongPath(
    points: Point[],
    distance: number
  ): { x: number; y: number; waypointIndex: number; rotation: number } {
    if (points.length === 0) {
      return { x: 0, y: 0, waypointIndex: 1, rotation: 0 };
    }
    if (points.length === 1) {
      return { x: points[0].x, y: points[0].y, waypointIndex: 1, rotation: 0 };
    }

    let accum = 0;
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[i];
      const p1 = points[i + 1];
      const dx = p1.x - p0.x;
      const dy = p1.y - p0.y;
      const segLen = Math.hypot(dx, dy);

      if (accum + segLen >= distance || i === points.length - 2) {
        const segT = segLen > 0 ? Math.min(1, Math.max(0, (distance - accum) / segLen)) : 0;
        return {
          x: p0.x + dx * segT,
          y: p0.y + dy * segT,
          waypointIndex: i + 1,
          rotation: Math.atan2(dy, dx),
        };
      }
      accum += segLen;
    }

    const last = points[points.length - 1];
    const prev = points[points.length - 2];
    return {
      x: last.x,
      y: last.y,
      waypointIndex: points.length - 1,
      rotation: Math.atan2(last.y - prev.y, last.x - prev.x),
    };
  }

  private findNearestBuildableTile(
    map: MapConfig,
    originCol: number,
    originRow: number,
    occupied: Set<string>
  ): GridCoord | null {
    let best: GridCoord | null = null;
    let bestEuclidSq = Infinity;
    let bestManhattan = Infinity;

    for (let row = 0; row < GRID_ROWS; row++) {
      for (let col = 0; col < GRID_COLS; col++) {
        if (isPathTileOnMap(map, col, row)) continue;
        if (occupied.has(`${col},${row}`)) continue;

        const dc = col - originCol;
        const dr = row - originRow;
        const euclidSq = dc * dc + dr * dr;
        const manhattan = Math.abs(dc) + Math.abs(dr);

        if (
          euclidSq < bestEuclidSq ||
          (euclidSq === bestEuclidSq && manhattan < bestManhattan)
        ) {
          bestEuclidSq = euclidSq;
          bestManhattan = manhattan;
          best = { col, row };
        }
      }
    }

    return best;
  }

  private readonly handleAudioUnlock = (): void => {
    this.sound.unlock();
  };

  private readonly handlePointerMove = (event: PointerEvent): void => {
    if (event.pointerType !== 'mouse') {
      event.preventDefault();
      if (!this.isTouchDragging || !this.selectedBuildTower || this.status !== 'playing') return;

      const coord = this.getGridCoordFromEvent(event, -28);
      if (!coord) return;

      this.hoverTile = coord;
      if (
        !this.pendingPlacement ||
        this.pendingPlacement.col !== coord.col ||
        this.pendingPlacement.row !== coord.row
      ) {
        this.pendingPlacement = { col: coord.col, row: coord.row };
        this.emitHudState();
      }
      return;
    }

    this.hoverTile = this.getGridCoordFromEvent(event);
  };

  private readonly handlePointerLeave = (event: PointerEvent): void => {
    if (event.pointerType === 'mouse' || !this.pendingPlacement) {
      this.hoverTile = null;
    }
  };

  private readonly handlePointerUp = (event: PointerEvent): void => {
    if (event.pointerType !== 'mouse') {
      event.preventDefault();
      if (this.isTouchDragging) {
        this.isTouchDragging = false;
        try {
          if (this.canvas.hasPointerCapture?.(event.pointerId)) {
            this.canvas.releasePointerCapture(event.pointerId);
          }
        } catch {
          // Ignore capture release errors on detached pointers
        }
      }
    }
  };

  private readonly handlePointerCancel = (event: PointerEvent): void => {
    if (event.pointerType !== 'mouse') {
      event.preventDefault();
      this.isTouchDragging = false;
      try {
        if (this.canvas.hasPointerCapture?.(event.pointerId)) {
          this.canvas.releasePointerCapture(event.pointerId);
        }
      } catch {
        // Ignore capture release errors on detached pointers
      }
    }
  };

  private readonly handleContextMenu = (event: MouseEvent): void => {
    event.preventDefault();
    this.cancelSelection();
  };

  private readonly handlePointerDown = (event: PointerEvent): void => {
    if (event.pointerType !== 'mouse') {
      event.preventDefault();
      if (this.status !== 'playing') return;

      if (this.selectedBuildTower) {
        const rawCoord = this.getGridCoordFromEvent(event, 0);
        const offsetCoord = this.getGridCoordFromEvent(event, -28);

        // Double-tap same pending tile (either directly on the ghost or at the same finger spot) = fast place
        if (this.pendingPlacement) {
          const matchesPending =
            (rawCoord &&
              rawCoord.col === this.pendingPlacement.col &&
              rawCoord.row === this.pendingPlacement.row) ||
            (offsetCoord &&
              offsetCoord.col === this.pendingPlacement.col &&
              offsetCoord.row === this.pendingPlacement.row);

          if (
            matchesPending &&
            this.canPlaceTowerAt(this.pendingPlacement.col, this.pendingPlacement.row)
          ) {
            this.isTouchDragging = false;
            this.confirmPendingPlacement();
            return;
          }
        }

        const coord = offsetCoord ?? rawCoord;
        if (!coord) return;

        try {
          this.canvas.setPointerCapture?.(event.pointerId);
        } catch {
          // Ignore pointer capture errors on unsupported devices
        }
        this.isTouchDragging = true;
        this.hoverTile = coord;
        this.pendingPlacement = { col: coord.col, row: coord.row };
        this.emitHudState();
        return;
      }

      // Touch inspection when no build tower is selected (with finger forgiveness radius)
      const pt = this.getCanvasPointFromEvent(event, 0);
      if (!pt) return;
      const coord = this.getGridCoordFromEvent(event, 0);
      let existingTower = coord
        ? this.towers.find((t) => t.col === coord.col && t.row === coord.row)
        : undefined;

      if (!existingTower) {
        const maxDist = 0.65 * TILE_SIZE;
        let bestDistSq = maxDist * maxDist;
        for (const tower of this.towers) {
          const dx = tower.x - pt.x;
          const dy = tower.y - pt.y;
          const dSq = dx * dx + dy * dy;
          if (dSq <= bestDistSq) {
            bestDistSq = dSq;
            existingTower = tower;
          }
        }
      }

      this.selectedTowerId = existingTower ? existingTower.id : null;
      this.emitHudState();
      return;
    }

    // Mouse: preserve existing 1-click instant placement & hover preview
    if (event.button === 2) {
      this.cancelSelection();
      return;
    }
    if (event.button !== 0 || this.status !== 'playing') return;

    const coord = this.getGridCoordFromEvent(event);
    if (!coord) return;

    const existingTower = this.towers.find((t) => t.col === coord.col && t.row === coord.row);

    if (this.selectedBuildTower) {
      if (existingTower) {
        // Clicking an existing tower switches to inspecting it
        this.selectedBuildTower = null;
        this.pendingPlacement = null;
        this.selectedTowerId = existingTower.id;
        this.emitHudState();
        return;
      }

      const cfg = TOWER_CONFIGS[this.selectedBuildTower];
      if (!this.canPlaceTowerAt(coord.col, coord.row)) return;
      if (this.credits < cfg.cost) {
        const center = tileToCenter(coord);
        this.spawnFloatingText(center.x, center.y - 10, 'INSUFFICIENT CREDITS', '#ef4444');
        return;
      }

      this.placeTowerAt(coord, this.selectedBuildTower);
      this.pendingPlacement = null;
      this.emitHudState();
      return;
    }

    if (existingTower) {
      this.selectedTowerId = existingTower.id;
    } else {
      this.selectedTowerId = null;
    }
    this.emitHudState();
  };

  // --- Rendering & HUD ---

  private renderFrame(): void {
    const activePending = this.selectedBuildTower ? this.pendingPlacement : null;
    const previewTile = activePending ?? this.hoverTile;
    const canPlaceAtHover =
      previewTile !== null && this.canPlaceTowerAt(previewTile.col, previewTile.row);
    const canAffordBuild =
      this.selectedBuildTower !== null && this.credits >= TOWER_CONFIGS[this.selectedBuildTower].cost;

    this.renderer.render({
      time: this.animTime,
      map: this.currentMap,
      towers: this.towers,
      enemies: this.enemies,
      projectiles: this.projectiles,
      beams: this.beams,
      shockwaves: this.shockwaves,
      particles: this.particles,
      floatingTexts: this.floatingTexts,
      hoverTile: this.hoverTile,
      pendingPlacement: activePending,
      selectedBuildTower: this.selectedBuildTower,
      canPlaceAtHover,
      canAffordBuild,
      selectedTowerId: this.selectedTowerId,
      coreHp: this.coreHp,
      maxCoreHp: this.maxCoreHp,
      coreHitFlash: this.coreHitFlash,
      waveActive: this.waveActive,
      isPaused: this.isPaused,
      desertNpc: this.currentMap.id === 'desert' ? this.desertNpc : null,
    });
  }

  private buildSelectedTowerInfo(): SelectedTowerInfo | null {
    if (!this.selectedTowerId) return null;
    const tower = this.towers.find((t) => t.id === this.selectedTowerId);
    if (!tower) return null;

    const cfg = TOWER_CONFIGS[tower.type];
    const current = cfg.levels[tower.level - 1];
    const next = tower.level === 1 ? cfg.levels[1] : tower.level === 2 ? cfg.levels[2] : null;

    return {
      id: tower.id,
      type: tower.type,
      level: tower.level,
      damage: current.damage,
      range: current.range,
      fireRate: current.fireRate,
      splashRadius: current.splashRadius,
      slowFactor: current.slowFactor,
      chainTargets: current.chainTargets,
      chainRange: current.chainRange,
      upgradeCost: next?.upgradeCost ?? null,
      nextLevelStats: next,
      sellRefund: Math.round(tower.totalInvested * SELL_REFUND_RATIO),
      kills: tower.kills,
      totalDamage: tower.totalDamage,
      targeting: tower.targeting,
    };
  }

  private buildBossInfo(): { name: string; hp: number; maxHp: number } | null {
    let leadingBoss: EnemyEntity | null = null;
    for (const enemy of this.enemies) {
      if (!enemy.isBoss) continue;
      if (!leadingBoss || enemy.distanceTraveled > leadingBoss.distanceTraveled) {
        leadingBoss = enemy;
      }
    }
    if (!leadingBoss) return null;

    return {
      name: ENEMY_CONFIGS[leadingBoss.type].name,
      hp: Math.max(0, Math.ceil(leadingBoss.hp)),
      maxHp: leadingBoss.maxHp,
    };
  }

  private emitHudState(): void {
    const nextWaveCfg = WAVES[this.wave];
    let pendingPlacementHud: GameHudState['pendingPlacement'] = null;
    if (this.pendingPlacement && this.selectedBuildTower) {
      const cost = TOWER_CONFIGS[this.selectedBuildTower].cost;
      pendingPlacementHud = {
        col: this.pendingPlacement.col,
        row: this.pendingPlacement.row,
        type: this.selectedBuildTower,
        valid:
          this.canPlaceTowerAt(this.pendingPlacement.col, this.pendingPlacement.row) &&
          this.credits >= cost,
        cost,
      };
    }

    const upgradable = this.computeUpgradableSummary();

    this.onHudUpdate({
      mapId: this.currentMap.id,
      credits: this.credits,
      coreHp: this.coreHp,
      maxCoreHp: this.maxCoreHp,
      wave: this.wave,
      totalWaves: WAVES.length,
      waveActive: this.waveActive,
      waveEnemiesRemaining: this.enemies.length + this.spawnQueue.length,
      isPaused: this.isPaused,
      speed: this.speed,
      autoWave: this.autoWave,
      status: this.status,
      selectedBuildTower: this.selectedBuildTower,
      pendingPlacement: pendingPlacementHud,
      selectedTower: this.buildSelectedTowerInfo(),
      upgradableCount: upgradable.count,
      upgradableTotalCost: upgradable.totalCost,
      nextWaveTitle: nextWaveCfg?.title ?? null,
      nextWaveBonus: nextWaveCfg?.clearBonus ?? 0,
      nextWavePreview: buildWavePreview(nextWaveCfg),
      bossInfo: this.buildBossInfo(),
      sfxMuted: this.sound.isSfxMuted(),
      musicMuted: this.sound.isMusicMuted(),
      activeLyric: this.activeLyric,
      matchNumber: this.matchNumber,
      matchHpMultiplier: getMatchHpMultiplier(this.matchNumber),
      stats: { ...this.stats },
    });
  }
}
