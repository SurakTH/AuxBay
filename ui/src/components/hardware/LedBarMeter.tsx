import React from 'react';

interface LedBarMeterProps {
  value: number; // 0..100
  segments?: number;
  height?: number;
  mode?: 'graded' | 'accent' | 'alert';
}

export const LedBarMeter: React.FC<LedBarMeterProps> = ({
  value,
  segments = 28,
  height = 8,
  mode = 'graded',
}) => {
  const clamped = Math.max(0, Math.min(100, value));
  const activeCount = Math.round((clamped / 100) * segments);

  return (
    <div className="led-meter" style={{ height }} aria-hidden="true">
      {Array.from({ length: segments }, (_, i) => {
        const lit = i < activeCount;
        let bg = 'var(--led-off)';
        if (lit) {
          if (mode === 'alert') {
            bg = 'var(--led-alert)';
          } else if (mode === 'accent') {
            bg = 'var(--accent)';
          } else {
            const ratio = (i + 1) / segments;
            if (ratio > 0.86) {
              bg = 'var(--led-alert)';
            } else if (ratio > 0.7) {
              bg = 'var(--led-warn)';
            } else if (ratio > 0.45) {
              bg = 'var(--ink-primary)';
            } else {
              bg = 'var(--led-ok)';
            }
          }
        }
        return <span key={i} className="led-seg" style={{ background: bg }} />;
      })}
    </div>
  );
};
