import React, { useState } from 'react';
import { IconClose, IconSearch } from './icons/HardwareIcons';
import type { AccentTheme, AppState, CitySearchResult, UtilityTab } from '../types/dashboard';
import { sendToHost } from '../bridge/hostBridge';
import { DOCK_MODES } from './deck/UtilityBay';

interface SettingsDrawerProps {
  open: boolean;
  state: AppState;
  cityResults: CitySearchResult[];
  onUpdateState: (updater: (prev: AppState) => AppState) => void;
  onClose: () => void;
}

const ACCENTS: { id: AccentTheme; label: string; color: string }[] = [
  { id: 'orange', label: 'ORANGE', color: '#FF4F00' },
  { id: 'red', label: 'RED', color: '#D71921' },
  { id: 'cyan', label: 'CYAN', color: '#22D3EE' },
  { id: 'amber', label: 'AMBER', color: '#F59E0B' },
];

export const SettingsDrawer: React.FC<SettingsDrawerProps> = ({
  open,
  state,
  cityResults,
  onUpdateState,
  onClose,
}) => {
  const [cityQuery, setCityQuery] = useState('');

  if (!open) return null;

  const handleCitySearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (cityQuery.trim().length < 2) return;
    sendToHost('weather:searchCity', { query: cityQuery.trim() });
  };

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <aside className="drawer-panel" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-header">
          <span className="silkscreen">
            <span className="led-pip on" />
            <strong>SYSTEM CONFIG // MK-III</strong>
          </span>
          <button type="button" className="bezel-chip" style={{ height: 26 }} onClick={onClose} aria-label="Close settings">
            <IconClose size={13} />
          </button>
        </div>

        <div className="drawer-content">
          <div className="setting-group">
            <span className="silkscreen">SIGNAL ACCENT</span>
            <div className="swatch-grid">
              {ACCENTS.map((accent) => (
                <button
                  key={accent.id}
                  type="button"
                  className={`swatch-key${state.accentTheme === accent.id ? ' active' : ''}`}
                  onClick={() => onUpdateState((prev) => ({ ...prev, accentTheme: accent.id }))}
                >
                  <span style={{ width: 16, height: 6, borderRadius: 1, background: accent.color }} />
                  <span>{accent.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="setting-group">
            <span className="silkscreen">WINDOWS &amp; ECO</span>

            <div className="setting-row">
              <span>Auto gaming eco mode (D3D fullscreen)</span>
              <button
                type="button"
                className={`hw-toggle${state.autoEcoMode ? ' on' : ''}`}
                onClick={() => onUpdateState((prev) => ({ ...prev, autoEcoMode: !prev.autoEcoMode }))}
              />
            </div>

            <div className="setting-row">
              <span>Start with Windows</span>
              <button
                type="button"
                className={`hw-toggle${state.autoStart ? ' on' : ''}`}
                onClick={() => sendToHost('autostart:set', { enabled: !state.autoStart })}
              />
            </div>

            <div className="setting-row">
              <span>Hide to system tray on close</span>
              <button
                type="button"
                className={`hw-toggle${state.hideToTrayOnClose ? ' on' : ''}`}
                onClick={() =>
                  onUpdateState((prev) => ({ ...prev, hideToTrayOnClose: !prev.hideToTrayOnClose }))
                }
              />
            </div>

            <div className="setting-row">
              <span>Use 24-hour clock</span>
              <button
                type="button"
                className={`hw-toggle${state.use24HourClock ? ' on' : ''}`}
                onClick={() =>
                  onUpdateState((prev) => ({ ...prev, use24HourClock: !prev.use24HourClock }))
                }
              />
            </div>
          </div>

          <div className="setting-group">
            <span className="silkscreen">ALERT THRESHOLDS</span>

            <div className="setting-row">
              <span>GPU thermal alert (°C)</span>
              <input
                type="number"
                className="hw-input mono"
                style={{ width: 72, textAlign: 'right' }}
                min={40}
                max={105}
                value={state.gpuTempAlertC}
                onChange={(e) =>
                  onUpdateState((prev) => ({
                    ...prev,
                    gpuTempAlertC: Math.max(40, Math.min(105, Number(e.target.value) || 85)),
                  }))
                }
              />
            </div>

            <div className="setting-row">
              <span>CPU thermal alert (°C)</span>
              <input
                type="number"
                className="hw-input mono"
                style={{ width: 72, textAlign: 'right' }}
                min={45}
                max={105}
                value={state.cpuTempAlertC}
                onChange={(e) =>
                  onUpdateState((prev) => ({
                    ...prev,
                    cpuTempAlertC: Math.max(45, Math.min(105, Number(e.target.value) || 90)),
                  }))
                }
              />
            </div>

            <div className="setting-row">
              <span>RAM usage alert (%)</span>
              <input
                type="number"
                className="hw-input mono"
                style={{ width: 72, textAlign: 'right' }}
                min={50}
                max={99}
                value={state.ramUsageAlertPct}
                onChange={(e) =>
                  onUpdateState((prev) => ({
                    ...prev,
                    ramUsageAlertPct: Math.max(50, Math.min(99, Number(e.target.value) || 90)),
                  }))
                }
              />
            </div>
          </div>

          <div className="setting-group">
            <span className="silkscreen">WEATHER LOCATION ({state.weatherCity.toUpperCase()})</span>
            <form onSubmit={handleCitySearch} style={{ display: 'flex', gap: 6 }}>
              <input
                className="hw-input"
                style={{ flex: 1 }}
                placeholder="Search city (e.g. Chiang Mai)"
                value={cityQuery}
                onChange={(e) => setCityQuery(e.target.value)}
              />
              <button type="submit" className="keycap" style={{ height: 32 }}>
                <IconSearch size={13} />
              </button>
            </form>
            {cityResults.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                {cityResults.map((city, i) => (
                  <button
                    key={`${city.name}-${i}`}
                    type="button"
                    className="keycap"
                    style={{ justifyContent: 'flex-start', height: 30, fontSize: 11 }}
                    onClick={() => {
                      onUpdateState((prev) => ({
                        ...prev,
                        weatherCity: city.name,
                        weatherLat: city.latitude,
                        weatherLon: city.longitude,
                      }));
                      setCityQuery('');
                    }}
                  >
                    {city.name}
                    {city.admin1 ? `, ${city.admin1}` : ''} ({city.country})
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="setting-group">
            <span className="silkscreen">UTILITY DOCK TABS</span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
              {DOCK_MODES.map((m) => {
                const hidden = (state.hiddenDockTabs ?? []).includes(m.id);
                return (
                  <button
                    key={m.id}
                    type="button"
                    className={`bezel-chip${!hidden ? ' active' : ''}`}
                    onClick={() =>
                      onUpdateState((prev) => {
                        const cur = new Set<UtilityTab>(prev.hiddenDockTabs ?? []);
                        if (cur.has(m.id)) {
                          cur.delete(m.id);
                        } else if (cur.size < DOCK_MODES.length - 1) {
                          cur.add(m.id);
                        }
                        return { ...prev, hiddenDockTabs: Array.from(cur) };
                      })
                    }
                  >
                    {m.code} {m.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="setting-group" style={{ borderBottom: 0 }}>
            <span className="silkscreen">FOCUS TIMER (MIN)</span>
            <div className="setting-row">
              <span>Focus session</span>
              <input
                type="number"
                className="hw-input mono"
                style={{ width: 72, textAlign: 'right' }}
                min={1}
                max={120}
                value={state.pomodoro.focusMinutes}
                onChange={(e) =>
                  onUpdateState((prev) => ({
                    ...prev,
                    pomodoro: {
                      ...prev.pomodoro,
                      focusMinutes: Math.max(1, Math.min(120, Number(e.target.value) || 25)),
                    },
                  }))
                }
              />
            </div>
            <div className="setting-row">
              <span>Short break</span>
              <input
                type="number"
                className="hw-input mono"
                style={{ width: 72, textAlign: 'right' }}
                min={1}
                max={60}
                value={state.pomodoro.shortBreakMinutes}
                onChange={(e) =>
                  onUpdateState((prev) => ({
                    ...prev,
                    pomodoro: {
                      ...prev.pomodoro,
                      shortBreakMinutes: Math.max(1, Math.min(60, Number(e.target.value) || 5)),
                    },
                  }))
                }
              />
            </div>
            <div className="setting-row">
              <span>Long break</span>
              <input
                type="number"
                className="hw-input mono"
                style={{ width: 72, textAlign: 'right' }}
                min={1}
                max={60}
                value={state.pomodoro.longBreakMinutes}
                onChange={(e) =>
                  onUpdateState((prev) => ({
                    ...prev,
                    pomodoro: {
                      ...prev.pomodoro,
                      longBreakMinutes: Math.max(1, Math.min(60, Number(e.target.value) || 15)),
                    },
                  }))
                }
              />
            </div>
            <div className="setting-row">
              <span>Completion chime</span>
              <button
                type="button"
                className={`hw-toggle${state.pomodoro.soundEnabled ? ' on' : ''}`}
                onClick={() =>
                  onUpdateState((prev) => ({
                    ...prev,
                    pomodoro: { ...prev.pomodoro, soundEnabled: !prev.pomodoro.soundEnabled },
                  }))
                }
              />
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
};
