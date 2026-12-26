using AuxBay.App.Models;
using AuxBay.App.Services;
using Xunit;

namespace AuxBay.Tests;

public class TelemetryAndStateTests
{
    [Fact]
    public void NvmlGpuMonitor_ReadsLiveGpuMetrics()
    {
        using var monitor = new NvmlGpuMonitor();
        var snap = monitor.Sample();

        bool hasNvml = File.Exists(@"C:\Windows\System32\nvml.dll");
        bool isCi = string.Equals(Environment.GetEnvironmentVariable("CI"), "true", StringComparison.OrdinalIgnoreCase);

        if (hasNvml && !isCi)
        {
            Assert.True(snap.Available, "Expected NVIDIA GPU to be detected via NVML or nvidia-smi fallback.");
            Assert.False(string.IsNullOrWhiteSpace(snap.Name));
            Assert.True(snap.VramTotalMb > 0);
            Assert.InRange(snap.LoadPercent, 0, 100);
            Assert.InRange(snap.FanSpeedPercent, 0, 100);
            Assert.True(snap.TemperatureC > 0 && snap.TemperatureC < 120);
        }
        else
        {
            // Headless CI / non-NVIDIA machines must degrade cleanly without throwing.
            Assert.InRange(snap.LoadPercent, 0, 100);
            Assert.InRange(snap.FanSpeedPercent, 0, 100);
        }
    }

    [Fact]
    public void SystemTelemetryService_ProducesValidSnapshot()
    {
        using var svc = new SystemTelemetryService();
        _ = svc.Sample(ecoModeActive: false, autoEcoTriggered: false, gpuTempAlertC: 85, ramUsageAlertPct: 90);
        Thread.Sleep(250);
        var snap = svc.Sample(ecoModeActive: false, autoEcoTriggered: false, gpuTempAlertC: 85, ramUsageAlertPct: 90);

        Assert.True(snap.Cpu.LogicalCores > 0);
        Assert.InRange(snap.Cpu.TotalPercent, 0, 100);
        Assert.Equal(snap.Cpu.LogicalCores, snap.Cpu.PerCorePercent.Length);
        Assert.True(snap.Cpu.BaseClockGhz >= 0);
        Assert.True(snap.Cpu.CurrentClockGhz >= 0);
        Assert.True(snap.Ram.TotalGb > 0);
        Assert.InRange(snap.Ram.UsedPercent, 0, 100);
        Assert.True(snap.Network.DownloadBytesPerSec >= 0);
        Assert.True(snap.Network.UploadBytesPerSec >= 0);
        Assert.True(snap.Disk.ReadMbPerSec >= 0);
        Assert.True(snap.Disk.WriteMbPerSec >= 0);
        Assert.True(snap.UptimeSeconds > 0);
    }

    [Theory]
    [InlineData(84, 89, 85, 90, false, false)]
    [InlineData(85, 89, 85, 90, true, false)]
    [InlineData(80, 90, 85, 90, false, true)]
    [InlineData(92, 95, 85, 90, true, true)]
    public void EvaluateAlerts_RespectsThresholds(
        int gpuTemp, double ramPct, int gpuThreshold, int ramThreshold,
        bool expectGpuAlert, bool expectRamAlert)
    {
        var gpu = new GpuSnapshot { Available = true, TemperatureC = gpuTemp };
        var ram = new RamSnapshot { UsedPercent = ramPct };

        var alerts = SystemTelemetryService.EvaluateAlerts(gpu, ram, gpuThreshold, ramThreshold);

        Assert.Equal(expectGpuAlert, alerts.GpuThermalAlert);
        Assert.Equal(expectRamAlert, alerts.RamHighAlert);
        int expectedCount = (expectGpuAlert ? 1 : 0) + (expectRamAlert ? 1 : 0);
        Assert.Equal(expectedCount, alerts.ActiveMessages.Count);
    }

    [Fact]
    public void StateStore_RoundTripsAndReconcilesWidgets()
    {
        string tempDir = Path.Combine(Path.GetTempPath(), $"auxbay-test-{Guid.NewGuid():N}");
        Directory.CreateDirectory(tempDir);
        string path = Path.Combine(tempDir, "state.json");

        try
        {
            var store = new StateStore(path);
            var initial = store.Load();
            Assert.Equal(StateStore.AllWidgetIds.Length, initial.Widgets.Count);

            initial.AccentTheme = "ice";
            initial.ActiveUtilityTab = "netdisk";
            initial.UtilityDrawerOpen = true;
            initial.DimMode = "oled";
            initial.HiddenDockTabs = new List<string> { "calc", "cal" };
            initial.NotesText = "สวัสดี AuxBay";
            initial.GpuTempAlertC = 82;
            initial.Widgets = new List<WidgetConfig> { new() { Id = "gpu", Visible = false, Span = 2 } };
            store.Save(initial);

            var reloaded = store.Load();
            Assert.Equal("orange", reloaded.AccentTheme); // legacy "ice" migrates to MK-II "orange"
            Assert.Equal("netdisk", reloaded.ActiveUtilityTab);
            Assert.True(reloaded.UtilityDrawerOpen);
            Assert.Equal("oled", reloaded.DimMode);
            Assert.Equal(2, reloaded.HiddenDockTabs.Count);
            Assert.Contains("calc", reloaded.HiddenDockTabs);
            Assert.Equal("สวัสดี AuxBay", reloaded.NotesText);
            Assert.Equal(82, reloaded.GpuTempAlertC);
            Assert.Equal(StateStore.AllWidgetIds.Length, reloaded.Widgets.Count);
            Assert.False(reloaded.Widgets.First(w => w.Id == "gpu").Visible);
        }
        finally
        {
            if (Directory.Exists(tempDir))
            {
                Directory.Delete(tempDir, recursive: true);
            }
        }
    }

    [Fact]
    public void AudioVolumeService_ReturnsBoundedSnapshot()
    {
        var svc = new AudioVolumeService();
        var snap = svc.GetSnapshot();
        Assert.InRange(snap.VolumePercent, 0, 100);
        Assert.False(string.IsNullOrWhiteSpace(snap.DeviceName));
    }

    [Fact]
    public void WeatherService_MapsCommonWmoCodes()
    {
        Assert.Equal("Clear sky", WeatherService.MapWeatherCode(0));
        Assert.Equal("Partly cloudy", WeatherService.MapWeatherCode(2));
        Assert.Equal("Rain", WeatherService.MapWeatherCode(61));
        Assert.Equal("Thunderstorm", WeatherService.MapWeatherCode(95));
    }

    [Fact]
    public void SystemControlService_ReturnsPowerPlans()
    {
        var svc = new SystemControlService();
        var plans = svc.GetPowerPlans();
        Assert.NotNull(plans);
        bool isCi = string.Equals(Environment.GetEnvironmentVariable("CI"), "true", StringComparison.OrdinalIgnoreCase);
        if (!isCi)
        {
            Assert.NotEmpty(plans);
            Assert.Contains(plans, p => p.IsActive);
        }
    }

    [Fact]
    public void ClipboardHistoryService_DedupesAndClears()
    {
        var svc = new ClipboardHistoryService();
        svc.Add("alpha");
        svc.Add("beta");
        svc.Add("alpha");
        var list = svc.GetEntries();
        Assert.Equal(2, list.Count);
        Assert.Equal("alpha", list[0].Text);
        svc.Clear();
        Assert.Empty(svc.GetEntries());
    }

    [Fact]
    public void AudioVolumeService_GetMixerSnapshotSucceeds()
    {
        var svc = new AudioVolumeService();
        var mixer = svc.GetMixerSnapshot();
        Assert.NotNull(mixer.Devices);
        Assert.NotNull(mixer.Sessions);
    }

    [Fact]
    public void EvaluateAlerts_TriggersCpuThermalAlert()
    {
        var gpu = new GpuSnapshot { Available = true, TemperatureC = 55 };
        var cpu = new CpuSnapshot { TemperatureC = 92.4 };
        var ram = new RamSnapshot { UsedPercent = 40 };

        var alerts = SystemTelemetryService.EvaluateAlerts(gpu, cpu, ram, gpuTempThresholdC: 85, cpuTempThresholdC: 90, ramThresholdPct: 90);

        Assert.False(alerts.GpuThermalAlert);
        Assert.True(alerts.CpuThermalAlert);
        Assert.False(alerts.RamHighAlert);
        Assert.Single(alerts.ActiveMessages);
        Assert.Contains("CPU temp", alerts.ActiveMessages[0]);
    }

    [Fact]
    public void CpuTemperatureService_ParsesExactHwinfoSharedMemoryLayout()
    {
        // Build minimal synthetic HWiNFO_SENSORS_SHARED_MEM2 buffer with exact offsets (32/36/40 + 140/284).
        const int headerSize = 44;
        const int readingSize = 316;
        var buf = new byte[headerSize + readingSize];

        BitConverter.GetBytes(0x53695748u).CopyTo(buf, 0);          // 'HWiS'
        BitConverter.GetBytes((uint)headerSize).CopyTo(buf, 32);    // dwOffsetOfReadingSection
        BitConverter.GetBytes((uint)readingSize).CopyTo(buf, 36);   // dwSizeOfReadingElement
        BitConverter.GetBytes(1u).CopyTo(buf, 40);                  // dwNumReadingElements

        int pos = headerSize;
        BitConverter.GetBytes(1u).CopyTo(buf, pos);                 // SENSOR_TYPE_TEMP
        System.Text.Encoding.UTF8.GetBytes("CPU Package").CopyTo(buf, pos + 140); // szLabelUser
        BitConverter.GetBytes(64.5).CopyTo(buf, pos + 284);         // Value double

        double? parsed = CpuTemperatureService.ParseHwinfoSharedMemoryBuffer(buf);
        Assert.NotNull(parsed);
        Assert.Equal(64.5, parsed!.Value, precision: 2);
    }

    [Fact]
    public async Task PingMonitorService_HandlesConcurrentHostSwitchSafely()
    {
        var svc = new PingMonitorService();
        svc.SetHost("127.0.0.1");

        var t1 = svc.SampleAsync();
        svc.SetHost("localhost");
        var t2 = svc.SampleAsync();

        var snaps = await Task.WhenAll(t1, t2);
        Assert.All(snaps, s =>
        {
            Assert.NotNull(s);
            Assert.InRange(s.LossPercent, 0, 100);
        });
    }
}
