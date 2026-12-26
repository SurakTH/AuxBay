import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  IconActivity,
  IconApp,
  IconCheck,
  IconChevronDown,
  IconChevronUp,
  IconClose,
  IconFile,
  IconFolder,
  IconGlobe,
  IconPause,
  IconPlay,
  IconPlus,
  IconReset,
  IconSettings,
  IconTerminal,
  IconTrash,
} from '../icons/HardwareIcons';
import type {
  AppState,
  AudioMixerSnapshot,
  ClipboardEntry,
  ClipboardImageEvent,
  LauncherItem,
  PingSnapshot,
  PowerPlanInfo,
  TelemetrySnapshot,
  UtilityTab,
} from '../../types/dashboard';
import { sendToHost } from '../../bridge/hostBridge';
import { LedBarMeter } from '../hardware/LedBarMeter';
import { Oscilloscope } from '../hardware/Oscilloscope';
import { MixerModule } from './modules/MixerModule';
import { SystemModule } from './modules/SystemModule';
import { PingModule } from './modules/PingModule';
import { ClipboardModule } from './modules/ClipboardModule';
import { CalculatorModule } from './modules/CalculatorModule';
import { CalendarModule } from './modules/CalendarModule';
import { QrModule } from './modules/QrModule';

interface UtilityBayProps {
  state: AppState;
  telemetry: TelemetrySnapshot | null;
  dlHistory: number[];
  ulHistory: number[];
  mixer: AudioMixerSnapshot | null;
  powerPlans: PowerPlanInfo[];
  ping: PingSnapshot | null;
  clipboardHistory: ClipboardEntry[];
  clipboardImage: ClipboardImageEvent | null;
  onSelectNetworkAdapter: (adapterId: string) => void;
  onUpdateState: (updater: (prev: AppState) => AppState) => void;
}

export const DOCK_MODES: { id: UtilityTab; code: string; label: string }[] = [
  { id: 'notes', code: '01', label: 'TASKS' },
  { id: 'timer', code: '02', label: 'TIMER' },
  { id: 'launcher', code: '03', label: 'LAUNCH' },
  { id: 'processes', code: '04', label: 'PROCS' },
  { id: 'netdisk', code: '05', label: 'NET' },
  { id: 'mixer', code: '06', label: 'MIXER' },
  { id: 'system', code: '07', label: 'SYSTEM' },
  { id: 'ping', code: '08', label: 'PING' },
  { id: 'clip', code: '09', label: 'CLIP' },
  { id: 'calc', code: '10', label: 'CALC' },
  { id: 'cal', code: '11', label: 'CAL' },
  { id: 'qr', code: '12', label: 'QR' },
];

const MODES = DOCK_MODES;

type TimerMode = 'focus' | 'short' | 'long';

function formatRate(bytesPerSec: number): string {
  if (bytesPerSec >= 1024 * 1024) return `${(bytesPerSec / (1024 * 1024)).toFixed(1)} MB/s`;
  if (bytesPerSec >= 1024) return `${(bytesPerSec / 1024).toFixed(0)} KB/s`;
  return `${Math.round(bytesPerSec)} B/s`;
}

function playGentleChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(523.25, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(659.25, ctx.currentTime + 0.18);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.55);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.6);
    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 750);
  } catch {
    // Ignore audio context errors.
  }
}

function renderLauncherIcon(icon: string) {
  switch (icon) {
    case 'globe':
      return <IconGlobe size={16} />;
    case 'folder':
      return <IconFolder size={16} />;
    case 'activity':
      return <IconActivity size={16} />;
    case 'file':
      return <IconFile size={16} />;
    case 'settings':
      return <IconSettings size={16} />;
    case 'terminal':
      return <IconTerminal size={16} />;
    default:
      return <IconApp size={16} />;
  }
}

export const UtilityBay: React.FC<UtilityBayProps> = ({
  state,
  telemetry,
  dlHistory,
  ulHistory,
  mixer,
  powerPlans,
  ping,
  clipboardHistory,
  clipboardImage,
  onSelectNetworkAdapter,
  onUpdateState,
}) => {
  const hiddenSet = new Set(state.hiddenDockTabs ?? []);
  const visibleModes = MODES.filter((m) => !hiddenSet.has(m.id));
  const safeModes = visibleModes.length > 0 ? visibleModes : MODES;
  const activeTab = safeModes.some((m) => m.id === state.activeUtilityTab)
    ? state.activeUtilityTab
    : safeModes[0].id;
  const drawerOpen = Boolean(state.utilityDrawerOpen);

  // Tasks state
  const [todoDraft, setTodoDraft] = useState('');

  // Launcher add form state
  const [addingKey, setAddingKey] = useState(false);
  const [keyLabel, setKeyLabel] = useState('');
  const [keyTarget, setKeyTarget] = useState('');

  // Processes sort state
  const [procSort, setProcSort] = useState<'cpu' | 'ram'>('cpu');

  // Focus Timer state
  const [timerMode, setTimerMode] = useState<TimerMode>('focus');
  const [timerRunning, setTimerRunning] = useState(false);

  const getTimerTotal = (m: TimerMode) => {
    if (m === 'focus') return Math.max(1, state.pomodoro.focusMinutes) * 60;
    if (m === 'short') return Math.max(1, state.pomodoro.shortBreakMinutes) * 60;
    return Math.max(1, state.pomodoro.longBreakMinutes) * 60;
  };
  const [secondsLeft, setSecondsLeft] = useState(() => getTimerTotal('focus'));
  const soundEnabledRef = useRef(state.pomodoro.soundEnabled);
  const updateStateRef = useRef(onUpdateState);
  soundEnabledRef.current = state.pomodoro.soundEnabled;
  updateStateRef.current = onUpdateState;

  useEffect(() => {
    if (!timerRunning) {
      setSecondsLeft(getTimerTotal(timerMode));
    }
  }, [
    state.pomodoro.focusMinutes,
    state.pomodoro.shortBreakMinutes,
    state.pomodoro.longBreakMinutes,
    timerMode,
  ]);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          if (soundEnabledRef.current) playGentleChime();
          if (timerMode === 'focus') {
            updateStateRef.current((p) => ({
              ...p,
              pomodoro: { ...p.pomodoro, completedSessions: p.pomodoro.completedSessions + 1 },
            }));
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, timerMode]);

  // Keyboard shortcuts 1-5 to switch/toggle Utility Dock drawer (disabled inside Calculator!)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (drawerOpen && activeTab === 'calc') return;
      const idx = ['1', '2', '3', '4', '5'].indexOf(e.key);
      if (idx >= 0 && safeModes[idx]) {
        const nextTab = safeModes[idx].id;
        onUpdateState((prev) => ({
          ...prev,
          activeUtilityTab: nextTab,
          utilityDrawerOpen: prev.utilityDrawerOpen && prev.activeUtilityTab === nextTab ? false : true,
        }));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onUpdateState, drawerOpen, activeTab, state.hiddenDockTabs]);

  const sortedProcs = useMemo(() => {
    const copy = [...(telemetry?.processes ?? [])];
    copy.sort((a, b) =>
      procSort === 'cpu'
        ? b.cpuPercent - a.cpuPercent || b.memoryMb - a.memoryMb
        : b.memoryMb - a.memoryMb || b.cpuPercent - a.cpuPercent,
    );
    return copy.slice(0, 8);
  }, [telemetry?.processes, procSort]);

  const addTodo = (e: React.FormEvent) => {
    e.preventDefault();
    const text = todoDraft.trim();
    if (!text) return;
    onUpdateState((prev) => ({
      ...prev,
      todos: [{ id: `todo-${Date.now()}`, text, done: false }, ...prev.todos],
    }));
    setTodoDraft('');
  };

  const addLauncher = (e: React.FormEvent) => {
    e.preventDefault();
    if (!keyLabel.trim() || !keyTarget.trim()) return;
    const lower = keyTarget.toLowerCase();
    const icon = lower.startsWith('http')
      ? 'globe'
      : lower.includes('wt') || lower.includes('cmd') || lower.includes('powershell')
        ? 'terminal'
        : lower.endsWith('.exe')
          ? 'app'
          : 'folder';
    const nextItem: LauncherItem = {
      id: `lnk-${Date.now()}`,
      label: keyLabel.trim(),
      target: keyTarget.trim(),
      icon,
    };
    onUpdateState((prev) => ({ ...prev, launcherItems: [...prev.launcherItems, nextItem] }));
    setKeyLabel('');
    setKeyTarget('');
    setAddingKey(false);
  };

  const timerTotal = getTimerTotal(timerMode);
  const timerPct = timerTotal > 0 ? (secondsLeft / timerTotal) * 100 : 0;
  const timerMin = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const timerSec = String(secondsLeft % 60).padStart(2, '0');

  const maxNet = Math.max(512 * 1024, ...dlHistory, ...ulHistory);

  const handleModeClick = (id: UtilityTab) => {
    onUpdateState((prev) => ({
      ...prev,
      activeUtilityTab: id,
      utilityDrawerOpen: prev.utilityDrawerOpen && prev.activeUtilityTab === id ? false : true,
    }));
  };

  return (
    <section className={`utility-dock-shell${drawerOpen ? ' open' : ''}`}>
      {/* Persistent 38px Collapsible Hardware Dock Bar */}
      <div className="utility-dock-bar">
        <div className="dock-mode-row">
          {safeModes.map((m) => {
            const active = drawerOpen && activeTab === m.id;
            const showTimerLive = m.id === 'timer' && timerRunning && !active;
            return (
              <button
                key={m.id}
                type="button"
                className={`dock-key${active ? ' active' : ''}`}
                onClick={() => handleModeClick(m.id)}
              >
                <span className={`led-pip${active || showTimerLive ? ' on' : ''}`} style={{ width: 5, height: 5 }} />
                <span className="mode-idx">{m.code}</span>
                <span>{showTimerLive ? `${timerMin}:${timerSec}` : m.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          className="dock-toggle-btn"
          onClick={() => onUpdateState((prev) => ({ ...prev, utilityDrawerOpen: !prev.utilityDrawerOpen }))}
          title={drawerOpen ? 'Collapse Utility Drawer (Esc)' : 'Expand Utility Drawer'}
        >
          {drawerOpen ? <IconChevronDown size={13} /> : <IconChevronUp size={13} />}
          <span>{drawerOpen ? 'HIDE' : 'DOCK'}</span>
        </button>
      </div>

      {/* Expandable Utility Workspace */}
      {drawerOpen && (
      <div className="utility-stage">
        {activeTab === 'notes' && (
          <div className="notes-split">
            <div className="panel-col">
              <div className="module-head" style={{ marginBottom: 2 }}>
                <div className="silkscreen">
                  <span className="led-pip on" />
                  <span>01A //</span>
                  <strong>TASKS ({state.todos.filter((t) => !t.done).length} OPEN)</strong>
                </div>
                {state.todos.some((t) => t.done) && (
                  <button
                    type="button"
                    className="bezel-chip"
                    style={{ height: 22 }}
                    onClick={() =>
                      onUpdateState((prev) => ({ ...prev, todos: prev.todos.filter((t) => !t.done) }))
                    }
                  >
                    CLEAR DONE
                  </button>
                )}
              </div>

              <form onSubmit={addTodo} style={{ display: 'flex', gap: 6 }}>
                <input
                  className="hw-input"
                  style={{ flex: 1 }}
                  placeholder="Add a task and press Enter..."
                  value={todoDraft}
                  onChange={(e) => setTodoDraft(e.target.value)}
                />
                <button type="submit" className="keycap" style={{ height: 32 }}>
                  <IconPlus size={14} />
                  <span>ADD</span>
                </button>
              </form>

              <div className="todo-scroll">
                {state.todos.length === 0 ? (
                  <span className="silkscreen" style={{ paddingTop: 10 }}>
                    QUEUE EMPTY
                  </span>
                ) : (
                  state.todos.map((item) => (
                    <div key={item.id} className="todo-row">
                      <button
                        type="button"
                        className={`todo-check${item.done ? ' done' : ''}`}
                        onClick={() =>
                          onUpdateState((prev) => ({
                            ...prev,
                            todos: prev.todos.map((t) =>
                              t.id === item.id ? { ...t, done: !t.done } : t,
                            ),
                          }))
                        }
                      >
                        {item.done && <IconCheck size={11} />}
                      </button>
                      <span
                        className={`todo-label${item.done ? ' done' : ''}`}
                        onClick={() =>
                          onUpdateState((prev) => ({
                            ...prev,
                            todos: prev.todos.map((t) =>
                              t.id === item.id ? { ...t, done: !t.done } : t,
                            ),
                          }))
                        }
                      >
                        {item.text}
                      </span>
                      <button
                        type="button"
                        className="macro-del"
                        style={{ position: 'static' }}
                        onClick={() =>
                          onUpdateState((prev) => ({
                            ...prev,
                            todos: prev.todos.filter((t) => t.id !== item.id),
                          }))
                        }
                      >
                        <IconTrash size={13} />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="panel-col">
              <div className="module-head" style={{ marginBottom: 2 }}>
                <div className="silkscreen">
                  <span>01B //</span>
                  <strong>SCRATCHPAD (AUTO-SAVED)</strong>
                </div>
                <span className="silkscreen" style={{ fontSize: 9 }}>
                  {state.notesText.length} CHARS
                </span>
              </div>
              <textarea
                className="hw-textarea"
                placeholder="Type notes here (supports Thai & English)..."
                value={state.notesText}
                onChange={(e) => onUpdateState((prev) => ({ ...prev, notesText: e.target.value }))}
              />
            </div>
          </div>
        )}

        {activeTab === 'timer' && (
          <div className="timer-layout">
            <div className="oled-well timer-display" style={{ justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="silkscreen">
                  <span className={`led-pip${timerRunning ? ' on' : ''}`} />
                  {timerMode.toUpperCase()} SESSION
                </span>
                <span className="silkscreen">COMPLETED {state.pomodoro.completedSessions}</span>
              </div>
              <div className="timer-digits">
                {timerMin}:{timerSec}
              </div>
              <LedBarMeter value={timerPct} segments={40} height={12} mode="accent" />
            </div>

            <div className="oled-well" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 14, padding: '18px 20px' }}>
              <span className="silkscreen">MODE SELECT</span>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                {(['focus', 'short', 'long'] as TimerMode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    className={`keycap${timerMode === m ? ' active' : ''}`}
                    style={{ height: 38 }}
                    onClick={() => {
                      setTimerRunning(false);
                      setTimerMode(m);
                      setSecondsLeft(getTimerTotal(m));
                    }}
                  >
                    {m.toUpperCase()}
                  </button>
                ))}
              </div>

              <span className="silkscreen" style={{ marginTop: 4 }}>TRANSPORT</span>
              <div style={{ display: 'grid', gridTemplateColumns: '1.6fr 1fr', gap: 8 }}>
                <button
                  type="button"
                  className={`keycap${timerRunning ? ' active' : ''}`}
                  style={{ height: 48, fontSize: 13 }}
                  onClick={() => {
                    if (secondsLeft === 0) setSecondsLeft(getTimerTotal(timerMode));
                    setTimerRunning((r) => !r);
                  }}
                >
                  <span className={`led-pip${timerRunning ? ' on' : ''}`} />
                  {timerRunning ? <IconPause size={15} /> : <IconPlay size={15} />}
                  <span>{timerRunning ? 'PAUSE' : 'START'}</span>
                </button>
                <button
                  type="button"
                  className="keycap"
                  style={{ height: 48 }}
                  onClick={() => {
                    setTimerRunning(false);
                    setSecondsLeft(getTimerTotal(timerMode));
                  }}
                >
                  <IconReset size={15} />
                  <span>RESET</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'launcher' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, flex: 1, minHeight: 0 }}>
            <div className="module-head" style={{ marginBottom: 0 }}>
              <div className="silkscreen">
                <span className="led-pip on" />
                <span>03 //</span>
                <strong>MACRO KEYPAD ({state.launcherItems.length} KEYS)</strong>
              </div>
              <button
                type="button"
                className="keycap"
                style={{ height: 26, fontSize: 10 }}
                onClick={() => setAddingKey((v) => !v)}
              >
                {addingKey ? <IconClose size={12} /> : <IconPlus size={12} />}
                <span>{addingKey ? 'CANCEL' : 'ADD KEY'}</span>
              </button>
            </div>

            {addingKey && (
              <form
                onSubmit={addLauncher}
                style={{ display: 'grid', gridTemplateColumns: '1fr 1.6fr auto', gap: 8 }}
              >
                <input
                  className="hw-input"
                  placeholder="Label (e.g. Steam)"
                  value={keyLabel}
                  onChange={(e) => setKeyLabel(e.target.value)}
                />
                <input
                  className="hw-input"
                  placeholder="Path, URL, or URI (e.g. steam://)"
                  value={keyTarget}
                  onChange={(e) => setKeyTarget(e.target.value)}
                />
                <button type="submit" className="keycap active" style={{ height: 32 }}>
                  SAVE KEY
                </button>
              </form>
            )}

            <div className="macro-grid">
              {state.launcherItems.map((item) => (
                <div
                  key={item.id}
                  className="macro-key"
                  title={item.target}
                  onClick={() => sendToHost('launcher:open', { target: item.target })}
                >
                  <button
                    type="button"
                    className="macro-del"
                    aria-label={`Remove ${item.label}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onUpdateState((prev) => ({
                        ...prev,
                        launcherItems: prev.launcherItems.filter((i) => i.id !== item.id),
                      }));
                    }}
                  >
                    <IconClose size={12} />
                  </button>
                  <div style={{ color: 'var(--accent)' }}>{renderLauncherIcon(item.icon)}</div>
                  <div>
                    <div className="macro-key-label">{item.label}</div>
                    <div className="macro-key-target">{item.target}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'processes' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1, minHeight: 0 }}>
            <div className="module-head" style={{ marginBottom: 0 }}>
              <div className="silkscreen">
                <span className="led-pip on" />
                <span>04 //</span>
                <strong>PROCESS LEDGER</strong>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  className={`keycap${procSort === 'cpu' ? ' active' : ''}`}
                  style={{ height: 24, fontSize: 10 }}
                  onClick={() => setProcSort('cpu')}
                >
                  SORT CPU
                </button>
                <button
                  type="button"
                  className={`keycap${procSort === 'ram' ? ' active' : ''}`}
                  style={{ height: 24, fontSize: 10 }}
                  onClick={() => setProcSort('ram')}
                >
                  SORT RAM
                </button>
              </div>
            </div>

            <div className="proc-ledger-row header">
              <span>PID</span>
              <span>IMAGE</span>
              <span style={{ textAlign: 'right' }}>CPU %</span>
              <span style={{ textAlign: 'right' }}>MEM</span>
              <span>LOAD</span>
            </div>

            <div className="proc-ledger">
              {sortedProcs.map((proc) => {
                const maxVal = procSort === 'cpu'
                  ? Math.max(10, ...sortedProcs.map((p) => p.cpuPercent))
                  : Math.max(512, ...sortedProcs.map((p) => p.memoryMb));
                const meterPct = procSort === 'cpu' ? (proc.cpuPercent / maxVal) * 100 : (proc.memoryMb / maxVal) * 100;
                return (
                  <div key={proc.pid} className="proc-ledger-row">
                    <span style={{ color: 'var(--ink-silk)' }}>{proc.pid}</span>
                    <span style={{ color: 'var(--ink-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {proc.name}
                    </span>
                    <span style={{ textAlign: 'right', color: procSort === 'cpu' ? 'var(--accent)' : 'var(--ink-secondary)' }}>
                      {proc.cpuPercent.toFixed(1)}%
                    </span>
                    <span style={{ textAlign: 'right', color: procSort === 'ram' ? 'var(--led-ok)' : 'var(--ink-secondary)' }}>
                      {proc.memoryMb >= 1024 ? `${(proc.memoryMb / 1024).toFixed(1)}G` : `${Math.round(proc.memoryMb)}M`}
                    </span>
                    <LedBarMeter value={meterPct} segments={16} height={6} mode={procSort === 'cpu' ? 'accent' : 'graded'} />
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === 'netdisk' && (() => {
          const interfaces = telemetry?.network.interfaces ?? [];
          const sel = state.selectedNetworkAdapter || 'auto';
          const isAuto = sel === 'auto';
          const matchedIdx = isAuto
            ? -1
            : interfaces.findIndex(
                (n) => n.id.toLowerCase() === sel.toLowerCase() || n.name.toLowerCase() === sel.toLowerCase(),
              );
          const activeNic = matchedIdx >= 0 ? interfaces[matchedIdx] : null;
          const netName = activeNic?.name ?? telemetry?.network.adapterName ?? 'NETWORK';
          const netLink = activeNic?.linkSpeedMbps ?? telemetry?.network.linkSpeedMbps ?? 0;
          const netDl = activeNic?.downloadBytesPerSec ?? telemetry?.network.downloadBytesPerSec ?? 0;
          const netUl = activeNic?.uploadBytesPerSec ?? telemetry?.network.uploadBytesPerSec ?? 0;

          const cycleNet = () => {
            if (interfaces.length === 0) return;
            if (isAuto) onSelectNetworkAdapter(interfaces[0].id);
            else if (matchedIdx >= 0 && matchedIdx + 1 < interfaces.length) onSelectNetworkAdapter(interfaces[matchedIdx + 1].id);
            else onSelectNetworkAdapter('auto');
          };

          return (
            <div className="netdisk-grid">
              <div className="oled-well" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <span className="silkscreen" style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    <span className="led-pip on" />
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{netName}</span>
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                    {interfaces.length > 0 && (
                      <button
                        type="button"
                        className={`bezel-chip${!isAuto ? ' active' : ''}`}
                        style={{ height: 20, padding: '0 6px', fontSize: 9 }}
                        onClick={cycleNet}
                        title="Cycle active network interface"
                      >
                        NIC {isAuto ? 'AUTO' : `${matchedIdx + 1}/${interfaces.length}`}
                      </button>
                    )}
                    <span className="silkscreen">
                      LINK {netLink ? `${netLink} MBPS` : '--'}
                    </span>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 20 }}>
                  <div>
                    <div className="telem-stat-k">DOWNLOAD</div>
                    <div className="mono" style={{ fontSize: 18, fontWeight: 600, color: 'var(--accent)' }}>
                      {formatRate(netDl)}
                    </div>
                  </div>
                  <div>
                    <div className="telem-stat-k">UPLOAD</div>
                    <div className="mono" style={{ fontSize: 18, fontWeight: 600, color: 'var(--ink-primary)' }}>
                      {formatRate(netUl)}
                    </div>
                  </div>
                </div>

                <div style={{ flex: 1, minHeight: 90 }}>
                  <Oscilloscope
                    primary={dlHistory}
                    secondary={ulHistory}
                    max={maxNet}
                    labels={[formatRate(maxNet).replace(' ', ''), formatRate(maxNet / 2).replace(' ', ''), '0']}
                  />
                </div>
              </div>

              <div className="panel-col">
                <div className="module-head" style={{ marginBottom: 2 }}>
                  <span className="silkscreen">
                    <span>05B //</span>
                    <strong>STORAGE VOLUMES</strong>
                  </span>
                  <span className="mono" style={{ fontSize: 10, color: 'var(--ink-secondary)' }}>
                    R {telemetry?.disk.readMbPerSec.toFixed(1) ?? '0.0'} · W {telemetry?.disk.writeMbPerSec.toFixed(1) ?? '0.0'} MB/s
                  </span>
                </div>

                <div className="drive-list">
                  {(telemetry?.disk.drives ?? []).map((drive) => (
                    <div key={drive.name} className="drive-card">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                        <span className="mono" style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--ink-primary)' }}>
                          {drive.name}{' '}
                          <span style={{ fontWeight: 400, color: 'var(--ink-silk)', fontSize: 11 }}>
                            {drive.label}
                          </span>
                        </span>
                        <span className="mono" style={{ fontSize: 11, color: 'var(--ink-secondary)' }}>
                          {drive.usedGb} / {drive.totalGb} GB ({Math.round(drive.usedPercent)}%)
                        </span>
                      </div>
                      <LedBarMeter
                        value={drive.usedPercent}
                        segments={26}
                        height={8}
                        mode={drive.usedPercent > 90 ? 'alert' : 'graded'}
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          );
        })()}

        {activeTab === 'mixer' && <MixerModule mixer={mixer} />}

        {activeTab === 'system' && <SystemModule powerPlans={powerPlans} />}

        {activeTab === 'ping' && (
          <PingModule
            ping={ping}
            defaultHost={state.pingHost}
            onChangeHost={(pingHost) => onUpdateState((prev) => ({ ...prev, pingHost }))}
          />
        )}

        {activeTab === 'clip' && (
          <ClipboardModule
            history={clipboardHistory}
            snippets={state.snippets}
            onSnippetsChange={(snippets) => onUpdateState((prev) => ({ ...prev, snippets }))}
          />
        )}

        {activeTab === 'calc' && <CalculatorModule />}

        {activeTab === 'cal' && (
          <CalendarModule
            deadlines={state.deadlines}
            onDeadlinesChange={(deadlines) => onUpdateState((prev) => ({ ...prev, deadlines }))}
          />
        )}

        {activeTab === 'qr' && (
          <QrModule
            clipboardImage={clipboardImage}
            clipboardHistory={clipboardHistory}
          />
        )}
      </div>
      )}
    </section>
  );
};
