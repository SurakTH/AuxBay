import React, { useEffect, useState } from 'react';
import { IconSync } from '../icons/HardwareIcons';
import type { WeatherSnapshot } from '../../types/dashboard';
import { sendToHost } from '../../bridge/hostBridge';

interface ChronoWeatherDeckProps {
  uptimeSeconds: number;
  use24Hour: boolean;
  weather: WeatherSnapshot | null;
  onOpenSettings: () => void;
}

function formatUptime(sec: number): string {
  const days = Math.floor(sec / 86400);
  const hours = Math.floor((sec % 86400) / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  if (days > 0) return `${days}D ${String(hours).padStart(2, '0')}H ${String(mins).padStart(2, '0')}M`;
  return `${String(hours).padStart(2, '0')}H ${String(mins).padStart(2, '0')}M`;
}

const WEEK_DAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];

export const ChronoWeatherDeck: React.FC<ChronoWeatherDeckProps> = ({
  uptimeSeconds,
  use24Hour,
  weather,
  onOpenSettings,
}) => {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const rawHours = now.getHours();
  const rawMinutes = now.getMinutes();
  let hours = rawHours;
  const suffix = use24Hour ? '24H' : hours >= 12 ? 'PM' : 'AM';
  if (!use24Hour) {
    hours = hours % 12 || 12;
  }

  const hh = String(hours).padStart(2, '0');
  const mm = String(rawMinutes).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  const dateLabel = now
    .toLocaleDateString('en-US', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' })
    .toUpperCase();

  // Monday = 0 .. Sunday = 6
  const todayIdx = (now.getDay() + 6) % 7;
  const dayProgressPct = Math.min(100, Math.max(0, Math.round(((rawHours * 60 + rawMinutes) / 1440) * 100)));
  const hourly = weather?.hourly?.slice(0, 4) ?? [];

  return (
    <section className="module-plate alt module-seam-b">
      <div className="module-head">
        <div className="silkscreen">
          <span className="led-pip on" />
          <span>CLK-02 //</span>
          <strong>CHRONO &amp; ENV</strong>
        </div>
        <button
          type="button"
          className="bezel-chip"
          style={{ height: 20, padding: '0 6px' }}
          title="Refresh weather"
          onClick={() => sendToHost('weather:refresh')}
        >
          <IconSync size={11} />
          <span>SYNC</span>
        </button>
      </div>

      <div className="chrono-grid">
        <div className="oled-well chrono-oled">
          <div className="silkscreen" style={{ fontSize: 9, justifyContent: 'space-between' }}>
            <span>LOCAL TIME</span>
            <span>{suffix}</span>
          </div>

          <div className="chrono-digits">
            <span className="chrono-hm">
              {hh}:{mm}
            </span>
            <span className="chrono-sec">:{ss}</span>
          </div>

          <div className="chrono-lower">
            <div className="week-strip" aria-label="Day of week">
              {WEEK_DAYS.map((label, idx) => (
                <span
                  key={label}
                  className={`week-pill${idx === todayIdx ? ' active' : ''}`}
                >
                  {label[0]}
                </span>
              ))}
            </div>

            <div className="day-progress-row">
              <div className="day-progress-track">
                <div className="day-progress-fill" style={{ width: `${dayProgressPct}%` }} />
              </div>
              <span className="mono day-progress-label">DAY {dayProgressPct}%</span>
            </div>

            <div className="chrono-meta">
              <span>{dateLabel}</span>
              <span style={{ color: 'var(--ink-silk)' }}>UP {formatUptime(uptimeSeconds)}</span>
            </div>
          </div>
        </div>

        <div className="oled-well weather-oled">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 6 }}>
            <span className="silkscreen" style={{ fontSize: 9 }}>ENV</span>
            <button type="button" className="weather-city-btn" onClick={onOpenSettings} title="Change city in Settings">
              {weather?.locationName || 'SET CITY'}
            </button>
          </div>

          {weather?.available ? (
            <>
              <div className="weather-hero-block">
                <div className="weather-temp-row">
                  <div>
                    <span className="weather-temp">{Math.round(weather.temperatureC)}</span>
                    <span className="mono" style={{ fontSize: 13, color: 'var(--accent)', marginLeft: 2 }}>°C</span>
                  </div>
                  {(weather.highTempC != null || weather.lowTempC != null) && (
                    <span className="mono weather-hilo-inline">
                      H {weather.highTempC != null ? `${Math.round(weather.highTempC)}°` : '--'}
                      {' / '}
                      L {weather.lowTempC != null ? `${Math.round(weather.lowTempC)}°` : '--'}
                    </span>
                  )}
                </div>
                <div className="weather-cond-row mono">
                  <span className="weather-cond-label" title={weather.conditionLabel}>
                    {weather.conditionLabel}
                  </span>
                  {weather.rainChancePercent != null && (
                    <span
                      className="weather-rain-inline"
                      style={{ color: weather.rainChancePercent >= 40 ? 'var(--accent)' : 'var(--ink-silk)' }}
                    >
                      RAIN {weather.rainChancePercent}%
                    </span>
                  )}
                </div>
              </div>

              {hourly.length > 0 && (
                <div className="weather-hourly-strip">
                  {hourly.map((slot) => (
                    <div key={slot.timeLabel} className="weather-hour-cell mono">
                      <span className="weather-hour-t">{slot.timeLabel}</span>
                      <span className="weather-hour-v">{Math.round(slot.temperatureC)}°</span>
                      {slot.rainChancePercent > 0 && (
                        <span className="weather-hour-r">{slot.rainChancePercent}%</span>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <div className="weather-sub-grid">
                <span>FEEL {Math.round(weather.feelsLikeC)}°</span>
                <span style={{ textAlign: 'right' }}>HUM {weather.humidityPercent}%</span>
                <span>WND {Math.round(weather.windKph)}K</span>
                <span style={{ textAlign: 'right', color: 'var(--ink-silk)' }}>{weather.updatedAtIso || '--'}</span>
              </div>
            </>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 'auto' }}>
              <span className="mono" style={{ fontSize: 11, color: 'var(--ink-secondary)' }}>
                {weather?.error ? 'OFFLINE' : 'POLLING...'}
              </span>
              <button type="button" className="keycap" style={{ height: 26, fontSize: 10 }} onClick={onOpenSettings}>
                SET CITY
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
