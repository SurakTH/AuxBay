import React from 'react';
import type { TelemetrySnapshot } from '../../types/dashboard';
import { LedBarMeter } from '../hardware/LedBarMeter';
import { Oscilloscope } from '../hardware/Oscilloscope';

interface TelemetryDeckProps {
  telemetry: TelemetrySnapshot | null;
  gpuHistory: number[];
  cpuHistory: number[];
  tempThresholdC: number;
}

export const TelemetryDeck: React.FC<TelemetryDeckProps> = ({
  telemetry,
  gpuHistory,
  cpuHistory,
  tempThresholdC,
}) => {
  const gpu = telemetry?.gpu;
  const cpu = telemetry?.cpu;
  const ram = telemetry?.ram;
  const gpuAlert = Boolean(telemetry?.alerts.gpuThermalAlert);
  const ramAlert = Boolean(telemetry?.alerts.ramHighAlert);

  const gpuLoad = gpu?.available ? Math.round(gpu.loadPercent) : 0;
  const vramUsedGb = gpu ? gpu.vramUsedMb / 1024 : 0;
  const vramTotalGb = gpu ? Math.max(0.1, gpu.vramTotalMb / 1024) : 1;
  const vramPct = gpu?.available ? (gpu.vramUsedMb / Math.max(1, gpu.vramTotalMb)) * 100 : 0;
  const cpuPct = cpu ? Math.round(cpu.totalPercent) : 0;
  const ramPct = ram ? ram.usedPercent : 0;

  const tempColor = gpuAlert
    ? 'var(--led-alert)'
    : (gpu?.temperatureC ?? 0) >= tempThresholdC - 10
      ? 'var(--led-warn)'
      : 'var(--ink-primary)';

  const gpuPeak = gpuHistory.length > 0 ? Math.round(Math.max(...gpuHistory)) : 0;
  const cpuShort = (cpu?.name ?? 'CPU')
    .replace(/\(R\)|\(TM\)|Processor|CPU/gi, '')
    .replace(/\s+/g, ' ')
    .trim();

  return (
    <section className="module-plate">
      <div className="module-head">
        <div className="silkscreen">
          <span className={`led-pip${gpuAlert ? ' alert' : gpu?.available ? ' on' : ''}`} />
          <span>SYS-01 //</span>
          <strong>{gpu?.available ? gpu.name : 'NVIDIA GPU'}</strong>
        </div>
        <div className="silkscreen">
          <span>SRC {gpu?.source?.toUpperCase() || 'WAIT'}</span>
        </div>
      </div>

      {/* Primary Recessed OLED Telemetry Screen */}
      <div className={`oled-well telem-screen${gpuAlert ? ' alert-border' : ''}`}>
        <div className="telem-hero-row">
          <div className="telem-load">
            <span className="telem-load-num">{gpu?.available ? gpuLoad : '--'}</span>
            <span className="telem-load-unit">%</span>
          </div>

          <div className="telem-stats-inline">
            <div className="telem-stat">
              <span className="telem-stat-k">TEMP</span>
              <span className="telem-stat-v" style={{ color: tempColor }}>
                {gpu?.available ? `${gpu.temperatureC}°C` : '--'}
              </span>
            </div>
            <div className="telem-stat">
              <span className="telem-stat-k">POWER</span>
              <span className="telem-stat-v">
                {gpu?.available ? `${Math.round(gpu.powerDrawWatts)}W` : '--'}
              </span>
            </div>
            <div className="telem-stat">
              <span className="telem-stat-k">CLOCK</span>
              <span className="telem-stat-v">
                {gpu?.available ? `${gpu.coreClockMhz}` : '--'}
                <span style={{ fontSize: 10, color: 'var(--ink-silk)', marginLeft: 2 }}>MHz</span>
              </span>
            </div>
            <div className="telem-stat">
              <span className="telem-stat-k">FAN</span>
              <span className="telem-stat-v">
                {gpu?.available ? (gpu.fanSpeedPercent === 0 ? 'IDLE' : `${gpu.fanSpeedPercent}%`) : '--'}
              </span>
            </div>
          </div>
        </div>

        <LedBarMeter value={gpuLoad} segments={36} height={11} mode={gpuAlert ? 'alert' : 'graded'} />

        <div className="scope-wrap">
          <div className="scope-legend">
            <div style={{ display: 'flex', gap: 14 }}>
              <span className="legend-item">
                <span className="legend-swatch" style={{ background: 'var(--accent)' }} />
                CH1 GPU {gpuLoad}%
              </span>
              <span className="legend-item">
                <span className="legend-swatch" style={{ background: 'var(--ink-primary)', opacity: 0.7 }} />
                CH2 CPU {cpuPct}%
              </span>
            </div>
            <span>PEAK {gpuPeak}% · 60S</span>
          </div>
          <Oscilloscope
            primary={gpuHistory}
            secondary={cpuHistory}
            max={100}
            primaryColor={gpuAlert ? 'var(--led-alert)' : 'var(--accent)'}
            secondaryColor="var(--ink-primary)"
            labels={['100', '50', '0']}
          />
        </div>
      </div>

      {/* 3 Precision Meter Rails */}
      <div className="meter-rails">
        <div className="meter-rail">
          <div className="meter-rail-top">
            <span className="silkscreen">VRAM</span>
            <span className="meter-rail-val">
              {gpu?.available ? `${vramUsedGb.toFixed(1)}/${vramTotalGb.toFixed(0)}G` : '--'}
            </span>
          </div>
          <LedBarMeter value={vramPct} segments={24} height={8} mode="accent" />
          <div className="silkscreen" style={{ fontSize: 9, justifyContent: 'space-between' }}>
            <span>{Math.round(vramPct)}% ALLOC</span>
            <span>LIMIT {gpu?.powerLimitWatts ? `${gpu.powerLimitWatts}W` : '--'}</span>
          </div>
        </div>

        <div className="meter-rail">
          <div className="meter-rail-top">
            <span className="silkscreen">CPU</span>
            <span className="meter-rail-val">{cpuPct}%</span>
          </div>
          <LedBarMeter value={cpuPct} segments={24} height={8} mode="graded" />
          <div className="core-strip" title={cpuShort}>
            {(cpu?.perCorePercent ?? []).slice(0, 24).map((c, idx) => (
              <span
                key={idx}
                className="core-pip"
                style={{
                  height: `${Math.max(14, Math.min(100, c))}%`,
                  background: c > 82 ? 'var(--led-alert)' : c > 60 ? 'var(--led-warn)' : 'var(--ink-secondary)',
                }}
              />
            ))}
          </div>
        </div>

        <div className="meter-rail" style={ramAlert ? { borderColor: 'var(--led-alert)' } : undefined}>
          <div className="meter-rail-top">
            <span className="silkscreen">
              <span className={`led-pip${ramAlert ? ' alert' : ''}`} style={{ width: 5, height: 5 }} />
              RAM
            </span>
            <span className="meter-rail-val" style={ramAlert ? { color: 'var(--led-alert)' } : undefined}>
              {ram ? `${ram.usedGb.toFixed(1)}/${ram.totalGb.toFixed(0)}G` : '--'}
            </span>
          </div>
          <LedBarMeter value={ramPct} segments={24} height={8} mode={ramAlert ? 'alert' : 'graded'} />
          <div className="silkscreen" style={{ fontSize: 9, justifyContent: 'space-between' }}>
            <span>{Math.round(ramPct)}% USED</span>
            <span>FREE {ram ? `${ram.availableGb.toFixed(1)}G` : '--'}</span>
          </div>
        </div>
      </div>
    </section>
  );
};
