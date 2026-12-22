import { MAPS } from '../config/map';
import { GameHudState, GameSpeed, MapId } from '../types/game';

interface TopHudProps {
  hud: GameHudState;
  onSelectMap: (mapId: MapId) => void;
  onStartWave: () => void;
  onTogglePause: () => void;
  onSetSpeed: (speed: GameSpeed) => void;
  onToggleAutoWave: () => void;
  onToggleSfx: () => void;
  onToggleMusic: () => void;
}

const SPEEDS: GameSpeed[] = [1, 2, 3];

export function TopHud({
  hud,
  onSelectMap,
  onStartWave,
  onTogglePause,
  onSetSpeed,
  onToggleAutoWave,
  onToggleSfx,
  onToggleMusic,
}: TopHudProps) {
  const isPlaying = hud.status === 'playing';
  const lowHp = hud.coreHp <= Math.max(5, Math.floor(hud.maxCoreHp * 0.3));
  const startDisabled = !isPlaying || hud.waveActive || hud.wave >= hud.totalWaves;

  return (
    <header className="top-hud">
      <div className="hud-brand">
        <div className="brand-emblem" aria-hidden="true" />
        <h1 className="brand-title">WESTON'S BATTLEFIELD X</h1>
      </div>

      <div className="map-switcher" title="Switch map — keeps towers">
        <label className="map-switcher-label" htmlFor="map-select">
          MAP
        </label>
        <select
          id="map-select"
          className="map-select"
          value={hud.mapId}
          aria-label="Select Map"
          title="Switch map — keeps towers"
          onChange={(e) => {
            onSelectMap(e.target.value as MapId);
            e.currentTarget.blur();
          }}
        >
          {MAPS.map((map) => (
            <option key={map.id} value={map.id}>
              {map.name}
            </option>
          ))}
        </select>
      </div>

      <div className="hud-metrics">
        <div className={`metric-pill hp ${lowHp ? 'low' : ''}`} title="Defense Core Integrity">
          <span className="metric-label">CORE</span>
          <span className="metric-value hp-val">
            {hud.coreHp}
            <span className="metric-sub">/{hud.maxCoreHp}</span>
          </span>
        </div>

        <div className="metric-pill credits" title="Available Credits">
          <span className="metric-label">CR</span>
          <span className="metric-value credits-val">{hud.credits}</span>
        </div>

        <div className="metric-pill wave" title="Current Wave">
          <span className="metric-label">WAVE</span>
          <span className="metric-value wave-val">
            {hud.wave}
            <span className="metric-sub">/{hud.totalWaves}</span>
          </span>
          <span
            className={`match-tier-badge${hud.matchNumber > 1 ? ' scaled' : ''}`}
            title={`Match ${hud.matchNumber} — Enemy HP ×${hud.matchHpMultiplier.toFixed(2)} (+10% after every match)`}
          >
            {hud.matchNumber > 1
              ? `M${hud.matchNumber} • ${hud.matchHpMultiplier.toFixed(2)}×`
              : 'M1'}
          </span>
        </div>
      </div>

      <div className="hud-controls">
        <div className="audio-controls" role="group" aria-label="Audio Controls">
          <button
            type="button"
            className={`hud-btn audio-btn ${hud.sfxMuted ? 'audio-muted' : 'audio-on'}`}
            onClick={onToggleSfx}
            aria-pressed={hud.sfxMuted}
            aria-label={hud.sfxMuted ? 'Unmute sound effects' : 'Mute sound effects'}
            title={hud.sfxMuted ? 'Unmute Sound Effects' : 'Mute Sound Effects'}
          >
            <span className="audio-icon" aria-hidden="true">
              {hud.sfxMuted ? '🔇' : '🔊'}
            </span>
            <span>SFX</span>
          </button>

          <button
            type="button"
            className={`hud-btn audio-btn ${hud.musicMuted ? 'audio-muted' : 'audio-on'}`}
            onClick={onToggleMusic}
            aria-pressed={hud.musicMuted}
            aria-label={hud.musicMuted ? 'Unmute background music' : 'Mute background music'}
            title={hud.musicMuted ? 'Unmute Background Music' : 'Mute Background Music'}
          >
            <span className="audio-icon" aria-hidden="true">
              {hud.musicMuted ? '🔇' : '🎵'}
            </span>
            <span>BGM</span>
          </button>
        </div>

        <button
          type="button"
          className={`hud-btn ${hud.isPaused ? 'active' : ''}`}
          onClick={onTogglePause}
          disabled={!isPlaying}
          title="Pause / Resume (Space while wave active)"
        >
          {hud.isPaused ? 'RESUME' : 'PAUSE'}
        </button>

        <div className="speed-group" role="group" aria-label="Game Speed">
          {SPEEDS.map((spd) => (
            <button
              key={spd}
              type="button"
              className={`speed-btn ${hud.speed === spd ? 'active' : ''}`}
              onClick={() => onSetSpeed(spd)}
              disabled={!isPlaying}
              title={`Set speed to ${spd}x (F to cycle)`}
            >
              {spd}x
            </button>
          ))}
        </div>

        <button
          type="button"
          className={`hud-btn ${hud.autoWave ? 'auto-on' : ''}`}
          onClick={onToggleAutoWave}
          disabled={!isPlaying}
          title="Automatically launch the next wave when cleared"
        >
          <span className="auto-led" aria-hidden="true" />
          AUTO
        </button>

        <button
          type="button"
          className="start-wave-btn"
          onClick={onStartWave}
          disabled={startDisabled}
          title={hud.waveActive ? 'Wave in progress' : 'Launch next wave (Space)'}
        >
          {hud.waveActive ? (
            <>
              <span className="wave-pulse-dot" aria-hidden="true" />
              <span>HOSTILES: {hud.waveEnemiesRemaining}</span>
            </>
          ) : (
            <span>START WAVE</span>
          )}
        </button>
      </div>
    </header>
  );
}
