import React, { useEffect } from 'react';
import { IconVolume, IconVolumeMute } from '../../icons/HardwareIcons';
import type { AudioMixerSnapshot } from '../../../types/dashboard';
import { sendToHost } from '../../../bridge/hostBridge';

interface MixerModuleProps {
  mixer: AudioMixerSnapshot | null;
}

export const MixerModule: React.FC<MixerModuleProps> = ({ mixer }) => {
  useEffect(() => {
    sendToHost('audio:getMixer');
    const id = window.setInterval(() => sendToHost('audio:getMixer'), 2500);
    return () => window.clearInterval(id);
  }, []);

  const devices = mixer?.devices ?? [];
  const sessions = mixer?.sessions ?? [];

  return (
    <div className="mod-split">
      <div className="panel-col">
        <div className="module-head" style={{ marginBottom: 2 }}>
          <span className="silkscreen">
            <span className="led-pip on" />
            <span>06A //</span>
            <strong>OUTPUT DEVICES ({devices.length})</strong>
          </span>
        </div>
        <div className="todo-scroll">
          {devices.length === 0 ? (
            <span className="silkscreen" style={{ paddingTop: 10 }}>NO ACTIVE OUTPUTS</span>
          ) : (
            devices.map((d) => (
              <button
                key={d.id}
                type="button"
                className={`device-row${d.isDefault ? ' active' : ''}`}
                onClick={() => sendToHost('audio:setDevice', { id: d.id })}
              >
                <span className={`led-pip${d.isDefault ? ' on' : ''}`} />
                <span className="device-name">{d.name}</span>
                <span className="silkscreen" style={{ fontSize: 9 }}>
                  {d.isDefault ? 'ACTIVE' : 'SELECT'}
                </span>
              </button>
            ))
          )}
        </div>
      </div>

      <div className="panel-col">
        <div className="module-head" style={{ marginBottom: 2 }}>
          <span className="silkscreen">
            <span>06B //</span>
            <strong>PER-APP MIXER ({sessions.length})</strong>
          </span>
        </div>
        <div className="todo-scroll">
          {sessions.length === 0 ? (
            <span className="silkscreen" style={{ paddingTop: 10 }}>NO ACTIVE APP AUDIO SESSIONS</span>
          ) : (
            sessions.map((s) => (
              <div key={s.pid} className="app-mix-row">
                <button
                  type="button"
                  className={`keycap${s.isMuted ? ' active' : ''}`}
                  style={{ height: 26, width: 32, padding: 0 }}
                  aria-label={s.isMuted ? `Unmute ${s.name}` : `Mute ${s.name}`}
                  onClick={() => sendToHost('audio:toggleAppMute', { pid: s.pid })}
                >
                  {s.isMuted ? <IconVolumeMute size={13} /> : <IconVolume size={13} />}
                </button>
                <span className="app-mix-name" title={`${s.name} (PID ${s.pid})`}>
                  {s.name}
                </span>
                <input
                  type="range"
                  className="hw-range"
                  min={0}
                  max={100}
                  value={s.volumePercent}
                  onChange={(e) =>
                    sendToHost('audio:setAppVolume', { pid: s.pid, volume: Number(e.target.value) })
                  }
                />
                <span className="mono" style={{ width: 36, textAlign: 'right', fontSize: 11, color: s.isMuted ? 'var(--led-warn)' : 'var(--ink-primary)' }}>
                  {s.isMuted ? 'MUTE' : `${s.volumePercent}%`}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
