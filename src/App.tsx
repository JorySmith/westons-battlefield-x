import { useCallback, useEffect, useRef, useState } from 'react';
import { BossHealthBar } from './components/BossHealthBar';
import { GameOverlay } from './components/GameOverlay';
import { NextWavePreview } from './components/NextWavePreview';
import { TopHud } from './components/TopHud';
import { TowerBuildDock } from './components/TowerBuildDock';
import { TowerInspector } from './components/TowerInspector';
import { CANVAS_HEIGHT, CANVAS_WIDTH } from './config/map';
import { TOWER_CONFIGS, TOWER_LIST } from './config/towers';
import { GameEngine } from './engine/GameEngine';
import { GameHudState, GameSpeed, MapId, TowerType } from './types/game';

const INITIAL_HUD: GameHudState = {
  mapId: 'circuit',
  credits: 250,
  coreHp: 20,
  maxCoreHp: 20,
  wave: 0,
  totalWaves: 15,
  matchNumber: 1,
  matchHpMultiplier: 1,
  waveActive: false,
  waveEnemiesRemaining: 0,
  isPaused: false,
  speed: 1,
  autoWave: false,
  status: 'playing',
  selectedBuildTower: null,
  selectedTower: null,
  upgradableCount: 0,
  upgradableTotalCost: 0,
  pendingPlacement: null,
  nextWaveTitle: null,
  nextWaveBonus: 0,
  nextWavePreview: [],
  bossInfo: null,
  sfxMuted: false,
  musicMuted: false,
  activeLyric: null,
  stats: {
    enemiesDefeated: 0,
    towersBuilt: 0,
    totalCreditsEarned: 0,
    wavesCleared: 0,
  },
};

const HOTKEY_TOWER_MAP: Record<string, TowerType> = Object.fromEntries(
  TOWER_LIST.map((tower) => [tower.hotkey, tower.type])
);

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const [hud, setHud] = useState<GameHudState>(INITIAL_HUD);
  const hudRef = useRef<GameHudState>(INITIAL_HUD);
  const [showUpgradeTip, setShowUpgradeTip] = useState(false);
  const upgradeTipShownRef = useRef(false);
  const upgradeTipTimerRef = useRef<number | null>(null);

  const dismissUpgradeTip = useCallback(() => {
    setShowUpgradeTip(false);
    if (upgradeTipTimerRef.current !== null) {
      window.clearTimeout(upgradeTipTimerRef.current);
      upgradeTipTimerRef.current = null;
    }
  }, []);

  const resetUpgradeTip = useCallback(() => {
    upgradeTipShownRef.current = false;
    dismissUpgradeTip();
  }, [dismissUpgradeTip]);

  useEffect(() => {
    hudRef.current = hud;
  }, [hud]);

  useEffect(() => {
    if (hud.status !== 'playing') {
      dismissUpgradeTip();
      return;
    }

    if (hud.selectedTower !== null) {
      if (showUpgradeTip) dismissUpgradeTip();
      return;
    }

    if (
      !upgradeTipShownRef.current &&
      hud.stats.towersBuilt >= 1 &&
      hud.credits >= 85 &&
      (hud.wave >= 2 || hud.stats.wavesCleared >= 1)
    ) {
      upgradeTipShownRef.current = true;
      setShowUpgradeTip(true);
      upgradeTipTimerRef.current = window.setTimeout(() => {
        setShowUpgradeTip(false);
        upgradeTipTimerRef.current = null;
      }, 9000);
    }
  }, [hud.status, hud.selectedTower, hud.stats.towersBuilt, hud.stats.wavesCleared, hud.credits, hud.wave, showUpgradeTip, dismissUpgradeTip]);

  useEffect(() => {
    return () => {
      if (upgradeTipTimerRef.current !== null) {
        window.clearTimeout(upgradeTipTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new GameEngine(canvas, (nextHud) => {
      hudRef.current = nextHud;
      setHud(nextHud);
    });
    engineRef.current = engine;
    engine.start();

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.repeat) return;

      const engine = engineRef.current;
      if (!engine) return;
      const current = hudRef.current;

      if (e.key === 'Escape') {
        e.preventDefault();
        engine.cancelSelection();
        return;
      }

      if (current.status !== 'playing') return;

      const mappedTower = HOTKEY_TOWER_MAP[e.key];
      if (mappedTower) {
        e.preventDefault();
        engine.selectBuildTower(
          current.selectedBuildTower === mappedTower ? null : mappedTower
        );
        return;
      }

      if (e.code === 'Space' || e.key === ' ') {
        e.preventDefault();
        if (!current.waveActive) {
          engine.startNextWave();
        } else {
          engine.togglePause();
        }
        return;
      }

      if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        engine.cycleSpeed();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleSelectBuildTower = useCallback((type: TowerType | null) => {
    engineRef.current?.selectBuildTower(type);
  }, []);

  const handleStartWave = useCallback(() => {
    engineRef.current?.startNextWave();
  }, []);

  const handleTogglePause = useCallback(() => {
    engineRef.current?.togglePause();
  }, []);

  const handleSetSpeed = useCallback((speed: GameSpeed) => {
    engineRef.current?.setSpeed(speed);
  }, []);

  const handleToggleSfx = useCallback(() => {
    engineRef.current?.toggleSfxMute();
  }, []);

  const handleToggleMusic = useCallback(() => {
    engineRef.current?.toggleMusicMute();
  }, []);

  const handleUpgradeTower = useCallback(() => {
    engineRef.current?.upgradeSelectedTower();
  }, []);

  const handleUpgradeAll = useCallback(() => {
    engineRef.current?.upgradeAllAvailable();
  }, []);

  const handleSellTower = useCallback(() => {
    engineRef.current?.sellSelectedTower();
  }, []);

  const handleCycleTargeting = useCallback(() => {
    engineRef.current?.cycleSelectedTowerTargeting();
  }, []);

  const handleCancelSelection = useCallback(() => {
    engineRef.current?.cancelSelection();
  }, []);

  const handleConfirmPendingPlacement = useCallback(() => {
    engineRef.current?.confirmPendingPlacement();
  }, []);

  const handleCancelPendingPlacement = useCallback(() => {
    engineRef.current?.cancelPendingPlacement();
  }, []);

  const handleSelectMap = useCallback((mapId: MapId) => {
    engineRef.current?.setMap(mapId);
  }, []);

  const handleRestart = useCallback(() => {
    resetUpgradeTip();
    engineRef.current?.restart();
  }, [resetUpgradeTip]);

  const handleResetScaling = useCallback(() => {
    resetUpgradeTip();
    engineRef.current?.resetMatchScaling();
  }, [resetUpgradeTip]);

  return (
    <div className="app-shell">
      <TopHud
        hud={hud}
        onSelectMap={handleSelectMap}
        onStartWave={handleStartWave}
        onTogglePause={handleTogglePause}
        onSetSpeed={handleSetSpeed}
        onToggleSfx={handleToggleSfx}
        onToggleMusic={handleToggleMusic}
      />

      <main className="main-workspace">
        <div className="arena-viewport">
          <div className="arena-frame">
            <canvas
              ref={canvasRef}
              width={CANVAS_WIDTH}
              height={CANVAS_HEIGHT}
              className="arena-canvas"
            />

            {hud.bossInfo && <BossHealthBar bossInfo={hud.bossInfo} />}

            {hud.activeLyric && (
              <div
                key={hud.activeLyric}
                className={`desert-lyric-banner${hud.mapId !== 'desert' ? ' lyric-banner--neon' : ''}${hud.bossInfo ? ' below-boss' : ''}`}
                role="status"
                aria-live="polite"
              >
                <span className="desert-lyric-icon" aria-hidden="true">
                  ♪
                </span>
                <span className="desert-lyric-text">{hud.activeLyric}</span>
              </div>
            )}

            {hud.isPaused && hud.status === 'playing' && (
              <div className="arena-pill paused" role="status">
                SIMULATION PAUSED
              </div>
            )}

            {hud.pendingPlacement && hud.status === 'playing' && (
              <div
                className={`placement-confirm-bar ${hud.pendingPlacement.valid ? 'valid' : 'invalid'}`}
                role="region"
                aria-label="Confirm Tower Placement"
              >
                {hud.pendingPlacement.valid ? (
                  <button
                    type="button"
                    className="placement-confirm-btn"
                    onClick={handleConfirmPendingPlacement}
                  >
                    ✓ PLACE {TOWER_CONFIGS[hud.pendingPlacement.type].name.toUpperCase()} (
                    {hud.pendingPlacement.cost} CR)
                  </button>
                ) : (
                  <div className="placement-invalid-badge" role="status">
                    INVALID TILE — DRAG TO OPEN GRID
                  </div>
                )}
                <button
                  type="button"
                  className="placement-cancel-btn"
                  onClick={handleCancelPendingPlacement}
                >
                  ✕ CANCEL
                </button>
              </div>
            )}

            {hud.selectedBuildTower && !hud.pendingPlacement && hud.status === 'playing' && (
              <>
                <div className="arena-pill desktop-place-hint" role="status">
                  PLACING: {TOWER_CONFIGS[hud.selectedBuildTower].name.toUpperCase()} · CLICK GRID
                  TO DEPLOY · ESC TO CANCEL
                </div>
                <div className="arena-pill touch-place-hint" role="status">
                  Tap or drag on grid to aim • Tap ✓ to place
                </div>
              </>
            )}

            {showUpgradeTip && hud.status === 'playing' && !hud.pendingPlacement && (
              <div
                className={`upgrade-tip-popup${hud.selectedBuildTower ? ' above-hint' : ''}`}
                role="status"
                aria-live="polite"
              >
                <div className="upgrade-tip-icon" aria-hidden="true">
                  ⬆
                </div>
                <div className="upgrade-tip-content">
                  <div className="upgrade-tip-title">Try Upgrading Your Turrets!</div>
                  <div className="upgrade-tip-subtitle">
                    Tap any placed turret to boost damage, range &amp; fire rate.
                  </div>
                </div>
                <div className="upgrade-tip-actions">
                  <button
                    type="button"
                    className="upgrade-tip-gotit"
                    onClick={dismissUpgradeTip}
                  >
                    Got it
                  </button>
                  <button
                    type="button"
                    className="upgrade-tip-close"
                    onClick={dismissUpgradeTip}
                    aria-label="Dismiss upgrade tip"
                  >
                    ✕
                  </button>
                </div>
              </div>
            )}

            {(hud.status === 'victory' || hud.status === 'defeat') && (
              <GameOverlay
                status={hud.status}
                stats={hud.stats}
                totalWaves={hud.totalWaves}
                matchNumber={hud.matchNumber}
                matchHpMultiplier={hud.matchHpMultiplier}
                onRestart={handleRestart}
                onResetScaling={handleResetScaling}
              />
            )}
          </div>
        </div>

        <aside className="sidebar" aria-label="Command Sidebar">
          <TowerBuildDock
            credits={hud.credits}
            selectedBuildTower={hud.selectedBuildTower}
            upgradableCount={hud.upgradableCount}
            upgradableTotalCost={hud.upgradableTotalCost}
            onSelectTower={handleSelectBuildTower}
            onUpgradeAll={handleUpgradeAll}
          />

          <TowerInspector
            tower={hud.selectedTower}
            credits={hud.credits}
            onUpgrade={handleUpgradeTower}
            onSell={handleSellTower}
            onCycleTargeting={handleCycleTargeting}
            onClose={handleCancelSelection}
          />

          <NextWavePreview
            wave={hud.wave}
            totalWaves={hud.totalWaves}
            nextWaveTitle={hud.nextWaveTitle}
            nextWaveBonus={hud.nextWaveBonus}
            nextWavePreview={hud.nextWavePreview}
          />
        </aside>
      </main>
    </div>
  );
}
