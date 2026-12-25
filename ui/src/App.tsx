import React, { useCallback, useEffect, useRef, useState } from 'react';
import type {
  AppState,
  AudioMixerSnapshot,
  AudioSnapshot,
  CitySearchResult,
  ClipboardEntry,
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
  const [dlHistory, setDlHistory] = useState<number[]>([]);
  const [ulHistory, setUlHistory] = useState<number[]>([]);
  const [media, setMedia] = useState<MediaSnapshot | null>(null);
  const [audio, setAudio] = useState<AudioSnapshot | null>(null);
  const [mixer, setMixer] = useState<AudioMixerSnapshot | null>(null);
  const [powerPlans, setPowerPlans] = useState<PowerPlanInfo[]>([]);
  const [ping, setPing] = useState<PingSnapshot | null>(null);
  const [clipboardHistory, setClipboardHistory] = useState<ClipboardEntry[]>([]);
  const [weather, setWeather] = useState<WeatherSnapshot | null>(null);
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
  const saveTimerRef = useRef<number | null>(null);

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
          setDlHistory((p) => pushHistory(p, snap.network.downloadBytesPerSec));
          setUlHistory((p) => pushHistory(p, snap.network.uploadBytesPerSec));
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
        if (settingsOpen) {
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
  }, [settingsOpen, state.utilityDrawerOpen, windowState.isFullscreen, updateState]);

  const inHost = isWebViewHost();

  return (
    <div
      className="mk2-root"
      data-accent={state.accentTheme}
      data-eco={windowState.ecoModeActive ? 'true' : 'false'}
    >
      {/* Standalone browser preview mirror of the native WPF 36px Top Bezel */}
      {!inHost && (
        <header className="preview-bezel">
          <div className="preview-bezel-left">
            <div className="preview-brand">
              <span className="led-pip on" style={{ width: 7, height: 7 }} />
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
            <button type="button" className="bezel-chip">PIN</button>
            <button type="button" className="bezel-chip">F11</button>
            <button type="button" className="bezel-chip" onClick={() => setSettingsOpen((v) => !v)}>SET</button>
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
            tempThresholdC={state.gpuTempAlertC}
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
              onAudioLocalChange={setAudio}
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

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
};
