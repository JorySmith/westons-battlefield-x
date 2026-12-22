import { GameHudState } from '../types/game';

interface GameOverlayProps {
  status: 'victory' | 'defeat';
  stats: GameHudState['stats'];
  totalWaves: number;
  onRestart: () => void;
}

export function GameOverlay({ status, stats, totalWaves, onRestart }: GameOverlayProps) {
  const isVictory = status === 'victory';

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

        <button type="button" className="play-again-btn" onClick={onRestart}>
          PLAY AGAIN
        </button>
      </div>
    </div>
  );
}
