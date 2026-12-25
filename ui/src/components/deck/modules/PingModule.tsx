import React, { useEffect, useState } from 'react';
import type { PingSnapshot } from '../../../types/dashboard';
import { sendToHost } from '../../../bridge/hostBridge';
import { Oscilloscope } from '../../hardware/Oscilloscope';

interface PingModuleProps {
  ping: PingSnapshot | null;
  defaultHost: string;
  onChangeHost: (host: string) => void;
}

const PRESETS = ['1.1.1.1', '8.8.8.8', '8.8.4.4'];

export const PingModule: React.FC<PingModuleProps> = ({ ping, defaultHost, onChangeHost }) => {
  const [hostInput, setHostInput] = useState(defaultHost || '1.1.1.1');

  useEffect(() => {
    sendToHost('ping:setActive', { active: true });
    sendToHost('ping:setHost', { host: defaultHost || '1.1.1.1' });
    return () => {
      sendToHost('ping:setActive', { active: false });
    };
  }, []);

  const applyHost = (host: string) => {
    const clean = host.trim();
    if (!clean) return;
    setHostInput(clean);
    onChangeHost(clean);
    sendToHost('ping:setHost', { host: clean });
  };

  const history = ping?.historyMs ?? [];
  const maxPing = Math.max(40, ...history, 1);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, flex: 1, minHeight: 0 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {PRESETS.map((p) => (
            <button
              key={p}
              type="button"
              className={`keycap${(ping?.host || defaultHost) === p ? ' active' : ''}`}
              style={{ height: 28, fontSize: 10.5 }}
              onClick={() => applyHost(p)}
            >
              {p}
            </button>
          ))}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              applyHost(hostInput);
            }}
            style={{ display: 'flex', gap: 6 }}
          >
            <input
              className="hw-input mono"
              style={{ height: 28, width: 160 }}
              value={hostInput}
              onChange={(e) => setHostInput(e.target.value)}
              placeholder="IP or domain"
            />
            <button type="submit" className="keycap" style={{ height: 28, fontSize: 10.5 }}>
              SET
            </button>
          </form>
        </div>

        <span className="silkscreen">
          LOCAL IP <strong style={{ color: 'var(--ink-primary)' }}>{ping?.localIp || '--'}</strong>
        </span>
      </div>

      <div className="ping-stats-row">
        <div className="meter-rail">
          <span className="silkscreen" style={{ fontSize: 9 }}>CURRENT</span>
          <span className="mono" style={{ fontSize: 20, fontWeight: 600, color: ping?.online ? 'var(--accent)' : 'var(--led-alert)' }}>
            {ping?.online && ping.currentMs != null ? `${Math.round(ping.currentMs)} ms` : 'TIMEOUT'}
          </span>
        </div>
        <div className="meter-rail">
          <span className="silkscreen" style={{ fontSize: 9 }}>AVERAGE</span>
          <span className="mono" style={{ fontSize: 20, fontWeight: 600 }}>{ping ? `${ping.avgMs.toFixed(1)} ms` : '--'}</span>
        </div>
        <div className="meter-rail">
          <span className="silkscreen" style={{ fontSize: 9 }}>JITTER</span>
          <span className="mono" style={{ fontSize: 20, fontWeight: 600 }}>{ping ? `${ping.jitterMs.toFixed(1)} ms` : '--'}</span>
        </div>
        <div className="meter-rail">
          <span className="silkscreen" style={{ fontSize: 9 }}>PACKET LOSS</span>
          <span className="mono" style={{ fontSize: 20, fontWeight: 600, color: (ping?.lossPercent ?? 0) > 0 ? 'var(--led-warn)' : 'var(--led-ok)' }}>
            {ping ? `${ping.lossPercent.toFixed(1)}%` : '--'}
          </span>
        </div>
      </div>

      <div className="oled-well" style={{ flex: 1, minHeight: 84 }}>
        <Oscilloscope
          primary={history}
          max={maxPing}
          labels={[`${Math.round(maxPing)}ms`, `${Math.round(maxPing / 2)}ms`, '0ms']}
        />
      </div>
    </div>
  );
};
