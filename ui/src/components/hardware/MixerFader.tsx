import React, { useRef, useState } from 'react';

interface MixerFaderProps {
  value: number;
  muted: boolean;
  onChange: (volume: number) => void;
  onToggleMute: () => void;
}

export const MixerFader: React.FC<MixerFaderProps> = ({
  value,
  muted,
  onChange,
  onToggleMute,
}) => {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [dragging, setDragging] = useState(false);

  const clamped = Math.max(0, Math.min(100, value));
  const visualVal = muted ? 0 : clamped;

  const updateFromClientY = (clientY: number) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const ratio = 1 - (clientY - rect.top) / Math.max(1, rect.height);
    const next = Math.round(Math.max(0, Math.min(100, ratio * 100)));
    onChange(next);
  };

  return (
    <div className="fader-col">
      <div className="mono" style={{ fontSize: 12, fontWeight: 600, color: muted ? 'var(--led-warn)' : 'var(--ink-primary)' }}>
        {muted ? 'MUTE' : `${clamped}%`}
      </div>

      <div
        className="fader-body"
        onWheel={(e) => {
          e.preventDefault();
          const delta = e.deltaY < 0 ? 4 : -4;
          onChange(Math.max(0, Math.min(100, clamped + delta)));
        }}
      >
        <div className="fader-scale" aria-hidden="true">
          <span>100</span>
          <span>75</span>
          <span>50</span>
          <span>25</span>
          <span>0</span>
        </div>

        <div
          ref={trackRef}
          className="fader-track-wrap"
          role="slider"
          aria-label="Master volume"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={clamped}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            setDragging(true);
            updateFromClientY(e.clientY);
          }}
          onPointerMove={(e) => {
            if (!dragging) return;
            updateFromClientY(e.clientY);
          }}
          onPointerUp={() => setDragging(false)}
          onPointerCancel={() => setDragging(false)}
        >
          <div className="fader-groove">
            <div className={`fader-fill${muted ? ' muted' : ''}`} style={{ height: `${visualVal}%` }} />
          </div>
          <div className="fader-cap" style={{ bottom: `${visualVal}%` }}>
            <span className={`fader-cap-line${muted ? ' muted' : ''}`} />
          </div>
        </div>
      </div>

      <button
        type="button"
        className={`keycap${muted ? ' active' : ''}`}
        style={{ width: '100%', height: 28, fontSize: 10, padding: '0 6px' }}
        onClick={onToggleMute}
      >
        <span className={`led-pip${muted ? ' warn' : ' ok'}`} />
        <span>MUTE</span>
      </button>
    </div>
  );
};
