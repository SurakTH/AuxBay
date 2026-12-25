import React, { useState } from 'react';
import type { TelemetrySnapshot } from '../../types/dashboard';
import { sendToHost } from '../../bridge/hostBridge';
import { LedBarMeter } from '../hardware/LedBarMeter';
import { Oscilloscope } from '../hardware/Oscilloscope';

interface TelemetryDeckProps {
  telemetry: TelemetrySnapshot | null;
  gpuHistory: number[];
  cpuHistory: number[];
  tempThresholdC: number;
}

function formatRate(bytesPerSec: number): string {
  if (bytesPerSec >= 1024 * 1024) return `${(bytesPerSec / (1024 * 1024)).toFixed(1)} MB/s`;
  if (bytesPerSec >= 1024) return `${(bytesPerSec / 1024).toFixed(0)} KB/s`;
  return `${Math.round(bytesPerSec)} B/s`;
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
  const net = telemetry?.network;
  const disk = telemetry?.disk;
  const [driveIdx, setDriveIdx] = useState(0);
  const drives = disk?.drives ?? [];
  const safeDriveIdx = drives.length > 0 ? driveIdx % drives.length : 0;
  const primaryDrive = drives[safeDriveIdx];

  const gpuAlert = Boolean(telemetry?.alerts.gpuThermalAlert);
  const cpuAlert = Boolean(telemetry?.alerts.cpuThermalAlert);
  const ramAlert = Boolean(telemetry?.alerts.ramHighAlert);

  const gpuLoad = gpu?.available ? Math.round(gpu.loadPercent) : 0;
  const vramUsedGb = gpu ? gpu.vramUsedMb / 1024 : 0;
  const vramTotalGb = gpu ? Math.max(0.1, gpu.vramTotalMb / 1024) : 1;
  const vramPct = gpu?.available ? (gpu.vramUsedMb / Math.max(1, gpu.vramTotalMb)) * 100 : 0;

  const cpuPct = cpu ? Math.round(cpu.totalPercent) : 0;
  const cpuGhz = cpu?.currentClockGhz && cpu.currentClockGhz > 0
    ? cpu.currentClockGhz.toFixed(2)
    : cpu?.baseClockGhz && cpu.baseClockGhz > 0
      ? cpu.baseClockGhz.toFixed(2)
      : '--';

  const ramPct = ram ? ram.usedPercent : 0;
  const netDl = net?.downloadBytesPerSec ?? 0;
  const netUl = net?.uploadBytesPerSec ?? 0;
  const netActivityPct = Math.min(100, ((netDl + netUl) / (15 * 1024 * 1024)) * 100);

  const tempColor = gpuAlert
    ? 'var(--led-alert)'
    : (gpu?.temperatureC ?? 0) >= tempThresholdC - 10
      ? 'var(--led-warn)'
      : 'var(--ink-primary)';

  const gpuPeak = gpuHistory.length > 0 ? Math.round(Math.max(...gpuHistory)) : 0;
  const cpuPeak = cpuHistory.length > 0 ? Math.round(Math.max(...cpuHistory)) : 0;

  const gpuShort = (gpu?.name ?? 'NVIDIA GPU').replace(/^NVIDIA GeForce /i, '').trim();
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
          <strong>DUAL TELEMETRY</strong>
        </div>
        <div className="silkscreen">
          <span>{gpu?.source?.toUpperCase() || 'WAIT'} · {cpu?.logicalCores || '--'}T</span>
        </div>
      </div>

      {/* Primary Recessed OLED Telemetry Screen: Dual-Hero GPU + CPU + Scope */}
      <div className={`oled-well telem-screen${gpuAlert ? ' alert-border' : ''}`}>
        <div className="dual-hero">
          {/* LEFT HERO: GPU */}
          <div className="hero-half">
            <div className="hero-top">
              <div className="silkscreen" style={{ fontSize: 9.5 }}>
                <span className={`led-pip${gpuAlert ? ' alert' : ' on'}`} style={{ width: 5, height: 5 }} />
                <span>GPU ·</span>
                <strong style={{ color: 'var(--ink-primary)' }}>{gpuShort}</strong>
              </div>
              <span className="mono" style={{ fontSize: 11, color: tempColor, fontWeight: 600 }}>
                {gpu?.available ? `${gpu.temperatureC}°C` : '--'}
              </span>
            </div>

            <div className="hero-metrics">
              <div className="telem-load">
                <span className="telem-load-num">{gpu?.available ? gpuLoad : '--'}</span>
                <span className="telem-load-unit">%</span>
              </div>
              <div className="hero-sub-stats">
                <div className="telem-stat">
                  <span className="telem-stat-k">PWR</span>
                  <span className="telem-stat-v">{gpu?.available ? `${Math.round(gpu.powerDrawWatts)}W` : '--'}</span>
                </div>
                <div className="telem-stat">
                  <span className="telem-stat-k">CLK</span>
                  <span className="telem-stat-v">{gpu?.available ? `${gpu.coreClockMhz}` : '--'}</span>
                </div>
                <div className="telem-stat">
                  <span className="telem-stat-k">FAN</span>
                  <span className="telem-stat-v">
                    {gpu?.available ? (gpu.fanSpeedPercent === 0 ? 'IDLE' : `${gpu.fanSpeedPercent}%`) : '--'}
                  </span>
                </div>
              </div>
            </div>

            <LedBarMeter value={gpuLoad} segments={24} height={9} mode={gpuAlert ? 'alert' : 'graded'} />
          </div>

          <div className="hero-divider" aria-hidden="true" />

          {/* RIGHT HERO: CPU */}
          <div className="hero-half">
            <div className="hero-top">
              <div className="silkscreen" style={{ fontSize: 9.5, minWidth: 0, flex: 1 }}>
                <span
                  className={`led-pip${cpuAlert ? ' alert' : ''}`}
                  style={{ width: 5, height: 5, background: cpuAlert ? undefined : 'var(--ink-primary)' }}
                />
                <span>CPU ·</span>
                <strong
                  style={{
                    color: 'var(--ink-primary)',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                    minWidth: 0,
                  }}
                  title={cpu?.name}
                >
                  {cpuShort}
                </strong>
              </div>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                {cpu?.temperatureC != null ? (
                  <span
                    className="mono"
                    style={{
                      fontSize: 11,
                      fontWeight: 600,
                      color: cpuAlert ? 'var(--led-alert)' : 'var(--ink-primary)',
                    }}
                    title={`CPU Temp source: ${cpu.temperatureSource.toUpperCase()}`}
                  >
                    {Math.round(cpu.temperatureC)}°C
                  </span>
                ) : (
                  <button
                    type="button"
                    className="bezel-chip"
                    style={{ height: 18, padding: '0 6px', fontSize: 9 }}
                    title="Restart AuxBay as Administrator to enable built-in CPU temperature sensor (LibreHardwareMonitor)"
                    onClick={() => sendToHost('app:restartAsAdmin')}
                  >
                    TEMP [ADMIN]
                  </button>
                )}
                <span className="mono" style={{ fontSize: 11, color: 'var(--ink-secondary)', fontWeight: 600 }}>
                  {cpuGhz} GHz
                </span>
              </div>
            </div>

            <div className="hero-metrics">
              <div className="telem-load">
                <span className="telem-load-num">{cpuPct}</span>
                <span className="telem-load-unit" style={{ color: 'var(--ink-secondary)' }}>%</span>
              </div>
              <div className="core-strip-hero" title="Per-core utilization">
                {(cpu?.perCorePercent ?? []).slice(0, 24).map((c, idx) => (
                  <span key={idx} className="core-col-hero">
                    <span
                      className="core-pip-hero"
                      style={{
                        height: `${Math.max(10, Math.min(100, c))}%`,
                        background:
                          c > 85 ? 'var(--led-alert)' : c > 62 ? 'var(--led-warn)' : 'var(--ink-primary)',
                      }}
                    />
                  </span>
                ))}
              </div>
            </div>

            <LedBarMeter value={cpuPct} segments={24} height={9} mode="graded" />
          </div>
        </div>

        <div className="scope-wrap">
          <div className="scope-legend">
            <div style={{ display: 'flex', gap: 14 }}>
              <span className="legend-item">
                <span className="legend-swatch" style={{ background: 'var(--accent)' }} />
                CH1 GPU {gpuLoad}% (PK {gpuPeak}%)
              </span>
              <span className="legend-item">
                <span className="legend-swatch" style={{ background: 'var(--ink-primary)', opacity: 0.75 }} />
                CH2 CPU {cpuPct}% (PK {cpuPeak}%)
              </span>
            </div>
            <span>60S WINDOW</span>
          </div>
          <Oscilloscope
            primary={gpuHistory}
            secondary={cpuHistory}
            max={100}
            primaryColor={gpuAlert ? 'var(--led-alert)' : 'var(--accent)'}
            secondaryColor="var(--ink-primary)"
            labels={['100%', '50%', '0%']}
          />
        </div>
      </div>

      {/* 4 Always-Visible System Meter Rails: VRAM | RAM | NET | DISK */}
      <div className="meter-rails cols-4">
        <div className="meter-rail">
          <div className="meter-rail-top">
            <span className="silkscreen">VRAM</span>
            <span className="meter-rail-val">
              {gpu?.available ? `${vramUsedGb.toFixed(1)}/${vramTotalGb.toFixed(0)}G` : '--'}
            </span>
          </div>
          <LedBarMeter value={vramPct} segments={18} height={7} mode="accent" />
          <div className="silkscreen" style={{ fontSize: 9, justifyContent: 'space-between' }}>
            <span>{Math.round(vramPct)}% ALLOC</span>
            <span>LIM {gpu?.powerLimitWatts ? `${gpu.powerLimitWatts}W` : '--'}</span>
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
          <LedBarMeter value={ramPct} segments={18} height={7} mode={ramAlert ? 'alert' : 'graded'} />
          <div className="silkscreen" style={{ fontSize: 9, justifyContent: 'space-between' }}>
            <span>{Math.round(ramPct)}% USED</span>
            <span>FREE {ram ? `${ram.availableGb.toFixed(1)}G` : '--'}</span>
          </div>
        </div>

        <div className="meter-rail">
          <div className="meter-rail-top">
            <span className="silkscreen">NET</span>
            <span className="meter-rail-val" style={{ color: 'var(--accent)' }}>
              ↓ {formatRate(netDl)}
            </span>
          </div>
          <LedBarMeter value={netActivityPct} segments={18} height={7} mode="accent" />
          <div className="silkscreen" style={{ fontSize: 9, justifyContent: 'space-between', minWidth: 0, gap: 6 }}>
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1, minWidth: 0 }} title={net?.adapterName}>
              {net?.adapterName || 'OFFLINE'}
            </span>
            <span style={{ flexShrink: 0 }}>↑ {formatRate(netUl)}</span>
          </div>
        </div>

        <div
          className="meter-rail"
          style={{ cursor: drives.length > 1 ? 'pointer' : 'default' }}
          title={drives.length > 1 ? 'Click to cycle storage drives' : undefined}
          onClick={() => {
            if (drives.length > 1) setDriveIdx((i) => (i + 1) % drives.length);
          }}
        >
          <div className="meter-rail-top">
            <span className="silkscreen">
              {primaryDrive?.name || 'DISK'}
              {drives.length > 1 && (
                <span style={{ color: 'var(--ink-silk)', fontSize: 9 }}>
                  {safeDriveIdx + 1}/{drives.length}
                </span>
              )}
            </span>
            <span className="meter-rail-val">
              {primaryDrive ? `${primaryDrive.usedGb}/${primaryDrive.totalGb}G` : '--'}
            </span>
          </div>
          <LedBarMeter
            value={primaryDrive?.usedPercent ?? 0}
            segments={18}
            height={7}
            mode={(primaryDrive?.usedPercent ?? 0) > 90 ? 'alert' : 'graded'}
          />
          <div className="silkscreen" style={{ fontSize: 9, justifyContent: 'space-between' }}>
            <span>R {disk?.readMbPerSec.toFixed(1) ?? '0.0'}M</span>
            <span>W {disk?.writeMbPerSec.toFixed(1) ?? '0.0'}M</span>
          </div>
        </div>
      </div>
    </section>
  );
};
