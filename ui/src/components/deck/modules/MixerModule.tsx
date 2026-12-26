import React, { useEffect } from 'react';
import type { AudioMixerSnapshot } from '../../../types/dashboard';
import { sendToHost } from '../../../bridge/hostBridge';
import { AppMixerList } from '../../hardware/AppMixerList';

interface MixerModuleProps {
  mixer: AudioMixerSnapshot | null;
}

export const MixerModule: React.FC<MixerModuleProps> = ({ mixer }) => {
  useEffect(() => {
    sendToHost('audio:getMixer');
    const id = window.setInterval(() => sendToHost('audio:getMixer'), 2500);
    return () => {
      window.clearInterval(id);
    };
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
          <AppMixerList sessions={sessions} />
        </div>
      </div>
    </div>
  );
};
