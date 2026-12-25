using System;
using System.IO.MemoryMappedFiles;
using System.Linq;
using System.Security.Principal;
using System.Text;
using LibreHardwareMonitor.Hardware;

namespace AuxBay.App.Services;

public sealed class CpuTemperatureService : IDisposable
{
    public bool IsAdministrator { get; }

    private Computer? _computer;
    private bool _lhmInitAttempted;
    private bool _disposed;

    public CpuTemperatureService()
    {
        IsAdministrator = CheckIsAdministrator();
    }

    public (double? TempC, string Source) Sample()
    {
        // 1. Try HWiNFO64 shared memory first (works without Admin if HWiNFO is running).
        double? hwinfoTemp = TryReadHwinfoSharedMemory();
        if (hwinfoTemp.HasValue)
        {
            return (Math.Round(hwinfoTemp.Value, 1), "hwinfo");
        }

        // 2. Built-in LibreHardwareMonitorLib (active when running elevated as Admin).
        if (IsAdministrator)
        {
            double? lhmTemp = TryReadLibreHardwareMonitor();
            if (lhmTemp.HasValue)
            {
                return (Math.Round(lhmTemp.Value, 1), "lhm");
            }
        }

        return (null, "none");
    }

    private double? TryReadLibreHardwareMonitor()
    {
        try
        {
            if (!_lhmInitAttempted)
            {
                _lhmInitAttempted = true;
                _computer = new Computer { IsCpuEnabled = true };
                _computer.Open();
            }

            if (_computer is null) return null;

            foreach (var hw in _computer.Hardware)
            {
                if (hw.HardwareType != HardwareType.Cpu) continue;
                hw.Update();

                var tempSensors = hw.Sensors
                    .Where(s => s.SensorType == SensorType.Temperature && s.Value.HasValue && s.Value.Value > 5 && s.Value.Value < 125)
                    .ToList();

                if (tempSensors.Count == 0) continue;

                string[] preferred = { "CPU Package", "Core (Tctl/Tdie)", "Core Average", "Core Max" };
                foreach (var name in preferred)
                {
                    var match = tempSensors.FirstOrDefault(s => s.Name.Contains(name, StringComparison.OrdinalIgnoreCase));
                    if (match?.Value is float v)
                    {
                        return v;
                    }
                }

                return tempSensors[0].Value;
            }
        }
        catch
        {
            // Swallow sensor read errors gracefully.
        }
        return null;
    }

    private static double? TryReadHwinfoSharedMemory()
    {
        try
        {
            using var mmf = MemoryMappedFile.OpenExisting("Global\\HWiNFO_SENS_SM2", MemoryMappedFileRights.Read);
            using var accessor = mmf.CreateViewAccessor(0, 0, MemoryMappedFileAccess.Read);

            uint signature = accessor.ReadUInt32(0);
            if (signature != 0x53695748 /* 'HWiS' */)
            {
                return null;
            }

            uint readingOffset = accessor.ReadUInt32(28);
            uint readingSize = accessor.ReadUInt32(32);
            uint readingCount = accessor.ReadUInt32(36);

            if (readingSize < 140 || readingCount == 0 || readingCount > 4096)
            {
                return null;
            }

            var labelBuf = new byte[128];
            double? fallback = null;

            for (uint i = 0; i < readingCount; i++)
            {
                long pos = readingOffset + (long)i * readingSize;
                uint type = accessor.ReadUInt32(pos);
                if (type != 1 /* SENSOR_TYPE_TEMP */) continue;

                accessor.ReadArray(pos + 136, labelBuf, 0, 128);
                int len = Array.IndexOf(labelBuf, (byte)0);
                string label = Encoding.UTF8.GetString(labelBuf, 0, len >= 0 ? len : 128);
                double val = accessor.ReadDouble(pos + 264);

                if (val <= 5 || val >= 125) continue;

                if (label.Contains("CPU Package", StringComparison.OrdinalIgnoreCase) ||
                    label.Contains("Tctl/Tdie", StringComparison.OrdinalIgnoreCase))
                {
                    return val;
                }
                if (fallback is null &&
                    (label.Contains("Core Max", StringComparison.OrdinalIgnoreCase) ||
                     label.Contains("Core Average", StringComparison.OrdinalIgnoreCase) ||
                     label.Contains("CPU", StringComparison.OrdinalIgnoreCase)))
                {
                    fallback = val;
                }
            }

            return fallback;
        }
        catch
        {
            return null;
        }
    }

    public static bool CheckIsAdministrator()
    {
        try
        {
            using var identity = WindowsIdentity.GetCurrent();
            var principal = new WindowsPrincipal(identity);
            return principal.IsInRole(WindowsBuiltInRole.Administrator);
        }
        catch
        {
            return false;
        }
    }

    public void Dispose()
    {
        if (_disposed) return;
        _disposed = true;
        try
        {
            _computer?.Close();
        }
        catch
        {
            // Ignore shutdown errors.
        }
        _computer = null;
    }
}
