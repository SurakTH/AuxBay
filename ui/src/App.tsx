import React, { useCallback, useEffect, useRef, useState } from 'react';
import type {
  AppState,
  AudioMixerSnapshot,
  AudioSnapshot,
  CitySearchResult,
  ClipboardEntry,
  ClipboardImageEvent,
  MediaSnapshot,
  PingSnapshot,
  PowerPlanInfo,
  TelemetrySnapshot,
  WeatherSnapshot,
  WindowStateSnapshot,
} from './types/dashboard';
import {
  createDefaultState,
  isWebViewHost,
  sendToHost,
  subscribeHost,
} from './bridge/hostBridge';
import { TelemetryDeck } from './components/deck/TelemetryDeck';
import { ChronoWeatherDeck } from './components/deck/ChronoWeatherDeck';
import { AudioTransportDeck } from './components/deck/AudioTransportDeck';
import { UtilityBay } from './components/deck/UtilityBay';
import { SettingsDrawer } from './components/SettingsDrawer';
import {
  AuxBayLogoMark,
  IconDim,
  IconFullscreen,
  IconPin,
  IconSettings,
} from './components/icons/HardwareIcons';

const MAX_HISTORY = 60;

function pushHistory(prev: number[], nextVal: number): number[] {
  const next = prev.length >= MAX_HISTORY ? prev.slice(prev.length - MAX_HISTORY + 1) : [...prev];
  next.push(nextVal);
  return next;
}

export const App: React.FC = () => {
  const [state, setState] = useState<AppState>(() => createDefaultState());
  const [telemetry, setTelemetry] = useState<TelemetrySnapshot | null>(null);
  const [gpuHistory, setGpuHistory] = useState<number[]>([]);
  const [cpuHistory, setCpuHistory] = useState<number[]>([]);
  const [vramHistory, setVramHistory] = useState<number[]>([]);
  const [perCoreHistory, setPerCoreHistory] = useState<number[][]>([]);
  const [dlHistory, setDlHistory] = useState<number[]>([]);
  const [ulHistory, setUlHistory] = useState<number[]>([]);
  const [media, setMedia] = useState<MediaSnapshot | null>(null);
  const [audio, setAudio] = useState<AudioSnapshot | null>(null);
  const [mixer, setMixer] = useState<AudioMixerSnapshot | null>(null);
  const [powerPlans, setPowerPlans] = useState<PowerPlanInfo[]>([]);
  const [ping, setPing] = useState<PingSnapshot | null>(null);
  const [clipboardHistory, setClipboardHistory] = useState<ClipboardEntry[]>([]);
  const [clipboardImage, setClipboardImage] = useState<ClipboardImageEvent | null>(null);
  const [weather, setWeather] = useState<WeatherSnapshot | null>(null);
  const selectedNetRef = useRef<string>('auto');
  selectedNetRef.current = state.selectedNetworkAdapter || 'auto';
  const [cityResults, setCityResults] = useState<CitySearchResult[]>([]);
  const [windowState, setWindowState] = useState<WindowStateSnapshot>({
    isFullscreen: false,
    isTopmost: false,
    currentMonitorIndex: 0,
    ecoManualOverride: false,
    autoEcoTriggered: false,
    ecoModeActive: false,
  });

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [nowClock, setNowClock] = useState(() => new Date());
  const [pixelShift, setPixelShift] = useState<[number, number]>([0, 0]);
  const saveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (state.dimMode !== 'oled') return;
    const t = window.setInterval(() => setNowClock(new Date()), 1000);
    const s = window.setInterval(() => {
      setPixelShift([
        Math.round((Math.random() - 0.5) * 16),
        Math.round((Math.random() - 0.5) * 16),
      ]);
    }, 60000);
    return () => {
      window.clearInterval(t);
      window.clearInterval(s);
    };
  }, [state.dimMode]);

  const persistState = useCallback((next: AppState) => {
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      sendToHost('state:save', next);
    }, 180);
  }, []);

  const updateState = useCallback(
    (updater: (prev: AppState) => AppState) => {
      setState((prev) => {
        const next = updater(prev);
        persistState(next);
        return next;
      });
    },
    [persistState],
  );

  useEffect(() => {
    const unsubscribe = subscribeHost((msg) => {
      switch (msg.type) {
        case 'state':
          if (msg.payload) setState(msg.payload as AppState);
          break;
        case 'telemetry': {
          const snap = msg.payload as TelemetrySnapshot;
          setTelemetry(snap);
          setGpuHistory((p) => pushHistory(p, snap.gpu.available ? snap.gpu.loadPercent : 0));
          setCpuHistory((p) => pushHistory(p, snap.cpu.totalPercent));
          const vramPct = snap.gpu.available
            ? (snap.gpu.vramUsedMb / Math.max(1, snap.gpu.vramTotalMb)) * 100
            : 0;
          setVramHistory((p) => pushHistory(p, vramPct));

          const cores = snap.cpu.perCorePercent ?? [];
          if (cores.length > 0) {
            setPerCoreHistory((prev) =>
              cores.map((val, idx) => pushHistory(prev[idx] ?? [], val)),
            );
          }

          const selNic = selectedNetRef.current;
          const matchedNic =
            selNic && selNic !== 'auto'
              ? (snap.network.interfaces ?? []).find(
                  (n) =>
                    n.id.toLowerCase() === selNic.toLowerCase() ||
                    n.name.toLowerCase() === selNic.toLowerCase(),
                )
              : undefined;
          const activeDl = matchedNic?.downloadBytesPerSec ?? snap.network.downloadBytesPerSec;
          const activeUl = matchedNic?.uploadBytesPerSec ?? snap.network.uploadBytesPerSec;
          setDlHistory((p) => pushHistory(p, activeDl));
          setUlHistory((p) => pushHistory(p, activeUl));
          break;
        }
        case 'media':
          setMedia(msg.payload as MediaSnapshot);
          break;
        case 'audio':
          setAudio(msg.payload as AudioSnapshot);
          break;
        case 'audio:mixer':
          setMixer(msg.payload as AudioMixerSnapshot);
          break;
        case 'system:powerPlans':
          setPowerPlans((msg.payload as PowerPlanInfo[]) || []);
          break;
        case 'ping:update':
          setPing(msg.payload as PingSnapshot);
          break;
        case 'clipboard:history':
          setClipboardHistory((msg.payload as ClipboardEntry[]) || []);
          break;
        case 'clipboard:image': {
          const p = (msg.payload as { hasImage?: boolean; dataUrl?: string; error?: string }) || {};
          setClipboardImage({
            seq: Date.now(),
            hasImage: Boolean(p.hasImage),
            dataUrl: p.dataUrl,
            error: p.error,
          });
          break;
        }
        case 'weather':
          setWeather(msg.payload as WeatherSnapshot);
          break;
        case 'weather:searchResults':
          setCityResults((msg.payload as CitySearchResult[]) || []);
          break;
        case 'windowState':
          setWindowState(msg.payload as WindowStateSnapshot);
          break;
        case 'ui:toggleSettings':
          setSettingsOpen((v) => !v);
          break;
        case 'ui:dimMode': {
          const mode = (msg.payload as { mode?: 'normal' | 'dim' | 'oled' })?.mode ?? 'normal';
          setState((prev) => ({ ...prev, dimMode: mode }));
          break;
        }
        case 'toast': {
          const payload = msg.payload as { message?: string };
          if (payload?.message) {
            setToast(payload.message);
            window.setTimeout(() => setToast(null), 3500);
          }
          break;
        }
      }
    });

    sendToHost('ready');
    return unsubscribe;
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F11') {
        e.preventDefault();
        sendToHost('window:toggleFullscreen');
      } else if (e.key === 'Escape') {
        if (state.dimMode === 'oled') {
          updateState((prev) => ({ ...prev, dimMode: 'normal' }));
          sendToHost('ui:setDimMode', { mode: 'normal' });
        } else if (settingsOpen) {
          setSettingsOpen(false);
        } else if (state.utilityDrawerOpen) {
          updateState((prev) => ({ ...prev, utilityDrawerOpen: false }));
        } else if (windowState.isFullscreen) {
          sendToHost('window:setFullscreen', { value: false });
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [settingsOpen, state.dimMode, state.utilityDrawerOpen, windowState.isFullscreen, updateState]);

  const handleSelectNetworkAdapter = useCallback(
    (adapterId: string) => {
      selectedNetRef.current = adapterId || 'auto';
      setDlHistory([]);
      setUlHistory([]);
      updateState((prev) => ({ ...prev, selectedNetworkAdapter: adapterId || 'auto' }));
    },
    [updateState],
  );

  const inHost = isWebViewHost();

  return (
    <div
      className="mk2-root"
      data-accent={state.accentTheme}
      data-dim={state.dimMode || 'normal'}
      data-eco={windowState.ecoModeActive ? 'true' : 'false'}
    >
      {/* Standalone browser preview mirror of the native WPF 36px Top Bezel */}
      {!inHost && (
        <header className="preview-bezel">
          <div className="preview-bezel-left">
            <div className="preview-brand">
              <AuxBayLogoMark size={16} />
              <span>AUXBAY</span>
              <span className="preview-mk">MK-III</span>
            </div>
            <button
              type="button"
              className="bezel-chip"
              onClick={() => setWindowState((w) => ({ ...w, ecoModeActive: !w.ecoModeActive }))}
            >
              <span className={`led-pip${windowState.ecoModeActive ? ' warn' : ' ok'}`} style={{ width: 5, height: 5 }} />
              <span>{windowState.ecoModeActive ? 'ECO 3Hz' : 'LIVE 1Hz'}</span>
            </button>
          </div>
          <div className="preview-bezel-right">
            <button type="button" className="bezel-chip">M1</button>
            <button type="button" className="bezel-chip active">M2</button>
            <button
              type="button"
              className="bezel-chip bezel-icon-btn"
              title="Always on top"
              aria-label="Always on top"
            >
              <IconPin size={12} />
            </button>
            <button
              type="button"
              className={`bezel-chip bezel-icon-btn${state.dimMode !== 'normal' ? ' active' : ''}`}
              title={
                state.dimMode === 'dim'
                  ? 'Brightness: Dim 45%'
                  : state.dimMode === 'oled'
                    ? 'Brightness: OLED Night Clock'
                    : 'Brightness: Normal'
              }
              aria-label="Cycle brightness mode"
              onClick={() => {
                const next = state.dimMode === 'normal' ? 'dim' : state.dimMode === 'dim' ? 'oled' : 'normal';
                updateState((prev) => ({ ...prev, dimMode: next }));
              }}
            >
              <IconDim size={12} />
              {state.dimMode !== 'normal' && <span className="bezel-icon-pip" />}
            </button>
            <button
              type="button"
              className="bezel-chip bezel-icon-btn"
              title="Borderless fullscreen (F11)"
              aria-label="Borderless fullscreen"
            >
              <IconFullscreen size={12} />
            </button>
            <button
              type="button"
              className="bezel-chip bezel-icon-btn"
              title="Settings"
              aria-label="Settings"
              onClick={() => setSettingsOpen((v) => !v)}
            >
              <IconSettings size={13} />
            </button>
            <span style={{ width: 1, height: 16, background: '#22252C' }} />
            <button type="button" className="bezel-caption" aria-label="Minimize">
              <svg width="10" height="10" viewBox="0 0 10 10"><path d="M 0,5 H 10" stroke="currentColor" strokeWidth="1.1" /></svg>
            </button>
            <button type="button" className="bezel-caption" aria-label="Restore">
              <svg width="10" height="10" viewBox="0 0 10 10"><path d="M 0.5,2.5 H 7.5 V 9.5 H 0.5 Z M 2.5,2.5 V 0.5 H 9.5 V 7.5 H 7.5" fill="none" stroke="currentColor" strokeWidth="1.1" /></svg>
            </button>
            <button type="button" className="bezel-caption close" aria-label="Close">
              <svg width="10" height="10" viewBox="0 0 10 10"><path d="M 0.5,0.5 L 9.5,9.5 M 9.5,0.5 L 0.5,9.5" stroke="currentColor" strokeWidth="1.1" /></svg>
            </button>
          </div>
        </header>
      )}

      <main className={`instrument-chassis${state.utilityDrawerOpen ? ' drawer-open' : ''}`}>
        <div className="top-deck">
          <TelemetryDeck
            telemetry={telemetry}
            gpuHistory={gpuHistory}
            cpuHistory={cpuHistory}
            vramHistory={vramHistory}
            perCoreHistory={perCoreHistory}
            graphMode={state.graphMode || 'dual'}
            selectedNetworkAdapter={state.selectedNetworkAdapter || 'auto'}
            tempThresholdC={state.gpuTempAlertC}
            onChangeGraphMode={(graphMode) => updateState((prev) => ({ ...prev, graphMode }))}
            onSelectNetworkAdapter={handleSelectNetworkAdapter}
          />
          <div className="right-stack">
            <ChronoWeatherDeck
              uptimeSeconds={telemetry?.uptimeSeconds ?? 0}
              use24Hour={state.use24HourClock}
              weather={weather}
              onOpenSettings={() => setSettingsOpen(true)}
            />
            <AudioTransportDeck
              media={media}
              audio={audio}
              mixer={mixer}
              albumArtAspect={state.albumArtAspect || 'auto'}
              onAudioLocalChange={setAudio}
              onChangeAlbumArtAspect={(albumArtAspect) => updateState((prev) => ({ ...prev, albumArtAspect }))}
              onOpenMixerTab={() => {
                updateState((prev) => ({
                  ...prev,
                  activeUtilityTab: 'mixer',
                  utilityDrawerOpen: true,
                }));
              }}
            />
          </div>
        </div>

        <UtilityBay
          state={state}
          telemetry={telemetry}
          dlHistory={dlHistory}
          ulHistory={ulHistory}
          mixer={mixer}
          powerPlans={powerPlans}
          ping={ping}
          clipboardHistory={clipboardHistory}
          clipboardImage={clipboardImage}
          onSelectNetworkAdapter={handleSelectNetworkAdapter}
          onUpdateState={updateState}
        />
      </main>

      <SettingsDrawer
        open={settingsOpen}
        state={state}
        cityResults={cityResults}
        onUpdateState={updateState}
        onClose={() => setSettingsOpen(false)}
      />

      {state.dimMode === 'oled' && (
        <div
          className="oled-night-overlay"
          onClick={() => {
            updateState((prev) => ({ ...prev, dimMode: 'normal' }));
            sendToHost('ui:setDimMode', { mode: 'normal' });
          }}
        >
          <div style={{ transform: `translate(${pixelShift[0]}px, ${pixelShift[1]}px)`, textAlign: 'center' }}>
            <div className="oled-night-time">
              {String(nowClock.getHours()).padStart(2, '0')}:{String(nowClock.getMinutes()).padStart(2, '0')}
            </div>
            <div className="oled-night-meta mono">
              {nowClock.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }).toUpperCase()}
              {'  ·  '}
              GPU {telemetry?.gpu.available ? `${telemetry.gpu.temperatureC}°C` : '--'}
              {'  ·  '}
              CPU {telemetry?.cpu.temperatureC != null ? `${Math.round(telemetry.cpu.temperatureC)}°C` : `${Math.round(telemetry?.cpu.totalPercent ?? 0)}%`}
              {'  ·  '}
              RAM {telemetry ? `${Math.round(telemetry.ram.usedPercent)}%` : '--'}
            </div>
            <div className="oled-night-hint mono">CLICK OR ESC TO WAKE</div>
          </div>
        </div>
      )}

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
};
