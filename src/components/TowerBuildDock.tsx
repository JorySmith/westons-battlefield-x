import type { CSSProperties } from 'react';
import { TOWER_LIST } from '../config/towers';
import { TowerType } from '../types/game';

interface TowerBuildDockProps {
  credits: number;
  selectedBuildTower: TowerType | null;
  upgradableCount: number;
  upgradableTotalCost: number;
  onSelectTower: (type: TowerType | null) => void;
  onUpgradeAll: () => void;
}

export function TowerBuildDock({
  credits,
  selectedBuildTower,
  upgradableCount,
  upgradableTotalCost,
  onSelectTower,
  onUpgradeAll,
}: TowerBuildDockProps) {
  const canUpgradeAll = upgradableCount > 0;

  return (
    <section className="panel build-dock-panel" aria-label="Tower Build Dock">
      <div className="panel-header">
        <span className="panel-title">Deploy Turrets</span>
        <span className="panel-hint keyboard-hint">[1–8]</span>
      </div>

      <div className="tower-grid">
        {TOWER_LIST.map((tower) => {
          const isSelected = selectedBuildTower === tower.type;
          const affordable = credits >= tower.cost;
          const style = {
            '--tower-color': tower.color,
            '--tower-glow': tower.glowColor,
          } as CSSProperties;

          return (
            <button
              key={tower.type}
              type="button"
              className={`tower-card ${isSelected ? 'selected' : ''} ${affordable ? '' : 'unaffordable'}`}
              style={style}
              onClick={() => onSelectTower(isSelected ? null : tower.type)}
              title={`${tower.name} (${tower.cost} CR) — ${tower.description}`}
            >
              <div className="tower-card-top">
                <div className="tower-name-row">
                  <span className="tower-dot" aria-hidden="true" />
                  <span className="tower-short-name">{tower.shortName}</span>
                </div>
                <span className="hotkey-badge keyboard-hint">{tower.hotkey}</span>
              </div>

              <div className="tower-role">{tower.role}</div>

              <div className="tower-cost-row">
                <span className="tower-cost">{tower.cost} CR</span>
                {isSelected && <span className="tower-status-tag">ARMED</span>}
              </div>
            </button>
          );
        })}
      </div>

      <button
        type="button"
        className={`upgrade-all-btn${canUpgradeAll ? ' ready' : ''}`}
        onClick={onUpgradeAll}
        disabled={!canUpgradeAll}
        title={
          canUpgradeAll
            ? `Upgrade ${upgradableCount} turret${upgradableCount === 1 ? '' : 's'} cheapest-first (${upgradableTotalCost} CR)`
            : 'No affordable turret upgrades available'
        }
      >
        <span className="upgrade-all-label">UPGRADE ALL AVAILABLE!</span>
        {canUpgradeAll && (
          <span className="upgrade-all-meta">
            ({upgradableCount} • {upgradableTotalCost} CR)
          </span>
        )}
      </button>
    </section>
  );
}
