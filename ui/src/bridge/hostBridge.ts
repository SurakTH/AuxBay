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
    graphMode: 'dual',
    albumArtAspect: 'auto',
    selectedNetworkAdapter: 'auto',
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
    volumePercent: 58,
    isMuted: false,
    deviceName: 'Studio Headphones (USB DAC)',
  };
  const mockWeather: WeatherSnapshot = {
    available: true,
    locationName: 'Tokyo',
    latitude: 35.6762,
    longitude: 139.6503,
    temperatureC: 18.4,
    feelsLikeC: 17.6,
    humidityPercent: 54,
    windKph: 11.2,
    weatherCode: 2,
    conditionLabel: 'Partly cloudy',
    highTempC: 21.2,
    lowTempC: 13.8,
    rainChancePercent: 20,
    hourly: [
      { timeLabel: '12H', temperatureC: 20.4, rainChancePercent: 10, weatherCode: 1 },
      { timeLabel: '15H', temperatureC: 21.1, rainChancePercent: 20, weatherCode: 2 },
      { timeLabel: '18H', temperatureC: 17.8, rainChancePercent: 15, weatherCode: 2 },
      { timeLabel: '21H', temperatureC: 15.6, rainChancePercent: 5, weatherCode: 0 },
    ],
    updatedAtIso: '09:30',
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
          { id: 'dev-1', name: 'Studio Headphones (USB DAC)', isDefault: true },
          { id: 'dev-2', name: 'Desk Monitors (Line Out)', isDefault: false },
          { id: 'dev-3', name: 'Display Audio (HDMI)', isDefault: false },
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
        localIp: '192.168.0.10',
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
        name: 'Desktop 16-Core CPU',
        totalPercent: cpuLoad,
        perCorePercent: Array.from({ length: 16 }, (_, i) =>
          Math.max(2, Math.min(98, Math.round(cpuLoad + Math.sin(tick + i) * 16))),
        ),
        logicalCores: 16,
        baseClockGhz: 3.8,
        currentClockGhz: Math.round((4.55 + Math.sin(tick / 4) * 0.35) * 100) / 100,
        temperatureC: 52 + Math.round(Math.sin(tick / 5) * 4),
        temperatureSource: 'mock',
        isAdmin: false,
      },
      gpu: {
        available: true,
        name: 'NVIDIA GeForce RTX Series',
        loadPercent: gpuLoad,
        memoryLoadPercent: 28,
        vramUsedMb: 2840 + Math.round(Math.sin(tick / 5) * 120),
        vramTotalMb: 12288,
        temperatureC: 48 + Math.round(Math.sin(tick / 6) * 4),
        fanSpeedPercent: gpuLoad > 35 ? 36 : 0,
        powerDrawWatts: Math.round((42 + gpuLoad * 1.15) * 10) / 10,
        powerLimitWatts: 250,
        coreClockMhz: 2580,
        memoryClockMhz: 14000,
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
      network: (() => {
        const ethDl = Math.round((0.8 + Math.random() * 4.5) * 1_000_000);
        const ethUl = Math.round((0.1 + Math.random() * 0.9) * 1_000_000);
        const wifiDl = Math.round((0.08 + Math.random() * 0.5) * 1_000_000);
        const wifiUl = Math.round((0.02 + Math.random() * 0.12) * 1_000_000);
        const wslDl = Math.round(Math.random() * 45_000);
        const wslUl = Math.round(Math.random() * 18_000);
        return {
          activeAdapterId: 'nic-eth',
          adapterName: 'Ethernet (1 GbE)',
          downloadBytesPerSec: ethDl,
          uploadBytesPerSec: ethUl,
          linkSpeedMbps: 1000,
          interfaces: [
            { id: 'nic-eth', name: 'Ethernet (1 GbE)', downloadBytesPerSec: ethDl, uploadBytesPerSec: ethUl, linkSpeedMbps: 1000, isVirtual: false },
            { id: 'nic-wifi', name: 'Wi-Fi 6E', downloadBytesPerSec: wifiDl, uploadBytesPerSec: wifiUl, linkSpeedMbps: 1200, isVirtual: false },
            { id: 'nic-wsl', name: 'vEthernet (WSL)', downloadBytesPerSec: wslDl, uploadBytesPerSec: wslUl, linkSpeedMbps: 10000, isVirtual: true },
          ],
        };
      })(),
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
