interface BossHealthBarProps {
  bossInfo: {
    name: string;
    hp: number;
    maxHp: number;
  };
}

export function BossHealthBar({ bossInfo }: BossHealthBarProps) {
  const pct = Math.max(0, Math.min(100, (bossInfo.hp / Math.max(1, bossInfo.maxHp)) * 100));

  return (
    <div className="boss-bar-container" role="status" aria-label="Boss Health">
      <div className="boss-bar-header">
        <div className="boss-title-wrap">
          <span className="boss-tag">BOSS</span>
          <span className="boss-name">{bossInfo.name}</span>
        </div>
        <span className="boss-hp-text">
          {Math.ceil(bossInfo.hp).toLocaleString()} / {Math.ceil(bossInfo.maxHp).toLocaleString()}
        </span>
      </div>
      <div className="boss-bar-track">
        <div className="boss-bar-fill" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
