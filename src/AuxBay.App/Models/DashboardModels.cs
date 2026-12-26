using System;
using System.Collections.Generic;

namespace AuxBay.App.Models;

public sealed class TelemetrySnapshot
{
    public long TimestampMs { get; set; }
    public CpuSnapshot Cpu { get; set; } = new();
    public GpuSnapshot Gpu { get; set; } = new();
    public RamSnapshot Ram { get; set; } = new();
    public DiskSnapshot Disk { get; set; } = new();
    public NetworkSnapshot Network { get; set; } = new();
    public List<ProcessEntry> Processes { get; set; } = new();
    public long UptimeSeconds { get; set; }
    public bool EcoModeActive { get; set; }
    public bool AutoEcoTriggered { get; set; }
    public AlertSnapshot Alerts { get; set; } = new();
}

public sealed class CpuSnapshot
{
    public string Name { get; set; } = "CPU";
    public double TotalPercent { get; set; }
    public double[] PerCorePercent { get; set; } = Array.Empty<double>();
    public int LogicalCores { get; set; }
    public double BaseClockGhz { get; set; }
    public double CurrentClockGhz { get; set; }
    public double? TemperatureC { get; set; }
    public string TemperatureSource { get; set; } = "none";
    public bool IsAdmin { get; set; }
    public bool HwinfoRunning { get; set; }
    public bool PawnIoInstalled { get; set; }
}

public sealed class GpuSnapshot
{
    public bool Available { get; set; }
    public string Name { get; set; } = "No NVIDIA GPU detected";
    public double LoadPercent { get; set; }
    public double MemoryLoadPercent { get; set; }
    public double VramUsedMb { get; set; }
    public double VramTotalMb { get; set; }
    public int TemperatureC { get; set; }
    public int FanSpeedPercent { get; set; }
    public double PowerDrawWatts { get; set; }
    public double PowerLimitWatts { get; set; }
    public int CoreClockMhz { get; set; }
    public int MemoryClockMhz { get; set; }
    public string Source { get; set; } = "none";
}

public sealed class RamSnapshot
{
    public double UsedGb { get; set; }
    public double TotalGb { get; set; }
    public double AvailableGb { get; set; }
    public double UsedPercent { get; set; }
}

public sealed class DriveInfoSnapshot
{
    public string Name { get; set; } = "";
    public string Label { get; set; } = "";
    public double UsedGb { get; set; }
    public double TotalGb { get; set; }
    public double UsedPercent { get; set; }
}

public sealed class DiskSnapshot
{
    public List<DriveInfoSnapshot> Drives { get; set; } = new();
    public double ReadMbPerSec { get; set; }
    public double WriteMbPerSec { get; set; }
}

public sealed class NetworkInterfaceSnapshot
{
    public string Id { get; set; } = "";
    public string Name { get; set; } = "";
    public double DownloadBytesPerSec { get; set; }
    public double UploadBytesPerSec { get; set; }
    public long LinkSpeedMbps { get; set; }
    public bool IsVirtual { get; set; }
}

public sealed class NetworkSnapshot
{
    public string ActiveAdapterId { get; set; } = "";
    public string AdapterName { get; set; } = "Offline";
    public double DownloadBytesPerSec { get; set; }
    public double UploadBytesPerSec { get; set; }
    public long LinkSpeedMbps { get; set; }
    public List<NetworkInterfaceSnapshot> Interfaces { get; set; } = new();
}

public sealed class ProcessEntry
{
    public int Pid { get; set; }
    public string Name { get; set; } = "";
    public double CpuPercent { get; set; }
    public double MemoryMb { get; set; }
}

public sealed class AlertSnapshot
{
    public bool GpuThermalAlert { get; set; }
    public bool CpuThermalAlert { get; set; }
    public bool RamHighAlert { get; set; }
    public List<string> ActiveMessages { get; set; } = new();
}

public sealed class MediaSnapshot
{
    public bool HasSession { get; set; }
    public string Title { get; set; } = "";
    public string Artist { get; set; } = "";
    public string Album { get; set; } = "";
    public string AppName { get; set; } = "";
    public bool IsPlaying { get; set; }
    public string? ThumbnailDataUrl { get; set; }
    public double PositionSeconds { get; set; }
    public double DurationSeconds { get; set; }
    public long TimelineUpdatedAtMs { get; set; }
}

public sealed class AudioSnapshot
{
    public bool Available { get; set; }
    public int VolumePercent { get; set; }
    public bool IsMuted { get; set; }
    public string DeviceName { get; set; } = "Default Output";
}

public sealed class AudioDeviceInfo
{
    public string Id { get; set; } = "";
    public string Name { get; set; } = "";
    public bool IsDefault { get; set; }
}

public sealed class AudioAppSession
{
    public int Pid { get; set; }
    public string Name { get; set; } = "";
    public int VolumePercent { get; set; }
    public bool IsMuted { get; set; }
}

public sealed class AudioMixerSnapshot
{
    public List<AudioDeviceInfo> Devices { get; set; } = new();
    public List<AudioAppSession> Sessions { get; set; } = new();
}

public sealed class PowerPlanInfo
{
    public string Guid { get; set; } = "";
    public string Name { get; set; } = "";
    public bool IsActive { get; set; }
}

public sealed class PingSnapshot
{
    public string Host { get; set; } = "1.1.1.1";
    public double? CurrentMs { get; set; }
    public double AvgMs { get; set; }
    public double JitterMs { get; set; }
    public double LossPercent { get; set; }
    public string LocalIp { get; set; } = "0.0.0.0";
    public bool Online { get; set; }
    public List<double> HistoryMs { get; set; } = new();
}

public sealed class ClipboardEntry
{
    public string Id { get; set; } = "";
    public string Text { get; set; } = "";
    public string Timestamp { get; set; } = "";
}

public sealed class SnippetItem
{
    public string Id { get; set; } = "";
    public string Label { get; set; } = "";
    public string Text { get; set; } = "";
}

public sealed class DeadlineItem
{
    public string Id { get; set; } = "";
    public string Title { get; set; } = "";
    public string DateIso { get; set; } = "";
}

public sealed class WeatherHourlySlot
{
    public string TimeLabel { get; set; } = "";
    public double TemperatureC { get; set; }
    public int RainChancePercent { get; set; }
    public int WeatherCode { get; set; }
}

public sealed class WeatherSnapshot
{
    public bool Available { get; set; }
    public string LocationName { get; set; } = "Bangkok";
    public double Latitude { get; set; } = 13.7563;
    public double Longitude { get; set; } = 100.5018;
    public double TemperatureC { get; set; }
    public double FeelsLikeC { get; set; }
    public int HumidityPercent { get; set; }
    public double WindKph { get; set; }
    public int WeatherCode { get; set; }
    public string ConditionLabel { get; set; } = "Clear sky";
    public double? HighTempC { get; set; }
    public double? LowTempC { get; set; }
    public int? RainChancePercent { get; set; }
    public List<WeatherHourlySlot> Hourly { get; set; } = new();
    public string UpdatedAtIso { get; set; } = "";
    public string? Error { get; set; }
}

public sealed class CitySearchResult
{
    public string Name { get; set; } = "";
    public string Admin1 { get; set; } = "";
    public string Country { get; set; } = "";
    public double Latitude { get; set; }
    public double Longitude { get; set; }
}

public sealed class MonitorInfo
{
    public int Index { get; set; }
    public string DeviceName { get; set; } = "";
    public string Label { get; set; } = "";
    public int Width { get; set; }
    public int Height { get; set; }
    public bool IsPrimary { get; set; }
    public bool IsCurrent { get; set; }
    public bool IsPortrait { get; set; }
    public int DpiScalePercent { get; set; } = 100;
}

public sealed class WindowStateSnapshot
{
    public bool IsFullscreen { get; set; }
    public bool IsTopmost { get; set; }
    public int CurrentMonitorIndex { get; set; }
    public bool EcoManualOverride { get; set; }
    public bool AutoEcoTriggered { get; set; }
    public bool EcoModeActive { get; set; }
}

public sealed class WidgetConfig
{
    public string Id { get; set; } = "";
    public bool Visible { get; set; } = true;
    public int Span { get; set; } = 1;
}

public sealed class TodoItem
{
    public string Id { get; set; } = "";
    public string Text { get; set; } = "";
    public bool Done { get; set; }
}

public sealed class LauncherItem
{
    public string Id { get; set; } = "";
    public string Label { get; set; } = "";
    public string Target { get; set; } = "";
    public string Icon { get; set; } = "app";
}

public sealed class PomodoroConfig
{
    public int FocusMinutes { get; set; } = 25;
    public int ShortBreakMinutes { get; set; } = 5;
    public int LongBreakMinutes { get; set; } = 15;
    public bool SoundEnabled { get; set; } = true;
    public int CompletedSessions { get; set; }
}

public sealed class AppState
{
    public string AccentTheme { get; set; } = "orange";
    public string ActivePreset { get; set; } = "balanced";
    public string ActiveUtilityTab { get; set; } = "notes";
    public bool UtilityDrawerOpen { get; set; } = false;
    public List<WidgetConfig> Widgets { get; set; } = new();
    public int? MonitorIndex { get; set; }
    public bool IsFullscreen { get; set; }
    public bool IsTopmost { get; set; }
    public bool WindowMaximized { get; set; } = true;
    public double WindowWidth { get; set; } = 1200;
    public double WindowHeight { get; set; } = 740;
    public bool HideToTrayOnClose { get; set; } = true;
    public bool AutoStart { get; set; }
    public bool AutoEcoMode { get; set; } = true;
    public int GpuTempAlertC { get; set; } = 85;
    public int CpuTempAlertC { get; set; } = 90;
    public int RamUsageAlertPct { get; set; } = 90;
    public bool Use24HourClock { get; set; } = true;
    public string DimMode { get; set; } = "normal";
    public string GraphMode { get; set; } = "dual";
    public string AlbumArtAspect { get; set; } = "auto";
    public string SelectedNetworkAdapter { get; set; } = "auto";
    public List<string> HiddenDockTabs { get; set; } = new();
    public string WeatherCity { get; set; } = "Bangkok";
    public double WeatherLat { get; set; } = 13.7563;
    public double WeatherLon { get; set; } = 100.5018;
    public string PingHost { get; set; } = "1.1.1.1";
    public string NotesText { get; set; } = "";
    public List<TodoItem> Todos { get; set; } = new();
    public List<LauncherItem> LauncherItems { get; set; } = new();
    public List<SnippetItem> Snippets { get; set; } = new();
    public List<DeadlineItem> Deadlines { get; set; } = new();
    public PomodoroConfig Pomodoro { get; set; } = new();
}
