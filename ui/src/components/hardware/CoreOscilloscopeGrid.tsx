import React from 'react';

interface CoreOscilloscopeGridProps {
  perCoreHistory: number[][];
  perCoreCurrent: number[];
}

function getColumnCount(coreCount: number): number {
  if (coreCount <= 4) return 2;
  if (coreCount <= 8) return 4;
  if (coreCount <= 12) return 4;
  if (coreCount <= 16) return 4;
  if (coreCount <= 20) return 5;
  if (coreCount <= 24) return 6;
  if (coreCount <= 28) return 7;
  return 8;
}

function buildMiniPaths(series: number[], vbW: number, vbH: number): { line: string; area: string } {
  if (series.length < 2) {
    return { line: `M 0 ${vbH} L ${vbW} ${vbH}`, area: '' };
  }
  const step = vbW / Math.max(1, series.length - 1);
  const pts = series.map((v, i) => {
    const clamped = Math.max(0, Math.min(100, v));
    const x = i * step;
    const y = vbH - (clamped / 100) * vbH;
    return [x, y] as [number, number];
  });
  const line = `M ${pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' L ')}`;
  const area = `${line} L ${pts[pts.length - 1][0].toFixed(1)},${vbH} L ${pts[0][0].toFixed(1)},${vbH} Z`;
  return { line, area };
}

export const CoreOscilloscopeGrid: React.FC<CoreOscilloscopeGridProps> = ({
  perCoreHistory,
  perCoreCurrent,
}) => {
  const coreCount = Math.max(perCoreCurrent.length, perCoreHistory.length);
  if (coreCount === 0) {
    return (
      <div className="core-grid-empty silkscreen">
        WAITING FOR PER-CORE TELEMETRY...
      </div>
    );
  }

  const cols = getColumnCount(coreCount);
  const vbW = 120;
  const vbH = 44;

  return (
    <div
      className="core-grid-wrap"
      style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
      aria-label="Per-core CPU oscilloscope grid"
    >
      {Array.from({ length: coreCount }, (_, idx) => {
        const cur = Math.round(perCoreCurrent[idx] ?? 0);
        const series = perCoreHistory[idx] ?? [cur, cur];
        const { line, area } = buildMiniPaths(series, vbW, vbH);
        const strokeColor =
          cur >= 85 ? 'var(--led-alert)' : cur >= 62 ? 'var(--led-warn)' : 'var(--accent)';

        return (
          <div key={idx} className="core-mini-cell">
            <div className="core-mini-head mono">
              <span className="core-mini-id">C{String(idx).padStart(2, '0')}</span>
              <span
                className="core-mini-val"
                style={{
                  color:
                    cur >= 85
                      ? 'var(--led-alert)'
                      : cur >= 62
                        ? 'var(--led-warn)'
                        : 'var(--ink-primary)',
                }}
              >
                {cur}%
              </span>
            </div>
            <div className="core-mini-plot">
              <svg
                viewBox={`0 0 ${vbW} ${vbH}`}
                preserveAspectRatio="none"
                style={{ width: '100%', height: '100%', display: 'block' }}
                aria-hidden="true"
              >
                <line
                  x1="0"
                  y1={vbH * 0.5}
                  x2={vbW}
                  y2={vbH * 0.5}
                  stroke="#181C24"
                  strokeWidth="1"
                  vectorEffect="non-scaling-stroke"
                />
                {area && <path d={area} fill={strokeColor} fillOpacity="0.16" />}
                <path
                  d={line}
                  fill="none"
                  stroke={strokeColor}
                  strokeWidth="1.4"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
            </div>
          </div>
        );
      })}
    </div>
  );
};
