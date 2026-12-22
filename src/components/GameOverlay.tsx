import { GameHudState } from '../types/game';

interface GameOverlayProps {
  status: 'victory' | 'defeat';
  stats: GameHudState['stats'];
  totalWaves: number;
  matchNumber: number;
  matchHpMultiplier: number;
  onRestart: () => void;
  onResetScaling: () => void;
}

export function GameOverlay({
  status,
  stats,
  totalWaves,
  matchNumber,
  matchHpMultiplier,
  onRestart,
  onResetScaling,
}: GameOverlayProps) {
  const isVictory = status === 'victory';
  const nextMatchNumber = matchNumber + 1;
  const nextHpMultiplier = (matchHpMultiplier * 1.1).toFixed(2);

  return (
    <div className="game-overlay" role="dialog" aria-modal="true" aria-label={isVictory ? 'Victory' : 'Game Over'}>
      <div className={`overlay-modal ${isVictory ? 'victory' : 'defeat'}`}>
        <div className="overlay-kicker">
          {isVictory ? 'SECTOR SECURED' : 'CORE BREACHED'}
        </div>
        <h2 className="overlay-title">{isVictory ? 'VICTORY' : 'GAME OVER'}</h2>
        <p className="overlay-subtitle">
          {isVictory
            ? 'All hostile waves neutralized. Defense grid intact.'
            : 'Hostile units overwhelmed the defense core.'}
        </p>

        <div className="overlay-stats">
          <div className="overlay-stat-card">
            <div className="overlay-stat-label">ENEMIES DEFEATED</div>
            <div className="overlay-stat-value">{stats.enemiesDefeated.toLocaleString()}</div>
          </div>
          <div className="overlay-stat-card">
            <div className="overlay-stat-label">TOWERS BUILT</div>
            <div className="overlay-stat-value">{stats.towersBuilt}</div>
          </div>
          <div className="overlay-stat-card">
            <div className="overlay-stat-label">CREDITS EARNED</div>
            <div className="overlay-stat-value">{stats.totalCreditsEarned.toLocaleString()}</div>
          </div>
          <div className="overlay-stat-card">
            <div className="overlay-stat-label">WAVES CLEARED</div>
            <div className="overlay-stat-value">
              {stats.wavesCleared}/{totalWaves}
            </div>
          </div>
        </div>

        {!isVictory && (
          <div className="overlay-upgrade-tip" role="note">
            Tip: Try Upgrading Your Turrets!
          </div>
        )}

        <div className="overlay-scaling-notice" role="status">
          Next Match #{nextMatchNumber}: Enemy HP ×{nextHpMultiplier} (+10%)
        </div>

        <div className="overlay-actions">
          <button type="button" className="play-again-btn" onClick={onRestart}>
            PLAY AGAIN
          </button>
          {matchNumber >= 2 && (
            <button type="button" className="reset-scaling-btn" onClick={onResetScaling}>
              Reset to Match 1
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
