export type AccentTheme = 'orange' | 'red' | 'cyan' | 'amber';
export type LayoutPreset = 'balanced' | 'gaming' | 'focus';
export type GraphMode = 'dual' | 'gpu' | 'cpuCores';
export type AlbumArtAspect = 'auto' | '16:9' | '1:1';
export type UtilityTab =
  | 'notes'
  | 'timer'
  | 'launcher'
  | 'processes'
  | 'netdisk'
  | 'mixer'
  | 'system'
  | 'ping'
  | 'clip'
  | 'calc'
  | 'cal'
  | 'qr';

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
  temperatureC?: number | null;
  temperatureSource: string;
  isAdmin: boolean;
  hwinfoRunning?: boolean;
  pawnIoInstalled?: boolean;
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

export interface NetworkInterfaceSnapshot {
  id: string;
  name: string;
  downloadBytesPerSec: number;
  uploadBytesPerSec: number;
  linkSpeedMbps: number;
  isVirtual: boolean;
}

export interface NetworkSnapshot {
  activeAdapterId?: string;
  adapterName: string;
  downloadBytesPerSec: number;
  uploadBytesPerSec: number;
  linkSpeedMbps: number;
  interfaces?: NetworkInterfaceSnapshot[];
}

export interface ProcessEntry {
  pid: number;
  name: string;
  cpuPercent: number;
  memoryMb: number;
}

export interface AlertSnapshot {
  gpuThermalAlert: boolean;
  cpuThermalAlert: boolean;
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
  positionSeconds?: number;
  durationSeconds?: number;
  timelineUpdatedAtMs?: number;
}

export interface AudioSnapshot {
  available: boolean;
  volumePercent: number;
  isMuted: boolean;
  deviceName: string;
}

export interface AudioDeviceInfo {
  id: string;
  name: string;
  isDefault: boolean;
}

export interface AudioAppSession {
  pid: number;
  name: string;
  volumePercent: number;
  isMuted: boolean;
}

export interface AudioMixerSnapshot {
  devices: AudioDeviceInfo[];
  sessions: AudioAppSession[];
}

export interface PowerPlanInfo {
  guid: string;
  name: string;
  isActive: boolean;
}

export interface PingSnapshot {
  host: string;
  currentMs?: number | null;
  avgMs: number;
  jitterMs: number;
  lossPercent: number;
  localIp: string;
  online: boolean;
  historyMs: number[];
}

export interface ClipboardEntry {
  id: string;
  text: string;
  timestamp: string;
}

export interface ClipboardImageEvent {
  seq: number;
  hasImage: boolean;
  dataUrl?: string;
  error?: string;
}

export interface SnippetItem {
  id: string;
  label: string;
  text: string;
}

export interface DeadlineItem {
  id: string;
  title: string;
  dateIso: string;
}

export interface WeatherHourlySlot {
  timeLabel: string;
  temperatureC: number;
  rainChancePercent: number;
  weatherCode: number;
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
  highTempC?: number | null;
  lowTempC?: number | null;
  rainChancePercent?: number | null;
  hourly?: WeatherHourlySlot[];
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
  cpuTempAlertC: number;
  ramUsageAlertPct: number;
  use24HourClock: boolean;
  dimMode: 'normal' | 'dim' | 'oled';
  graphMode: GraphMode;
  albumArtAspect: AlbumArtAspect;
  selectedNetworkAdapter: string;
  hiddenDockTabs: UtilityTab[];
  weatherCity: string;
  weatherLat: number;
  weatherLon: number;
  pingHost: string;
  notesText: string;
  todos: TodoItem[];
  launcherItems: LauncherItem[];
  snippets: SnippetItem[];
  deadlines: DeadlineItem[];
  pomodoro: PomodoroConfig;
}

export interface HostMessage {
  type: string;
  payload: unknown;
}
