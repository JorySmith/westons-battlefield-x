import type { CSSProperties } from 'react';
import { TOWER_CONFIGS } from '../config/towers';
import { SelectedTowerInfo, TargetingMode } from '../types/game';

interface TowerInspectorProps {
  tower: SelectedTowerInfo | null;
  credits: number;
  onUpgrade: () => void;
  onSell: () => void;
  onCycleTargeting: () => void;
  onClose: () => void;
}

const TARGETING_LABELS: Record<TargetingMode, string> = {
  first: 'First',
  strongest: 'Strongest',
  closest: 'Closest',
};

export function TowerInspector({
  tower,
  credits,
  onUpgrade,
  onSell,
  onCycleTargeting,
  onClose,
}: TowerInspectorProps) {
  if (!tower) {
    return (
      <section className="panel" aria-label="Tactical Controls">
        <div className="panel-header">
          <span className="panel-title">Tactical Controls</span>
        </div>
        <div className="tactical-guide keyboard-guide">
          <div className="guide-row">
            <span>Select turret</span>
            <span className="guide-keys">1 – 8</span>
          </div>
          <div className="guide-row">
            <span>Start wave / Pause</span>
            <span className="guide-keys">SPACE</span>
          </div>
          <div className="guide-row">
            <span>Cycle speed</span>
            <span className="guide-keys">F</span>
          </div>
          <div className="guide-row">
            <span>Cancel / Deselect</span>
            <span className="guide-keys">ESC</span>
          </div>
          <div className="guide-row">
            <span>Inspect turret</span>
            <span className="guide-keys">CLICK</span>
          </div>
        </div>
        <div className="tactical-guide touch-guide">
          <div className="guide-row">
            <span>Deploy turret</span>
            <span className="guide-keys">TAP &amp; DRAG</span>
          </div>
          <div className="guide-row">
            <span>Confirm placement</span>
            <span className="guide-keys">TAP ✓</span>
          </div>
          <div className="guide-row">
            <span>Inspect / Upgrade</span>
            <span className="guide-keys">TAP TURRET</span>
          </div>
        </div>
      </section>
    );
  }

  const config = TOWER_CONFIGS[tower.type];
  const next = tower.nextLevelStats;
  const canUpgrade = tower.upgradeCost !== null && credits >= tower.upgradeCost;
  const style = {
    '--inspector-color': config.color,
  } as CSSProperties;

  const previewParts: string[] = [];
  if (next) {
    const dmgDiff = next.damage - tower.damage;
    const rngDiff = next.range - tower.range;
    const spdDiff = next.fireRate - tower.fireRate;
    if (dmgDiff > 0) previewParts.push(`DMG +${dmgDiff}`);
    if (rngDiff > 0) previewParts.push(`RNG +${rngDiff.toFixed(1)}`);
    if (spdDiff > 0) previewParts.push(`SPD +${spdDiff.toFixed(2)}`);
    if (next.slowFactor !== undefined && tower.slowFactor !== undefined) {
      const slowDiff = Math.round((next.slowFactor - tower.slowFactor) * 100);
      if (slowDiff > 0) previewParts.push(`SLOW +${slowDiff}%`);
    }
    if (next.splashRadius !== undefined && tower.splashRadius !== undefined) {
      const splashDiff = next.splashRadius - tower.splashRadius;
      if (splashDiff > 0) previewParts.push(`AOE +${splashDiff.toFixed(2)}`);
    }
    if (next.chainTargets !== undefined && tower.chainTargets !== undefined) {
      const chainDiff = next.chainTargets - tower.chainTargets;
      if (chainDiff > 0) previewParts.push(`CHAIN +${chainDiff}`);
    }
  }

  const hasSpecialStat =
    tower.slowFactor !== undefined ||
    tower.splashRadius !== undefined ||
    tower.chainTargets !== undefined;

  return (
    <section className="panel inspector-panel" style={style} aria-label="Tower Inspector">
      <div className="inspector-header">
        <div className="inspector-title-group">
          <span
            className="tower-dot"
            style={{ background: config.color, boxShadow: `0 0 8px ${config.color}` }}
            aria-hidden="true"
          />
          <span className="inspector-name">{config.name}</span>
          <span className={`level-badge level-badge--${tower.level}`}>
            {tower.level === 3 ? '★ LVL 3/3 MAX' : `LVL ${tower.level}/3`}
          </span>
        </div>
        <button
          type="button"
          className="close-btn"
          onClick={onClose}
          title="Close inspector (Esc)"
          aria-label="Close inspector"
        >
          ×
        </button>
      </div>

      <div className="stat-grid">
        <div className="stat-box">
          <div className="stat-label">DMG</div>
          <div className="stat-value">
            {tower.damage}
            {next && <span className="stat-delta">→{next.damage}</span>}
          </div>
        </div>
        <div className="stat-box">
          <div className="stat-label">RNG</div>
          <div className="stat-value">
            {tower.range.toFixed(1)}
            {next && <span className="stat-delta">→{next.range.toFixed(1)}</span>}
          </div>
        </div>
        <div className="stat-box">
          <div className="stat-label">SPD</div>
          <div className="stat-value">{tower.fireRate.toFixed(2)}/s</div>
        </div>
      </div>

      {hasSpecialStat && (
        <div className="inspector-extra-row">
          {tower.slowFactor !== undefined && (
            <span>
              SLOW: <strong>{Math.round(tower.slowFactor * 100)}%</strong>
              {next?.slowFactor !== undefined && (
                <span className="stat-delta">→{Math.round(next.slowFactor * 100)}%</span>
              )}
            </span>
          )}
          {tower.splashRadius !== undefined && (
            <span>
              SPLASH: <strong>{tower.splashRadius.toFixed(2)}t</strong>
              {next?.splashRadius !== undefined && (
                <span className="stat-delta">→{next.splashRadius.toFixed(2)}t</span>
              )}
            </span>
          )}
          {tower.chainTargets !== undefined && (
            <span>
              CHAIN: <strong>{tower.chainTargets}</strong>
              {next?.chainTargets !== undefined && next.chainTargets > tower.chainTargets && (
                <span className="stat-delta">→{next.chainTargets}</span>
              )}
            </span>
          )}
          <span>
            KILLS: <strong>{tower.kills}</strong>
          </span>
        </div>
      )}

      {!hasSpecialStat && (
        <div className="inspector-extra-row">
          <span>
            KILLS: <strong>{tower.kills}</strong>
          </span>
          <span>
            DMG DEALT: <strong>{Math.round(tower.totalDamage).toLocaleString()}</strong>
          </span>
        </div>
      )}

      <div className="targeting-row">
        <span className="targeting-label">TARGET</span>
        <button
          type="button"
          className="targeting-btn"
          onClick={onCycleTargeting}
          title="Cycle targeting priority"
        >
          {TARGETING_LABELS[tower.targeting]}
        </button>
      </div>

      <div className="inspector-actions">
        {tower.upgradeCost !== null && next ? (
          <button
            type="button"
            className="upgrade-btn"
            onClick={onUpgrade}
            disabled={!canUpgrade}
          >
            <div className="upgrade-main">
              <span>UPGRADE TO LVL {tower.level + 1}</span>
              <span className="upgrade-cost">{tower.upgradeCost} CR</span>
            </div>
            {previewParts.length > 0 && (
              <div className="upgrade-preview">{previewParts.join(' · ')}</div>
            )}
          </button>
        ) : (
          <button type="button" className="upgrade-btn maxed" disabled>
            <div className="upgrade-main">
              <span>★ MAXED OUT</span>
              <span>LVL 3/3</span>
            </div>
          </button>
        )}

        <button type="button" className="sell-btn" onClick={onSell}>
          <span>SELL TURRET</span>
          <span className="sell-refund">+{tower.sellRefund} CR</span>
        </button>
      </div>
    </section>
  );
}
