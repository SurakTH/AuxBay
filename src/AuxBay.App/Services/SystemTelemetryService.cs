using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Net.NetworkInformation;
using System.Runtime.InteropServices;
using AuxBay.App.Models;
using Microsoft.Win32;

namespace AuxBay.App.Services;

public sealed class SystemTelemetryService : IDisposable
{
    private const int SystemProcessorPerformanceInformation = 8;

    private readonly NvmlGpuMonitor _gpuMonitor = new();
    private readonly CpuTemperatureService _cpuTempService = new();
    private readonly string _cpuName;
    private readonly int _logicalCores;
    private readonly int _cpuBaseMhz;

    private PerformanceCounter? _cpuPerfCounter;
    private bool _cpuPerfCounterInitialized;

    private CpuPerfInfo[]? _prevCpuInfo;
    private Dictionary<string, (long Recv, long Sent)> _prevNicBytes = new();
    private long _prevNetTicks;

    private List<DriveInfoSnapshot> _cachedDrives = new();
    private long _lastDriveRefreshTicks;

    private PerformanceCounter? _diskReadCounter;
    private PerformanceCounter? _diskWriteCounter;
    private bool _diskCountersInitialized;

    private Dictionary<int, (TimeSpan Cpu, long Ticks)> _prevProcTimes = new();
    private List<ProcessEntry> _cachedProcesses = new();
    private long _lastProcSampleTicks;

    [StructLayout(LayoutKind.Sequential)]
    private struct CpuPerfInfo
    {
        public long IdleTime;
        public long KernelTime;
        public long UserTime;
        public long DpcTime;
        public long InterruptTime;
        public uint InterruptCount;
        public uint Reserved;
    }

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Auto)]
    private struct MemoryStatusEx
    {
        public uint Length;
        public uint MemoryLoad;
        public ulong TotalPhys;
        public ulong AvailPhys;
        public ulong TotalPageFile;
        public ulong AvailPageFile;
        public ulong TotalVirtual;
        public ulong AvailVirtual;
        public ulong AvailExtendedVirtual;
    }

    [DllImport("ntdll.dll")]
    private static extern int NtQuerySystemInformation(
        int infoClass,
        [Out] CpuPerfInfo[] buffer,
        int length,
        out int returnLength);

    [DllImport("kernel32.dll", CharSet = CharSet.Auto, SetLastError = true)]
    private static extern bool GlobalMemoryStatusEx(ref MemoryStatusEx lpBuffer);

    public SystemTelemetryService()
    {
        _logicalCores = Math.Max(1, Environment.ProcessorCount);
        _cpuName = ReadCpuName();
        _cpuBaseMhz = ReadCpuBaseMhz();

        // Prime initial deltas
        _prevCpuInfo = ReadRawCpuPerf();
        _ = SampleNetworkSnapshot(null);
        TryInitDiskCounters();
        TryInitCpuPerfCounter();
    }

    public TelemetrySnapshot Sample(bool ecoModeActive, bool autoEcoTriggered, int gpuTempAlertC, int ramUsageAlertPct, int cpuTempAlertC = 90, string? selectedNetworkAdapter = null)
    {
        var cpu = SampleCpu();
        var gpu = _gpuMonitor.Sample();
        var ram = SampleRam();
        var disk = SampleDisk();
        var net = SampleNetworkSnapshot(selectedNetworkAdapter);
        var procs = SampleProcessesIfDue(ecoModeActive);
        var alerts = EvaluateAlerts(gpu, cpu, ram, gpuTempAlertC, cpuTempAlertC, ramUsageAlertPct);

        return new TelemetrySnapshot
        {
            TimestampMs = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds(),
            Cpu = cpu,
            Gpu = gpu,
            Ram = ram,
            Disk = disk,
            Network = net,
            Processes = procs,
            UptimeSeconds = Environment.TickCount64 / 1000,
            EcoModeActive = ecoModeActive,
            AutoEcoTriggered = autoEcoTriggered,
            Alerts = alerts
        };
    }

    public static AlertSnapshot EvaluateAlerts(GpuSnapshot gpu, RamSnapshot ram, int gpuTempThresholdC, int ramThresholdPct)
        => EvaluateAlerts(gpu, new CpuSnapshot(), ram, gpuTempThresholdC, 0, ramThresholdPct);

    public static AlertSnapshot EvaluateAlerts(GpuSnapshot gpu, CpuSnapshot cpu, RamSnapshot ram, int gpuTempThresholdC, int cpuTempThresholdC, int ramThresholdPct)
    {
        var alerts = new AlertSnapshot();
        if (gpu.Available && gpuTempThresholdC > 0 && gpu.TemperatureC >= gpuTempThresholdC)
        {
            alerts.GpuThermalAlert = true;
            alerts.ActiveMessages.Add($"GPU temp {gpu.TemperatureC}°C (>= {gpuTempThresholdC}°C)");
        }

        if (cpu.TemperatureC.HasValue && cpuTempThresholdC > 0 && cpu.TemperatureC.Value >= cpuTempThresholdC)
        {
            alerts.CpuThermalAlert = true;
            alerts.ActiveMessages.Add($"CPU temp {cpu.TemperatureC.Value:F0}°C (>= {cpuTempThresholdC}°C)");
        }

        if (ramThresholdPct > 0 && ram.UsedPercent >= ramThresholdPct)
        {
            alerts.RamHighAlert = true;
            alerts.ActiveMessages.Add($"RAM usage {ram.UsedPercent:F0}% (>= {ramThresholdPct}%)");
        }

        return alerts;
    }

    private CpuSnapshot SampleCpu()
    {
        CpuPerfInfo[]? current = ReadRawCpuPerf();
        var perCore = new double[_logicalCores];
        double total = 0;

        if (current is not null && _prevCpuInfo is not null && current.Length == _prevCpuInfo.Length && current.Length > 0)
        {
            int count = Math.Min(current.Length, _logicalCores);
            double sum = 0;
            for (int i = 0; i < count; i++)
            {
                long idleDelta = current[i].IdleTime - _prevCpuInfo[i].IdleTime;
                long kernelDelta = current[i].KernelTime - _prevCpuInfo[i].KernelTime;
                long userDelta = current[i].UserTime - _prevCpuInfo[i].UserTime;

                long totalDelta = kernelDelta + userDelta;
                if (totalDelta > 0)
                {
                    long busyDelta = Math.Max(0, totalDelta - idleDelta);
                    double pct = Math.Clamp(100.0 * busyDelta / totalDelta, 0, 100);
                    perCore[i] = Math.Round(pct, 1);
                    sum += pct;
                }
            }
            total = Math.Round(sum / count, 1);
        }

        _prevCpuInfo = current;

        double baseGhz = _cpuBaseMhz > 0 ? Math.Round(_cpuBaseMhz / 1000.0, 2) : 0;
        double currentGhz = baseGhz;
        if (_cpuPerfCounterInitialized && _cpuBaseMhz > 0)
        {
            try
            {
                double perfPct = _cpuPerfCounter?.NextValue() ?? 0;
                if (perfPct > 1)
                {
                    currentGhz = Math.Round((_cpuBaseMhz * (perfPct / 100.0)) / 1000.0, 2);
                }
            }
            catch
            {
                _cpuPerfCounterInitialized = false;
            }
        }

        var (cpuTempC, cpuTempSource) = _cpuTempService.Sample();

        return new CpuSnapshot
        {
            Name = _cpuName,
            TotalPercent = total,
            PerCorePercent = perCore,
            LogicalCores = _logicalCores,
            BaseClockGhz = baseGhz,
            CurrentClockGhz = currentGhz,
            TemperatureC = cpuTempC,
            TemperatureSource = cpuTempSource,
            IsAdmin = _cpuTempService.IsAdministrator,
            HwinfoRunning = _cpuTempService.HwinfoRunning,
            PawnIoInstalled = _cpuTempService.PawnIoInstalled
        };
    }

    private CpuPerfInfo[]? ReadRawCpuPerf()
    {
        try
        {
            var buffer = new CpuPerfInfo[_logicalCores];
            int byteSize = Marshal.SizeOf<CpuPerfInfo>() * buffer.Length;
            int status = NtQuerySystemInformation(SystemProcessorPerformanceInformation, buffer, byteSize, out _);
            return status == 0 ? buffer : null;
        }
        catch
        {
            return null;
        }
    }

    private static RamSnapshot SampleRam()
    {
        var mem = new MemoryStatusEx { Length = (uint)Marshal.SizeOf<MemoryStatusEx>() };
        if (!GlobalMemoryStatusEx(ref mem) || mem.TotalPhys == 0)
        {
            return new RamSnapshot();
        }

        const double gbDiv = 1024.0 * 1024.0 * 1024.0;
        double totalGb = mem.TotalPhys / gbDiv;
        double availGb = mem.AvailPhys / gbDiv;
        double usedGb = Math.Max(0, totalGb - availGb);
        double pct = Math.Clamp(100.0 * usedGb / totalGb, 0, 100);

        return new RamSnapshot
        {
            UsedGb = Math.Round(usedGb, 1),
            TotalGb = Math.Round(totalGb, 1),
            AvailableGb = Math.Round(availGb, 1),
            UsedPercent = Math.Round(pct, 1)
        };
    }

    private DiskSnapshot SampleDisk()
    {
        long now = Stopwatch.GetTimestamp();
        if (_cachedDrives.Count == 0 || (now - _lastDriveRefreshTicks) / (double)Stopwatch.Frequency >= 10.0)
        {
            _lastDriveRefreshTicks = now;
            var list = new List<DriveInfoSnapshot>();
            try
            {
                foreach (var drive in DriveInfo.GetDrives())
                {
                    if (drive.DriveType != DriveType.Fixed || !drive.IsReady || drive.TotalSize <= 0)
                        continue;

                    const double gbDiv = 1024.0 * 1024.0 * 1024.0;
                    double totalGb = drive.TotalSize / gbDiv;
                    double freeGb = drive.AvailableFreeSpace / gbDiv;
                    double usedGb = Math.Max(0, totalGb - freeGb);

                    list.Add(new DriveInfoSnapshot
                    {
                        Name = drive.Name.TrimEnd('\\'),
                        Label = string.IsNullOrWhiteSpace(drive.VolumeLabel) ? "Local Disk" : drive.VolumeLabel,
                        TotalGb = Math.Round(totalGb, 0),
                        UsedGb = Math.Round(usedGb, 0),
                        UsedPercent = Math.Round(Math.Clamp(100.0 * usedGb / totalGb, 0, 100), 1)
                    });
                }
            }
            catch
            {
                // Keep previous cached list if drive enumeration fails.
            }
            if (list.Count > 0)
            {
                _cachedDrives = list;
            }
        }

        double readMb = 0;
        double writeMb = 0;
        if (_diskCountersInitialized)
        {
            try
            {
                readMb = Math.Round(Math.Max(0, _diskReadCounter?.NextValue() ?? 0) / (1024.0 * 1024.0), 2);
                writeMb = Math.Round(Math.Max(0, _diskWriteCounter?.NextValue() ?? 0) / (1024.0 * 1024.0), 2);
            }
            catch
            {
                _diskCountersInitialized = false;
            }
        }

        return new DiskSnapshot
        {
            Drives = _cachedDrives,
            ReadMbPerSec = readMb,
            WriteMbPerSec = writeMb
        };
    }

    private NetworkSnapshot SampleNetworkSnapshot(string? selectedAdapter)
    {
        long nowTicks = Stopwatch.GetTimestamp();
        double elapsedSec = _prevNetTicks > 0 ? (nowTicks - _prevNetTicks) / (double)Stopwatch.Frequency : 0;
        var nextBytes = new Dictionary<string, (long Recv, long Sent)>();
        var list = new List<(NetworkInterfaceSnapshot Snap, long Score)>();

        try
        {
            foreach (var nic in NetworkInterface.GetAllNetworkInterfaces())
            {
                if (nic.OperationalStatus != OperationalStatus.Up)
                    continue;
                if (nic.NetworkInterfaceType == NetworkInterfaceType.Loopback ||
                    nic.NetworkInterfaceType == NetworkInterfaceType.Tunnel)
                    continue;

                var stats = nic.GetIPStatistics();
                long recv = stats.BytesReceived;
                long sent = stats.BytesSent;
                long traffic = recv + sent;
                nextBytes[nic.Id] = (recv, sent);

                double dlPerSec = 0;
                double ulPerSec = 0;
                if (elapsedSec > 0.05 && _prevNicBytes.TryGetValue(nic.Id, out var prev))
                {
                    long recvDelta = recv - prev.Recv;
                    long sentDelta = sent - prev.Sent;
                    dlPerSec = recvDelta >= 0 ? Math.Round(recvDelta / elapsedSec, 0) : 0;
                    ulPerSec = sentDelta >= 0 ? Math.Round(sentDelta / elapsedSec, 0) : 0;
                }

                bool isVirtual = nic.Name.Contains("vEthernet", StringComparison.OrdinalIgnoreCase)
                    || nic.Description.Contains("Virtual", StringComparison.OrdinalIgnoreCase)
                    || nic.Description.Contains("Hyper-V", StringComparison.OrdinalIgnoreCase)
                    || nic.Description.Contains("WSL", StringComparison.OrdinalIgnoreCase);

                long score = traffic;
                if (!isVirtual && traffic > 0)
                {
                    score += 1_000_000_000_000L;
                }

                list.Add((new NetworkInterfaceSnapshot
                {
                    Id = nic.Id,
                    Name = nic.Name,
                    DownloadBytesPerSec = dlPerSec,
                    UploadBytesPerSec = ulPerSec,
                    LinkSpeedMbps = nic.Speed > 0 ? nic.Speed / 1_000_000 : 0,
                    IsVirtual = isVirtual
                }, score));
            }
        }
        catch
        {
            // Degrade cleanly if NIC enumeration fails transiently.
        }

        _prevNicBytes = nextBytes;
        _prevNetTicks = nowTicks;

        var ordered = list
            .OrderByDescending(x => x.Score)
            .ThenBy(x => x.Snap.Name, StringComparer.OrdinalIgnoreCase)
            .Select(x => x.Snap)
            .ToList();

        NetworkInterfaceSnapshot? active = null;
        if (!string.IsNullOrWhiteSpace(selectedAdapter) &&
            !selectedAdapter.Equals("auto", StringComparison.OrdinalIgnoreCase))
        {
            active = ordered.FirstOrDefault(n =>
                n.Id.Equals(selectedAdapter, StringComparison.OrdinalIgnoreCase) ||
                n.Name.Equals(selectedAdapter, StringComparison.OrdinalIgnoreCase));
        }

        active ??= ordered.FirstOrDefault();

        return new NetworkSnapshot
        {
            ActiveAdapterId = active?.Id ?? "",
            AdapterName = active?.Name ?? "Offline",
            DownloadBytesPerSec = active?.DownloadBytesPerSec ?? 0,
            UploadBytesPerSec = active?.UploadBytesPerSec ?? 0,
            LinkSpeedMbps = active?.LinkSpeedMbps ?? 0,
            Interfaces = ordered
        };
    }

    private List<ProcessEntry> SampleProcessesIfDue(bool ecoModeActive)
    {
        long nowTicks = Stopwatch.GetTimestamp();
        double minIntervalSec = ecoModeActive ? 6.0 : 2.0;
        if (_cachedProcesses.Count > 0 && (nowTicks - _lastProcSampleTicks) / (double)Stopwatch.Frequency < minIntervalSec)
        {
            return _cachedProcesses;
        }

        _lastProcSampleTicks = nowTicks;
        var nextPrev = new Dictionary<int, (TimeSpan Cpu, long Ticks)>();
        var list = new List<ProcessEntry>();

        try
        {
            foreach (var proc in Process.GetProcesses())
            {
                using (proc)
                {
                    try
                    {
                        if (proc.Id == 0) continue; // Idle process

                        TimeSpan cpuTime = proc.TotalProcessorTime;
                        double cpuPct = 0;

                        if (_prevProcTimes.TryGetValue(proc.Id, out var prev))
                        {
                            double elapsedMs = (nowTicks - prev.Ticks) * 1000.0 / Stopwatch.Frequency;
                            if (elapsedMs > 50)
                            {
                                double cpuMs = (cpuTime - prev.Cpu).TotalMilliseconds;
                                if (cpuMs >= 0)
                                {
                                    cpuPct = Math.Clamp(100.0 * cpuMs / (elapsedMs * _logicalCores), 0, 100);
                                }
                            }
                        }

                        nextPrev[proc.Id] = (cpuTime, nowTicks);

                        list.Add(new ProcessEntry
                        {
                            Pid = proc.Id,
                            Name = proc.ProcessName,
                            CpuPercent = Math.Round(cpuPct, 1),
                            MemoryMb = Math.Round(proc.WorkingSet64 / (1024.0 * 1024.0), 0)
                        });
                    }
                    catch
                    {
                        // Skip inaccessible/exited system processes.
                    }
                }
            }
        }
        catch
        {
            return _cachedProcesses;
        }

        _prevProcTimes = nextPrev;

        // Keep union of top 8 by CPU and top 8 by RAM so frontend can toggle sorting cleanly.
        var topCpu = list.OrderByDescending(p => p.CpuPercent).ThenByDescending(p => p.MemoryMb).Take(8);
        var topRam = list.OrderByDescending(p => p.MemoryMb).Take(8);
        _cachedProcesses = topCpu
            .Concat(topRam)
            .GroupBy(p => p.Pid)
            .Select(g => g.First())
            .ToList();

        return _cachedProcesses;
    }

    private void TryInitDiskCounters()
    {
        try
        {
            _diskReadCounter = new PerformanceCounter("PhysicalDisk", "Disk Read Bytes/sec", "_Total", true);
            _diskWriteCounter = new PerformanceCounter("PhysicalDisk", "Disk Write Bytes/sec", "_Total", true);
            _diskReadCounter.NextValue();
            _diskWriteCounter.NextValue();
            _diskCountersInitialized = true;
        }
        catch
        {
            _diskCountersInitialized = false;
        }
    }

    private void TryInitCpuPerfCounter()
    {
        try
        {
            _cpuPerfCounter = new PerformanceCounter("Processor Information", "% Processor Performance", "_Total", true);
            _cpuPerfCounter.NextValue();
            _cpuPerfCounterInitialized = true;
        }
        catch
        {
            _cpuPerfCounterInitialized = false;
        }
    }

    private static int ReadCpuBaseMhz()
    {
        try
        {
            using var key = Registry.LocalMachine.OpenSubKey(@"HARDWARE\DESCRIPTION\System\CentralProcessor\0");
            if (key?.GetValue("~MHz") is int mhz && mhz > 0)
            {
                return mhz;
            }
        }
        catch
        {
            // Ignore registry failure.
        }
        return 0;
    }

    private static string ReadCpuName()
    {
        try
        {
            using var key = Registry.LocalMachine.OpenSubKey(@"HARDWARE\DESCRIPTION\System\CentralProcessor\0");
            string? raw = key?.GetValue("ProcessorNameString")?.ToString();
            if (!string.IsNullOrWhiteSpace(raw))
            {
                return string.Join(' ', raw.Split(' ', StringSplitOptions.RemoveEmptyEntries));
            }
        }
        catch
        {
            // Ignore registry failure.
        }
        return "Processor";
    }

    public void Dispose()
    {
        _gpuMonitor.Dispose();
        _cpuTempService.Dispose();
        _diskReadCounter?.Dispose();
        _diskWriteCounter?.Dispose();
        _cpuPerfCounter?.Dispose();
    }
}
