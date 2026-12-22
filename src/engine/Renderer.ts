import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  GRID_COLS,
  GRID_ROWS,
  TILE_SIZE,
  tileToCenter,
} from '../config/map';
import { TOWER_CONFIGS } from '../config/towers';
import {
  BeamEffect,
  EnemyEntity,
  FloatingText,
  GridCoord,
  MapConfig,
  MapId,
  Particle,
  PlacedTower,
  Point,
  Projectile,
  Shockwave,
  TowerType,
} from '../types/game';
import type { DesertNpcState } from './GameEngine';

export interface RenderState {
  time: number;
  map: MapConfig;
  towers: PlacedTower[];
  enemies: EnemyEntity[];
  projectiles: Projectile[];
  beams: BeamEffect[];
  shockwaves: Shockwave[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  hoverTile: GridCoord | null;
  pendingPlacement: GridCoord | null;
  selectedBuildTower: TowerType | null;
  canPlaceAtHover: boolean;
  canAffordBuild: boolean;
  selectedTowerId: string | null;
  coreHp: number;
  maxCoreHp: number;
  coreHitFlash: number;
  waveActive: boolean;
  isPaused: boolean;
  desertNpc: DesertNpcState | null;
}

interface PathSegment {
  start: Point;
  end: Point;
  length: number;
  cumulativeStart: number;
  angle: number;
}

interface DesertProp {
  kind: 'cactus' | 'boulder' | 'scrub';
  x: number;
  y: number;
  scale: number;
  flip: 1 | -1;
  variant: number;
}

export class Renderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private dpr = 1;
  private cachedMapId: MapId | null = null;
  private pathSegments: PathSegment[] = [];
  private totalPathLength = 0;
  private desertProps: DesertProp[] = [];

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Failed to acquire 2D canvas rendering context');
    }
    this.ctx = context;

    this.syncCanvasResolution();
  }

  private syncMapPathCache(map: MapConfig): void {
    if (this.cachedMapId === map.id) return;
    this.cachedMapId = map.id;
    this.pathSegments = [];

    let accum = 0;
    for (let i = 0; i < map.points.length - 1; i++) {
      const start = map.points[i];
      const end = map.points[i + 1];
      const dx = end.x - start.x;
      const dy = end.y - start.y;
      const length = Math.hypot(dx, dy);
      this.pathSegments.push({
        start,
        end,
        length,
        cumulativeStart: accum,
        angle: Math.atan2(dy, dx),
      });
      accum += length;
    }
    this.totalPathLength = accum;
    this.desertProps = map.theme === 'desert' ? this.buildDesertProps(map) : [];
  }

  private buildDesertProps(map: MapConfig): DesertProp[] {
    const props: DesertProp[] = [];
    for (let row = 0; row < GRID_ROWS; row++) {
      for (let col = 0; col < GRID_COLS; col++) {
        if (map.pathTileSet.has(`${col},${row}`)) continue;

        // Deterministic hash per tile so desert scenery stays stable
        const h1 = Math.sin(col * 127.1 + row * 311.7) * 43758.5453;
        const r1 = h1 - Math.floor(h1);
        if (r1 > 0.24) continue;

        const h2 = Math.sin(col * 269.5 + row * 183.3) * 43758.5453;
        const r2 = h2 - Math.floor(h2);
        const h3 = Math.sin(col * 419.2 + row * 97.1) * 43758.5453;
        const r3 = h3 - Math.floor(h3);

        const kind: DesertProp['kind'] =
          r2 < 0.36 ? 'cactus' : r2 < 0.68 ? 'boulder' : 'scrub';
        const offsetX = 11 + r3 * (TILE_SIZE - 22);
        const offsetY = 12 + ((r1 * 4.17) % 1) * (TILE_SIZE - 22);

        props.push({
          kind,
          x: col * TILE_SIZE + offsetX,
          y: row * TILE_SIZE + offsetY,
          scale: 0.78 + r3 * 0.36,
          flip: r2 > 0.5 ? 1 : -1,
          variant: Math.floor(r3 * 3),
        });
      }
    }
    return props;
  }

  private syncCanvasResolution(): void {
    const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(CANVAS_WIDTH * nextDpr);
    const targetH = Math.round(CANVAS_HEIGHT * nextDpr);
    if (this.canvas.width !== targetW || this.canvas.height !== targetH || this.dpr !== nextDpr) {
      this.dpr = nextDpr;
      this.canvas.width = targetW;
      this.canvas.height = targetH;
    }
  }

  public render(state: RenderState): void {
    this.syncCanvasResolution();
    this.syncMapPathCache(state.map);
    const ctx = this.ctx;

    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    const isDesert = state.map.theme === 'desert';

    if (isDesert) {
      this.drawDesertBackground(ctx);
      this.drawDesertGrid(ctx);
      this.drawDesertProps(ctx);
      this.drawDesertPath(ctx, state.map, state.time);
      this.drawDesertSpawnPortal(ctx, state.map.spawnTile, state.time);
      this.drawDesertDefenseCore(
        ctx,
        state.map.coreTile,
        state.time,
        state.coreHp,
        state.maxCoreHp,
        state.coreHitFlash
      );
    } else {
      this.drawBackground(ctx);
      this.drawGrid(ctx);
      this.drawPath(ctx, state.map, state.time);
      this.drawSpawnPortal(ctx, state.map.spawnTile, state.time);
      this.drawDefenseCore(
        ctx,
        state.map.coreTile,
        state.time,
        state.coreHp,
        state.maxCoreHp,
        state.coreHitFlash
      );
    }

    this.drawSelectionAndHoverUnderlay(ctx, state);
    this.drawShockwaves(ctx, state.shockwaves);
    this.drawTowers(ctx, state.towers, state.selectedTowerId, state.time);
    this.drawBuildGhost(ctx, state);
    this.drawEnemies(ctx, state.enemies, state.time);
    this.drawBeams(ctx, state.beams);
    this.drawProjectiles(ctx, state.projectiles);
    this.drawParticles(ctx, state.particles);
    if (state.desertNpc) {
      this.drawDesertNpc(ctx, state.desertNpc, state.time);
    }
    this.drawFloatingTexts(ctx, state.floatingTexts);

    if (state.isPaused) {
      this.drawPausedOverlay(ctx);
    }

    ctx.restore();
  }

  private drawBackground(ctx: CanvasRenderingContext2D): void {
    const bgGrad = ctx.createRadialGradient(
      CANVAS_WIDTH * 0.5,
      CANVAS_HEIGHT * 0.5,
      40,
      CANVAS_WIDTH * 0.5,
      CANVAS_HEIGHT * 0.5,
      CANVAS_WIDTH * 0.72
    );
    bgGrad.addColorStop(0, '#0b1224');
    bgGrad.addColorStop(0.6, '#070c18');
    bgGrad.addColorStop(1, '#04070f');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  }

  private drawDesertBackground(ctx: CanvasRenderingContext2D): void {
    // Rich warm sunlit ochre/amber sand gradient
    const sandGrad = ctx.createRadialGradient(
      CANVAS_WIDTH * 0.28,
      CANVAS_HEIGHT * 0.22,
      30,
      CANVAS_WIDTH * 0.5,
      CANVAS_HEIGHT * 0.52,
      CANVAS_WIDTH * 0.78
    );
    sandGrad.addColorStop(0, '#c28546');
    sandGrad.addColorStop(0.55, '#a86a32');
    sandGrad.addColorStop(1, '#8f5426');
    ctx.fillStyle = sandGrad;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // Subtle windswept dune contour arcs
    ctx.save();
    const dunes: Array<{ y: number; amp: number; phase: number; shadow: boolean }> = [
      { y: 68, amp: 24, phase: 0.2, shadow: false },
      { y: 158, amp: 30, phase: 1.4, shadow: true },
      { y: 256, amp: 26, phase: 2.6, shadow: false },
      { y: 362, amp: 34, phase: 0.9, shadow: true },
      { y: 468, amp: 28, phase: 2.1, shadow: false },
      { y: 544, amp: 20, phase: 3.1, shadow: true },
    ];

    for (const d of dunes) {
      ctx.beginPath();
      ctx.moveTo(-20, d.y);
      ctx.bezierCurveTo(
        CANVAS_WIDTH * 0.3,
        d.y - d.amp * Math.cos(d.phase),
        CANVAS_WIDTH * 0.68,
        d.y + d.amp * Math.sin(d.phase),
        CANVAS_WIDTH + 20,
        d.y - d.amp * 0.35
      );
      // Warm sunlit crest highlight
      ctx.strokeStyle = 'rgba(248, 212, 152, 0.19)';
      ctx.lineWidth = 3.5;
      ctx.stroke();

      // Soft dune slope shadow right beneath the crest
      ctx.beginPath();
      ctx.moveTo(-20, d.y + 4);
      ctx.bezierCurveTo(
        CANVAS_WIDTH * 0.3,
        d.y + 4 - d.amp * Math.cos(d.phase),
        CANVAS_WIDTH * 0.68,
        d.y + 4 + d.amp * Math.sin(d.phase),
        CANVAS_WIDTH + 20,
        d.y + 4 - d.amp * 0.35
      );
      ctx.strokeStyle = d.shadow ? 'rgba(92, 46, 16, 0.16)' : 'rgba(110, 58, 22, 0.1)';
      ctx.lineWidth = 7;
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawDesertGrid(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.strokeStyle = 'rgba(72, 36, 12, 0.15)';
    ctx.lineWidth = 1;

    ctx.beginPath();
    for (let c = 0; c <= GRID_COLS; c++) {
      const x = c * TILE_SIZE + 0.5;
      ctx.moveTo(x, 0);
      ctx.lineTo(x, CANVAS_HEIGHT);
    }
    for (let r = 0; r <= GRID_ROWS; r++) {
      const y = r * TILE_SIZE + 0.5;
      ctx.moveTo(0, y);
      ctx.lineTo(CANVAS_WIDTH, y);
    }
    ctx.stroke();

    // Subtle sunlit tactical node pips at tile intersections
    ctx.fillStyle = 'rgba(255, 236, 196, 0.32)';
    for (let c = 1; c < GRID_COLS; c++) {
      for (let r = 1; r < GRID_ROWS; r++) {
        ctx.fillRect(c * TILE_SIZE - 0.75, r * TILE_SIZE - 0.75, 1.5, 1.5);
      }
    }
    ctx.restore();
  }

  private drawDesertProps(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    for (const prop of this.desertProps) {
      ctx.save();
      ctx.translate(prop.x, prop.y);
      ctx.scale(prop.scale * prop.flip, prop.scale);

      if (prop.kind === 'cactus') {
        // Soft ground shadow
        ctx.fillStyle = 'rgba(76, 38, 14, 0.26)';
        ctx.beginPath();
        ctx.ellipse(2, 6, 7, 2.8, 0, 0, Math.PI * 2);
        ctx.fill();

        // Main saguaro trunk
        ctx.fillStyle = '#4c7c3e';
        ctx.strokeStyle = '#2f5226';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(-2.6, -10, 5.2, 16, 2.5);
        ctx.fill();
        ctx.stroke();

        // Left arm
        ctx.beginPath();
        ctx.moveTo(-2.4, -1);
        ctx.lineTo(-6.5, -1);
        ctx.lineTo(-6.5, -6.5);
        ctx.lineWidth = 3.2;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = '#4c7c3e';
        ctx.stroke();

        // Right arm (on two of three variants)
        if (prop.variant !== 0) {
          ctx.beginPath();
          ctx.moveTo(2.4, -3);
          ctx.lineTo(6.2, -3);
          ctx.lineTo(6.2, -8);
          ctx.stroke();
        }

        // Sunlit rib highlight
        ctx.strokeStyle = 'rgba(154, 210, 126, 0.48)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-0.6, -8.5);
        ctx.lineTo(-0.6, 4.5);
        ctx.stroke();
      } else if (prop.kind === 'boulder') {
        // Warm sandstone desert rock cluster
        ctx.fillStyle = 'rgba(76, 38, 14, 0.28)';
        ctx.beginPath();
        ctx.ellipse(1.5, 4.5, 9.5, 3.8, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#7c4520';
        ctx.strokeStyle = '#522b11';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-8, 3);
        ctx.lineTo(-5.5, -4);
        ctx.lineTo(1.5, -5.5);
        ctx.lineTo(7.5, -1);
        ctx.lineTo(6.5, 4);
        ctx.lineTo(-5, 4.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Sunlit top sandstone facet
        ctx.fillStyle = '#b47441';
        ctx.beginPath();
        ctx.moveTo(-5.2, -3.5);
        ctx.lineTo(1.2, -5);
        ctx.lineTo(5.2, -1.5);
        ctx.lineTo(-1.2, -0.5);
        ctx.closePath();
        ctx.fill();
      } else {
        // Dry desert scrub tuft
        ctx.fillStyle = 'rgba(76, 38, 14, 0.2)';
        ctx.beginPath();
        ctx.ellipse(0, 3.5, 6.5, 2.2, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#73582c';
        ctx.lineWidth = 1.4;
        ctx.lineCap = 'round';
        const blades = [
          [-6, -3],
          [-3, -6.5],
          [0.5, -7],
          [4, -5.5],
          [6.5, -2.5],
        ];
        for (const [bx, by] of blades) {
          ctx.beginPath();
          ctx.moveTo(0, 3);
          ctx.quadraticCurveTo(bx * 0.4, by * 0.3, bx, by);
          ctx.stroke();
        }
        ctx.strokeStyle = '#a68444';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, 3);
        ctx.lineTo(-2, -5.5);
        ctx.moveTo(0, 3);
        ctx.lineTo(2.5, -5);
        ctx.stroke();
      }

      ctx.restore();
    }
    ctx.restore();
  }

  private drawDesertPath(ctx: CanvasRenderingContext2D, map: MapConfig, time: number): void {
    const points = map.points;
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // Darkened canyon rim border
    this.traceCircuitPath(ctx, points);
    ctx.strokeStyle = '#4c2410';
    ctx.lineWidth = TILE_SIZE - 3;
    ctx.stroke();

    // Terracotta sandstone canyon walls
    this.traceCircuitPath(ctx, points);
    ctx.strokeStyle = '#7d3f1d';
    ctx.lineWidth = TILE_SIZE - 7;
    ctx.stroke();

    // Inner dusty terracotta canyon floor
    this.traceCircuitPath(ctx, points);
    ctx.strokeStyle = '#9c5428';
    ctx.lineWidth = TILE_SIZE - 13;
    ctx.stroke();

    // Soft sun-baked center dust trail
    this.traceCircuitPath(ctx, points);
    ctx.strokeStyle = 'rgba(236, 184, 118, 0.22)';
    ctx.lineWidth = 6;
    ctx.stroke();

    this.traceCircuitPath(ctx, points);
    ctx.strokeStyle = 'rgba(253, 224, 138, 0.32)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Warm golden wind/chevron directional pulses flowing from spawn to core
    const pulseSpacing = 120;
    const pulseSpeed = 72;
    const count = Math.ceil(this.totalPathLength / pulseSpacing);
    const offset = (time * pulseSpeed) % pulseSpacing;

    for (let i = 0; i < count; i++) {
      const dist = i * pulseSpacing + offset;
      if (dist < 18 || dist > this.totalPathLength - 18) continue;
      const sample = this.samplePath(dist);
      if (!sample) continue;

      ctx.save();
      ctx.translate(sample.x, sample.y);
      ctx.rotate(sample.angle);

      const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, 15);
      glow.addColorStop(0, 'rgba(251, 191, 36, 0.52)');
      glow.addColorStop(1, 'rgba(251, 191, 36, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.fill();

      // Subtle trailing wind wisps
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.45)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-13, -3.5);
      ctx.lineTo(-6, -3.5);
      ctx.moveTo(-13, 3.5);
      ctx.lineTo(-6, 3.5);
      ctx.stroke();

      // Golden directional chevron
      ctx.strokeStyle = 'rgba(254, 243, 199, 0.92)';
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.moveTo(-6, -5);
      ctx.lineTo(4.5, 0);
      ctx.lineTo(-6, 5);
      ctx.stroke();

      ctx.restore();
    }

    ctx.restore();
  }

  private drawDesertSpawnPortal(
    ctx: CanvasRenderingContext2D,
    spawnTile: GridCoord,
    time: number
  ): void {
    const center = tileToCenter(spawnTile);
    ctx.save();
    ctx.translate(center.x, center.y);

    // Desert ambush gate crimson-amber dust aura
    const pulse = 0.88 + Math.sin(time * 4) * 0.12;
    const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, 24 * pulse);
    aura.addColorStop(0, 'rgba(234, 88, 12, 0.65)');
    aura.addColorStop(0.55, 'rgba(185, 28, 28, 0.28)');
    aura.addColorStop(1, 'rgba(185, 28, 28, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, 24 * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Sandstone ambush gate stone pillars (top & bottom)
    ctx.fillStyle = '#5c2c12';
    ctx.strokeStyle = '#c27b40';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(-14, -20, 28, 6, 2);
    ctx.roundRect(-14, 14, 28, 6, 2);
    ctx.fill();
    ctx.stroke();

    // Rotating amber-crimson war sigil ring
    ctx.save();
    ctx.rotate(time * 1.3);
    ctx.strokeStyle = '#f97316';
    ctx.lineWidth = 2.2;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.arc(0, 0, 14.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Inner counter-rotating ember vortex
    ctx.save();
    ctx.rotate(-time * 2.1);
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(0, 0, 8.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Fiery ambush core
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(0, 0, 2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private drawDesertDefenseCore(
    ctx: CanvasRenderingContext2D,
    coreTile: GridCoord,
    time: number,
    coreHp: number,
    maxCoreHp: number,
    coreHitFlash: number
  ): void {
    const center = tileToCenter(coreTile);
    const hpRatio = maxCoreHp > 0 ? Math.max(0, coreHp / maxCoreHp) : 0;
    const oasisColor =
      coreHitFlash > 0.2
        ? '#ef4444'
        : hpRatio > 0.5
        ? '#2dd4bf'
        : hpRatio > 0.25
        ? '#facc15'
        : '#ef4444';

    ctx.save();
    ctx.translate(center.x, center.y);

    // Warm sunlit oasis glow
    const pulse = 0.92 + Math.sin(time * 3) * 0.08;
    const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, 27 * pulse);
    aura.addColorStop(
      0,
      coreHitFlash > 0.2 ? 'rgba(239, 68, 68, 0.7)' : 'rgba(45, 212, 191, 0.55)'
    );
    aura.addColorStop(0.65, 'rgba(251, 191, 36, 0.18)');
    aura.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, 27 * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Fortified sandstone & bronze octagonal bunker walls
    this.traceRegularPolygon(ctx, 0, 0, 19, 8);
    ctx.fillStyle = '#6c3b19';
    ctx.fill();
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Inner recessed stone basin
    this.traceRegularPolygon(ctx, 0, 0, 14, 8);
    ctx.fillStyle = '#3b2110';
    ctx.fill();
    ctx.strokeStyle = oasisColor;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Luminous sunlit oasis water / crystal core
    ctx.save();
    ctx.rotate(time * 0.7);
    this.traceRegularPolygon(ctx, 0, 0, 9.5, 6);
    ctx.fillStyle = oasisColor;
    ctx.globalAlpha = 0.88;
    ctx.fill();
    ctx.restore();

    // Shimmering center jewel
    ctx.fillStyle = '#fef9c3';
    ctx.beginPath();
    ctx.arc(0, 0, 3.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private drawGrid(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.065)';
    ctx.lineWidth = 1;

    ctx.beginPath();
    for (let c = 0; c <= GRID_COLS; c++) {
      const x = c * TILE_SIZE + 0.5;
      ctx.moveTo(x, 0);
      ctx.lineTo(x, CANVAS_HEIGHT);
    }
    for (let r = 0; r <= GRID_ROWS; r++) {
      const y = r * TILE_SIZE + 0.5;
      ctx.moveTo(0, y);
      ctx.lineTo(CANVAS_WIDTH, y);
    }
    ctx.stroke();

    // Subtle tactical node dots at tile intersections
    ctx.fillStyle = 'rgba(0, 240, 255, 0.14)';
    for (let c = 1; c < GRID_COLS; c++) {
      for (let r = 1; r < GRID_ROWS; r++) {
        ctx.fillRect(c * TILE_SIZE - 0.75, r * TILE_SIZE - 0.75, 1.5, 1.5);
      }
    }
    ctx.restore();
  }

  private traceCircuitPath(ctx: CanvasRenderingContext2D, points: Point[]): void {
    if (points.length === 0) return;
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) {
      ctx.lineTo(points[i].x, points[i].y);
    }
  }

  private drawPath(ctx: CanvasRenderingContext2D, map: MapConfig, time: number): void {
    const points = map.points;
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // Outer recessed circuit bed
    this.traceCircuitPath(ctx, points);
    ctx.strokeStyle = '#0f1930';
    ctx.lineWidth = TILE_SIZE - 4;
    ctx.stroke();

    // Neon border rails
    this.traceCircuitPath(ctx, points);
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.24)';
    ctx.lineWidth = TILE_SIZE - 7;
    ctx.stroke();

    // Inner dark conduit track
    this.traceCircuitPath(ctx, points);
    ctx.strokeStyle = '#091020';
    ctx.lineWidth = TILE_SIZE - 12;
    ctx.stroke();

    // Center glowing bus trace
    this.traceCircuitPath(ctx, points);
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.16)';
    ctx.lineWidth = 4;
    ctx.stroke();

    this.traceCircuitPath(ctx, points);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Animated directional energy pulses moving from spawn to core
    const pulseSpacing = 120;
    const pulseSpeed = 78;
    const count = Math.ceil(this.totalPathLength / pulseSpacing);
    const offset = (time * pulseSpeed) % pulseSpacing;

    for (let i = 0; i < count; i++) {
      const dist = i * pulseSpacing + offset;
      if (dist < 18 || dist > this.totalPathLength - 18) continue;
      const sample = this.samplePath(dist);
      if (!sample) continue;

      ctx.save();
      ctx.translate(sample.x, sample.y);
      ctx.rotate(sample.angle);

      // Soft energy glow behind chevron
      const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, 14);
      glow.addColorStop(0, 'rgba(0, 240, 255, 0.55)');
      glow.addColorStop(1, 'rgba(0, 240, 255, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.fill();

      // Directional chevron pulse
      ctx.strokeStyle = 'rgba(125, 249, 255, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-6, -5);
      ctx.lineTo(4, 0);
      ctx.lineTo(-6, 5);
      ctx.stroke();

      ctx.restore();
    }

    ctx.restore();
  }

  private samplePath(distance: number): { x: number; y: number; angle: number } | null {
    for (const seg of this.pathSegments) {
      if (distance >= seg.cumulativeStart && distance <= seg.cumulativeStart + seg.length) {
        const t = seg.length > 0 ? (distance - seg.cumulativeStart) / seg.length : 0;
        return {
          x: seg.start.x + (seg.end.x - seg.start.x) * t,
          y: seg.start.y + (seg.end.y - seg.start.y) * t,
          angle: seg.angle,
        };
      }
    }
    return null;
  }

  private drawSpawnPortal(ctx: CanvasRenderingContext2D, spawnTile: GridCoord, time: number): void {
    const center = tileToCenter(spawnTile);
    ctx.save();
    ctx.translate(center.x, center.y);

    // Outer crimson aura
    const pulse = 0.85 + Math.sin(time * 4) * 0.15;
    const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, 24 * pulse);
    aura.addColorStop(0, 'rgba(255, 30, 86, 0.55)');
    aura.addColorStop(0.6, 'rgba(255, 42, 133, 0.2)');
    aura.addColorStop(1, 'rgba(255, 42, 133, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, 24 * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Rotating segmented outer ring
    ctx.save();
    ctx.rotate(time * 1.4);
    ctx.strokeStyle = '#ff2a85';
    ctx.lineWidth = 2.2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, 17, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Counter-rotating inner vortex ring
    ctx.save();
    ctx.rotate(-time * 2.2);
    ctx.strokeStyle = '#fda4af';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Inner bright core
    ctx.fillStyle = '#ff1e56';
    ctx.beginPath();
    ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private drawDefenseCore(
    ctx: CanvasRenderingContext2D,
    coreTile: GridCoord,
    time: number,
    coreHp: number,
    maxCoreHp: number,
    coreHitFlash: number
  ): void {
    const center = tileToCenter(coreTile);
    const hpRatio = maxCoreHp > 0 ? Math.max(0, coreHp / maxCoreHp) : 0;
    const primaryColor =
      coreHitFlash > 0.2
        ? '#ff2a5f'
        : hpRatio > 0.5
        ? '#00f0ff'
        : hpRatio > 0.25
        ? '#facc15'
        : '#ff2a5f';

    ctx.save();
    ctx.translate(center.x, center.y);

    // Core aura
    const pulse = 0.9 + Math.sin(time * 3.2) * 0.1;
    const aura = ctx.createRadialGradient(0, 0, 3, 0, 0, 26 * pulse);
    aura.addColorStop(0, coreHitFlash > 0.2 ? 'rgba(255, 42, 95, 0.7)' : 'rgba(0, 240, 255, 0.5)');
    aura.addColorStop(0.65, 'rgba(0, 240, 255, 0.14)');
    aura.addColorStop(1, 'rgba(0, 240, 255, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, 26 * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Rotating outer hexagon
    ctx.save();
    ctx.rotate(time * 0.8);
    this.traceRegularPolygon(ctx, 0, 0, 17, 6);
    ctx.fillStyle = '#091529';
    ctx.fill();
    ctx.strokeStyle = primaryColor;
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.restore();

    // Counter-rotating inner crystal
    ctx.save();
    ctx.rotate(-time * 1.6);
    this.traceRegularPolygon(ctx, 0, 0, 9.5, 4);
    ctx.fillStyle = primaryColor;
    ctx.globalAlpha = 0.85;
    ctx.fill();
    ctx.restore();

    // Bright center nucleus
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private drawSelectionAndHoverUnderlay(ctx: CanvasRenderingContext2D, state: RenderState): void {
    // Highlight already-placed turrets matching the selected build tower
    if (state.selectedBuildTower) {
      this.drawMatchingBuildHighlights(ctx, state, state.selectedBuildTower);
    }

    // Draw selected tower range ring and tile highlight
    if (state.selectedTowerId) {
      const selected = state.towers.find((t) => t.id === state.selectedTowerId);
      if (selected) {
        const cfg = TOWER_CONFIGS[selected.type];
        const stats = cfg.levels[selected.level - 1];
        const rangePx = stats.range * TILE_SIZE;

        this.drawRangeRing(ctx, selected.x, selected.y, rangePx, cfg.color, 0.1, 0.65);
        this.drawTileBrackets(ctx, selected.col, selected.row, cfg.color, 2);
      }
    }

    // Hover / pending placement tile highlight
    const previewTile =
      state.selectedBuildTower && state.pendingPlacement
        ? state.pendingPlacement
        : state.hoverTile;
    const isPendingLocked = Boolean(state.selectedBuildTower && state.pendingPlacement);

    if (previewTile) {
      const { col, row } = previewTile;
      const x = col * TILE_SIZE;
      const y = row * TILE_SIZE;

      if (state.selectedBuildTower) {
        const isValid = state.canPlaceAtHover && state.canAffordBuild;
        const cfg = TOWER_CONFIGS[state.selectedBuildTower];
        const rangePx = cfg.levels[0].range * TILE_SIZE;
        const center = tileToCenter(previewTile);
        const pulse = 0.5 + 0.5 * Math.sin(state.time * 6);

        const highlightColor = isValid ? '#00f0ff' : '#ef4444';
        ctx.save();
        ctx.fillStyle = isValid
          ? isPendingLocked
            ? `rgba(0, 240, 255, ${0.18 + pulse * 0.08})`
            : 'rgba(0, 240, 255, 0.14)'
          : 'rgba(239, 68, 68, 0.2)';
        ctx.fillRect(x + 2, y + 2, TILE_SIZE - 4, TILE_SIZE - 4);
        ctx.restore();

        const bracketLineWidth = isPendingLocked ? 2.4 + pulse * 0.8 : 2;
        this.drawTileBrackets(ctx, col, row, highlightColor, bracketLineWidth);
        this.drawRangeRing(
          ctx,
          center.x,
          center.y,
          rangePx,
          isValid ? cfg.color : '#ef4444',
          isValid ? (isPendingLocked ? 0.11 : 0.08) : 0.05,
          isValid ? (isPendingLocked ? 0.72 : 0.55) : 0.4
        );

        // Crisp pulsing confirmation ring when touch-locked on a valid tile
        if (isPendingLocked && isValid) {
          this.drawPendingConfirmRing(ctx, center.x, center.y, cfg.color, state.time);
        }
      } else {
        // Subtle hover cursor when inspecting
        ctx.save();
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 2.5, y + 2.5, TILE_SIZE - 5, TILE_SIZE - 5);
        ctx.restore();
      }
    }
  }

  private drawMatchingBuildHighlights(
    ctx: CanvasRenderingContext2D,
    state: RenderState,
    buildType: TowerType
  ): void {
    const cfg = TOWER_CONFIGS[buildType];
    const isDesert = state.map.theme === 'desert';
    const pulse = 0.5 + 0.5 * Math.sin(state.time * 4.5);

    const matchingTowers = state.towers.filter(
      (t) => t.type === buildType && t.id !== state.selectedTowerId
    );
    if (matchingTowers.length === 0) return;

    // Pass 1: dashed range rings & subtle coverage fill beneath everything
    for (const tower of matchingTowers) {
      const stats = cfg.levels[tower.level - 1];
      const rangePx = stats.range * TILE_SIZE;
      this.drawRangeRing(
        ctx,
        tower.x,
        tower.y,
        rangePx,
        cfg.color,
        isDesert ? 0.075 : 0.065,
        isDesert ? 0.52 : 0.42
      );
    }

    // Pass 2: glowing tile backdrop, pulsing outer ring, and bright corner brackets
    for (const tower of matchingTowers) {
      const x = tower.col * TILE_SIZE;
      const y = tower.row * TILE_SIZE;

      ctx.save();
      ctx.fillStyle = cfg.color;
      ctx.globalAlpha = (isDesert ? 0.14 : 0.11) + pulse * 0.06;
      ctx.fillRect(x + 2, y + 2, TILE_SIZE - 4, TILE_SIZE - 4);
      ctx.restore();

      ctx.save();
      ctx.beginPath();
      ctx.arc(tower.x, tower.y, TILE_SIZE * 0.44 + pulse * 2.4, 0, Math.PI * 2);
      ctx.strokeStyle = cfg.color;
      ctx.globalAlpha = (isDesert ? 0.58 : 0.48) + pulse * 0.25;
      ctx.lineWidth = isDesert ? 2.1 : 1.7;
      ctx.shadowColor = cfg.color;
      ctx.shadowBlur = 8 + pulse * 6;
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.shadowColor = cfg.color;
      ctx.shadowBlur = 6 + pulse * 4;
      this.drawTileBrackets(ctx, tower.col, tower.row, cfg.color, 2.0 + pulse * 0.5);
      ctx.restore();
    }
  }

  private drawPendingConfirmRing(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    color: string,
    time: number
  ): void {
    const pulse = 0.5 + 0.5 * Math.sin(time * 5.5);
    const wave = (time * 1.15) % 1;

    ctx.save();

    // Expanding outer confirmation pulse ripple
    const rippleRadius = TILE_SIZE * 0.48 + wave * (TILE_SIZE * 0.34);
    ctx.beginPath();
    ctx.arc(x, y, rippleRadius, 0, Math.PI * 2);
    ctx.strokeStyle = '#00f0ff';
    ctx.globalAlpha = (1 - wave) * 0.55;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Crisp locked inner confirmation ring
    const ringRadius = TILE_SIZE * 0.48 + pulse * 2.2;
    ctx.beginPath();
    ctx.arc(x, y, ringRadius, 0, Math.PI * 2);
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.7 + pulse * 0.3;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Bright crisp cyan highlight halo
    ctx.beginPath();
    ctx.arc(x, y, ringRadius + 2.5, 0, Math.PI * 2);
    ctx.strokeStyle = '#a5f3fc';
    ctx.globalAlpha = 0.35 + pulse * 0.35;
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 4]);
    ctx.stroke();

    ctx.restore();
  }

  private drawRangeRing(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    radius: number,
    color: string,
    fillAlpha: number,
    strokeAlpha: number
  ): void {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.globalAlpha = fillAlpha;
    ctx.fill();

    ctx.globalAlpha = strokeAlpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 5]);
    ctx.stroke();
    ctx.restore();
  }

  private drawTileBrackets(
    ctx: CanvasRenderingContext2D,
    col: number,
    row: number,
    color: string,
    lineWidth: number
  ): void {
    const x = col * TILE_SIZE + 3;
    const y = row * TILE_SIZE + 3;
    const s = TILE_SIZE - 6;
    const len = 9;

    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.beginPath();
    // Top-left
    ctx.moveTo(x, y + len);
    ctx.lineTo(x, y);
    ctx.lineTo(x + len, y);
    // Top-right
    ctx.moveTo(x + s - len, y);
    ctx.lineTo(x + s, y);
    ctx.lineTo(x + s, y + len);
    // Bottom-right
    ctx.moveTo(x + s, y + s - len);
    ctx.lineTo(x + s, y + s);
    ctx.lineTo(x + s - len, y + s);
    // Bottom-left
    ctx.moveTo(x + len, y + s);
    ctx.lineTo(x, y + s);
    ctx.lineTo(x, y + s - len);
    ctx.stroke();
    ctx.restore();
  }

  private drawTowers(
    ctx: CanvasRenderingContext2D,
    towers: PlacedTower[],
    selectedTowerId: string | null,
    time: number
  ): void {
    for (const tower of towers) {
      const isSelected = tower.id === selectedTowerId;
      this.drawTowerGeometry(
        ctx,
        tower.x,
        tower.y,
        tower.type,
        tower.level,
        tower.angle,
        tower.recoil,
        time,
        1,
        isSelected
      );
    }
  }

  private drawBuildGhost(ctx: CanvasRenderingContext2D, state: RenderState): void {
    const previewTile = state.pendingPlacement ?? state.hoverTile;
    if (!state.selectedBuildTower || !previewTile) return;
    const center = tileToCenter(previewTile);
    const isValid = state.canPlaceAtHover && state.canAffordBuild;
    const alpha = isValid ? (state.pendingPlacement ? 0.78 : 0.65) : 0.35;
    this.drawTowerGeometry(
      ctx,
      center.x,
      center.y,
      state.selectedBuildTower,
      1,
      -Math.PI / 2,
      0,
      state.time,
      alpha,
      false
    );
  }

  private drawTowerGeometry(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    type: TowerType,
    level: 1 | 2 | 3,
    angle: number,
    recoil: number,
    time: number,
    alpha: number,
    isSelected: boolean
  ): void {
    const cfg = TOWER_CONFIGS[type];
    const isDirectional =
      type === 'pulse' ||
      type === 'railgun' ||
      type === 'mortar' ||
      type === 'laser' ||
      type === 'vulcan' ||
      type === 'nova';
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = alpha;

    // Tier halos & outer aura rings (drawn beneath pedestal for crisp contrast on neon & desert maps)
    if (level === 2) {
      const aura = ctx.createRadialGradient(0, 0, 12, 0, 0, 25);
      aura.addColorStop(0, 'rgba(125, 211, 252, 0.24)');
      aura.addColorStop(0.7, 'rgba(56, 189, 248, 0.1)');
      aura.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, 25, 0, Math.PI * 2);
      ctx.fill();

      // Subtle rotating dashed electric silver-cyan energy halo
      ctx.save();
      ctx.rotate(time * 0.75);
      ctx.strokeStyle = '#7dd3fc';
      ctx.globalAlpha = alpha * 0.78;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else if (level === 3) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 4.5);
      const auraRadius = 24.5 + pulse * 2.2;
      const aura = ctx.createRadialGradient(0, 0, 10, 0, 0, auraRadius);
      aura.addColorStop(0, `rgba(251, 191, 36, ${0.36 + pulse * 0.14})`);
      aura.addColorStop(0.65, `rgba(254, 240, 138, ${0.16 + pulse * 0.08})`);
      aura.addColorStop(1, 'rgba(251, 191, 36, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, auraRadius, 0, Math.PI * 2);
      ctx.fill();

      // Pulsing outer golden apex ring
      ctx.save();
      ctx.rotate(time * 0.65);
      ctx.shadowColor = '#fbbf24';
      ctx.shadowBlur = 7 + pulse * 5;
      ctx.strokeStyle = pulse > 0.5 ? '#fef08a' : '#fbbf24';
      ctx.globalAlpha = alpha * (0.78 + pulse * 0.2);
      ctx.lineWidth = 1.8;
      ctx.setLineDash([7, 3.5]);
      ctx.beginPath();
      ctx.arc(0, 0, 22.8 + pulse * 0.8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Notched obsidian/gold corner chevron fins
      for (let i = 0; i < 4; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI) / 2 + Math.PI / 4);
        ctx.fillStyle = '#1c1304';
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(16.5, -3.5);
        ctx.lineTo(22.2, 0);
        ctx.lineTo(16.5, 3.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    // Armored octagonal pedestal base (tier-distinct rim & material)
    if (level === 1) {
      this.traceRegularPolygon(ctx, 0, 0, 17.5, 8);
      ctx.fillStyle = '#0e172a';
      ctx.fill();
      ctx.strokeStyle = isSelected ? '#ffffff' : cfg.color;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else if (level === 2) {
      ctx.save();
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 6;
      this.traceRegularPolygon(ctx, 0, 0, 18.8, 8);
      ctx.fillStyle = '#0c1c30';
      ctx.fill();
      ctx.strokeStyle = isSelected ? '#ffffff' : '#e0f2fe';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.restore();

      // Inner electric cyan-silver bevel rim
      this.traceRegularPolygon(ctx, 0, 0, 15.8, 8);
      ctx.strokeStyle = '#7dd3fc';
      ctx.globalAlpha = alpha * 0.72;
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.globalAlpha = alpha;
    } else {
      // Level 3 notched gold / obsidian armored base ring
      ctx.save();
      ctx.shadowColor = '#fbbf24';
      ctx.shadowBlur = 8;
      this.traceRegularPolygon(ctx, 0, 0, 19.2, 8);
      ctx.fillStyle = '#181208';
      ctx.fill();
      ctx.strokeStyle = isSelected ? '#ffffff' : '#fbbf24';
      ctx.lineWidth = 2.6;
      ctx.stroke();
      ctx.restore();

      // Radiant inner gold bevel rim
      this.traceRegularPolygon(ctx, 0, 0, 16.0, 8);
      ctx.strokeStyle = '#fef08a';
      ctx.globalAlpha = alpha * 0.85;
      ctx.lineWidth = 1.25;
      ctx.stroke();
      ctx.globalAlpha = alpha;
    }

    // Inner recessed bay (keeps signature cfg.color clearly visible at all levels)
    ctx.beginPath();
    ctx.arc(0, 0, 12.6, 0, Math.PI * 2);
    ctx.fillStyle = level === 3 ? '#120d06' : '#070d1a';
    ctx.fill();
    if (level >= 2) {
      ctx.strokeStyle = cfg.color;
      ctx.globalAlpha = alpha * (level === 3 ? 0.82 : 0.68);
      ctx.lineWidth = level === 3 ? 1.4 : 1.15;
      ctx.stroke();
      ctx.globalAlpha = alpha;
    }

    // Upgraded side stabilizers / twin energy fins behind gun silhouette for LVL 2 & 3
    if (level === 2 || level === 3) {
      this.drawTierStabilizers(ctx, angle, isDirectional, level, time);
    }

    // Distinct turret silhouette per type (retains signature color & shape)
    if (type === 'pulse') {
      this.drawPulseTurret(ctx, angle, recoil, cfg.color, level);
    } else if (type === 'railgun') {
      this.drawRailgunSpire(ctx, angle, recoil, cfg.color, level);
    } else if (type === 'cryo') {
      this.drawCryoNode(ctx, recoil, cfg.color, level, time);
    } else if (type === 'mortar') {
      this.drawPlasmaMortar(ctx, angle, recoil, cfg.color, level);
    } else if (type === 'tesla') {
      this.drawTeslaCoil(ctx, recoil, cfg.color, level, time);
    } else if (type === 'laser') {
      this.drawLaserPrism(ctx, angle, recoil, cfg.color, level, time);
    } else if (type === 'vulcan') {
      this.drawVulcanMinigun(ctx, angle, recoil, cfg.color, level);
    } else if (type === 'nova') {
      this.drawNovaCannon(ctx, angle, recoil, cfg.color, level, time);
    }

    // Tiered core sheen & gold trim overlay (keeps center brightly differentiated)
    if (level === 2) {
      ctx.fillStyle = 'rgba(224, 242, 254, 0.72)';
      ctx.beginPath();
      ctx.arc(-0.5, -0.5, 2.0, 0, Math.PI * 2);
      ctx.fill();
    } else if (level === 3) {
      const corePulse = 0.8 + 0.2 * Math.sin(time * 6.5);
      ctx.save();
      ctx.strokeStyle = '#fef08a';
      ctx.globalAlpha = alpha * (0.7 + corePulse * 0.25);
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(0, 0, 5.2 * corePulse, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#fef9c3';
      ctx.globalAlpha = alpha * 0.92;
      ctx.beginPath();
      ctx.arc(0, 0, 2.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Level indicator pips along bottom edge of base
    this.drawLevelIndicators(ctx, level, cfg.color);

    // High-contrast top-right corner level badge for upgraded tiers (LVL 2 & LVL 3)
    if (level === 2 || level === 3) {
      this.drawLevelBadge(ctx, level, time);
    }

    ctx.restore();
  }

  private drawTierStabilizers(
    ctx: CanvasRenderingContext2D,
    angle: number,
    isDirectional: boolean,
    level: 2 | 3,
    time: number
  ): void {
    const isApex = level === 3;
    const fill = isApex ? '#261905' : '#10243d';
    const stroke = isApex ? '#fbbf24' : '#7dd3fc';
    const accent = isApex ? '#fef08a' : '#e0f2fe';

    ctx.save();
    if (isDirectional) {
      ctx.rotate(angle);
      // Twin swept energy fins flanking the rear turret mount
      for (const side of [-1, 1]) {
        ctx.fillStyle = fill;
        ctx.strokeStyle = stroke;
        ctx.lineWidth = isApex ? 1.4 : 1.2;
        ctx.beginPath();
        ctx.moveTo(-1, side * 8.2);
        ctx.lineTo(isApex ? 6.5 : 4.5, side * (isApex ? 12.6 : 11.2));
        ctx.lineTo(-9.5, side * (isApex ? 14.0 : 12.5));
        ctx.lineTo(-11.8, side * 7.8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Crisp trim highlight along outer edge
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(isApex ? 5.2 : 3.4, side * (isApex ? 11.8 : 10.6));
        ctx.lineTo(-8.2, side * (isApex ? 13.0 : 11.7));
        ctx.stroke();
      }
    } else {
      // Omni-directional turrets (Cryo / Tesla): balanced 4-fin energy stabilizer collar
      ctx.rotate(time * (isApex ? 0.45 : 0.25));
      for (let i = 0; i < 4; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI) / 2);
        ctx.fillStyle = fill;
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(10.8, -2.5);
        ctx.lineTo(isApex ? 15.8 : 14.4, 0);
        ctx.lineTo(10.8, 2.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  private drawLevelBadge(ctx: CanvasRenderingContext2D, level: 2 | 3, time: number): void {
    const isApex = level === 3;
    const badgeX = 14.5;
    const badgeY = -14.5;
    const badgeW = isApex ? 20 : 15;
    const badgeH = 13.5;
    const pulse = isApex ? 0.5 + 0.5 * Math.sin(time * 5.2) : 0;

    ctx.save();
    ctx.translate(badgeX, badgeY);

    // Dark high-contrast pill with glowing tier border
    ctx.shadowColor = isApex ? '#fbbf24' : '#38bdf8';
    ctx.shadowBlur = isApex ? 6 + pulse * 4 : 4;
    ctx.fillStyle = isApex ? '#1c1203' : '#061326';
    ctx.strokeStyle = isApex ? (pulse > 0.5 ? '#fef08a' : '#fbbf24') : '#38bdf8';
    ctx.lineWidth = isApex ? 1.5 : 1.3;
    ctx.beginPath();
    ctx.roundRect(-badgeW / 2, -badgeH / 2, badgeW, badgeH, 4.5);
    ctx.fill();
    ctx.stroke();

    // Crisp upright label
    ctx.shadowBlur = 0;
    ctx.font = '800 9.5px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = isApex ? '#fef08a' : '#e0f2fe';
    ctx.fillText(isApex ? '★3' : '2', 0, 0.5);

    ctx.restore();
  }

  private drawPulseTurret(
    ctx: CanvasRenderingContext2D,
    angle: number,
    recoil: number,
    color: string,
    level: 1 | 2 | 3
  ): void {
    ctx.save();
    ctx.rotate(angle);
    const kick = recoil * 3.5;

    // Twin rapid barrels
    ctx.fillStyle = level === 3 ? '#291e09' : '#1e293b';
    ctx.strokeStyle = level === 3 ? '#fbbf24' : color;
    ctx.lineWidth = level >= 2 ? 1.35 : 1.2;
    const barrelLen = 14 + level * 1.5;
    ctx.fillRect(2 - kick, -5.5, barrelLen, 3.5);
    ctx.strokeRect(2 - kick, -5.5, barrelLen, 3.5);
    ctx.fillRect(2 - kick, 2, barrelLen, 3.5);
    ctx.strokeRect(2 - kick, 2, barrelLen, 3.5);

    // Tiered barrel collar accent
    if (level >= 2) {
      ctx.fillStyle = level === 3 ? '#fef08a' : '#e0f2fe';
      ctx.fillRect(8 - kick, -5.8, 2.2, 11.6);
    }

    // Muzzle glow on shot
    if (recoil > 0.25) {
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = recoil;
      ctx.beginPath();
      ctx.arc(barrelLen + 3 - kick, -3.75, 2.8, 0, Math.PI * 2);
      ctx.arc(barrelLen + 3 - kick, 3.75, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // Sleek hexagonal turret body
    this.traceRegularPolygon(ctx, -1, 0, 9.5, 6);
    ctx.fillStyle = '#13223a';
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Glowing cyan core
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(-1, 0, 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private drawRailgunSpire(
    ctx: CanvasRenderingContext2D,
    angle: number,
    recoil: number,
    color: string,
    level: 1 | 2 | 3
  ): void {
    ctx.save();
    ctx.rotate(angle);
    const kick = recoil * 5;
    const railLen = 19 + level * 2;

    // Glowing central accelerator channel
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.6 + recoil * 0.4;
    ctx.fillRect(0 - kick, -1.5, railLen - 2, 3);
    ctx.globalAlpha = 1;

    // Dual magnetic accelerator rails
    ctx.fillStyle = '#1f1630';
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-2 - kick, -5.5);
    ctx.lineTo(railLen - kick, -3);
    ctx.lineTo(railLen - kick, -1.4);
    ctx.lineTo(-2 - kick, -2.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-2 - kick, 5.5);
    ctx.lineTo(railLen - kick, 3);
    ctx.lineTo(railLen - kick, 1.4);
    ctx.lineTo(-2 - kick, 2.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Muzzle flash
    if (recoil > 0.3) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(railLen + 2 - kick, 0, 4 * recoil, 0, Math.PI * 2);
      ctx.fill();
    }

    // Angular diamond breech
    ctx.beginPath();
    ctx.moveTo(-11, 0);
    ctx.lineTo(-2, -8);
    ctx.lineTo(6, 0);
    ctx.lineTo(-2, 8);
    ctx.closePath();
    ctx.fillStyle = '#1b1026';
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-2, 0, 2.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private drawCryoNode(
    ctx: CanvasRenderingContext2D,
    recoil: number,
    color: string,
    level: 1 | 2 | 3,
    time: number
  ): void {
    const pulseScale = 1 + recoil * 0.24 + Math.sin(time * 4) * 0.04;

    ctx.save();
    ctx.scale(pulseScale, pulseScale);

    // Outer rotating cryo prism
    ctx.save();
    ctx.rotate(time * (0.9 + level * 0.3));
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 3; i++) {
      ctx.rotate(Math.PI / 3);
      ctx.beginPath();
      ctx.moveTo(-11, 0);
      ctx.lineTo(11, 0);
      ctx.stroke();
    }
    this.traceRegularPolygon(ctx, 0, 0, 9.5, 6);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Inner bright frost crystal
    ctx.save();
    ctx.rotate(-time * 1.4);
    this.traceRegularPolygon(ctx, 0, 0, 5.2, 4);
    ctx.fillStyle = recoil > 0.3 ? '#ffffff' : '#bae6fd';
    ctx.fill();
    ctx.restore();

    ctx.restore();
  }

  private drawPlasmaMortar(
    ctx: CanvasRenderingContext2D,
    angle: number,
    recoil: number,
    color: string,
    level: 1 | 2 | 3
  ): void {
    ctx.save();
    ctx.rotate(angle);
    const kick = recoil * 4.5;

    // Heavy siege carriage
    ctx.fillStyle = '#1c1917';
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-10, -9, 17, 18, 3);
    ctx.fill();
    ctx.stroke();

    // Thick artillery barrel
    const barrelLen = 13 + level * 1.4;
    ctx.fillStyle = '#292524';
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(0 - kick, -5.5, barrelLen, 11, 2);
    ctx.fill();
    ctx.stroke();

    // Glowing plasma chamber orb inside breech
    ctx.fillStyle = recoil > 0.3 ? '#ffffff' : color;
    ctx.beginPath();
    ctx.arc(-2 - kick * 0.3, 0, 4.2, 0, Math.PI * 2);
    ctx.fill();

    // Muzzle blast glow
    if (recoil > 0.3) {
      ctx.fillStyle = '#fef08a';
      ctx.globalAlpha = recoil;
      ctx.beginPath();
      ctx.arc(barrelLen + 2 - kick, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    ctx.restore();
  }

  private drawTeslaCoil(
    ctx: CanvasRenderingContext2D,
    recoil: number,
    color: string,
    level: 1 | 2 | 3,
    time: number
  ): void {
    ctx.save();

    // Outer induction rings
    const ringCount = 1 + level;
    for (let i = 0; i < ringCount; i++) {
      const r = 11.5 - i * 2.4;
      ctx.save();
      ctx.rotate(time * (i % 2 === 0 ? 1.2 : -1.5) + i * 0.7);
      ctx.strokeStyle = i === 0 ? color : '#c084fc';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 4 insulated conductor prongs around the central spire
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4;
      const cx = Math.cos(a);
      const cy = Math.sin(a);
      ctx.beginPath();
      ctx.moveTo(cx * 5, cy * 5);
      ctx.lineTo(cx * 11.5, cy * 11.5);
      ctx.stroke();

      ctx.fillStyle = recoil > 0.25 ? '#ffffff' : '#d8b4fe';
      ctx.beginPath();
      ctx.arc(cx * 11.5, cy * 11.5, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Central dark coil tower + glowing plasma sphere
    ctx.fillStyle = '#1b1033';
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, 6.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    const orbRadius = 3.8 + recoil * 2.2 + Math.sin(time * 9) * 0.45;
    const aura = ctx.createRadialGradient(0, 0, 0.5, 0, 0, orbRadius * 2.2);
    aura.addColorStop(0, '#ffffff');
    aura.addColorStop(0.45, color);
    aura.addColorStop(1, 'rgba(168, 85, 247, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, orbRadius * 2.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, 2.3 + recoil * 1.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private drawLaserPrism(
    ctx: CanvasRenderingContext2D,
    angle: number,
    recoil: number,
    color: string,
    level: 1 | 2 | 3,
    time: number
  ): void {
    ctx.save();
    ctx.rotate(angle);

    // Swept crystalline focusing wings
    ctx.fillStyle = '#0c241d';
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(14 + level * 1.4, 0);
    ctx.lineTo(-4, -9.5);
    ctx.lineTo(-9, -6);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-9, 6);
    ctx.lineTo(-4, 9.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner faceted emerald prism crystal
    const pulse = 0.85 + Math.sin(time * 7) * 0.15;
    ctx.beginPath();
    ctx.moveTo(11 + level, 0);
    ctx.lineTo(-1, -4.5);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-1, 4.5);
    ctx.closePath();
    ctx.fillStyle = recoil > 0.2 ? '#a7f3d0' : color;
    ctx.globalAlpha = 0.75 + recoil * 0.25;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#ecfdf5';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Focusing aperture ring at tip
    const tipX = 14.5 + level * 1.4;
    ctx.fillStyle = recoil > 0.15 ? '#ffffff' : '#34d399';
    ctx.beginPath();
    ctx.arc(tipX, 0, (2.2 + recoil * 1.8) * pulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private drawVulcanMinigun(
    ctx: CanvasRenderingContext2D,
    angle: number,
    recoil: number,
    color: string,
    level: 1 | 2 | 3
  ): void {
    ctx.save();
    ctx.rotate(angle);
    const kick = recoil * 2.2;
    const barrelLen = 15 + level * 1.2;

    // Twin heavy rotary barrels with cooling shroud
    ctx.fillStyle = '#1f1219';
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.2;

    ctx.fillRect(2 - kick, -6.2, barrelLen, 3.2);
    ctx.strokeRect(2 - kick, -6.2, barrelLen, 3.2);

    ctx.fillRect(2 - kick, 3.0, barrelLen, 3.2);
    ctx.strokeRect(2 - kick, 3.0, barrelLen, 3.2);

    // Center stabilizer / third barrel on level 3
    if (level === 3) {
      ctx.fillRect(3 - kick * 0.7, -1.3, barrelLen + 1.5, 2.6);
      ctx.strokeRect(3 - kick * 0.7, -1.3, barrelLen + 1.5, 2.6);
    }

    // Heat-shroud barrel clamp
    ctx.fillStyle = color;
    ctx.fillRect(8 - kick, -6.8, 2.4, 13.6);

    // Rapid muzzle flash sparks
    if (recoil > 0.2) {
      ctx.fillStyle = '#fecdd3';
      ctx.globalAlpha = recoil;
      ctx.beginPath();
      ctx.arc(barrelLen + 3 - kick, -4.6, 2.4, 0, Math.PI * 2);
      ctx.arc(barrelLen + 3 - kick, 4.6, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // Angular armored turret receiver + rear ammo drum
    ctx.fillStyle = '#26131c';
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-11, -8, 15, 16, 2.5);
    ctx.fill();
    ctx.stroke();

    // Rear crimson feed strip
    ctx.fillStyle = color;
    ctx.fillRect(-9.5, -4.5, 3, 9);

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-1, 0, 2.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private drawNovaCannon(
    ctx: CanvasRenderingContext2D,
    angle: number,
    recoil: number,
    color: string,
    level: 1 | 2 | 3,
    time: number
  ): void {
    ctx.save();
    ctx.rotate(angle);
    const kick = recoil * 5.2;
    const prongLen = 15 + level * 1.5;

    // Twin magnetic containment mandibles
    ctx.fillStyle = '#241b0c';
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.6;

    ctx.beginPath();
    ctx.moveTo(-4 - kick * 0.5, -9.5);
    ctx.lineTo(prongLen - kick, -6.2);
    ctx.lineTo(prongLen - 2 - kick, -3.2);
    ctx.lineTo(-2 - kick * 0.5, -5.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-4 - kick * 0.5, 9.5);
    ctx.lineTo(prongLen - kick, 6.2);
    ctx.lineTo(prongLen - 2 - kick, 3.2);
    ctx.lineTo(-2 - kick * 0.5, 5.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Heavy hexagonal breech chassis
    this.traceRegularPolygon(ctx, -3, 0, 10.5, 6);
    ctx.fillStyle = '#1e1608';
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Suspended glowing solar-gold antimatter core in chamber
    const corePulse = 1 + Math.sin(time * 6) * 0.12 + recoil * 0.35;
    const orbX = 5.5 - kick * 0.4;
    const aura = ctx.createRadialGradient(orbX, 0, 1, orbX, 0, 9.5 * corePulse);
    aura.addColorStop(0, '#ffffff');
    aura.addColorStop(0.4, '#fef08a');
    aura.addColorStop(0.75, color);
    aura.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(orbX, 0, 9.5 * corePulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(orbX, 0, 3.2 * corePulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private drawLevelIndicators(ctx: CanvasRenderingContext2D, level: 1 | 2 | 3, color: string): void {
    const pipSpacing = 6.2;
    const startX = -((level - 1) * pipSpacing) / 2;
    const y = 14.8;

    for (let i = 0; i < level; i++) {
      const px = startX + i * pipSpacing;
      ctx.save();
      ctx.fillStyle = level === 3 ? '#fef08a' : level === 2 ? '#e0f2fe' : color;
      ctx.strokeStyle = level === 3 ? '#78350f' : level === 2 ? '#0369a1' : '#020617';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(px, y - 2.6);
      ctx.lineTo(px + 2.4, y + 1.5);
      ctx.lineTo(px - 2.4, y + 1.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawEnemies(ctx: CanvasRenderingContext2D, enemies: EnemyEntity[], time: number): void {
    for (const enemy of enemies) {
      ctx.save();
      ctx.translate(enemy.x, enemy.y);

      const isSlowed = enemy.slowTimer > 0;

      // Subtle glow halo
      const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, enemy.radius * 1.75);
      glow.addColorStop(0, isSlowed ? 'rgba(56, 189, 248, 0.45)' : enemy.glowColor);
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, enemy.radius * 1.75, 0, Math.PI * 2);
      ctx.fill();

      // Rotate hull along travel heading
      ctx.save();
      ctx.rotate(enemy.rotation);

      const fillColor = enemy.hitFlash > 0.35 ? '#ffffff' : enemy.color;
      const strokeColor = isSlowed ? '#7dd3fc' : '#ffffff';

      if (enemy.type === 'scout') {
        // Sleek forward-pointing chevron dart
        const r = enemy.radius;
        ctx.beginPath();
        ctx.moveTo(r * 1.25, 0);
        ctx.lineTo(-r * 0.9, -r * 0.85);
        ctx.lineTo(-r * 0.35, 0);
        ctx.lineTo(-r * 0.9, r * 0.85);
        ctx.closePath();
        ctx.fillStyle = fillColor;
        ctx.fill();
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = 1.2;
        ctx.stroke();
      } else if (enemy.type === 'drone') {
        // Crisp hex drone with inner core
        this.traceRegularPolygon(ctx, 0, 0, enemy.radius, 6);
        ctx.fillStyle = fillColor;
        ctx.fill();
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = 1.4;
        ctx.stroke();

        ctx.fillStyle = '#090d1a';
        ctx.beginPath();
        ctx.arc(0, 0, enemy.radius * 0.42, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(enemy.radius * 0.35, 0, 2, 0, Math.PI * 2);
        ctx.fill();
      } else if (enemy.type === 'swarm') {
        // Razor triangle
        const r = enemy.radius;
        ctx.beginPath();
        ctx.moveTo(r * 1.2, 0);
        ctx.lineTo(-r * 0.9, -r * 0.85);
        ctx.lineTo(-r * 0.9, r * 0.85);
        ctx.closePath();
        ctx.fillStyle = fillColor;
        ctx.fill();
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = 1;
        ctx.stroke();
      } else if (enemy.type === 'juggernaut') {
        // Heavy armored octagon
        this.traceRegularPolygon(ctx, 0, 0, enemy.radius, 8);
        ctx.fillStyle = '#1e1033';
        ctx.fill();
        ctx.strokeStyle = fillColor;
        ctx.lineWidth = 3;
        ctx.stroke();

        this.traceRegularPolygon(ctx, 0, 0, enemy.radius * 0.62, 8);
        ctx.fillStyle = fillColor;
        ctx.fill();
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = 1.2;
        ctx.stroke();
      } else if (enemy.type === 'boss') {
        // Apex Dreadnought: spiked armored frame + counter-rotating core
        const r = enemy.radius;
        this.traceRegularPolygon(ctx, 0, 0, r, 8);
        ctx.fillStyle = '#240814';
        ctx.fill();
        ctx.strokeStyle = fillColor;
        ctx.lineWidth = 3.2;
        ctx.stroke();

        // Forward prow spikes
        ctx.beginPath();
        ctx.moveTo(r * 1.28, 0);
        ctx.lineTo(r * 0.72, -r * 0.45);
        ctx.lineTo(r * 0.72, r * 0.45);
        ctx.closePath();
        ctx.fillStyle = fillColor;
        ctx.fill();

        // Rotating inner reactor
        ctx.save();
        ctx.rotate(time * 2.5);
        this.traceRegularPolygon(ctx, 0, 0, r * 0.56, 6);
        ctx.strokeStyle = '#fda4af';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = enemy.hitFlash > 0.35 ? '#ffffff' : '#ff1e56';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();

      // Frost chill ring when slowed
      if (isSlowed) {
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.arc(0, 0, enemy.radius + 3.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Clean HP bar (shown when damaged or boss)
      if (enemy.hp < enemy.maxHp || enemy.isBoss) {
        const barW = enemy.isBoss ? 44 : Math.max(22, enemy.radius * 2.2);
        const barH = enemy.isBoss ? 5 : 3.5;
        const barX = -barW / 2;
        const barY = -enemy.radius - (enemy.isBoss ? 12 : 9);
        const ratio = Math.max(0, Math.min(1, enemy.hp / enemy.maxHp));

        ctx.fillStyle = 'rgba(4, 7, 15, 0.85)';
        ctx.fillRect(barX - 1, barY - 1, barW + 2, barH + 2);

        ctx.fillStyle = enemy.isBoss
          ? '#ff1e56'
          : ratio > 0.5
          ? '#22c55e'
          : ratio > 0.25
          ? '#facc15'
          : '#ef4444';
        ctx.fillRect(barX, barY, barW * ratio, barH);
      }

      ctx.restore();
    }
  }

  private drawBeams(ctx: CanvasRenderingContext2D, beams: BeamEffect[]): void {
    for (const beam of beams) {
      const alpha = Math.max(0, beam.life / beam.maxLife);
      ctx.save();
      ctx.lineCap = 'round';

      // Outer neon glow
      ctx.strokeStyle = beam.color;
      ctx.globalAlpha = alpha * 0.45;
      ctx.lineWidth = beam.width * 3.2;
      ctx.beginPath();
      ctx.moveTo(beam.x1, beam.y1);
      ctx.lineTo(beam.x2, beam.y2);
      ctx.stroke();

      // Core beam
      ctx.strokeStyle = beam.color;
      ctx.globalAlpha = alpha * 0.9;
      ctx.lineWidth = beam.width * 1.3;
      ctx.beginPath();
      ctx.moveTo(beam.x1, beam.y1);
      ctx.lineTo(beam.x2, beam.y2);
      ctx.stroke();

      // White-hot center filament
      ctx.strokeStyle = '#ffffff';
      ctx.globalAlpha = alpha;
      ctx.lineWidth = Math.max(1, beam.width * 0.5);
      ctx.beginPath();
      ctx.moveTo(beam.x1, beam.y1);
      ctx.lineTo(beam.x2, beam.y2);
      ctx.stroke();

      ctx.restore();
    }
  }

  private drawProjectiles(ctx: CanvasRenderingContext2D, projectiles: Projectile[]): void {
    for (const proj of projectiles) {
      ctx.save();

      // Glowing trail
      if (proj.trail.length > 1) {
        const trailBaseWidth =
          proj.towerType === 'nova'
            ? 7.2
            : proj.towerType === 'mortar'
            ? 5
            : proj.towerType === 'vulcan'
            ? 2.0
            : 2.6;
        for (let i = 1; i < proj.trail.length; i++) {
          const p0 = proj.trail[i - 1];
          const p1 = proj.trail[i];
          const t = i / proj.trail.length;
          ctx.strokeStyle = proj.color;
          ctx.globalAlpha = t * (proj.towerType === 'nova' ? 0.85 : 0.7);
          ctx.lineWidth = trailBaseWidth * t;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();
        }
      }

      if (proj.towerType === 'vulcan') {
        // Sleek high-velocity kinetic tracer bolt
        const angle = Math.atan2(proj.vy, proj.vx);
        ctx.translate(proj.x, proj.y);
        ctx.rotate(angle);
        ctx.globalAlpha = 1;
        ctx.strokeStyle = proj.color;
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-7, 0);
        ctx.lineTo(3, 0);
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-2, 0);
        ctx.lineTo(4, 0);
        ctx.stroke();
      } else {
        // Projectile orb (pulse, mortar, nova)
        const radius =
          proj.towerType === 'nova' ? 7.2 : proj.towerType === 'mortar' ? 5.2 : 3.2;
        ctx.globalAlpha = 1;
        const glow = ctx.createRadialGradient(proj.x, proj.y, 1, proj.x, proj.y, radius * 2.6);
        glow.addColorStop(0, '#ffffff');
        glow.addColorStop(0.45, proj.color);
        glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(proj.x, proj.y, radius * 2.6, 0, Math.PI * 2);
        ctx.fill();

        if (proj.towerType === 'nova') {
          ctx.strokeStyle = '#fef08a';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(proj.x, proj.y, radius * 0.95, 0, Math.PI * 2);
          ctx.stroke();
        }

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(proj.x, proj.y, radius * 0.55, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  private drawShockwaves(ctx: CanvasRenderingContext2D, shockwaves: Shockwave[]): void {
    for (const sw of shockwaves) {
      const progress = 1 - Math.max(0, sw.life / sw.maxLife);
      const alpha = Math.max(0, sw.life / sw.maxLife);
      const radius = Math.max(2, sw.radius);

      ctx.save();
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, radius, 0, Math.PI * 2);

      if (sw.fillAlpha > 0) {
        ctx.fillStyle = sw.color;
        ctx.globalAlpha = alpha * sw.fillAlpha;
        ctx.fill();
      }

      ctx.strokeStyle = sw.color;
      ctx.globalAlpha = alpha * 0.85;
      ctx.lineWidth = Math.max(1, 3.2 * (1 - progress * 0.6));
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawParticles(ctx: CanvasRenderingContext2D, particles: Particle[]): void {
    for (const p of particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      const size = Math.max(0.8, p.size * alpha);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawDesertNpc(
    ctx: CanvasRenderingContext2D,
    npc: DesertNpcState,
    time: number
  ): void {
    if (npc.mode === 'respawning') return;

    const isMeanMugging = npc.mode === 'mean_mug';
    const isCharging = npc.mode === 'charging';
    const isFighting = npc.mode === 'fighting';
    const isCombat = isCharging || isFighting;

    // Smooth springy pop-in/out scale during mean-mug
    let scale = 1;
    if (isMeanMugging) {
      const elapsed = 2.8 - npc.modeTimer;
      const popIn = Math.min(1, elapsed / 0.16);
      const popOut = Math.min(1, npc.modeTimer / 0.18);
      const ease = Math.min(popIn, popOut);
      scale = 1 + 0.32 * ease;
    } else if (isFighting) {
      scale = 1.08 + (npc.slashTimer > 0 ? 0.06 : 0);
    }

    const stride = isMeanMugging ? 0 : Math.sin(npc.walkPhase);
    const bob = isMeanMugging ? 0 : Math.abs(Math.cos(npc.walkPhase)) * (isCharging ? 2.6 : 1.8);

    ctx.save();
    ctx.translate(npc.x, npc.y);

    // Subtle menacing crimson aura when mean-mugging or fiery combat aura when dueling
    if (isMeanMugging || isCombat) {
      const auraPulse = 1 + Math.sin(time * (isCombat ? 14 : 10)) * 0.08;
      const auraRadius = (isCombat ? 24 : 30) * auraPulse;
      const aura = ctx.createRadialGradient(0, -4, 4, 0, -4, auraRadius);
      if (isCombat) {
        aura.addColorStop(0, 'rgba(251, 191, 36, 0.36)');
        aura.addColorStop(0.6, 'rgba(234, 88, 12, 0.18)');
        aura.addColorStop(1, 'rgba(234, 88, 12, 0)');
      } else {
        aura.addColorStop(0, 'rgba(220, 38, 38, 0.38)');
        aura.addColorStop(0.6, 'rgba(127, 29, 29, 0.16)');
        aura.addColorStop(1, 'rgba(127, 29, 29, 0)');
      }
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, -4, auraRadius, 0, Math.PI * 2);
      ctx.fill();
    }

    // Ground contact shadow
    ctx.fillStyle = 'rgba(56, 26, 8, 0.36)';
    ctx.beginPath();
    ctx.ellipse(0, 14, 10 * scale, 4 * scale, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.scale(scale, scale);
    ctx.translate(0, -bob);

    // Fluttering crimson cape/scarf behind torso
    const capeDir = isMeanMugging ? -1 : -npc.facing;
    const flutter = Math.sin(time * 8 + npc.walkPhase * 0.7) * 2.5;
    ctx.fillStyle = '#b91c1c';
    ctx.strokeStyle = '#7f1d1d';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(capeDir * 2, -4);
    ctx.quadraticCurveTo(capeDir * 11, 2 + flutter * 0.5, capeDir * 14, 11 + flutter);
    ctx.lineTo(capeDir * 6, 10 + flutter * 0.4);
    ctx.quadraticCurveTo(capeDir * 4, 4, 0, -2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Animated legs & desert boots
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 3.4;
    ctx.lineCap = 'round';
    if (isMeanMugging) {
      // Wide planted power stance facing the player
      ctx.beginPath();
      ctx.moveTo(-3.5, 5);
      ctx.lineTo(-5.5, 13);
      ctx.moveTo(3.5, 5);
      ctx.lineTo(5.5, 13);
      ctx.stroke();
    } else {
      const legSwing = stride * 5.2;
      ctx.beginPath();
      ctx.moveTo(-2, 5);
      ctx.lineTo(-2 + legSwing, 13);
      ctx.moveTo(2, 5);
      ctx.lineTo(2 - legSwing, 13);
      ctx.stroke();
    }

    // Bronze/sand warrior tunic
    ctx.fillStyle = npc.hitFlash > 0.25 ? '#fca5a5' : '#d6a364';
    ctx.strokeStyle = '#5c2d0e';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-7, -5);
    ctx.lineTo(7, -5);
    ctx.lineTo(8.5, 7);
    ctx.lineTo(-8.5, 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Bronze shoulder trim & sash
    ctx.fillStyle = '#9a521f';
    ctx.fillRect(-7.5, -5.5, 15, 3);
    ctx.fillStyle = '#5c2d0e';
    ctx.fillRect(-7.8, 2.5, 15.6, 2.5);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(-2, 2.2, 4, 3);

    // Desert spear held at his side
    ctx.save();
    if (isMeanMugging) {
      // Planted upright beside him
      ctx.strokeStyle = '#6b3b18';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(11, 13);
      ctx.lineTo(11, -15);
      ctx.stroke();

      // Crimson spear tassel
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.moveTo(11, -13);
      ctx.lineTo(15.5, -9.5 + flutter * 0.35);
      ctx.lineTo(11.5, -8.5);
      ctx.closePath();
      ctx.fill();

      // Gleaming bronze-steel spearhead
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(11, -22);
      ctx.lineTo(13.8, -14.5);
      ctx.lineTo(8.2, -14.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      const f = npc.facing;
      ctx.strokeStyle = '#6b3b18';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-f * 7, 8);
      ctx.lineTo(f * 13, -10);
      ctx.stroke();

      // Crimson wrap
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.arc(f * 10.5, -7.8, 2, 0, Math.PI * 2);
      ctx.fill();

      // Spearhead
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(f * 17, -13.5);
      ctx.lineTo(f * 11, -11.5);
      ctx.lineTo(f * 13.5, -7.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    // Animated bright spear/sword slash arc during melee strikes
    if (npc.slashTimer > 0) {
      const slashProgress = 1 - Math.min(1, npc.slashTimer / 0.26);
      const slashAlpha = Math.max(0, 1 - slashProgress * 0.9);
      const startAngle = npc.slashAngle - 1.05 + slashProgress * 0.35;
      const endAngle = npc.slashAngle + 1.05 + slashProgress * 0.35;

      ctx.save();
      ctx.lineCap = 'round';

      // Outer fiery amber slash glow
      ctx.beginPath();
      ctx.arc(0, -2, 22 + slashProgress * 4, startAngle, endAngle);
      ctx.strokeStyle = '#f97316';
      ctx.globalAlpha = slashAlpha * 0.55;
      ctx.lineWidth = 7 * (1 - slashProgress * 0.4);
      ctx.stroke();

      // Bright golden-white blade arc
      ctx.beginPath();
      ctx.arc(0, -2, 21 + slashProgress * 4, startAngle + 0.12, endAngle);
      ctx.strokeStyle = '#fef9c3';
      ctx.globalAlpha = slashAlpha * 0.95;
      ctx.lineWidth = 3 * (1 - slashProgress * 0.35);
      ctx.stroke();

      ctx.restore();
    }

    // Head & expressive face
    if (isMeanMugging) {
      // Enlarged front-facing head for maximum mean-mug clarity
      const headY = -12.5;
      const headR = 8.4;

      // Face
      ctx.fillStyle = '#e4ae7c';
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, headY, headR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Desert headband/helmet wrap
      ctx.fillStyle = '#c88c48';
      ctx.beginPath();
      ctx.arc(0, headY - 1.2, headR + 0.5, Math.PI * 1.05, Math.PI * 1.95);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Crimson headband strip + bronze brow emblem
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(-headR + 0.3, headY - 4.8, (headR - 0.3) * 2, 2.4);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(-2.2, headY - 5.2, 4.4, 3);

      // Narrowed glaring eyes staring straight at the player
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-5.6, headY - 0.6, 4.2, 2.3);
      ctx.fillRect(1.4, headY - 0.6, 4.2, 2.3);

      // Bright piercing pupils locked onto the player
      ctx.fillStyle = '#111827';
      ctx.fillRect(-4.3, headY - 0.5, 2.1, 2.1);
      ctx.fillRect(2.2, headY - 0.5, 2.1, 2.1);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(-3.8, headY - 0.2, 1, 1);
      ctx.fillRect(2.7, headY - 0.2, 1, 1);

      // Steep furrowed V-shaped eyebrows
      ctx.strokeStyle = '#291002';
      ctx.lineWidth = 2.1;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-6.4, headY - 2.6);
      ctx.lineTo(-1.1, headY - 0.3);
      ctx.moveTo(6.4, headY - 2.6);
      ctx.lineTo(1.1, headY - 0.3);
      ctx.stroke();

      // Stern downward frown / grimace
      ctx.strokeStyle = '#3b1506';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(-3.4, headY + 4.8);
      ctx.quadraticCurveTo(0, headY + 2.6, 3.4, headY + 4.8);
      ctx.stroke();

      // Subtle comic squint / anger vein mark at upper-right temple
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(7.5, headY - 9.5);
      ctx.lineTo(9.5, headY - 7.5);
      ctx.moveTo(10.5, headY - 10);
      ctx.lineTo(9.5, headY - 7.5);
      ctx.moveTo(11.5, headY - 7);
      ctx.lineTo(9.5, headY - 7.5);
      ctx.stroke();
    } else {
      // Compact walking head with desert headband
      const headY = -10.5;
      const headR = 5.6;
      const f = npc.facing;

      ctx.fillStyle = '#e4ae7c';
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, headY, headR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Sand helmet/headwrap
      ctx.fillStyle = '#c88c48';
      ctx.beginPath();
      ctx.arc(0, headY - 0.8, headR + 0.4, Math.PI * 1.05, Math.PI * 1.95);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Crimson headband + trailing tie
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(-headR, headY - 3.2, headR * 2, 1.9);
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-f * 5.2, headY - 2.3);
      ctx.lineTo(-f * 9.5, headY - 1.2 + flutter * 0.35);
      ctx.stroke();

      // Focused walking eyes looking toward travel direction
      ctx.fillStyle = '#1f1208';
      ctx.fillRect(f * 1.4, headY - 0.5, 1.5, 1.5);
      ctx.fillRect(f * 3.5, headY - 0.5, 1.4, 1.5);
    }

    ctx.restore();

    // Warrior HP bar above head while in combat or regenerating
    if (isCombat || npc.hp < npc.maxHp) {
      const hpRatio = npc.maxHp > 0 ? Math.max(0, Math.min(1, npc.hp / npc.maxHp)) : 0;
      const barW = 28;
      const barH = 4;
      const barX = -barW / 2;
      const barY = -26;

      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.fillRect(barX - 1, barY - 1, barW + 2, barH + 2);
      ctx.fillStyle = hpRatio > 0.5 ? '#22c55e' : hpRatio > 0.25 ? '#facc15' : '#ef4444';
      ctx.fillRect(barX, barY, barW * hpRatio, barH);
      ctx.restore();
    }

    // Crisp comic speech bubble floating above him during mean_mug
    if (isMeanMugging) {
      this.drawDesertNpcSpeechBubble(ctx, npc.x, npc.y, npc.meanMugLine);
    }

    ctx.restore();
  }

  private drawDesertNpcSpeechBubble(
    ctx: CanvasRenderingContext2D,
    npcX: number,
    npcY: number,
    line: string
  ): void {
    ctx.save();
    ctx.font = '700 11px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
    const textW = ctx.measureText(line).width;
    const padX = 10;
    const bubbleW = Math.max(72, textW + padX * 2);
    const bubbleH = 24;

    // Clamp horizontally so bubble never clips off-canvas
    const desiredCenterX = 0;
    const minCenterX = 8 + bubbleW / 2 - npcX;
    const maxCenterX = CANVAS_WIDTH - 8 - bubbleW / 2 - npcX;
    const bubbleCenterX = Math.max(minCenterX, Math.min(maxCenterX, desiredCenterX));

    // Place above warrior head; flip below only if very near top edge
    const placeBelow = npcY < 66;
    const bubbleY = placeBelow ? 24 : -58;
    const bubbleX = bubbleCenterX - bubbleW / 2;

    // Drop shadow
    ctx.fillStyle = 'rgba(41, 21, 8, 0.32)';
    ctx.beginPath();
    ctx.roundRect(bubbleX + 2, bubbleY + 2, bubbleW, bubbleH, 7);
    ctx.fill();

    // Warm cream comic bubble body
    ctx.fillStyle = '#fffbeb';
    ctx.strokeStyle = '#291508';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(bubbleX, bubbleY, bubbleW, bubbleH, 7);
    ctx.fill();
    ctx.stroke();

    // Pointer tail toward warrior's head
    const tailX = Math.max(bubbleX + 10, Math.min(bubbleX + bubbleW - 10, 0));
    ctx.fillStyle = '#fffbeb';
    ctx.beginPath();
    if (placeBelow) {
      ctx.moveTo(tailX - 5, bubbleY + 1);
      ctx.lineTo(tailX, bubbleY - 7);
      ctx.lineTo(tailX + 5, bubbleY + 1);
    } else {
      ctx.moveTo(tailX - 5, bubbleY + bubbleH - 1);
      ctx.lineTo(tailX, bubbleY + bubbleH + 7);
      ctx.lineTo(tailX + 5, bubbleY + bubbleH - 1);
    }
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#291508';
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (placeBelow) {
      ctx.moveTo(tailX - 5, bubbleY);
      ctx.lineTo(tailX, bubbleY - 7);
      ctx.lineTo(tailX + 5, bubbleY);
    } else {
      ctx.moveTo(tailX - 5, bubbleY + bubbleH);
      ctx.lineTo(tailX, bubbleY + bubbleH + 7);
      ctx.lineTo(tailX + 5, bubbleY + bubbleH);
    }
    ctx.stroke();

    // Bubble text
    ctx.fillStyle = '#291508';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(line, bubbleCenterX, bubbleY + bubbleH / 2 + 0.5);

    ctx.restore();
  }

  private drawFloatingTexts(ctx: CanvasRenderingContext2D, texts: FloatingText[]): void {
    ctx.save();
    ctx.font = '700 12px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (const ft of texts) {
      const alpha = Math.max(0, Math.min(1, (ft.life / ft.maxLife) * 1.4));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = 'rgba(4, 7, 15, 0.85)';
      ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }

    ctx.restore();
  }

  private drawPausedOverlay(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.fillStyle = 'rgba(4, 7, 15, 0.35)';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    ctx.font = '700 14px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(0, 240, 255, 0.85)';
    ctx.fillText('// SIMULATION PAUSED', CANVAS_WIDTH / 2, 26);
    ctx.restore();
  }

  private traceRegularPolygon(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    radius: number,
    sides: number
  ): void {
    ctx.beginPath();
    for (let i = 0; i < sides; i++) {
      const a = (i * Math.PI * 2) / sides - Math.PI / 2;
      const px = cx + Math.cos(a) * radius;
      const py = cy + Math.sin(a) * radius;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }
}
