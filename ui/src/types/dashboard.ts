export type AccentTheme = 'orange' | 'red' | 'cyan' | 'amber';
export type LayoutPreset = 'balanced' | 'gaming' | 'focus';
export type UtilityTab = 'notes' | 'timer' | 'launcher' | 'processes' | 'netdisk';

export type WidgetId =
  | 'gpu'
  | 'cpu'
  | 'ram'
  | 'network'
  | 'disk'
  | 'processes'
  | 'clock'
  | 'weather'
  | 'nowPlaying'
  | 'volume'
  | 'pomodoro'
  | 'launcher'
  | 'notes';

export interface CpuSnapshot {
  name: string;
  totalPercent: number;
  perCorePercent: number[];
  logicalCores: number;
  baseClockGhz: number;
  currentClockGhz: number;
}

export interface GpuSnapshot {
  available: boolean;
  name: string;
  loadPercent: number;
  memoryLoadPercent: number;
  vramUsedMb: number;
  vramTotalMb: number;
  temperatureC: number;
  fanSpeedPercent: number;
  powerDrawWatts: number;
  powerLimitWatts: number;
  coreClockMhz: number;
  memoryClockMhz: number;
  source: string;
}

export interface RamSnapshot {
  usedGb: number;
  totalGb: number;
  availableGb: number;
  usedPercent: number;
}

export interface DriveInfoSnapshot {
  name: string;
  label: string;
  usedGb: number;
  totalGb: number;
  usedPercent: number;
}

export interface DiskSnapshot {
  drives: DriveInfoSnapshot[];
  readMbPerSec: number;
  writeMbPerSec: number;
}

export interface NetworkSnapshot {
  adapterName: string;
  downloadBytesPerSec: number;
  uploadBytesPerSec: number;
  linkSpeedMbps: number;
}

export interface ProcessEntry {
  pid: number;
  name: string;
  cpuPercent: number;
  memoryMb: number;
}

export interface AlertSnapshot {
  gpuThermalAlert: boolean;
  ramHighAlert: boolean;
  activeMessages: string[];
}

export interface TelemetrySnapshot {
  timestampMs: number;
  cpu: CpuSnapshot;
  gpu: GpuSnapshot;
  ram: RamSnapshot;
  disk: DiskSnapshot;
  network: NetworkSnapshot;
  processes: ProcessEntry[];
  uptimeSeconds: number;
  ecoModeActive: boolean;
  autoEcoTriggered: boolean;
  alerts: AlertSnapshot;
}

export interface MediaSnapshot {
  hasSession: boolean;
  title: string;
  artist: string;
  album: string;
  appName: string;
  isPlaying: boolean;
  thumbnailDataUrl?: string | null;
}

export interface AudioSnapshot {
  available: boolean;
  volumePercent: number;
  isMuted: boolean;
  deviceName: string;
}

export interface WeatherSnapshot {
  available: boolean;
  locationName: string;
  latitude: number;
  longitude: number;
  temperatureC: number;
  feelsLikeC: number;
  humidityPercent: number;
  windKph: number;
  weatherCode: number;
  conditionLabel: string;
  updatedAtIso: string;
  error?: string | null;
}

export interface CitySearchResult {
  name: string;
  admin1: string;
  country: string;
  latitude: number;
  longitude: number;
}

export interface MonitorInfo {
  index: number;
  deviceName: string;
  label: string;
  width: number;
  height: number;
  isPrimary: boolean;
  isCurrent: boolean;
  isPortrait: boolean;
  dpiScalePercent: number;
}

export interface WindowStateSnapshot {
  isFullscreen: boolean;
  isTopmost: boolean;
  currentMonitorIndex: number;
  ecoManualOverride: boolean;
  autoEcoTriggered: boolean;
  ecoModeActive: boolean;
}

export interface WidgetConfig {
  id: WidgetId;
  visible: boolean;
  span: 1 | 2;
}

export interface TodoItem {
  id: string;
  text: string;
  done: boolean;
}

export interface LauncherItem {
  id: string;
  label: string;
  target: string;
  icon: string;
}

export interface PomodoroConfig {
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  soundEnabled: boolean;
  completedSessions: number;
}

export interface AppState {
  accentTheme: AccentTheme;
  activePreset: LayoutPreset;
  activeUtilityTab: UtilityTab;
  utilityDrawerOpen: boolean;
  widgets: WidgetConfig[];
  monitorIndex: number | null;
  isFullscreen: boolean;
  isTopmost: boolean;
  windowMaximized: boolean;
  windowWidth: number;
  windowHeight: number;
  hideToTrayOnClose: boolean;
  autoStart: boolean;
  autoEcoMode: boolean;
  gpuTempAlertC: number;
  ramUsageAlertPct: number;
  use24HourClock: boolean;
  weatherCity: string;
  weatherLat: number;
  weatherLon: number;
  notesText: string;
  todos: TodoItem[];
  launcherItems: LauncherItem[];
  pomodoro: PomodoroConfig;
}

export interface HostMessage {
  type: string;
  payload: unknown;
}
