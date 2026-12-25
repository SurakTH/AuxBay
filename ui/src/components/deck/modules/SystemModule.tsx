import React, { useEffect, useState } from 'react';
import { IconDisplay, IconLock, IconSleep, IconSliders, IconSync, IconVolume } from '../../icons/HardwareIcons';
import type { PowerPlanInfo } from '../../../types/dashboard';
import { sendToHost } from '../../../bridge/hostBridge';

interface SystemModuleProps {
  powerPlans: PowerPlanInfo[];
}

export const SystemModule: React.FC<SystemModuleProps> = ({ powerPlans }) => {
  const [confirmAction, setConfirmAction] = useState<string | null>(null);

  useEffect(() => {
    sendToHost('system:getPowerPlans');
  }, []);

  const triggerSafe = (action: string, needsConfirm: boolean) => {
    if (needsConfirm && confirmAction !== action) {
      setConfirmAction(action);
      window.setTimeout(() => setConfirmAction((cur) => (cur === action ? null : cur)), 3500);
      return;
    }
    setConfirmAction(null);
    sendToHost('system:action', { action });
  };

  return (
    <div className="mod-split">
      <div className="panel-col">
        <div className="module-head" style={{ marginBottom: 2 }}>
          <span className="silkscreen">
            <span className="led-pip on" />
            <span>07A //</span>
            <strong>POWER PLAN</strong>
          </span>
          <button type="button" className="bezel-chip" style={{ height: 20 }} onClick={() => sendToHost('system:getPowerPlans')}>
            <IconSync size={11} />
          </button>
        </div>
        <div className="todo-scroll">
          {powerPlans.length === 0 ? (
            <span className="silkscreen" style={{ paddingTop: 10 }}>LOADING POWER SCHEMES...</span>
          ) : (
            powerPlans.map((p) => (
              <button
                key={p.guid}
                type="button"
                className={`device-row${p.isActive ? ' active' : ''}`}
                onClick={() => sendToHost('system:setPowerPlan', { guid: p.guid })}
              >
                <span className={`led-pip${p.isActive ? ' on' : ''}`} />
                <span className="device-name">{p.name}</span>
                <span className="silkscreen" style={{ fontSize: 9 }}>
                  {p.isActive ? 'ACTIVE' : 'APPLY'}
                </span>
              </button>
            ))
          )}
        </div>
      </div>

      <div className="panel-col">
        <div className="module-head" style={{ marginBottom: 2 }}>
          <span className="silkscreen">
            <span>07B //</span>
            <strong>SYSTEM CONTROLS</strong>
          </span>
        </div>
        <div className="sys-action-grid">
          <button type="button" className="macro-key" onClick={() => triggerSafe('lock', false)}>
            <IconLock size={16} color="var(--accent)" />
            <span className="macro-key-label">Lock PC</span>
          </button>
          <button type="button" className="macro-key" onClick={() => triggerSafe('monitorOff', false)}>
            <IconDisplay size={16} color="var(--accent)" />
            <span className="macro-key-label">Display Off</span>
          </button>
          <button
            type="button"
            className="macro-key"
            style={confirmAction === 'sleep' ? { borderColor: 'var(--led-warn)' } : undefined}
            onClick={() => triggerSafe('sleep', true)}
          >
            <IconSleep size={16} color="var(--led-warn)" />
            <span className="macro-key-label">{confirmAction === 'sleep' ? 'Confirm Sleep?' : 'Sleep'}</span>
          </button>
          <button type="button" className="macro-key" onClick={() => triggerSafe('soundSettings', false)}>
            <IconVolume size={16} color="var(--ink-secondary)" />
            <span className="macro-key-label">Sound Settings</span>
          </button>
          <button type="button" className="macro-key" onClick={() => triggerSafe('displaySettings', false)}>
            <IconSliders size={16} color="var(--ink-secondary)" />
            <span className="macro-key-label">Display Settings</span>
          </button>
          <button
            type="button"
            className="macro-key"
            style={confirmAction === 'restartExplorer' ? { borderColor: 'var(--led-alert)' } : undefined}
            onClick={() => triggerSafe('restartExplorer', true)}
          >
            <IconSync size={16} color="var(--led-alert)" />
            <span className="macro-key-label">
              {confirmAction === 'restartExplorer' ? 'Confirm Restart?' : 'Restart Explorer'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
