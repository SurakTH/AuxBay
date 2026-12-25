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

  let hours = now.getHours();
  const suffix = use24Hour ? '24H' : hours >= 12 ? 'PM' : 'AM';
  if (!use24Hour) {
    hours = hours % 12 || 12;
  }

  const hh = String(hours).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  const dateLabel = now
    .toLocaleDateString('en-US', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' })
    .toUpperCase();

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

          <div className="chrono-meta">
            <span>{dateLabel}</span>
            <span style={{ color: 'var(--ink-silk)' }}>UP {formatUptime(uptimeSeconds)}</span>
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
              <div className="weather-temp-row">
                <div>
                  <span className="weather-temp">{Math.round(weather.temperatureC)}</span>
                  <span className="mono" style={{ fontSize: 13, color: 'var(--accent)', marginLeft: 2 }}>°C</span>
                </div>
              </div>
              <div className="mono" style={{ fontSize: 10, color: 'var(--ink-secondary)', textTransform: 'uppercase' }}>
                {weather.conditionLabel}
              </div>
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
