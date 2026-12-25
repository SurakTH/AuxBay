import React from 'react';

interface OscilloscopeProps {
  primary: number[];
  secondary?: number[];
  max?: number;
  height?: number | string;
  primaryColor?: string;
  secondaryColor?: string;
  labels?: [string, string, string];
}

export const Oscilloscope: React.FC<OscilloscopeProps> = ({
  primary,
  secondary,
  max = 100,
  height = '100%',
  primaryColor = 'var(--accent)',
  secondaryColor = 'var(--ink-primary)',
  labels = ['100', '50', '0'],
}) => {
  const vbW = 480;
  const vbH = 120;
  const safeMax = max > 0 ? max : 100;

  const buildTrace = (series: number[]) => {
    if (series.length < 2) {
      return { line: `M 0 ${vbH} L ${vbW} ${vbH}`, area: '', lastPctY: 100 };
    }
    const step = vbW / Math.max(1, series.length - 1);
    const pts = series.map((v, i) => {
      const clamped = Math.max(0, Math.min(safeMax, v));
      const x = i * step;
      const y = vbH - (clamped / safeMax) * vbH;
      return [x, y] as [number, number];
    });
    const line = `M ${pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' L ')}`;
    const area = `${line} L ${pts[pts.length - 1][0].toFixed(1)},${vbH} L ${pts[0][0].toFixed(1)},${vbH} Z`;
    const lastPctY = (pts[pts.length - 1][1] / vbH) * 100;
    return { line, area, lastPctY };
  };

  const p = buildTrace(primary);
  const s = secondary ? buildTrace(secondary) : null;

  return (
    <div style={{ display: 'flex', width: '100%', height, minHeight: 86, gap: 8, alignItems: 'stretch' }}>
      {/* Crisp HTML Y-axis labels (never stretched by SVG preserveAspectRatio) */}
      <div
        className="mono"
        style={{
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          textAlign: 'right',
          fontSize: 9.5,
          color: 'var(--ink-silk)',
          lineHeight: 1,
          paddingTop: 1,
          paddingBottom: 1,
          flexShrink: 0,
          minWidth: 34,
        }}
        aria-hidden="true"
      >
        <span>{labels[0]}</span>
        <span>{labels[1]}</span>
        <span>{labels[2]}</span>
      </div>

      {/* Stretched waveform plot + circular HTML live dot */}
      <div style={{ position: 'relative', flex: 1, minWidth: 0, minHeight: 0 }}>
        <svg
          viewBox={`0 0 ${vbW} ${vbH}`}
          preserveAspectRatio="none"
          style={{ width: '100%', height: '100%', display: 'block' }}
          aria-hidden="true"
        >
          {[0, 0.25, 0.5, 0.75, 1].map((t, i) => (
            <line
              key={`h-${i}`}
              x1="0"
              y1={vbH * t}
              x2={vbW}
              y2={vbH * t}
              stroke={i === 0 || i === 4 ? '#262A34' : '#171A21'}
              strokeWidth="1"
              vectorEffect="non-scaling-stroke"
            />
          ))}
          {[0, 0.2, 0.4, 0.6, 0.8, 1].map((t, i) => (
            <line
              key={`v-${i}`}
              x1={vbW * t}
              y1="0"
              x2={vbW * t}
              y2={vbH}
              stroke="#171A21"
              strokeWidth="1"
              vectorEffect="non-scaling-stroke"
            />
          ))}

          {s && (
            <path
              d={s.line}
              fill="none"
              stroke={secondaryColor}
              strokeOpacity="0.68"
              strokeWidth="1.4"
              vectorEffect="non-scaling-stroke"
            />
          )}

          {p.area && <path d={p.area} fill={primaryColor} fillOpacity="0.12" />}
          <path
            d={p.line}
            fill="none"
            stroke={primaryColor}
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
          />
        </svg>

        {primary.length >= 2 && (
          <span
            aria-hidden="true"
            style={{
              position: 'absolute',
              right: -3,
              top: `${p.lastPctY}%`,
              width: 7,
              height: 7,
              borderRadius: '50%',
              background: primaryColor,
              transform: 'translateY(-50%)',
              pointerEvents: 'none',
            }}
          />
        )}
      </div>
    </div>
  );
};
