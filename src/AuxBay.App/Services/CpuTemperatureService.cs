using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.IO.MemoryMappedFiles;
using System.Linq;
using System.Security.Principal;
using System.Text;
using LibreHardwareMonitor.Hardware;
using Microsoft.Win32;

namespace AuxBay.App.Services;

public sealed class CpuTemperatureService : IDisposable
{
    public bool IsAdministrator { get; }
    public bool PawnIoInstalled { get; private set; }
    public bool HwinfoRunning { get; private set; }

    private Computer? _computer;
    private bool _lhmInitAttempted;
    private bool _disposed;
    private long _lastDiagCheckTicks;

    public CpuTemperatureService()
    {
        IsAdministrator = CheckIsAdministrator();
        RefreshDiagnostics(force: true);
    }

    public (double? TempC, string Source) Sample()
    {
        RefreshDiagnostics(force: false);

        // 1. Try HWiNFO64 shared memory first (works without Admin when HWiNFO Sensors + Shared Memory is enabled).
        double? hwinfoTemp = TryReadHwinfoSharedMemory();
        if (hwinfoTemp.HasValue)
        {
            HwinfoRunning = true;
            return (Math.Round(hwinfoTemp.Value, 1), "hwinfo");
        }

        // 2. Try HWiNFO64 Gadget Registry (works without Admin and never hits the 12-hour Free SM2 timeout).
        double? gadgetTemp = TryReadHwinfoGadgetRegistry();
        if (gadgetTemp.HasValue)
        {
            HwinfoRunning = true;
            return (Math.Round(gadgetTemp.Value, 1), "hwinfo-gadget");
        }

        // 3. Built-in LibreHardwareMonitorLib 0.9.6 (PawnIO — Defender-safe, active when running as Admin).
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

    private void RefreshDiagnostics(bool force)
    {
        long now = Stopwatch.GetTimestamp();
        if (!force && (now - _lastDiagCheckTicks) / (double)Stopwatch.Frequency < 10.0)
            return;

        _lastDiagCheckTicks = now;
        PawnIoInstalled = CheckPawnIoInstalled();
        HwinfoRunning = CheckHwinfoRunning();
    }

    private static bool CheckPawnIoInstalled()
    {
        try
        {
            using var key = Registry.LocalMachine.OpenSubKey(@"SYSTEM\CurrentControlSet\Services\PawnIO");
            return key is not null;
        }
        catch
        {
            return false;
        }
    }

    private static bool CheckHwinfoRunning()
    {
        try
        {
            var p64 = Process.GetProcessesByName("HWiNFO64");
            bool found = p64.Length > 0;
            foreach (var p in p64) p.Dispose();
            if (found) return true;

            var p32 = Process.GetProcessesByName("HWiNFO32");
            found = p32.Length > 0;
            foreach (var p in p32) p.Dispose();
            return found;
        }
        catch
        {
            return false;
        }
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
        foreach (string mapName in new[] { "Global\\HWiNFO_SENS_SM2", "HWiNFO_SENS_SM2" })
        {
            try
            {
                using var mmf = MemoryMappedFile.OpenExisting(mapName, MemoryMappedFileRights.Read);
                using var accessor = mmf.CreateViewAccessor(0, 0, MemoryMappedFileAccess.Read);

                long cap = accessor.Capacity;
                if (cap < 44) continue;

                uint signature = accessor.ReadUInt32(0);
                if (signature != 0x53695748 /* 'HWiS' */)
                {
                    continue;
                }

                uint readingOffset = accessor.ReadUInt32(32);
                uint readingSize = accessor.ReadUInt32(36);
                uint readingCount = accessor.ReadUInt32(40);

                if (readingSize < 292 || readingCount == 0 || readingCount > 4096)
                {
                    continue;
                }

                long totalNeeded = readingOffset + (long)readingCount * readingSize;
                if (totalNeeded > cap || totalNeeded > 4 * 1024 * 1024)
                {
                    continue;
                }

                var buf = new byte[totalNeeded];
                accessor.ReadArray(0, buf, 0, buf.Length);
                double? parsed = ParseHwinfoSharedMemoryBuffer(buf);
                if (parsed.HasValue) return parsed;
            }
            catch
            {
                // Try next mapping name.
            }
        }

        return null;
    }

    private static double? TryReadHwinfoGadgetRegistry()
    {
        try
        {
            using var key = Registry.CurrentUser.OpenSubKey(@"SOFTWARE\HWiNFO64\VSB");
            if (key is null) return null;

            var dict = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
            foreach (string name in key.GetValueNames())
            {
                object? val = key.GetValue(name);
                if (val is not null)
                {
                    dict[name] = val.ToString() ?? "";
                }
            }

            return ParseHwinfoGadgetValues(dict);
        }
        catch
        {
            return null;
        }
    }

    public static double? ParseHwinfoGadgetValues(IReadOnlyDictionary<string, string> values)
    {
        double? fallback = null;
        for (int i = 0; i < 256; i++)
        {
            if (!values.TryGetValue($"Label{i}", out string? label) || string.IsNullOrWhiteSpace(label))
                continue;

            values.TryGetValue($"Value{i}", out string? formattedVal);
            values.TryGetValue($"ValueRaw{i}", out string? rawVal);

            // Ensure unit looks like temperature (or ValueRaw is present alongside a CPU temp label)
            bool hasTempUnit = !string.IsNullOrWhiteSpace(formattedVal) &&
                               (formattedVal.Contains("°C", StringComparison.OrdinalIgnoreCase) ||
                                formattedVal.TrimEnd().EndsWith("C", StringComparison.OrdinalIgnoreCase));
            bool isCpuTempLabel =
                label.Contains("CPU Package", StringComparison.OrdinalIgnoreCase) ||
                label.Contains("Tctl/Tdie", StringComparison.OrdinalIgnoreCase) ||
                label.Contains("Core Max", StringComparison.OrdinalIgnoreCase) ||
                label.Contains("Core Average", StringComparison.OrdinalIgnoreCase) ||
                (label.Contains("CPU", StringComparison.OrdinalIgnoreCase) && hasTempUnit);

            if (!isCpuTempLabel) continue;

            string candidate = !string.IsNullOrWhiteSpace(rawVal) ? rawVal.Trim() : (formattedVal ?? "").Trim();
            int spaceIdx = candidate.IndexOf(' ');
            if (spaceIdx > 0) candidate = candidate[..spaceIdx];
            candidate = candidate.Replace("°C", "", StringComparison.OrdinalIgnoreCase).Trim();

            if (!double.TryParse(candidate, NumberStyles.Float, CultureInfo.InvariantCulture, out double temp))
                continue;
            if (double.IsNaN(temp) || temp <= 5 || temp >= 125)
                continue;

            if (label.Contains("CPU Package", StringComparison.OrdinalIgnoreCase) ||
                label.Contains("Tctl/Tdie", StringComparison.OrdinalIgnoreCase))
            {
                return temp;
            }

            fallback ??= temp;
        }

        return fallback;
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
