using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Forms;
using System.Windows.Input;
using System.Windows.Interop;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using AuxBay.App.Models;
using AuxBay.App.Services;
using Microsoft.Web.WebView2.Core;
using Brush = System.Windows.Media.Brush;
using Brushes = System.Windows.Media.Brushes;
using Color = System.Drawing.Color;
using MediaColor = System.Windows.Media.Color;
using Point = System.Windows.Point;

namespace AuxBay.App;

public partial class MainWindow : Window
{
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        PropertyNameCaseInsensitive = true
    };

    private const uint SwpNoZOrder = 0x0004;
    private const uint SwpShowWindow = 0x0040;
    private const int WmNcHitTest = 0x0084;
    private const int WmNcLButtonDown = 0x00A1;
    private const int WmNcLButtonUp = 0x00A2;
    private const int WmNcMouseLeave = 0x02A2;
    private const int WmClipboardUpdate = 0x031D;
    private const int HtMaxButton = 9;
    private const int MonitorDefaultToNearest = 2;

    private static readonly Geometry MaximizeGeo = Geometry.Parse("M 0.5,0.5 H 9.5 V 9.5 H 0.5 Z");
    private static readonly Geometry RestoreGeo = Geometry.Parse("M 0.5,2.5 H 7.5 V 9.5 H 0.5 Z M 2.5,2.5 V 0.5 H 9.5 V 7.5 H 7.5");
    private static readonly Geometry FullscreenEnterGeo = Geometry.Parse("M 2.5,6 V 2.5 H 6 M 10,2.5 H 13.5 V 6 M 13.5,10 V 13.5 H 10 M 6,13.5 H 2.5 V 10");
    private static readonly Geometry FullscreenExitGeo = Geometry.Parse("M 6,2.5 V 6 H 2.5 M 13.5,6 H 10 V 2.5 M 10,13.5 V 10 H 13.5 M 2.5,10 H 6 V 13.5");

    [StructLayout(LayoutKind.Sequential)]
    private struct POINT { public int X; public int Y; }

    [DllImport("user32.dll", SetLastError = true)]
    private static extern bool SetWindowPos(
        IntPtr hWnd, IntPtr hWndInsertAfter, int x, int y, int cx, int cy, uint uFlags);

    [DllImport("user32.dll")]
    private static extern IntPtr MonitorFromPoint(POINT pt, int dwFlags);

    [DllImport("shcore.dll")]
    private static extern int GetDpiForMonitor(IntPtr hmonitor, int dpiType, out uint dpiX, out uint dpiY);

    [DllImport("user32.dll")]
    private static extern bool DestroyIcon(IntPtr handle);

    [DllImport("user32.dll", SetLastError = true)]
    private static extern bool AddClipboardFormatListener(IntPtr hwnd);

    [DllImport("user32.dll", SetLastError = true)]
    private static extern bool RemoveClipboardFormatListener(IntPtr hwnd);

    private readonly StateStore _stateStore = new();
    private readonly SystemTelemetryService _telemetry = new();
    private readonly MediaSessionService _mediaService = new();
    private readonly AudioVolumeService _audioService = new();
    private readonly WeatherService _weatherService = new();
    private readonly SystemControlService _systemControl = new();
    private readonly PingMonitorService _pingService = new();
    private readonly ClipboardHistoryService _clipboardHistory = new();
    private readonly CancellationTokenSource _cts = new();
    private bool _pingActive;

    private AppState _state;
    private NotifyIcon? _trayIcon;
    private Icon? _trayIconObj;
    private IntPtr _trayIconHandle;
    private HwndSource? _hwndSource;
    private bool _exiting;
    private bool _webViewReady;
    private bool _maxButtonHovered;
    private bool _suppressPlacementSave;

    private int _currentMonitorIndex;
    private bool _isFullscreen;
    private bool _ecoManualOverride;
    private bool _autoEcoTriggered;

    private string _lastMediaKey = "";
    private string _lastAudioJson = "";
    private string _lastMixerJson = "";
    private DateTimeOffset _lastWeatherFetch = DateTimeOffset.MinValue;

    public MainWindow()
    {
        InitializeComponent();

        _state = _stateStore.Load();
        _state.AutoStart = AutoStartService.IsEnabled();
        _state.DimMode = "normal"; // Always start visible; never trap launch in OLED blackout mode.
        _isFullscreen = _state.IsFullscreen;
        Topmost = _state.IsTopmost;

        TryApplyWindowIcon();
        SetupTrayIcon();

        SourceInitialized += OnSourceInitialized;
        Loaded += OnLoaded;
        StateChanged += OnWindowStateChanged;
        SizeChanged += OnWindowSizeChanged;
        LocationChanged += OnWindowLocationChanged;
        PreviewKeyDown += OnPreviewKeyDown;
        Closing += OnClosing;
        Closed += OnClosed;
    }

    private void OnSourceInitialized(object? sender, EventArgs e)
    {
        var hwnd = new WindowInteropHelper(this).Handle;
        _hwndSource = HwndSource.FromHwnd(hwnd);
        _hwndSource?.AddHook(WndProc);
        if (hwnd != IntPtr.Zero)
        {
            AddClipboardFormatListener(hwnd);
        }
    }

    private IntPtr WndProc(IntPtr hwnd, int msg, IntPtr wParam, IntPtr lParam, ref bool handled)
    {
        switch (msg)
        {
            case WmClipboardUpdate:
                try
                {
                    if (System.Windows.Clipboard.ContainsText())
                    {
                        string text = System.Windows.Clipboard.GetText();
                        _clipboardHistory.Add(text);
                        PostMessage("clipboard:history", _clipboardHistory.GetEntries());
                    }
                }
                catch
                {
                    // Ignore transient clipboard lock by another app.
                }
                break;

            case WmNcHitTest:
            {
                if (!_isFullscreen && MaxRestoreButton.IsVisible)
                {
                    int x = (short)(lParam.ToInt64() & 0xFFFF);
                    int y = (short)((lParam.ToInt64() >> 16) & 0xFFFF);
                    try
                    {
                        Point tl = MaxRestoreButton.PointToScreen(new Point(0, 0));
                        Point br = MaxRestoreButton.PointToScreen(new Point(MaxRestoreButton.ActualWidth, MaxRestoreButton.ActualHeight));
                        bool inside = x >= tl.X && x <= br.X && y >= tl.Y && y <= br.Y;
                        if (inside)
                        {
                            SetMaxButtonHover(true);
                            handled = true;
                            return new IntPtr(HtMaxButton);
                        }
                        SetMaxButtonHover(false);
                    }
                    catch
                    {
                        // Ignore during layout transitions.
                    }
                }
                break;
            }

            case WmNcMouseLeave:
                SetMaxButtonHover(false);
                break;

            case WmNcLButtonDown:
                if (wParam.ToInt32() == HtMaxButton)
                {
                    handled = true;
                }
                break;

            case WmNcLButtonUp:
                if (wParam.ToInt32() == HtMaxButton)
                {
                    handled = true;
                    SetMaxButtonHover(false);
                    ToggleMaximizeRestore();
                }
                break;
        }

        return IntPtr.Zero;
    }

    private void SetMaxButtonHover(bool hover)
    {
        if (_maxButtonHovered == hover) return;
        _maxButtonHovered = hover;
        MaxRestoreButton.Background = hover
            ? new SolidColorBrush(MediaColor.FromRgb(0x1B, 0x1E, 0x24))
            : Brushes.Transparent;
        MaxRestoreButton.Foreground = hover
            ? new SolidColorBrush(MediaColor.FromRgb(0xEF, 0xEC, 0xE6))
            : new SolidColorBrush(MediaColor.FromRgb(0x9C, 0xA1, 0xAB));
    }

    private async void OnLoaded(object sender, RoutedEventArgs e)
    {
        ApplyBezelTheme();
        ApplyInitialMonitorPlacement();
        UpdateBezelControls();
        await InitializeWebViewAsync();
        StartBackgroundLoops();
    }

    private void OnPreviewKeyDown(object sender, System.Windows.Input.KeyEventArgs e)
    {
        if (e.Key == Key.F11)
        {
            e.Handled = true;
            SetFullscreen(!_isFullscreen);
        }
    }

    private void OnWindowStateChanged(object? sender, EventArgs e)
    {
        UpdateCaptionGlyph();
        RootGrid.Margin = WindowState == WindowState.Maximized && !_isFullscreen
            ? new Thickness(7)
            : new Thickness(0);

        if (_suppressPlacementSave || _isFullscreen) return;

        if (WindowState == WindowState.Maximized)
        {
            _state.WindowMaximized = true;
            _stateStore.Save(_state);
            PushWindowState();
        }
        else if (WindowState == WindowState.Normal)
        {
            _state.WindowMaximized = false;
            _stateStore.Save(_state);
            PushWindowState();
        }
    }

    private void OnWindowSizeChanged(object sender, SizeChangedEventArgs e)
    {
        if (_suppressPlacementSave || _isFullscreen || WindowState != WindowState.Normal) return;
        if (ActualWidth >= 460 && ActualHeight >= 520)
        {
            _state.WindowWidth = Math.Round(ActualWidth);
            _state.WindowHeight = Math.Round(ActualHeight);
        }
    }

    private void OnWindowLocationChanged(object? sender, EventArgs e)
    {
        if (_suppressPlacementSave || _isFullscreen) return;
        UpdateCurrentMonitorFromWindow(saveImmediately: false);
    }

    private void ApplyInitialMonitorPlacement()
    {
        var screens = Screen.AllScreens;
        if (screens.Length == 0) return;

        int targetIndex;
        if (_state.MonitorIndex.HasValue && _state.MonitorIndex.Value >= 0 && _state.MonitorIndex.Value < screens.Length)
        {
            targetIndex = _state.MonitorIndex.Value;
        }
        else if (screens.Length >= 2)
        {
            targetIndex = Array.FindIndex(screens, s => !s.Primary);
            if (targetIndex < 0) targetIndex = 0;
        }
        else
        {
            targetIndex = 0;
        }

        MoveToMonitor(targetIndex, saveState: false);
    }

    private static int GetScreenDpiScalePercent(Screen screen)
    {
        try
        {
            var pt = new POINT
            {
                X = screen.Bounds.X + screen.Bounds.Width / 2,
                Y = screen.Bounds.Y + screen.Bounds.Height / 2
            };
            IntPtr hmon = MonitorFromPoint(pt, MonitorDefaultToNearest);
            if (hmon != IntPtr.Zero && GetDpiForMonitor(hmon, 0 /* MDT_EFFECTIVE_DPI */, out uint dpiX, out _) == 0 && dpiX > 0)
            {
                return (int)Math.Round(dpiX * 100.0 / 96.0);
            }
        }
        catch
        {
            // Fall back to 100% if shcore unavailable.
        }
        return 100;
    }

    protected override void OnDpiChanged(DpiScale oldDpi, DpiScale newDpi)
    {
        base.OnDpiChanged(oldDpi, newDpi);
        InvalidateVisual();
        UpdateLayout();
        if (Browser.CoreWebView2 is not null)
        {
            Browser.ZoomFactor = 1.0;
            Browser.InvalidateMeasure();
            Browser.UpdateLayout();
        }
        UpdateMonitorButtons();
        PushMonitors();
    }

    private void MoveToMonitor(int index, bool saveState = true)
    {
        var screens = Screen.AllScreens;
        if (screens.Length == 0) return;

        index = Math.Clamp(index, 0, screens.Length - 1);
        _currentMonitorIndex = index;

        var screen = screens[index];
        var hwnd = new WindowInteropHelper(this).Handle;
        double dpiScale = GetScreenDpiScalePercent(screen) / 100.0;

        _suppressPlacementSave = true;
        try
        {
            // Phase 1: move window onto target monitor in Normal state so Windows switches DPI cleanly (WM_DPICHANGED).
            WindowState = WindowState.Normal;
            if (hwnd != IntPtr.Zero)
            {
                int initW = Math.Min((int)Math.Round(Math.Max(460, _state.WindowWidth) * dpiScale), screen.WorkingArea.Width);
                int initH = Math.Min((int)Math.Round(Math.Max(520, _state.WindowHeight) * dpiScale), screen.WorkingArea.Height);
                int initX = screen.WorkingArea.X + (screen.WorkingArea.Width - initW) / 2;
                int initY = screen.WorkingArea.Y + (screen.WorkingArea.Height - initH) / 2;
                SetWindowPos(hwnd, IntPtr.Zero, initX, initY, initW, initH, SwpNoZOrder | SwpShowWindow);
            }

            // Phase 2: apply exact final geometry after DPI transition finishes.
            _ = Dispatcher.BeginInvoke(System.Windows.Threading.DispatcherPriority.Loaded, () =>
            {
                try
                {
                    if (_isFullscreen && hwnd != IntPtr.Zero)
                    {
                        WindowState = WindowState.Normal;
                        SetWindowPos(hwnd, IntPtr.Zero, screen.Bounds.X, screen.Bounds.Y, screen.Bounds.Width, screen.Bounds.Height, SwpNoZOrder | SwpShowWindow);
                    }
                    else if (_state.WindowMaximized)
                    {
                        WindowState = WindowState.Maximized;
                    }
                    else if (hwnd != IntPtr.Zero)
                    {
                        double targetScale = GetScreenDpiScalePercent(screen) / 100.0;
                        int w = Math.Min((int)Math.Round(Math.Max(460, _state.WindowWidth) * targetScale), screen.WorkingArea.Width);
                        int h = Math.Min((int)Math.Round(Math.Max(520, _state.WindowHeight) * targetScale), screen.WorkingArea.Height);
                        int x = screen.WorkingArea.X + (screen.WorkingArea.Width - w) / 2;
                        int y = screen.WorkingArea.Y + (screen.WorkingArea.Height - h) / 2;
                        SetWindowPos(hwnd, IntPtr.Zero, x, y, w, h, SwpNoZOrder | SwpShowWindow);
                    }

                    if (Browser.CoreWebView2 is not null)
                    {
                        Browser.ZoomFactor = 1.0;
                    }
                }
                finally
                {
                    _suppressPlacementSave = false;
                    UpdateCaptionGlyph();
                    UpdateMonitorButtons();
                    PushMonitors();
                    PushWindowState();
                }
            });
        }
        catch
        {
            _suppressPlacementSave = false;
        }

        if (saveState)
        {
            _state.MonitorIndex = _currentMonitorIndex;
            _stateStore.Save(_state);
        }
    }

    private void ToggleMaximizeRestore()
    {
        if (_isFullscreen)
        {
            SetFullscreen(false);
            return;
        }

        if (WindowState == WindowState.Maximized)
        {
            _state.WindowMaximized = false;
            WindowState = WindowState.Normal;

            var screens = Screen.AllScreens;
            if (screens.Length > 0)
            {
                var screen = screens[Math.Clamp(_currentMonitorIndex, 0, screens.Length - 1)];
                var hwnd = new WindowInteropHelper(this).Handle;
                double dpiScale = GetScreenDpiScalePercent(screen) / 100.0;
                int w = Math.Min((int)Math.Round(Math.Max(460, _state.WindowWidth) * dpiScale), screen.WorkingArea.Width - 40);
                int h = Math.Min((int)Math.Round(Math.Max(520, _state.WindowHeight) * dpiScale), screen.WorkingArea.Height - 40);
                int x = screen.WorkingArea.X + (screen.WorkingArea.Width - w) / 2;
                int y = screen.WorkingArea.Y + (screen.WorkingArea.Height - h) / 2;
                if (hwnd != IntPtr.Zero)
                {
                    SetWindowPos(hwnd, IntPtr.Zero, x, y, w, h, SwpNoZOrder | SwpShowWindow);
                }
            }
        }
        else
        {
            _state.WindowMaximized = true;
            WindowState = WindowState.Maximized;
        }

        _stateStore.Save(_state);
        UpdateCaptionGlyph();
        PushWindowState();
    }

    private void SetFullscreen(bool fullscreen)
    {
        _isFullscreen = fullscreen;
        _state.IsFullscreen = fullscreen;
        _stateStore.Save(_state);

        if (fullscreen)
        {
            WindowStyle = WindowStyle.None;
            RootGrid.Margin = new Thickness(0);
        }
        else
        {
            WindowStyle = WindowStyle.SingleBorderWindow;
        }

        MoveToMonitor(_currentMonitorIndex, saveState: false);
        UpdateBezelControls();
    }

    private void SetTopmost(bool topmost)
    {
        Topmost = topmost;
        _state.IsTopmost = topmost;
        _stateStore.Save(_state);
        UpdateBezelControls();
        PushWindowState();
    }

    private void SetEcoManual(bool manualEco)
    {
        _ecoManualOverride = manualEco;
        UpdateBezelControls();
        PushWindowState();
    }

    private Brush GetAccentBrush() => _state.AccentTheme switch
    {
        "red" => new SolidColorBrush(MediaColor.FromRgb(0xD7, 0x19, 0x21)),
        "cyan" => new SolidColorBrush(MediaColor.FromRgb(0x22, 0xD3, 0xEE)),
        "amber" => new SolidColorBrush(MediaColor.FromRgb(0xF5, 0x9E, 0x0B)),
        _ => new SolidColorBrush(MediaColor.FromRgb(0xFF, 0x4F, 0x00))
    };

    private void ApplyBezelTheme()
    {
        BrandLed.Fill = GetAccentBrush();
        UpdateBezelControls();
        UpdateMonitorButtons();
    }

    private void UpdateCaptionGlyph()
    {
        MaxRestoreIcon.Data = WindowState == WindowState.Maximized && !_isFullscreen
            ? RestoreGeo
            : MaximizeGeo;
    }

    private void UpdateBezelControls()
    {
        var accent = GetAccentBrush();
        var dimBorder = new SolidColorBrush(MediaColor.FromRgb(0x22, 0x25, 0x2C));
        var dimText = new SolidColorBrush(MediaColor.FromRgb(0x8C, 0x91, 0x9B));

        bool ecoActive = _ecoManualOverride || _autoEcoTriggered;
        EcoLed.Fill = ecoActive
            ? new SolidColorBrush(MediaColor.FromRgb(0xF5, 0xA5, 0x24))
            : new SolidColorBrush(MediaColor.FromRgb(0x2F, 0xD6, 0x7B));
        EcoText.Text = ecoActive
            ? (_autoEcoTriggered ? "ECO 3Hz · AUTO" : "ECO 3Hz")
            : "LIVE 1Hz";
        EcoButton.BorderBrush = ecoActive
            ? new SolidColorBrush(MediaColor.FromRgb(0x9E, 0x67, 0x14))
            : dimBorder;
        EcoButton.Foreground = ecoActive
            ? new SolidColorBrush(MediaColor.FromRgb(0xF5, 0xA5, 0x24))
            : dimText;

        PinButton.BorderBrush = Topmost ? accent : dimBorder;
        PinButton.Foreground = Topmost ? accent : dimText;
        PinButton.ToolTip = Topmost ? "Always on top: ON" : "Always on top: OFF";

        string dimMode = _state.DimMode ?? "normal";
        DimButton.BorderBrush = dimMode != "normal" ? accent : dimBorder;
        DimButton.Foreground = dimMode != "normal" ? accent : dimText;
        DimButton.ToolTip = dimMode switch
        {
            "dim" => "Brightness: Dim 45% (click for OLED Night Clock)",
            "oled" => "Brightness: OLED Night Clock (click for Normal)",
            _ => "Brightness: Normal (click for Dim 45% / OLED Night Clock)"
        };
        DimPip.Fill = accent;
        DimPip.Visibility = dimMode != "normal" ? Visibility.Visible : Visibility.Collapsed;
        TopBezel.Opacity = dimMode switch
        {
            "dim" => 0.62,
            "oled" => 0.35,
            _ => 1.0
        };

        FullscreenButton.BorderBrush = _isFullscreen ? accent : dimBorder;
        FullscreenButton.Foreground = _isFullscreen ? accent : dimText;
        FullscreenButton.ToolTip = _isFullscreen ? "Exit fullscreen (F11)" : "Borderless fullscreen (F11)";
        FullscreenIcon.Data = _isFullscreen ? FullscreenExitGeo : FullscreenEnterGeo;
    }

    private void UpdateMonitorButtons()
    {
        MonitorButtonsPanel.Children.Clear();
        var screens = Screen.AllScreens;
        if (screens.Length == 0) return;

        var accent = GetAccentBrush();
        var dimBorder = new SolidColorBrush(MediaColor.FromRgb(0x22, 0x25, 0x2C));
        var dimText = new SolidColorBrush(MediaColor.FromRgb(0x8C, 0x91, 0x9B));
        var style = (Style)FindResource("BezelButtonStyle");

        for (int i = 0; i < screens.Length; i++)
        {
            int idx = i;
            var s = screens[i];
            bool active = idx == _currentMonitorIndex;
            int dpiPct = GetScreenDpiScalePercent(s);
            var btn = new System.Windows.Controls.Button
            {
                Content = $"M{i + 1}",
                Style = style,
                Margin = new Thickness(0, 0, 3, 0),
                BorderBrush = active ? accent : dimBorder,
                Foreground = active ? accent : dimText,
                ToolTip = $"Monitor {i + 1}: {s.Bounds.Width}x{s.Bounds.Height} ({dpiPct}%){(s.Primary ? " · Primary" : "")}"
            };
            btn.Click += (_, _) => MoveToMonitor(idx);
            MonitorButtonsPanel.Children.Add(btn);
        }
    }

    private void UpdateAlertBadge(AlertSnapshot alerts)
    {
        bool active = alerts.GpuThermalAlert || alerts.CpuThermalAlert || alerts.RamHighAlert;
        if (active && alerts.ActiveMessages.Count > 0)
        {
            AlertText.Text = alerts.ActiveMessages[0].ToUpperInvariant();
            AlertBadge.Visibility = Visibility.Visible;
        }
        else
        {
            AlertBadge.Visibility = Visibility.Collapsed;
        }
    }

    // Bezel Click Handlers
    private void EcoButton_Click(object sender, RoutedEventArgs e) => SetEcoManual(!_ecoManualOverride);
    private void PinButton_Click(object sender, RoutedEventArgs e) => SetTopmost(!Topmost);
    private void DimButton_Click(object sender, RoutedEventArgs e) => CycleDimMode();
    private void FullscreenButton_Click(object sender, RoutedEventArgs e) => SetFullscreen(!_isFullscreen);

    private void CycleDimMode()
    {
        string next = _state.DimMode switch
        {
            "normal" => "dim",
            "dim" => "oled",
            _ => "normal"
        };
        SetDimMode(next);
    }

    private void SetDimMode(string mode)
    {
        _state.DimMode = mode is "dim" or "oled" ? mode : "normal";
        _stateStore.Save(_state);
        UpdateBezelControls();
        PostMessage("ui:dimMode", new { mode = _state.DimMode });
    }
    private void SettingsButton_Click(object sender, RoutedEventArgs e) => PostMessage("ui:toggleSettings", new { });
    private void MinimizeButton_Click(object sender, RoutedEventArgs e) => WindowState = WindowState.Minimized;
    private void MaxRestoreButton_Click(object sender, RoutedEventArgs e) => ToggleMaximizeRestore();
    private void CloseButton_Click(object sender, RoutedEventArgs e)
    {
        if (_state.HideToTrayOnClose)
        {
            Hide();
        }
        else
        {
            _exiting = true;
            System.Windows.Application.Current.Shutdown();
        }
    }

    private async Task InitializeWebViewAsync()
    {
        try
        {
            string userDataDir = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "AuxBay",
                "WebView2");
            Directory.CreateDirectory(userDataDir);

            Browser.DefaultBackgroundColor = Color.FromArgb(0x0D, 0x0E, 0x10);
            var env = await CoreWebView2Environment.CreateAsync(userDataFolder: userDataDir);
            await Browser.EnsureCoreWebView2Async(env);

            var core = Browser.CoreWebView2;
            core.Settings.AreDefaultContextMenusEnabled = false;
            core.Settings.IsStatusBarEnabled = false;
            core.Settings.IsZoomControlEnabled = false;
            core.Settings.AreDevToolsEnabled = Environment.GetCommandLineArgs().Contains("--dev");

            core.WebMessageReceived += OnWebMessageReceived;

            bool devMode = Environment.GetCommandLineArgs().Contains("--dev");
            if (devMode)
            {
                core.Navigate("http://localhost:5173");
            }
            else
            {
                string wwwroot = Path.Combine(AppContext.BaseDirectory, "wwwroot");
                if (Directory.Exists(wwwroot))
                {
                    core.SetVirtualHostNameToFolderMapping(
                        "app.auxbay.local",
                        wwwroot,
                        CoreWebView2HostResourceAccessKind.Allow);
                    core.Navigate("https://app.auxbay.local/index.html");
                }
                else
                {
                    core.NavigateToString(
                        "<html><body style='background:#0D0E10;color:#EFECE6;font-family:Segoe UI,sans-serif;padding:40px;'>" +
                        "<h2>AuxBay MK-III UI bundle not found</h2>" +
                        "<p>Run <code>scripts\\build.ps1</code> to build and copy the UI into <code>wwwroot</code>.</p>" +
                        "</body></html>");
                }
            }

            _webViewReady = true;
        }
        catch (Exception ex)
        {
            System.Windows.MessageBox.Show(
                $"Failed to initialize WebView2 runtime.\n\n{ex.Message}",
                "AuxBay MK-III",
                MessageBoxButton.OK,
                MessageBoxImage.Error);
        }
    }

    private void StartBackgroundLoops()
    {
        _pingService.SetHost(_state.PingHost);
        _ = Task.Run(() => TelemetryLoopAsync(_cts.Token));
        _ = Task.Run(() => MediaAndAudioLoopAsync(_cts.Token));
        _ = Task.Run(() => PingLoopAsync(_cts.Token));
        _ = Task.Run(() => RefreshWeatherAsync(force: true));
    }

    private async Task PingLoopAsync(CancellationToken ct)
    {
        while (!ct.IsCancellationRequested)
        {
            try
            {
                if (_pingActive)
                {
                    var snap = await _pingService.SampleAsync();
                    PostMessage("ping:update", snap);
                    await Task.Delay(2000, ct);
                }
                else
                {
                    await Task.Delay(400, ct);
                }
            }
            catch (OperationCanceledException)
            {
                break;
            }
            catch
            {
                await Task.Delay(2000, ct);
            }
        }
    }

    private async Task TelemetryLoopAsync(CancellationToken ct)
    {
        await Task.Delay(250, ct);

        while (!ct.IsCancellationRequested)
        {
            try
            {
                bool autoEco = _state.AutoEcoMode && FullscreenGameDetector.IsFullscreenGameActive();
                if (autoEco != _autoEcoTriggered)
                {
                    _autoEcoTriggered = autoEco;
                    _ = Dispatcher.BeginInvoke(UpdateBezelControls);
                    PushWindowState();
                }

                bool ecoActive = _ecoManualOverride || _autoEcoTriggered;
                var snapshot = _telemetry.Sample(
                    ecoActive,
                    _autoEcoTriggered,
                    _state.GpuTempAlertC,
                    _state.RamUsageAlertPct,
                    _state.CpuTempAlertC,
                    _state.SelectedNetworkAdapter);

                _ = Dispatcher.BeginInvoke(() => UpdateAlertBadge(snapshot.Alerts));
                PostMessage("telemetry", snapshot);

                if ((DateTimeOffset.UtcNow - _lastWeatherFetch) >= TimeSpan.FromMinutes(20))
                {
                    _ = Task.Run(() => RefreshWeatherAsync(force: false), ct);
                }

                int delayMs = ecoActive ? 3000 : 1000;
                await Task.Delay(delayMs, ct);
            }
            catch (OperationCanceledException)
            {
                break;
            }
            catch
            {
                await Task.Delay(1500, ct);
            }
        }
    }

    private static string BuildMediaKey(MediaSnapshot m)
        => $"{m.HasSession}|{m.AppName}|{m.Title}|{m.Artist}|{m.Album}|{m.IsPlaying}|{m.PositionSeconds:F1}|{m.DurationSeconds:F1}|{m.TimelineUpdatedAtMs}|{m.ThumbnailDataUrl?.Length ?? 0}";

    private async Task MediaAndAudioLoopAsync(CancellationToken ct)
    {
        await Task.Delay(400, ct);
        int mixerTick = 0;

        while (!ct.IsCancellationRequested)
        {
            try
            {
                var media = await _mediaService.GetSnapshotAsync();
                string mediaKey = BuildMediaKey(media);
                if (mediaKey != _lastMediaKey)
                {
                    _lastMediaKey = mediaKey;
                    PostMessage("media", media);
                }

                var audio = _audioService.GetSnapshot();
                string audioJson = JsonSerializer.Serialize(audio, JsonOptions);
                if (audioJson != _lastAudioJson)
                {
                    _lastAudioJson = audioJson;
                    PostMessage("audio", audio);
                }

                if (mixerTick % 3 == 0)
                {
                    var mixer = _audioService.GetMixerSnapshot();
                    string mixerJson = JsonSerializer.Serialize(mixer, JsonOptions);
                    if (mixerJson != _lastMixerJson)
                    {
                        _lastMixerJson = mixerJson;
                        PostMessage("audio:mixer", mixer);
                    }
                }
                mixerTick++;

                bool ecoActive = _ecoManualOverride || _autoEcoTriggered;
                await Task.Delay(ecoActive ? 2500 : 1000, ct);
            }
            catch (OperationCanceledException)
            {
                break;
            }
            catch
            {
                await Task.Delay(2000, ct);
            }
        }
    }

    private async Task RefreshWeatherAsync(bool force)
    {
        _lastWeatherFetch = DateTimeOffset.UtcNow;
        var snapshot = await _weatherService.GetWeatherAsync(
            _state.WeatherCity,
            _state.WeatherLat,
            _state.WeatherLon,
            forceRefresh: force);
        PostMessage("weather", snapshot);
    }

    private async void OnWebMessageReceived(object? sender, CoreWebView2WebMessageReceivedEventArgs e)
    {
        try
        {
            string raw = e.WebMessageAsJson;
            using var doc = JsonDocument.Parse(raw);
            var root = doc.RootElement;
            if (!root.TryGetProperty("type", out var typeEl))
                return;

            string type = typeEl.GetString() ?? "";
            JsonElement payload = root.TryGetProperty("payload", out var pEl) ? pEl : default;

            switch (type)
            {
                case "ready":
                    PushInitBundle();
                    break;

                case "state:save":
                    if (payload.ValueKind == JsonValueKind.Object)
                    {
                        var updated = JsonSerializer.Deserialize<AppState>(payload.GetRawText(), JsonOptions);
                        if (updated is not null)
                        {
                            bool cityChanged = updated.WeatherCity != _state.WeatherCity
                                || Math.Abs(updated.WeatherLat - _state.WeatherLat) > 0.001
                                || Math.Abs(updated.WeatherLon - _state.WeatherLon) > 0.001;
                            bool accentChanged = updated.AccentTheme != _state.AccentTheme;

                            updated.MonitorIndex = _currentMonitorIndex;
                            updated.IsFullscreen = _isFullscreen;
                            updated.IsTopmost = Topmost;
                            updated.WindowMaximized = _state.WindowMaximized;
                            updated.WindowWidth = _state.WindowWidth;
                            updated.WindowHeight = _state.WindowHeight;
                            updated.AutoStart = _state.AutoStart;
                            updated.DimMode = _state.DimMode;
                            _state = updated;
                            _stateStore.Save(_state);

                            if (accentChanged)
                            {
                                ApplyBezelTheme();
                            }
                            if (cityChanged)
                            {
                                _ = Task.Run(() => RefreshWeatherAsync(force: true));
                            }
                        }
                    }
                    break;

                case "window:moveMonitor":
                    if (payload.ValueKind == JsonValueKind.Object && payload.TryGetProperty("index", out var idxEl))
                    {
                        MoveToMonitor(idxEl.GetInt32());
                    }
                    break;

                case "window:toggleFullscreen":
                    SetFullscreen(!_isFullscreen);
                    break;

                case "window:setFullscreen":
                    if (payload.ValueKind == JsonValueKind.Object && payload.TryGetProperty("value", out var fsEl))
                    {
                        SetFullscreen(fsEl.GetBoolean());
                    }
                    break;

                case "window:toggleTopmost":
                    SetTopmost(!Topmost);
                    break;

                case "window:toggleMaximize":
                    ToggleMaximizeRestore();
                    break;

                case "window:minimize":
                    WindowState = WindowState.Minimized;
                    break;

                case "window:hideToTray":
                    Hide();
                    break;

                case "eco:setManual":
                    if (payload.ValueKind == JsonValueKind.Object && payload.TryGetProperty("value", out var ecoEl))
                    {
                        SetEcoManual(ecoEl.GetBoolean());
                    }
                    break;

                case "media:command":
                    if (payload.ValueKind == JsonValueKind.Object && payload.TryGetProperty("command", out var cmdEl))
                    {
                        await _mediaService.ExecuteCommandAsync(cmdEl.GetString() ?? "");
                        await Task.Delay(120);
                        var media = await _mediaService.GetSnapshotAsync();
                        _lastMediaKey = BuildMediaKey(media);
                        PostMessage("media", media);
                    }
                    break;

                case "audio:setVolume":
                    if (payload.ValueKind == JsonValueKind.Object && payload.TryGetProperty("volume", out var volEl))
                    {
                        var audio = _audioService.SetVolumePercent(volEl.GetInt32());
                        _lastAudioJson = JsonSerializer.Serialize(audio, JsonOptions);
                        PostMessage("audio", audio);
                    }
                    break;

                case "audio:toggleMute":
                {
                    var audio = _audioService.ToggleMute();
                    _lastAudioJson = JsonSerializer.Serialize(audio, JsonOptions);
                    PostMessage("audio", audio);
                    break;
                }

                case "launcher:open":
                    if (payload.ValueKind == JsonValueKind.Object && payload.TryGetProperty("target", out var tgtEl))
                    {
                        LaunchTarget(tgtEl.GetString() ?? "");
                    }
                    break;

                case "weather:refresh":
                    _ = Task.Run(() => RefreshWeatherAsync(force: true));
                    break;

                case "weather:searchCity":
                    if (payload.ValueKind == JsonValueKind.Object && payload.TryGetProperty("query", out var qEl))
                    {
                        string query = qEl.GetString() ?? "";
                        var results = await _weatherService.SearchCitiesAsync(query);
                        PostMessage("weather:searchResults", results);
                    }
                    break;

                case "autostart:set":
                    if (payload.ValueKind == JsonValueKind.Object && payload.TryGetProperty("enabled", out var asEl))
                    {
                        bool enabled = asEl.GetBoolean();
                        AutoStartService.SetEnabled(enabled);
                        _state.AutoStart = AutoStartService.IsEnabled();
                        _stateStore.Save(_state);
                        PostMessage("state", _state);
                    }
                    break;

                case "app:restartAsAdmin":
                    RestartAsAdmin();
                    break;

                case "audio:getMixer":
                    PostMessage("audio:mixer", _audioService.GetMixerSnapshot());
                    break;

                case "audio:setDevice":
                    if (payload.ValueKind == JsonValueKind.Object && payload.TryGetProperty("id", out var devIdEl))
                    {
                        _audioService.SetDefaultOutputDevice(devIdEl.GetString() ?? "");
                        var audio = _audioService.GetSnapshot();
                        _lastAudioJson = JsonSerializer.Serialize(audio, JsonOptions);
                        PostMessage("audio", audio);
                        PostMessage("audio:mixer", _audioService.GetMixerSnapshot());
                    }
                    break;

                case "audio:setAppVolume":
                    if (payload.ValueKind == JsonValueKind.Object &&
                        payload.TryGetProperty("pid", out var pidEl) &&
                        payload.TryGetProperty("volume", out var appVolEl))
                    {
                        _audioService.SetAppVolume(pidEl.GetInt32(), appVolEl.GetInt32());
                    }
                    break;

                case "audio:toggleAppMute":
                    if (payload.ValueKind == JsonValueKind.Object && payload.TryGetProperty("pid", out var mutePidEl))
                    {
                        _audioService.ToggleAppMute(mutePidEl.GetInt32());
                        PostMessage("audio:mixer", _audioService.GetMixerSnapshot());
                    }
                    break;

                case "system:getPowerPlans":
                    PostMessage("system:powerPlans", _systemControl.GetPowerPlans());
                    break;

                case "system:setPowerPlan":
                    if (payload.ValueKind == JsonValueKind.Object && payload.TryGetProperty("guid", out var guidEl))
                    {
                        _systemControl.SetPowerPlan(guidEl.GetString() ?? "");
                        PostMessage("system:powerPlans", _systemControl.GetPowerPlans());
                    }
                    break;

                case "system:action":
                    if (payload.ValueKind == JsonValueKind.Object && payload.TryGetProperty("action", out var actEl))
                    {
                        _systemControl.ExecuteAction(actEl.GetString() ?? "");
                    }
                    break;

                case "ping:setActive":
                    if (payload.ValueKind == JsonValueKind.Object && payload.TryGetProperty("active", out var paEl))
                    {
                        _pingActive = paEl.GetBoolean();
                    }
                    break;

                case "ping:setHost":
                    if (payload.ValueKind == JsonValueKind.Object && payload.TryGetProperty("host", out var hostEl))
                    {
                        string h = hostEl.GetString() ?? "1.1.1.1";
                        _pingService.SetHost(h);
                        _state.PingHost = h;
                        _stateStore.Save(_state);
                        var snap = await _pingService.SampleAsync();
                        PostMessage("ping:update", snap);
                    }
                    break;

                case "clipboard:getHistory":
                    PostMessage("clipboard:history", _clipboardHistory.GetEntries());
                    break;

                case "clipboard:copy":
                    if (payload.ValueKind == JsonValueKind.Object && payload.TryGetProperty("text", out var cpEl))
                    {
                        string text = cpEl.GetString() ?? "";
                        if (!string.IsNullOrEmpty(text))
                        {
                            try { System.Windows.Clipboard.SetText(text); } catch { }
                        }
                    }
                    break;

                case "clipboard:clearHistory":
                    _clipboardHistory.Clear();
                    PostMessage("clipboard:history", _clipboardHistory.GetEntries());
                    break;

                case "clipboard:readImage":
                    ReadClipboardImageToWebView();
                    break;

                case "ui:setDimMode":
                    if (payload.ValueKind == JsonValueKind.Object && payload.TryGetProperty("mode", out var dmEl))
                    {
                        SetDimMode(dmEl.GetString() ?? "normal");
                    }
                    break;
            }
        }
        catch
        {
            // Ignore malformed bridge messages.
        }
    }

    private void RestartAsAdmin()
    {
        var app = (App)System.Windows.Application.Current;
        try
        {
            string? exe = Environment.ProcessPath;
            if (string.IsNullOrWhiteSpace(exe)) return;

            app.ReleaseSingleInstanceMutex();

            Process.Start(new ProcessStartInfo(exe)
            {
                UseShellExecute = true,
                Verb = "runas"
            });

            _exiting = true;
            app.Shutdown();
        }
        catch (Win32Exception)
        {
            app.TryReacquireSingleInstanceMutex();
            PostMessage("toast", new { kind = "error", message = "Administrator elevation cancelled." });
        }
        catch (Exception ex)
        {
            app.TryReacquireSingleInstanceMutex();
            PostMessage("toast", new { kind = "error", message = $"Restart failed: {ex.Message}" });
        }
    }

    private void UpdateCurrentMonitorFromWindow(bool saveImmediately = true)
    {
        var screens = Screen.AllScreens;
        if (screens.Length == 0) return;

        var hwnd = new WindowInteropHelper(this).Handle;
        if (hwnd == IntPtr.Zero) return;

        var active = Screen.FromHandle(hwnd);
        int idx = Array.FindIndex(screens, s => s.DeviceName == active.DeviceName);
        if (idx >= 0 && idx != _currentMonitorIndex)
        {
            _currentMonitorIndex = idx;
            _state.MonitorIndex = idx;
            if (saveImmediately)
            {
                _stateStore.Save(_state);
            }
            UpdateMonitorButtons();
            PushMonitors();
            PushWindowState();
        }
    }

    private void ReadClipboardImageToWebView()
    {
        try
        {
            if (!System.Windows.Clipboard.ContainsImage())
            {
                PostMessage("clipboard:image", new { hasImage = false, error = "No image in Windows clipboard." });
                return;
            }

            var bmp = System.Windows.Clipboard.GetImage();
            if (bmp is null)
            {
                PostMessage("clipboard:image", new { hasImage = false, error = "Could not read clipboard bitmap." });
                return;
            }

            var encoder = new PngBitmapEncoder();
            encoder.Frames.Add(BitmapFrame.Create(bmp));
            using var ms = new MemoryStream();
            encoder.Save(ms);

            if (ms.Length > 8_000_000)
            {
                PostMessage("clipboard:image", new { hasImage = false, error = "Clipboard image exceeds 8 MB limit." });
                return;
            }

            string dataUrl = $"data:image/png;base64,{Convert.ToBase64String(ms.ToArray())}";
            PostMessage("clipboard:image", new { hasImage = true, dataUrl });
        }
        catch (Exception ex)
        {
            PostMessage("clipboard:image", new { hasImage = false, error = ex.Message });
        }
    }

    private void LaunchTarget(string target)
    {
        if (string.IsNullOrWhiteSpace(target)) return;
        try
        {
            Process.Start(new ProcessStartInfo(target.Trim())
            {
                UseShellExecute = true
            });
        }
        catch (Exception ex)
        {
            PostMessage("toast", new { kind = "error", message = $"Could not open '{target}': {ex.Message}" });
        }
    }

    private void PushInitBundle()
    {
        PostMessage("state", _state);
        PushMonitors();
        PushWindowState();

        var snap = _telemetry.Sample(
            _ecoManualOverride || _autoEcoTriggered,
            _autoEcoTriggered,
            _state.GpuTempAlertC,
            _state.RamUsageAlertPct,
            _state.CpuTempAlertC,
            _state.SelectedNetworkAdapter);
        PostMessage("telemetry", snap);

        var audio = _audioService.GetSnapshot();
        _lastAudioJson = JsonSerializer.Serialize(audio, JsonOptions);
        PostMessage("audio", audio);

        var mixer = _audioService.GetMixerSnapshot();
        _lastMixerJson = JsonSerializer.Serialize(mixer, JsonOptions);
        PostMessage("audio:mixer", mixer);

        PostMessage("clipboard:history", _clipboardHistory.GetEntries());

        _ = Task.Run(async () =>
        {
            var media = await _mediaService.GetSnapshotAsync();
            _lastMediaKey = BuildMediaKey(media);
            PostMessage("media", media);
        });

        _ = Task.Run(() => RefreshWeatherAsync(force: false));
    }

    private void PushMonitors()
    {
        var screens = Screen.AllScreens;
        var list = screens.Select((s, i) => new MonitorInfo
        {
            Index = i,
            DeviceName = s.DeviceName,
            Label = $"M{i + 1}",
            Width = s.Bounds.Width,
            Height = s.Bounds.Height,
            IsPrimary = s.Primary,
            IsCurrent = i == _currentMonitorIndex,
            IsPortrait = s.Bounds.Height > s.Bounds.Width,
            DpiScalePercent = GetScreenDpiScalePercent(s)
        }).ToList();

        PostMessage("monitors", list);
    }

    private void PushWindowState()
    {
        var ws = new WindowStateSnapshot
        {
            IsFullscreen = _isFullscreen,
            IsTopmost = Topmost,
            CurrentMonitorIndex = _currentMonitorIndex,
            EcoManualOverride = _ecoManualOverride,
            AutoEcoTriggered = _autoEcoTriggered,
            EcoModeActive = _ecoManualOverride || _autoEcoTriggered
        };
        PostMessage("windowState", ws);
    }

    private void PostMessage(string type, object payload)
    {
        if (!_webViewReady) return;

        string json = JsonSerializer.Serialize(new { type, payload }, JsonOptions);
        if (Dispatcher.CheckAccess())
        {
            try
            {
                Browser.CoreWebView2?.PostWebMessageAsJson(json);
            }
            catch
            {
                // WebView2 may be disposing.
            }
        }
        else
        {
            Dispatcher.BeginInvoke(() =>
            {
                try
                {
                    if (!_exiting)
                    {
                        Browser.CoreWebView2?.PostWebMessageAsJson(json);
                    }
                }
                catch
                {
                    // WebView2 may be disposing.
                }
            });
        }
    }

    private void SetupTrayIcon()
    {
        _trayIconObj = CreateTrayIcon();
        var menu = new ContextMenuStrip();
        menu.Items.Add("Show / Hide", null, (_, _) => Dispatcher.Invoke(ToggleVisibility));
        menu.Items.Add("Next Monitor", null, (_, _) => Dispatcher.Invoke(() =>
        {
            int count = Screen.AllScreens.Length;
            if (count > 1)
            {
                MoveToMonitor((_currentMonitorIndex + 1) % count);
            }
        }));
        menu.Items.Add("Toggle Eco Mode", null, (_, _) => Dispatcher.Invoke(() => SetEcoManual(!_ecoManualOverride)));
        menu.Items.Add(new ToolStripSeparator());
        menu.Items.Add("Exit AuxBay", null, (_, _) => Dispatcher.Invoke(() =>
        {
            _exiting = true;
            System.Windows.Application.Current.Shutdown();
        }));

        _trayIcon = new NotifyIcon
        {
            Icon = _trayIconObj,
            Text = "AuxBay MK-III",
            Visible = true,
            ContextMenuStrip = menu
        };
        _trayIcon.DoubleClick += (_, _) => Dispatcher.Invoke(RestoreFromTray);
    }

    private void TryApplyWindowIcon()
    {
        try
        {
            string icoPath = Path.Combine(AppContext.BaseDirectory, "Assets", "auxbay.ico");
            if (File.Exists(icoPath))
            {
                Icon = System.Windows.Media.Imaging.BitmapFrame.Create(
                    new Uri(icoPath, UriKind.Absolute),
                    System.Windows.Media.Imaging.BitmapCreateOptions.IgnoreImageCache,
                    System.Windows.Media.Imaging.BitmapCacheOption.OnLoad);
            }
        }
        catch
        {
            // Ignore icon load failures.
        }
    }

    private Icon CreateTrayIcon()
    {
        try
        {
            string icoPath = Path.Combine(AppContext.BaseDirectory, "Assets", "auxbay.ico");
            if (File.Exists(icoPath))
            {
                return new Icon(icoPath);
            }
        }
        catch
        {
            // Fall back to programmatic icon.
        }

        using var bmp = new Bitmap(32, 32);
        using (var g = Graphics.FromImage(bmp))
        {
            g.SmoothingMode = SmoothingMode.AntiAlias;
            g.Clear(Color.FromArgb(13, 14, 16));

            using var borderPen = new System.Drawing.Pen(Color.FromArgb(255, 79, 0), 2f);
            g.DrawRectangle(borderPen, 2, 2, 27, 27);

            using var pulsePen = new System.Drawing.Pen(Color.FromArgb(239, 236, 230), 2.5f)
            {
                LineJoin = LineJoin.Round,
                StartCap = LineCap.Round,
                EndCap = LineCap.Round
            };
            var pts = new[]
            {
                new PointF(5, 17),
                new PointF(11, 17),
                new PointF(14, 9),
                new PointF(18, 23),
                new PointF(21, 17),
                new PointF(27, 17)
            };
            g.DrawLines(pulsePen, pts);
        }

        _trayIconHandle = bmp.GetHicon();
        return System.Drawing.Icon.FromHandle(_trayIconHandle);
    }

    private void ToggleVisibility()
    {
        if (IsVisible && WindowState != WindowState.Minimized)
        {
            Hide();
        }
        else
        {
            RestoreFromTray();
        }
    }

    private void RestoreFromTray()
    {
        Show();
        if (WindowState == WindowState.Minimized)
        {
            WindowState = _state.WindowMaximized ? WindowState.Maximized : WindowState.Normal;
        }
        Activate();
    }

    private void OnClosing(object? sender, CancelEventArgs e)
    {
        if (!_exiting && _state.HideToTrayOnClose)
        {
            e.Cancel = true;
            Hide();
        }
    }

    private void OnClosed(object? sender, EventArgs e)
    {
        var hwnd = new WindowInteropHelper(this).Handle;
        if (hwnd != IntPtr.Zero)
        {
            RemoveClipboardFormatListener(hwnd);
        }
        _hwndSource?.RemoveHook(WndProc);
        _cts.Cancel();
        _telemetry.Dispose();
        if (_trayIcon is not null)
        {
            _trayIcon.Visible = false;
            _trayIcon.Dispose();
        }
        _trayIconObj?.Dispose();
        _trayIconObj = null;
        if (_trayIconHandle != IntPtr.Zero)
        {
            DestroyIcon(_trayIconHandle);
            _trayIconHandle = IntPtr.Zero;
        }
        _cts.Dispose();
    }
}
