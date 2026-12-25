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
  const padL = 52;
  const padR = 8;
  const padT = 8;
  const padB = 8;
  const plotW = vbW - padL - padR;
  const plotH = vbH - padT - padB;
  const safeMax = max > 0 ? max : 100;

  const buildTrace = (series: number[]) => {
    if (series.length < 2) {
      return { line: `M ${padL} ${padT + plotH} L ${padL + plotW} ${padT + plotH}`, area: '', last: null as [number, number] | null };
    }
    const step = plotW / Math.max(1, series.length - 1);
    const pts = series.map((v, i) => {
      const clamped = Math.max(0, Math.min(safeMax, v));
      const x = padL + i * step;
      const y = padT + plotH - (clamped / safeMax) * plotH;
      return [x, y] as [number, number];
    });
    const line = `M ${pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' L ')}`;
    const area = `${line} L ${pts[pts.length - 1][0].toFixed(1)},${padT + plotH} L ${pts[0][0].toFixed(1)},${padT + plotH} Z`;
    return { line, area, last: pts[pts.length - 1] };
  };

  const p = buildTrace(primary);
  const s = secondary ? buildTrace(secondary) : null;

  const hLines = [0, 0.25, 0.5, 0.75, 1];
  const vLines = [0, 0.2, 0.4, 0.6, 0.8, 1];

  return (
    <svg
      viewBox={`0 0 ${vbW} ${vbH}`}
      preserveAspectRatio="none"
      style={{ width: '100%', height, display: 'block', minHeight: 86 }}
      aria-hidden="true"
    >
      {/* Calibrated Graticule */}
      {hLines.map((t, i) => {
        const y = padT + plotH * t;
        return (
          <line
            key={`h-${i}`}
            x1={padL}
            y1={y}
            x2={padL + plotW}
            y2={y}
            stroke={i === 0 || i === 4 ? '#232730' : '#161920'}
            strokeWidth="1"
          />
        );
      })}
      {vLines.map((t, i) => {
        const x = padL + plotW * t;
        return (
          <line
            key={`v-${i}`}
            x1={x}
            y1={padT}
            x2={x}
            y2={padT + plotH}
            stroke="#161920"
            strokeWidth="1"
          />
        );
      })}

      {/* Scale Ticks */}
      <text x={padL - 6} y={padT + 4} textAnchor="end" fill="#737988" fontSize="9.5" fontFamily="IBM Plex Mono, monospace">
        {labels[0]}
      </text>
      <text x={padL - 6} y={padT + plotH / 2 + 3} textAnchor="end" fill="#737988" fontSize="9.5" fontFamily="IBM Plex Mono, monospace">
        {labels[1]}
      </text>
      <text x={padL - 6} y={padT + plotH} textAnchor="end" fill="#737988" fontSize="9.5" fontFamily="IBM Plex Mono, monospace">
        {labels[2]}
      </text>

      {/* Secondary trace */}
      {s && (
        <path
          d={s.line}
          fill="none"
          stroke={secondaryColor}
          strokeOpacity="0.65"
          strokeWidth="1.4"
          vectorEffect="non-scaling-stroke"
        />
      )}

      {/* Primary trace */}
      {p.area && <path d={p.area} fill={primaryColor} fillOpacity="0.12" />}
      <path
        d={p.line}
        fill="none"
        stroke={primaryColor}
        strokeWidth="2"
        vectorEffect="non-scaling-stroke"
      />
      {p.last && (
        <circle cx={p.last[0]} cy={p.last[1]} r="2.8" fill={primaryColor} />
      )}
    </svg>
  );
};
