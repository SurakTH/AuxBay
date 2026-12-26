import React, { useEffect, useRef, useState } from 'react';
import { IconVolume, IconVolumeMute } from '../icons/HardwareIcons';
import type { AudioAppSession } from '../../types/dashboard';
import { sendToHost } from '../../bridge/hostBridge';

interface AppMixerListProps {
  sessions: AudioAppSession[];
  compact?: boolean;
  emptyLabel?: string;
}

export const AppMixerList: React.FC<AppMixerListProps> = ({
  sessions,
  compact = false,
  emptyLabel = 'NO ACTIVE APP AUDIO SESSIONS',
}) => {
  const [localVols, setLocalVols] = useState<Record<number, number>>({});
  const debounceRefs = useRef<Record<number, number>>({});

  useEffect(() => {
    return () => {
      Object.values(debounceRefs.current).forEach((t) => window.clearTimeout(t));
    };
  }, []);

  useEffect(() => {
    setLocalVols((prev) => {
      const next = { ...prev };
      for (const s of sessions) {
        if (!debounceRefs.current[s.pid]) {
          next[s.pid] = s.volumePercent;
        }
      }
      return next;
    });
  }, [sessions]);

  const handleAppVol = (pid: number, volume: number) => {
    setLocalVols((prev) => ({ ...prev, [pid]: volume }));
    if (debounceRefs.current[pid]) {
      window.clearTimeout(debounceRefs.current[pid]);
    }
    debounceRefs.current[pid] = window.setTimeout(() => {
      delete debounceRefs.current[pid];
      sendToHost('audio:setAppVolume', { pid, volume });
    }, 80);
  };

  if (sessions.length === 0) {
    return (
      <div className={compact ? 'inline-mixer-empty' : undefined} style={compact ? undefined : { paddingTop: 10 }}>
        <span className="silkscreen" style={{ fontSize: 9.5 }}>
          {emptyLabel}
        </span>
      </div>
    );
  }

  return (
    <>
      {sessions.map((s) => {
        const vol = localVols[s.pid] ?? s.volumePercent;
        return (
          <div key={s.pid} className={`app-mix-row${compact ? ' compact' : ''}`}>
            <button
              type="button"
              className={`keycap${s.isMuted ? ' active' : ''}`}
              style={{ height: compact ? 22 : 26, width: compact ? 26 : 32, padding: 0 }}
              aria-label={s.isMuted ? `Unmute ${s.name}` : `Mute ${s.name}`}
              onClick={() => sendToHost('audio:toggleAppMute', { pid: s.pid })}
            >
              {s.isMuted ? <IconVolumeMute size={compact ? 11 : 13} /> : <IconVolume size={compact ? 11 : 13} />}
            </button>
            <span className="app-mix-name" title={`${s.name} (PID ${s.pid})`}>
              {s.name}
            </span>
            <input
              type="range"
              className="hw-range"
              min={0}
              max={100}
              value={vol}
              aria-label={`${s.name} volume`}
              onChange={(e) => handleAppVol(s.pid, Number(e.target.value))}
            />
            <span
              className="mono"
              style={{
                width: compact ? 32 : 36,
                textAlign: 'right',
                fontSize: compact ? 10.5 : 11,
                color: s.isMuted ? 'var(--led-warn)' : 'var(--ink-primary)',
              }}
            >
              {s.isMuted ? 'MUTE' : `${vol}%`}
            </span>
          </div>
        );
      })}
    </>
  );
};
