using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text.Json;
using AuxBay.App.Models;

namespace AuxBay.App.Services;

public sealed class StateStore
{
    public static readonly string[] ValidAccents = { "orange", "red", "cyan", "amber" };
    public static readonly string[] ValidUtilityTabs =
    {
        "notes", "timer", "launcher", "processes", "netdisk",
        "mixer", "system", "ping", "clip", "calc", "cal", "qr"
    };

    public static readonly string[] AllWidgetIds =
    {
        "clock", "gpu", "cpu", "ram", "nowPlaying", "volume",
        "network", "disk", "weather", "pomodoro", "processes", "launcher", "notes"
    };

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        PropertyNameCaseInsensitive = true,
        WriteIndented = true
    };

    private readonly string _filePath;
    private readonly object _lock = new();

    public StateStore(string? customPath = null)
    {
        _filePath = customPath ?? Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "AuxBay",
            "state.json");
    }

    public string FilePath => _filePath;

    public AppState Load()
    {
        lock (_lock)
        {
            try
            {
                if (!File.Exists(_filePath))
                {
                    var defaults = CreateDefaultState();
                    SaveInternal(defaults);
                    return defaults;
                }

                string json = File.ReadAllText(_filePath);
                var state = JsonSerializer.Deserialize<AppState>(json, JsonOptions);
                if (state is null)
                {
                    return CreateDefaultState();
                }

                ReconcileWidgets(state);
                state.Pomodoro ??= new PomodoroConfig();
                state.Todos ??= new List<TodoItem>();
                state.LauncherItems ??= CreateDefaultLauncherItems();
                state.Snippets ??= CreateDefaultSnippets();
                state.Deadlines ??= new List<DeadlineItem>();
                if (state.GpuTempAlertC <= 0) state.GpuTempAlertC = 85;
                if (state.CpuTempAlertC <= 0) state.CpuTempAlertC = 90;
                if (state.RamUsageAlertPct <= 0) state.RamUsageAlertPct = 90;
                if (string.IsNullOrWhiteSpace(state.PingHost)) state.PingHost = "1.1.1.1";
                if (state.DimMode is not ("normal" or "dim" or "oled")) state.DimMode = "normal";
                if (state.GraphMode is not ("dual" or "gpu" or "cpuCores")) state.GraphMode = "dual";
                if (state.AlbumArtAspect is not ("auto" or "16:9" or "1:1")) state.AlbumArtAspect = "auto";
                if (string.IsNullOrWhiteSpace(state.SelectedNetworkAdapter)) state.SelectedNetworkAdapter = "auto";
                state.HiddenDockTabs = (state.HiddenDockTabs ?? new List<string>())
                    .Where(t => ValidUtilityTabs.Contains(t, StringComparer.OrdinalIgnoreCase))
                    .Distinct(StringComparer.OrdinalIgnoreCase)
                    .ToList();
                if (state.HiddenDockTabs.Count >= ValidUtilityTabs.Length)
                {
                    state.HiddenDockTabs.Clear();
                }
                if (string.IsNullOrWhiteSpace(state.AccentTheme) ||
                    state.AccentTheme.Equals("ice", StringComparison.OrdinalIgnoreCase) ||
                    !ValidAccents.Contains(state.AccentTheme, StringComparer.OrdinalIgnoreCase))
                {
                    state.AccentTheme = "orange";
                }
                if (string.IsNullOrWhiteSpace(state.ActiveUtilityTab) ||
                    !ValidUtilityTabs.Contains(state.ActiveUtilityTab, StringComparer.OrdinalIgnoreCase))
                {
                    state.ActiveUtilityTab = "notes";
                }
                if (state.WindowWidth < 460 || double.IsNaN(state.WindowWidth)) state.WindowWidth = 1200;
                if (state.WindowHeight < 520 || double.IsNaN(state.WindowHeight)) state.WindowHeight = 740;
                if (string.IsNullOrWhiteSpace(state.ActivePreset)) state.ActivePreset = "balanced";
                if (string.IsNullOrWhiteSpace(state.WeatherCity)) state.WeatherCity = "Bangkok";
                return state;
            }
            catch
            {
                return CreateDefaultState();
            }
        }
    }

    public void Save(AppState state)
    {
        lock (_lock)
        {
            ReconcileWidgets(state);
            SaveInternal(state);
        }
    }

    private void SaveInternal(AppState state)
    {
        string? dir = Path.GetDirectoryName(_filePath);
        if (!string.IsNullOrWhiteSpace(dir))
        {
            Directory.CreateDirectory(dir);
        }

        string tempPath = _filePath + ".tmp";
        string json = JsonSerializer.Serialize(state, JsonOptions);
        File.WriteAllText(tempPath, json);
        File.Move(tempPath, _filePath, overwrite: true);
    }

    public static void ReconcileWidgets(AppState state)
    {
        state.Widgets ??= new List<WidgetConfig>();
        var existing = new HashSet<string>(state.Widgets.Select(w => w.Id), StringComparer.OrdinalIgnoreCase);

        foreach (string id in AllWidgetIds)
        {
            if (!existing.Contains(id))
            {
                state.Widgets.Add(new WidgetConfig
                {
                    Id = id,
                    Visible = true,
                    Span = id is "gpu" or "cpu" or "notes" ? 2 : 1
                });
            }
        }

        state.Widgets = state.Widgets
            .Where(w => AllWidgetIds.Contains(w.Id))
            .GroupBy(w => w.Id)
            .Select(g => g.First())
            .ToList();
    }

    public static AppState CreateDefaultState() => new()
    {
        AccentTheme = "orange",
        ActivePreset = "balanced",
        ActiveUtilityTab = "notes",
        UtilityDrawerOpen = false,
        MonitorIndex = null,
        IsFullscreen = false,
        IsTopmost = false,
        WindowMaximized = true,
        WindowWidth = 1200,
        WindowHeight = 740,
        HideToTrayOnClose = true,
        AutoStart = false,
        AutoEcoMode = true,
        GpuTempAlertC = 85,
        CpuTempAlertC = 90,
        RamUsageAlertPct = 90,
        Use24HourClock = true,
        DimMode = "normal",
        GraphMode = "dual",
        AlbumArtAspect = "auto",
        SelectedNetworkAdapter = "auto",
        HiddenDockTabs = new List<string>(),
        WeatherCity = "Bangkok",
        WeatherLat = 13.7563,
        WeatherLon = 100.5018,
        PingHost = "1.1.1.1",
        NotesText = "AuxBay scratchpad.\nAuto-saved locally — press keys 1–5 to toggle Utility Dock modules.",
        Todos = new List<TodoItem>
        {
            new() { Id = "todo-1", Text = "Move AuxBay to secondary monitor", Done = false },
            new() { Id = "todo-2", Text = "Press F11 for borderless fullscreen", Done = false }
        },
        LauncherItems = CreateDefaultLauncherItems(),
        Snippets = CreateDefaultSnippets(),
        Deadlines = new List<DeadlineItem>(),
        Pomodoro = new PomodoroConfig(),
        Widgets = CreateDefaultWidgets()
    };

    public static List<WidgetConfig> CreateDefaultWidgets() => new()
    {
        new() { Id = "gpu", Visible = true, Span = 2 },
        new() { Id = "cpu", Visible = true, Span = 1 },
        new() { Id = "clock", Visible = true, Span = 1 },
        new() { Id = "ram", Visible = true, Span = 1 },
        new() { Id = "network", Visible = true, Span = 1 },
        new() { Id = "nowPlaying", Visible = true, Span = 1 },
        new() { Id = "volume", Visible = true, Span = 1 },
        new() { Id = "disk", Visible = true, Span = 1 },
        new() { Id = "weather", Visible = true, Span = 1 },
        new() { Id = "pomodoro", Visible = true, Span = 1 },
        new() { Id = "launcher", Visible = true, Span = 1 },
        new() { Id = "processes", Visible = true, Span = 2 },
        new() { Id = "notes", Visible = true, Span = 2 }
    };

    public static List<SnippetItem> CreateDefaultSnippets() => new()
    {
        new() { Id = "snp-1", Label = "Repo SSH", Text = "git@github.com:SurakTH/AuxBay.git" },
        new() { Id = "snp-2", Label = "DNS Check", Text = "ipconfig /flushdns" }
    };

    public static List<LauncherItem> CreateDefaultLauncherItems() => new()
    {
        new() { Id = "lnk-browser", Label = "Browser", Target = "https://google.com", Icon = "globe" },
        new() { Id = "lnk-explorer", Label = "Explorer", Target = "explorer.exe", Icon = "folder" },
        new() { Id = "lnk-taskmgr", Label = "Task Mgr", Target = "taskmgr.exe", Icon = "activity" },
        new() { Id = "lnk-notepad", Label = "Notepad", Target = "notepad.exe", Icon = "file" },
        new() { Id = "lnk-settings", Label = "Settings", Target = "ms-settings:", Icon = "settings" }
    };
}
