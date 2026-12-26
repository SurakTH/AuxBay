using System;
using System.Diagnostics;
using System.Globalization;
using System.Runtime.InteropServices;
using System.Text;
using AuxBay.App.Models;

namespace AuxBay.App.Services;

public sealed class NvmlGpuMonitor : IDisposable
{
    private const int NvmlSuccess = 0;
    private const uint NvmlTemperatureGpu = 0;
    private const uint NvmlClockGraphics = 0;
    private const uint NvmlClockMem = 2;

    private bool _nvmlInitialized;
    private IntPtr _deviceHandle;
    private string _cachedName = "NVIDIA GPU";
    private bool _nvmlFailed;
    private bool _smiFailed;
    private bool _disposed;

    [StructLayout(LayoutKind.Sequential)]
    private struct NvmlUtilization
    {
        public uint Gpu;
        public uint Memory;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct NvmlMemory
    {
        public ulong Total;
        public ulong Free;
        public ulong Used;
    }

    [DllImport("nvml.dll", CallingConvention = CallingConvention.Cdecl)]
    private static extern int nvmlInit_v2();

    [DllImport("nvml.dll", CallingConvention = CallingConvention.Cdecl)]
    private static extern int nvmlShutdown();

    [DllImport("nvml.dll", CallingConvention = CallingConvention.Cdecl)]
    private static extern int nvmlDeviceGetHandleByIndex_v2(uint index, out IntPtr device);

    [DllImport("nvml.dll", CallingConvention = CallingConvention.Cdecl)]
    private static extern int nvmlDeviceGetName(IntPtr device, StringBuilder name, uint length);

    [DllImport("nvml.dll", CallingConvention = CallingConvention.Cdecl)]
    private static extern int nvmlDeviceGetUtilizationRates(IntPtr device, out NvmlUtilization utilization);

    [DllImport("nvml.dll", CallingConvention = CallingConvention.Cdecl)]
    private static extern int nvmlDeviceGetMemoryInfo(IntPtr device, out NvmlMemory memory);

    [DllImport("nvml.dll", CallingConvention = CallingConvention.Cdecl)]
    private static extern int nvmlDeviceGetTemperature(IntPtr device, uint sensorType, out uint temp);

    [DllImport("nvml.dll", CallingConvention = CallingConvention.Cdecl)]
    private static extern int nvmlDeviceGetFanSpeed(IntPtr device, out uint speed);

    [DllImport("nvml.dll", CallingConvention = CallingConvention.Cdecl)]
    private static extern int nvmlDeviceGetPowerUsage(IntPtr device, out uint powerMw);

    [DllImport("nvml.dll", CallingConvention = CallingConvention.Cdecl)]
    private static extern int nvmlDeviceGetEnforcedPowerLimit(IntPtr device, out uint limitMw);

    [DllImport("nvml.dll", CallingConvention = CallingConvention.Cdecl)]
    private static extern int nvmlDeviceGetClockInfo(IntPtr device, uint type, out uint clockMhz);

    public GpuSnapshot Sample()
    {
        if (!_nvmlInitialized && !_nvmlFailed)
        {
            TryInitNvml();
        }

        if (_nvmlInitialized)
        {
            try
            {
                return ReadFromNvml();
            }
            catch
            {
                _nvmlInitialized = false;
                _nvmlFailed = true;
            }
        }

        if (_smiFailed)
        {
            return new GpuSnapshot { Available = false, Source = "none" };
        }

        var fallback = ReadFromNvidiaSmiFallback();
        if (!fallback.Available)
        {
            _smiFailed = true;
        }
        return fallback;
    }

    private void TryInitNvml()
    {
        try
        {
            if (nvmlInit_v2() == NvmlSuccess &&
                nvmlDeviceGetHandleByIndex_v2(0, out IntPtr handle) == NvmlSuccess &&
                handle != IntPtr.Zero)
            {
                _deviceHandle = handle;
                var sb = new StringBuilder(96);
                if (nvmlDeviceGetName(_deviceHandle, sb, (uint)sb.Capacity) == NvmlSuccess)
                {
                    _cachedName = sb.ToString().Trim();
                }
                _nvmlInitialized = true;
            }
            else
            {
                _nvmlFailed = true;
            }
        }
        catch
        {
            _nvmlFailed = true;
        }
    }

    private GpuSnapshot ReadFromNvml()
    {
        var snapshot = new GpuSnapshot
        {
            Available = true,
            Name = _cachedName,
            Source = "nvml"
        };

        if (nvmlDeviceGetUtilizationRates(_deviceHandle, out NvmlUtilization util) == NvmlSuccess)
        {
            snapshot.LoadPercent = Math.Clamp(util.Gpu, 0, 100);
            snapshot.MemoryLoadPercent = Math.Clamp(util.Memory, 0, 100);
        }

        if (nvmlDeviceGetMemoryInfo(_deviceHandle, out NvmlMemory mem) == NvmlSuccess && mem.Total > 0)
        {
            snapshot.VramUsedMb = Math.Round(mem.Used / (1024.0 * 1024.0), 0);
            snapshot.VramTotalMb = Math.Round(mem.Total / (1024.0 * 1024.0), 0);
            if (snapshot.MemoryLoadPercent == 0)
            {
                snapshot.MemoryLoadPercent = Math.Round(100.0 * mem.Used / mem.Total, 1);
            }
        }

        if (nvmlDeviceGetTemperature(_deviceHandle, NvmlTemperatureGpu, out uint temp) == NvmlSuccess)
        {
            snapshot.TemperatureC = (int)temp;
        }

        if (nvmlDeviceGetFanSpeed(_deviceHandle, out uint fan) == NvmlSuccess)
        {
            snapshot.FanSpeedPercent = (int)Math.Clamp(fan, 0, 100);
        }

        if (nvmlDeviceGetPowerUsage(_deviceHandle, out uint powerMw) == NvmlSuccess)
        {
            snapshot.PowerDrawWatts = Math.Round(powerMw / 1000.0, 1);
        }

        if (nvmlDeviceGetEnforcedPowerLimit(_deviceHandle, out uint limitMw) == NvmlSuccess)
        {
            snapshot.PowerLimitWatts = Math.Round(limitMw / 1000.0, 0);
        }

        if (nvmlDeviceGetClockInfo(_deviceHandle, NvmlClockGraphics, out uint coreMhz) == NvmlSuccess)
        {
            snapshot.CoreClockMhz = (int)coreMhz;
        }

        if (nvmlDeviceGetClockInfo(_deviceHandle, NvmlClockMem, out uint memMhz) == NvmlSuccess)
        {
            snapshot.MemoryClockMhz = (int)memMhz;
        }

        return snapshot;
    }

    private static GpuSnapshot ReadFromNvidiaSmiFallback()
    {
        try
        {
            var psi = new ProcessStartInfo
            {
                FileName = "nvidia-smi",
                Arguments = "--query-gpu=name,utilization.gpu,utilization.memory,memory.used,memory.total,temperature.gpu,fan.speed,power.draw,power.limit,clocks.gr,clocks.mem --format=csv,noheader,nounits",
                RedirectStandardOutput = true,
                RedirectStandardError = true,
                UseShellExecute = false,
                CreateNoWindow = true
            };

            using var proc = Process.Start(psi);
            if (proc is null)
            {
                return new GpuSnapshot { Available = false, Source = "none" };
            }

            string output = proc.StandardOutput.ReadToEnd().Trim();
            proc.WaitForExit(1500);

            if (string.IsNullOrWhiteSpace(output))
            {
                return new GpuSnapshot { Available = false, Source = "none" };
            }

            string firstLine = output.Split('\n')[0].Trim();
            string[] parts = firstLine.Split(',');
            if (parts.Length < 11)
            {
                return new GpuSnapshot { Available = false, Source = "none" };
            }

            static double ParseDouble(string s) =>
                double.TryParse(s.Trim(), NumberStyles.Float, CultureInfo.InvariantCulture, out double v) ? v : 0;

            return new GpuSnapshot
            {
                Available = true,
                Name = parts[0].Trim(),
                LoadPercent = Math.Clamp(ParseDouble(parts[1]), 0, 100),
                MemoryLoadPercent = Math.Clamp(ParseDouble(parts[2]), 0, 100),
                VramUsedMb = ParseDouble(parts[3]),
                VramTotalMb = ParseDouble(parts[4]),
                TemperatureC = (int)Math.Round(ParseDouble(parts[5])),
                FanSpeedPercent = (int)Math.Clamp(ParseDouble(parts[6]), 0, 100),
                PowerDrawWatts = Math.Round(ParseDouble(parts[7]), 1),
                PowerLimitWatts = Math.Round(ParseDouble(parts[8]), 0),
                CoreClockMhz = (int)Math.Round(ParseDouble(parts[9])),
                MemoryClockMhz = (int)Math.Round(ParseDouble(parts[10])),
                Source = "nvidia-smi"
            };
        }
        catch
        {
            return new GpuSnapshot { Available = false, Source = "none" };
        }
    }

    public void Dispose()
    {
        if (_disposed) return;
        _disposed = true;
        if (_nvmlInitialized)
        {
            try
            {
                nvmlShutdown();
            }
            catch
            {
                // Ignore shutdown errors on exit.
            }
            _nvmlInitialized = false;
        }
    }
}
