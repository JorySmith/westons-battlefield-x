import { WavePreviewItem } from '../types/game';

interface NextWavePreviewProps {
  wave: number;
  totalWaves: number;
  nextWaveTitle: string | null;
  nextWaveBonus: number;
  nextWavePreview: WavePreviewItem[];
}

export function NextWavePreview({
  wave,
  totalWaves,
  nextWaveTitle,
  nextWaveBonus,
  nextWavePreview,
}: NextWavePreviewProps) {
  const nextWaveNum = Math.min(wave + 1, totalWaves);

  return (
    <section className="panel wave-preview-panel" aria-label="Next Wave Preview">
      <div className="panel-header">
        <span className="panel-title">
          {nextWaveTitle ? `Next Wave // ${nextWaveNum}` : 'Wave Intel'}
        </span>
        {nextWaveTitle && nextWaveBonus > 0 && (
          <span className="wave-bonus">+{nextWaveBonus} CR</span>
        )}
      </div>

      {nextWaveTitle ? (
        <>
          <div className="wave-meta-row">
            <span className="wave-title">{nextWaveTitle}</span>
          </div>

          <div className="enemy-badge-list">
            {nextWavePreview.map((item) => (
              <div
                key={item.enemyType}
                className={`enemy-badge ${item.isBoss ? 'boss' : ''}`}
              >
                <div className="enemy-badge-left">
                  <span
                    className="enemy-swatch"
                    style={{
                      backgroundColor: item.color,
                      boxShadow: `0 0 8px ${item.color}`,
                    }}
                    aria-hidden="true"
                  />
                  <span className="enemy-name">{item.name}</span>
                  <span className="enemy-count">×{item.count}</span>
                </div>
                {item.isBoss && <span className="boss-chip">BOSS</span>}
              </div>
            ))}
          </div>
        </>
      ) : (
        <div className="wave-empty-msg">All hostile waves accounted for.</div>
      )}
    </section>
  );
}
