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

    [Fact]
    public void WeatherService_ParsesDailyHiLoAndHourlyForecast()
    {
        const string sampleJson = """
        {
          "current": {
            "temperature_2m": 27.4,
            "relative_humidity_2m": 48,
            "apparent_temperature": 28.1,
            "weather_code": 2,
            "wind_speed_10m": 12.3
          },
          "daily": {
            "temperature_2m_max": [33.6],
            "temperature_2m_min": [24.2],
            "precipitation_probability_max": [35]
          },
          "hourly": {
            "time": [
              "2026-12-26T00:00","2026-12-26T01:00","2026-12-26T02:00","2026-12-26T03:00",
              "2026-12-26T04:00","2026-12-26T05:00","2026-12-26T06:00","2026-12-26T07:00",
              "2026-12-26T08:00","2026-12-26T09:00","2026-12-26T10:00","2026-12-26T11:00",
              "2026-12-26T12:00"
            ],
            "temperature_2m": [27.0,26.5,26.0,25.4,25.0,24.8,25.2,26.1,27.5,29.3,30.8,32.0,33.1],
            "precipitation_probability": [0,5,10,15,10,5,0,0,10,20,25,30,35],
            "weather_code": [2,2,2,1,1,1,0,0,1,2,2,3,2]
          }
        }
        """;

        var snap = WeatherService.ParseForecastJson(sampleJson, "Tokyo", 35.6762, 139.6503);

        Assert.True(snap.Available);
        Assert.Equal(27.4, snap.TemperatureC);
        Assert.Equal(33.6, snap.HighTempC);
        Assert.Equal(24.2, snap.LowTempC);
        Assert.Equal(35, snap.RainChancePercent);
        Assert.Equal(4, snap.Hourly.Count);
        Assert.Equal("03H", snap.Hourly[0].TimeLabel);
        Assert.Equal(25.4, snap.Hourly[0].TemperatureC);
        Assert.Equal(15, snap.Hourly[0].RainChancePercent);
        Assert.Equal("12H", snap.Hourly[3].TimeLabel);
        Assert.Equal(33.1, snap.Hourly[3].TemperatureC);
    }

    [Fact]
    public void StateStore_PersistsGraphModeAlbumAspectNetworkAndQrTab()
    {
        string tempDir = Path.Combine(Path.GetTempPath(), $"auxbay-test-prefs-{Guid.NewGuid():N}");
        Directory.CreateDirectory(tempDir);
        string path = Path.Combine(tempDir, "state.json");

        try
        {
            var store = new StateStore(path);
            var s = store.Load();
            s.GraphMode = "cpuCores";
            s.AlbumArtAspect = "16:9";
            s.SelectedNetworkAdapter = "nic-eth-1";
            s.ActiveUtilityTab = "qr";
            store.Save(s);

            var reloaded = store.Load();
            Assert.Equal("cpuCores", reloaded.GraphMode);
            Assert.Equal("16:9", reloaded.AlbumArtAspect);
            Assert.Equal("nic-eth-1", reloaded.SelectedNetworkAdapter);
            Assert.Equal("qr", reloaded.ActiveUtilityTab);

            // Invalid values sanitize cleanly back to safe defaults.
            reloaded.GraphMode = "invalid";
            reloaded.AlbumArtAspect = "4:3";
            reloaded.SelectedNetworkAdapter = "";
            store.Save(reloaded);

            var sanitized = store.Load();
            Assert.Equal("dual", sanitized.GraphMode);
            Assert.Equal("auto", sanitized.AlbumArtAspect);
            Assert.Equal("auto", sanitized.SelectedNetworkAdapter);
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
    public void CpuTemperatureService_ParsesHwinfoGadgetRegistryValues()
    {
        var values = new Dictionary<string, string>
        {
            ["Label0"] = "Total CPU Usage",
            ["Value0"] = "18.5 %",
            ["ValueRaw0"] = "18.5",
            ["Label1"] = "Core Max",
            ["Value1"] = "43.0 °C",
            ["ValueRaw1"] = "43.0",
            ["Label2"] = "CPU Package",
            ["Value2"] = "41.5 °C",
            ["ValueRaw2"] = "41.5",
        };

        double? parsed = CpuTemperatureService.ParseHwinfoGadgetValues(values);
        Assert.NotNull(parsed);
        Assert.Equal(41.5, parsed!.Value, precision: 1);
    }
}
