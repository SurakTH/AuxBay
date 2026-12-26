<div align="center">
  <img src="assets/brand/auxbay-logo.svg" width="84" height="84" alt="AuxBay Logo" />
  <h1>AuxBay</h1>
  <p><strong>Industrial Hardware Instrument Dashboard for Windows Secondary Monitors</strong></p>
  <p>
    Built with <strong>.NET 8 (WPF + WebView2)</strong> and <strong>React 19 + TypeScript</strong> — engineered for zero gaming stutter, true Mixed-DPI crispness across 2K &amp; 4K monitors, and everyday desk utility.
  </p>

  <p>
    <a href="https://github.com/SurakTH/AuxBay/actions/workflows/ci.yml">
      <img src="https://github.com/SurakTH/AuxBay/actions/workflows/ci.yml/badge.svg" alt="CI" />
    </a>
    <a href="https://github.com/SurakTH/AuxBay/releases">
      <img src="https://img.shields.io/github/v/release/SurakTH/AuxBay?color=FF4F00&label=release&style=flat" alt="Latest Release" />
    </a>
    <a href="LICENSE">
      <img src="https://img.shields.io/badge/license-MIT-EFECE6?style=flat" alt="MIT License" />
    </a>
    <img src="https://img.shields.io/badge/platform-Windows%2010%2F11%20x64-121316?style=flat" alt="Windows 10/11 x64" />
    <img src="https://img.shields.io/badge/.NET-8.0-121316?style=flat" alt=".NET 8" />
  </p>
</div>

<p align="center">
  <img src="docs/screenshots/hero-overview-v1.1.png" alt="AuxBay Dual-Hero Telemetry & Instrument Deck" width="100%" />
</p>

---

## Why AuxBay?

Secondary monitors usually sit idle or run a cluttered browser window while you work or game. **AuxBay** turns that display into a dedicated **Matte Carbon + Signal Orange** hardware instrument (inspired by Teenage Engineering, Braun, and Nothing) that stays light enough to run beside demanding games without affecting frame pacing.

- **Zero subprocess polling**: Reads NVIDIA telemetry directly via `nvml.dll` P/Invoke (`< 0.1 ms`), CPU per-core ticks via `ntdll.dll`, RAM via `kernel32.dll`, audio via Windows Core Audio COM, and media via WinRT SMTC.
- **Defender & Anti-Cheat safe by default**: Runs with **no Administrator rights** and loads zero kernel drivers in normal mode. Need live CPU package temperature? AuxBay automatically reads HWiNFO64 Shared Memory or **HWiNFO64 Gadget Registry** (free, 24/7, no 12-hour timeout) without Admin, and ships with **`LibreHardwareMonitorLib 0.9.6` (PawnIO)** — completely free of the legacy `WinRing0x64.sys` driver flagged by Windows Defender.
- **Mixed-DPI crisp (`2K 125%` ↔ `4K 200%`)**: True `PerMonitorV2` manifest, 2-phase DPI-aware monitor switching, and a native `36px` WPF Top Bezel supporting **Windows 11 Snap Layouts (`❐`)**, Aero Snap, and `F11` borderless fullscreen.
- **Auto Gaming / Eco Mode**: Detects D3D fullscreen games via `SHQueryUserNotificationState`, throttling polling from `1 Hz` to `3s` and pausing UI transitions automatically.

---

## Gallery

<table>
  <tr>
    <td width="50%">
      <img src="docs/screenshots/cpu-cores.png" alt="SYS-01 CPU CORES — Per-Core OLED Waveform Matrix" />
      <p align="center"><sub><strong>SYS-01 CPU CORES</strong> — Individual 60s waveforms for every logical thread</sub></p>
    </td>
    <td width="50%">
      <img src="docs/screenshots/dock-qr.png" alt="12 QR — Offline QR Decoder & Generator" />
      <p align="center"><sub><strong>12 QR</strong> — Offline QR decoder (Ctrl+V / Win+Shift+S) &amp; live generator</sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="docs/screenshots/dock-calc.png" alt="10 CALC — Braun ET66 Hardware Calculator" />
      <p align="center"><sub><strong>10 CALC</strong> — Braun ET66 tactile calculator with keyboard input &amp; Copy</sub></p>
    </td>
    <td width="50%">
      <img src="docs/screenshots/snap-half-v1.1.png" alt="Windows 11 Half-Screen Snap Layout" />
      <p align="center"><sub><strong>Win11 Half-Screen Snap</strong> — Responsive vertical rack at <code>960×1080</code></sub></p>
    </td>
  </tr>
</table>

---

## Feature Overview

### Instrument Deck (Always Visible)
| Zone | Capabilities |
|---|---|
| **`SYS-01` Dual-Hero Telemetry** | **NVIDIA GPU** (Load %, Temp °C, Power W/Limit, Clock MHz, Fan, 24-seg LED meter) + **CPU** (Load %, model, live GHz, per-core LED strip, Hybrid Temp °C + interactive **`TEMP ?`** setup guide) + selectable **`DUAL` / `GPU` (Load+VRAM) / `CPU CORES`** OLED waveform matrix |
| **4-Rail System Meters** | `VRAM` · `RAM` · Click-to-cycle **`NET`** (`AUTO → 1/N`, synced with `05 NET`) · Click-to-cycle **`DISK`** (`C: → D: → E: → F:` + R/W MB/s) |
| **`CLK-02` Chrono & Weather** | Capped tabular clock (`12h`/`24h`), 7-day strip, **`DAY XX%`** progress bar, uptime, and Open-Meteo weather with **Hi/Lo, Rain %, and 4-slot 3h forecast** |
| **`AUD-03` Transport & Inline Mixer** | WinRT SMTC Now Playing (**`AUTO` 16:9 / 1:1** cover art with letterbox detection, live `MM:SS / MM:SS` timeline, transport keys), **always-visible Per-App Mixer**, and pointer-draggable **Vertical Mixer Fader** (`MUTE` LED) |
| **Native WPF Top Bezel** | Monitor switcher (`M1`/`M2` with DPI tooltip), `LIVE 1Hz / ECO 3Hz`, Thermal/RAM Alert LED, minimal vector icons (**Pin**, **Dim / OLED**, **Fullscreen**, **Settings**), and native `— ❐ ×` with **Win11 Snap Layouts** |

### Collapsible 12-Module Bottom Utility Dock
Collapsed by default into a slim `38px` bar so telemetry stays front and center. Click any tab (or hide unused ones in **Settings → Utility Dock Tabs**):

`01 TASKS` (Checklist & Scratchpad) · `02 TIMER` (Pomodoro) · `03 LAUNCH` (Macro Keypad) · `04 PROCS` (Top Processes) · `05 NET` (Net Scope & Storage Volumes) · `06 MIXER` (Device Switcher & Per-App Audio) · `07 SYSTEM` (Power Plans & Quick Controls) · `08 PING` (Latency/Jitter/Loss Scope) · `09 CLIP` (Clipboard History & Snippets) · `10 CALC` (Braun ET66 Calculator) · `11 CAL` (Calendar & Countdowns) · `12 QR` (Offline QR Decoder & Generator)

---

## Architecture

```mermaid
flowchart LR
    subgraph NativeHost[".NET 8 WPF Native Host (AuxBay.App)"]
        BEZEL["36px Native WPF Top Bezel<br/>(PerMonitorV2 · Win11 Snap Layouts · System Tray)"]
        GPU["NvmlGpuMonitor<br/>(nvml.dll P/Invoke)"]
        SYS["SystemTelemetryService<br/>(NtQuerySystemInfo · HWiNFO SM2/Gadget · LHM 0.9.6 PawnIO)"]
        MEDIA["Media & Audio<br/>(WinRT SMTC · Core Audio COM · IPolicyConfig)"]
        UTILS["SystemControl · Ping · Clipboard Image/Text · Weather · StateStore"]
    end

    subgraph Frontend["React 19 + TypeScript UI (WebView2 · Zero External Icons)"]
        DECK["Dual/GPU/CPU-Cores Oscilloscope · LED Meters · NIC Switcher"]
        HUB["Chrono/Forecast · 16:9 Cover Art · Inline App Mixer · Fader"]
        DOCK["Collapsible 12-Module Utility Dock (incl. Offline QR) · OLED Mode"]
    end

    BEZEL & GPU & SYS & MEDIA & UTILS <-->|"WebView2 JSON Bridge"| Frontend
```

---

## Download & Run

### Option 1: Portable Release (Recommended)
1. Download **`AuxBay-v1.1.0-win-x64.zip`** from [**GitHub Releases**](https://github.com/SurakTH/AuxBay/releases).
2. Extract anywhere and run **`AuxBay.App.exe`** (self-contained `.NET 8` — no runtime installation needed on Windows 11).

### Option 2: Build From Source
Requires [.NET 8 SDK](https://dotnet.microsoft.com/download/dotnet/8.0) and [Node.js 20+](https://nodejs.org/).

```powershell
git clone https://github.com/SurakTH/AuxBay.git
cd AuxBay

# Build React UI + .NET 8 x64 Release
.\scripts\build.ps1

# Optional: create Start Menu & Desktop shortcuts with the AuxBay icon
.\scripts\install-shortcut.ps1

# Run unit tests
dotnet test .\AuxBay.sln -c Release
```

---

## Keyboard Shortcuts

| Shortcut | Action |
|---|---|
| `F11` | Toggle borderless fullscreen on current monitor |
| `Esc` | Wake OLED Night Clock → Close Settings → Collapse Utility Dock → Exit Fullscreen |
| `1` – `5` | Toggle visible Utility Dock modules `01`–`05` (disabled while typing or inside `10 CALC`) |
| `Double-click Bezel` | Toggle Maximize / Restore Down |
| `Hover ❐` | Open Windows 11 Snap Layouts menu |

---

## License

Released under the [MIT License](LICENSE). © 2026 [SurakTH](https://github.com/SurakTH).
