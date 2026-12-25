import type {
  AppState,
  AudioSnapshot,
  HostMessage,
  LayoutPreset,
  MediaSnapshot,
  MonitorInfo,
  TelemetrySnapshot,
  WeatherSnapshot,
  WidgetConfig,
  WidgetId,
  WindowStateSnapshot,
} from '../types/dashboard';

export const WIDGET_META: Record<WidgetId, { title: string; defaultSpan: 1 | 2 }> = {
  gpu: { title: 'GPU', defaultSpan: 2 },
  cpu: { title: 'CPU', defaultSpan: 1 },
  clock: { title: 'Clock', defaultSpan: 1 },
  ram: { title: 'Memory', defaultSpan: 1 },
  network: { title: 'Network', defaultSpan: 1 },
  nowPlaying: { title: 'Now playing', defaultSpan: 1 },
  volume: { title: 'Volume', defaultSpan: 1 },
  disk: { title: 'Storage', defaultSpan: 1 },
  weather: { title: 'Weather', defaultSpan: 1 },
  pomodoro: { title: 'Focus timer', defaultSpan: 1 },
  launcher: { title: 'Quick launch', defaultSpan: 1 },
  processes: { title: 'Top processes', defaultSpan: 2 },
  notes: { title: 'Notes & tasks', defaultSpan: 2 },
};

export const PRESET_WIDGETS: Record<LayoutPreset, WidgetConfig[]> = {
  balanced: [
    { id: 'gpu', visible: true, span: 2 },
    { id: 'cpu', visible: true, span: 1 },
    { id: 'clock', visible: true, span: 1 },
    { id: 'ram', visible: true, span: 1 },
    { id: 'network', visible: true, span: 1 },
    { id: 'nowPlaying', visible: true, span: 1 },
    { id: 'volume', visible: true, span: 1 },
    { id: 'disk', visible: true, span: 1 },
    { id: 'weather', visible: true, span: 1 },
    { id: 'pomodoro', visible: true, span: 1 },
    { id: 'launcher', visible: true, span: 1 },
    { id: 'processes', visible: true, span: 2 },
    { id: 'notes', visible: true, span: 2 },
  ],
  gaming: [
    { id: 'gpu', visible: true, span: 2 },
    { id: 'cpu', visible: true, span: 2 },
    { id: 'ram', visible: true, span: 1 },
    { id: 'network', visible: true, span: 1 },
    { id: 'clock', visible: true, span: 1 },
    { id: 'volume', visible: true, span: 1 },
    { id: 'nowPlaying', visible: true, span: 2 },
    { id: 'processes', visible: true, span: 2 },
    { id: 'disk', visible: false, span: 1 },
    { id: 'weather', visible: false, span: 1 },
    { id: 'pomodoro', visible: false, span: 1 },
    { id: 'launcher', visible: false, span: 1 },
    { id: 'notes', visible: false, span: 2 },
  ],
  focus: [
    { id: 'clock', visible: true, span: 1 },
    { id: 'pomodoro', visible: true, span: 1 },
    { id: 'weather', visible: true, span: 1 },
    { id: 'volume', visible: true, span: 1 },
    { id: 'notes', visible: true, span: 2 },
    { id: 'nowPlaying', visible: true, span: 1 },
    { id: 'launcher', visible: true, span: 1 },
    { id: 'gpu', visible: true, span: 2 },
    { id: 'cpu', visible: true, span: 1 },
    { id: 'ram', visible: true, span: 1 },
    { id: 'network', visible: false, span: 1 },
    { id: 'disk', visible: false, span: 1 },
    { id: 'processes', visible: false, span: 2 },
  ],
};

export function createDefaultState(): AppState {
  return {
    accentTheme: 'orange',
    activePreset: 'balanced',
    activeUtilityTab: 'notes',
    utilityDrawerOpen: false,
    widgets: PRESET_WIDGETS.balanced.map((w) => ({ ...w })),
    monitorIndex: null,
    isFullscreen: false,
    isTopmost: false,
    windowMaximized: true,
    windowWidth: 1200,
    windowHeight: 740,
    hideToTrayOnClose: true,
    autoStart: false,
    autoEcoMode: true,
    gpuTempAlertC: 85,
    cpuTempAlertC: 90,
    ramUsageAlertPct: 90,
    use24HourClock: true,
    dimMode: 'normal',
    hiddenDockTabs: [],
    weatherCity: 'Bangkok',
    weatherLat: 13.7563,
    weatherLon: 100.5018,
    pingHost: '1.1.1.1',
    notesText: 'AuxBay MK-III scratchpad.\nAuto-saved locally — press keys 1–5 to switch utility modules.',
    todos: [
      { id: 'todo-1', text: 'Hover Restore/Maximize button for Win11 Snap Layouts', done: false },
      { id: 'todo-2', text: 'Drag or scroll the mixer fader to adjust volume', done: false },
    ],
    launcherItems: [
      { id: 'lnk-browser', label: 'Browser', target: 'https://google.com', icon: 'globe' },
      { id: 'lnk-explorer', label: 'Explorer', target: 'explorer.exe', icon: 'folder' },
      { id: 'lnk-taskmgr', label: 'Task Mgr', target: 'taskmgr.exe', icon: 'activity' },
      { id: 'lnk-notepad', label: 'Notepad', target: 'notepad.exe', icon: 'file' },
      { id: 'lnk-settings', label: 'Settings', target: 'ms-settings:', icon: 'settings' },
    ],
    snippets: [
      { id: 'snp-1', label: 'Repo SSH', text: 'git@github.com:SurakTH/AuxBay.git' },
      { id: 'snp-2', label: 'DNS Check', text: 'ipconfig /flushdns' },
    ],
    deadlines: [
      { id: 'dl-1', title: 'AuxBay MK-III Release', dateIso: new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10) },
      { id: 'dl-2', title: 'System Cleanup', dateIso: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10) },
    ],
    pomodoro: {
      focusMinutes: 25,
      shortBreakMinutes: 5,
      longBreakMinutes: 15,
      soundEnabled: true,
      completedSessions: 0,
    },
  };
}

declare global {
  interface Window {
    chrome?: {
      webview?: {
        postMessage: (msg: unknown) => void;
        addEventListener: (type: 'message', listener: (ev: MessageEvent) => void) => void;
        removeEventListener: (type: 'message', listener: (ev: MessageEvent) => void) => void;
      };
    };
  }
}

export const isWebViewHost = (): boolean => Boolean(window.chrome?.webview);

export function sendToHost(type: string, payload?: unknown): void {
  if (window.chrome?.webview) {
    window.chrome.webview.postMessage({ type, payload });
  }
}

export function subscribeHost(handler: (msg: HostMessage) => void): () => void {
  const webview = window.chrome?.webview;
  if (webview) {
    const listener = (ev: MessageEvent) => {
      const data = typeof ev.data === 'string' ? JSON.parse(ev.data) : ev.data;
      if (data && typeof data.type === 'string') {
        handler(data as HostMessage);
      }
    };
    webview.addEventListener('message', listener);
    return () => webview.removeEventListener('message', listener);
  }

  // Browser preview mock mode so UI can be inspected standalone via `npm run dev`.
  let tick = 0;
  const mockMonitors: MonitorInfo[] = [
    { index: 0, deviceName: 'DISPLAY1', label: 'M1', width: 2560, height: 1440, isPrimary: true, isCurrent: false, isPortrait: false, dpiScalePercent: 125 },
    { index: 1, deviceName: 'DISPLAY2', label: 'M2', width: 3840, height: 2160, isPrimary: false, isCurrent: true, isPortrait: false, dpiScalePercent: 200 },
  ];
  const mockWindow: WindowStateSnapshot = {
    isFullscreen: false,
    isTopmost: false,
    currentMonitorIndex: 1,
    ecoManualOverride: false,
    autoEcoTriggered: false,
    ecoModeActive: false,
  };
  const mockMedia: MediaSnapshot = {
    hasSession: true,
    title: 'Night Drive',
    artist: 'Signal Echo',
    album: 'Desk Sessions',
    appName: 'Spotify',
    isPlaying: true,
    thumbnailDataUrl: null,
    positionSeconds: 102,
    durationSeconds: 230,
    timelineUpdatedAtMs: Date.now(),
  };
  const mockAudio: AudioSnapshot = {
    available: true,
    volumePercent: 52,
    isMuted: false,
    deviceName: 'Headphones (OPPO Enco Buds2)',
  };
  const mockWeather: WeatherSnapshot = {
    available: true,
    locationName: 'Bangkok',
    latitude: 13.7563,
    longitude: 100.5018,
    temperatureC: 30.4,
    feelsLikeC: 33.8,
    humidityPercent: 66,
    windKph: 11.2,
    weatherCode: 2,
    conditionLabel: 'Partly cloudy',
    updatedAtIso: '03:15',
  };

  setTimeout(() => {
    handler({ type: 'state', payload: createDefaultState() });
    handler({ type: 'monitors', payload: mockMonitors });
    handler({ type: 'windowState', payload: mockWindow });
    handler({ type: 'media', payload: mockMedia });
    handler({ type: 'audio', payload: mockAudio });
    handler({ type: 'weather', payload: mockWeather });
    handler({
      type: 'audio:mixer',
      payload: {
        devices: [
          { id: 'dev-1', name: 'Headphones (OPPO Enco Buds2)', isDefault: true },
          { id: 'dev-2', name: 'Speakers (Realtek High Definition Audio)', isDefault: false },
          { id: 'dev-3', name: 'LG ULTRAGEAR (NVIDIA High Definition Audio)', isDefault: false },
        ],
        sessions: [
          { pid: 101, name: 'chrome', volumePercent: 72, isMuted: false },
          { pid: 202, name: 'Discord', volumePercent: 100, isMuted: false },
          { pid: 303, name: 'Spotify', volumePercent: 48, isMuted: false },
        ],
      },
    });
    handler({
      type: 'system:powerPlans',
      payload: [
        { guid: 'p-1', name: 'Balanced', isActive: false },
        { guid: 'p-2', name: 'High performance', isActive: true },
        { guid: 'p-3', name: 'Power saver', isActive: false },
      ],
    });
    handler({
      type: 'clipboard:history',
      payload: [
        { id: 'cb-1', text: 'git@github.com:SurakTH/AuxBay.git', timestamp: '03:51:12' },
        { id: 'cb-2', text: 'https://github.com/SurakTH/AuxBay', timestamp: '03:49:04' },
      ],
    });
    handler({
      type: 'ping:update',
      payload: {
        host: '1.1.1.1',
        currentMs: 14,
        avgMs: 15.2,
        jitterMs: 1.8,
        lossPercent: 0,
        localIp: '192.168.1.105',
        online: true,
        historyMs: [15, 14, 16, 15, 13, 14, 18, 15, 14, 15, 14, 16],
      },
    });
  }, 50);

  const timer = window.setInterval(() => {
    tick++;
    const gpuLoad = Math.round(38 + Math.sin(tick / 2.4) * 22 + Math.random() * 14);
    const cpuLoad = Math.round((24 + Math.cos(tick / 3.1) * 14 + Math.random() * 8) * 10) / 10;
    const snap: TelemetrySnapshot = {
      timestampMs: Date.now(),
      cpu: {
        name: 'Intel Core i7-14700',
        totalPercent: cpuLoad,
        perCorePercent: Array.from({ length: 20 }, (_, i) =>
          Math.max(2, Math.min(98, Math.round(cpuLoad + Math.sin(tick + i) * 16))),
        ),
        logicalCores: 28,
        baseClockGhz: 2.1,
        currentClockGhz: Math.round((4.55 + Math.sin(tick / 4) * 0.35) * 100) / 100,
        temperatureC: 52 + Math.round(Math.sin(tick / 5) * 4),
        temperatureSource: 'mock',
        isAdmin: false,
      },
      gpu: {
        available: true,
        name: 'NVIDIA GeForce RTX 5070',
        loadPercent: gpuLoad,
        memoryLoadPercent: 28,
        vramUsedMb: 2840 + Math.round(Math.sin(tick / 5) * 120),
        vramTotalMb: 12227,
        temperatureC: 48 + Math.round(Math.sin(tick / 6) * 4),
        fanSpeedPercent: gpuLoad > 35 ? 36 : 0,
        powerDrawWatts: Math.round((42 + gpuLoad * 1.15) * 10) / 10,
        powerLimitWatts: 250,
        coreClockMhz: 2655,
        memoryClockMhz: 14001,
        source: 'mock',
      },
      ram: { usedGb: 13.4, totalGb: 32, availableGb: 18.6, usedPercent: 41.9 },
      disk: {
        drives: [
          { name: 'C:', label: 'Windows NVMe', usedGb: 412, totalGb: 1000, usedPercent: 41.2 },
          { name: 'D:', label: 'Games SSD', usedGb: 690, totalGb: 1000, usedPercent: 69.0 },
        ],
        readMbPerSec: Math.round(Math.random() * 48 * 10) / 10,
        writeMbPerSec: Math.round(Math.random() * 16 * 10) / 10,
      },
      network: {
        adapterName: 'vEthernet (External-LAN)',
        downloadBytesPerSec: Math.round((0.8 + Math.random() * 4.5) * 1_000_000),
        uploadBytesPerSec: Math.round((0.1 + Math.random() * 0.9) * 1_000_000),
        linkSpeedMbps: 1000,
      },
      processes: [
        { pid: 101, name: 'chrome', cpuPercent: 5.4, memoryMb: 1820 },
        { pid: 202, name: 'Code', cpuPercent: 3.1, memoryMb: 1120 },
        { pid: 303, name: 'Discord', cpuPercent: 1.8, memoryMb: 640 },
        { pid: 404, name: 'Spotify', cpuPercent: 0.9, memoryMb: 410 },
        { pid: 505, name: 'steamwebhelper', cpuPercent: 0.7, memoryMb: 380 },
        { pid: 606, name: 'explorer', cpuPercent: 0.4, memoryMb: 215 },
      ],
      uptimeSeconds: 18940 + tick,
      ecoModeActive: false,
      autoEcoTriggered: false,
      alerts: { gpuThermalAlert: false, cpuThermalAlert: false, ramHighAlert: false, activeMessages: [] },
    };
    handler({ type: 'telemetry', payload: snap });
  }, 1000);

  return () => window.clearInterval(timer);
}
