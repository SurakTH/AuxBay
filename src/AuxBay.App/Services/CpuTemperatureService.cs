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

            long cap = accessor.Capacity;
            if (cap < 44) return null;

            uint signature = accessor.ReadUInt32(0);
            if (signature != 0x53695748 /* 'HWiS' */)
            {
                return null;
            }

            // HWiNFO_SENSORS_SHARED_MEM2 exact header offsets:
            // 0:dwSignature(4) 4:dwVersion(4) 8:dwRevision(4) 12:poll_time(8)
            // 20:dwOffsetOfSensorSection(4) 24:dwSizeOfSensorElement(4) 28:dwNumSensorElements(4)
            // 32:dwOffsetOfReadingSection(4) 36:dwSizeOfReadingElement(4) 40:dwNumReadingElements(4)
            uint readingOffset = accessor.ReadUInt32(32);
            uint readingSize = accessor.ReadUInt32(36);
            uint readingCount = accessor.ReadUInt32(40);

            if (readingSize < 292 || readingCount == 0 || readingCount > 4096)
            {
                return null;
            }

            long totalNeeded = readingOffset + (long)readingCount * readingSize;
            if (totalNeeded > cap || totalNeeded > 4 * 1024 * 1024)
            {
                return null;
            }

            var buf = new byte[totalNeeded];
            accessor.ReadArray(0, buf, 0, buf.Length);
            return ParseHwinfoSharedMemoryBuffer(buf);
        }
        catch
        {
            return null;
        }
    }

    public static double? ParseHwinfoSharedMemoryBuffer(ReadOnlySpan<byte> buf)
    {
        if (buf.Length < 44) return null;
        if (BitConverter.ToUInt32(buf[0..4]) != 0x53695748) return null;

        uint readingOffset = BitConverter.ToUInt32(buf[32..36]);
        uint readingSize = BitConverter.ToUInt32(buf[36..40]);
        uint readingCount = BitConverter.ToUInt32(buf[40..44]);

        if (readingSize < 292 || readingCount == 0 || readingCount > 4096) return null;
        if (readingOffset + (long)readingCount * readingSize > buf.Length) return null;

        double? fallback = null;
        for (uint i = 0; i < readingCount; i++)
        {
            int pos = (int)(readingOffset + i * readingSize);
            uint type = BitConverter.ToUInt32(buf.Slice(pos, 4));
            if (type != 1 /* SENSOR_TYPE_TEMP */) continue;

            // HWiNFO_SENSORS_READING_ELEMENT:
            // 0:tReading(4) 4:dwSensorIndex(4) 8:dwReadingID(4)
            // 12:szLabelOrig(128) 140:szLabelUser(128) 268:szUnit(16) 284:Value(8 double)
            string userLabel = ReadNullTerminatedString(buf.Slice(pos + 140, 128));
            string origLabel = ReadNullTerminatedString(buf.Slice(pos + 12, 128));
            string label = !string.IsNullOrWhiteSpace(userLabel) ? userLabel : origLabel;
            double val = BitConverter.ToDouble(buf.Slice(pos + 284, 8));

            if (double.IsNaN(val) || val <= 5 || val >= 125) continue;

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

    private static string ReadNullTerminatedString(ReadOnlySpan<byte> slice)
    {
        int len = slice.IndexOf((byte)0);
        return Encoding.UTF8.GetString(len >= 0 ? slice[..len] : slice).Trim();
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
