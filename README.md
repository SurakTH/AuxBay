<p align="left">
  <img src="assets/brand/auxbay-logo.svg" width="56" alt="AuxBay logo" />
</p>

# AuxBay (v1.0 / MK-III)

Industrial hardware instrument dashboard for Windows secondary monitors — built with **.NET 8 (WPF + WebView2)** and **React 19 + TypeScript + Vite**.

Styled in **Matte Carbon + Signal Orange** (inspired by Teenage Engineering / Braun / Nothing) with `PerMonitorV2` Mixed-DPI crispness across `2K 125%` and `4K 200%` displays.

## Highlights

- **Native WPF Top Bezel (36px)**:
  - True `SingleBorderWindow` + `WindowChrome` maximize/restore (`☐` ↔ `❐`) with **Windows 11 Snap Layouts** hover menu and exact bounds on 4K 200% monitors.
  - Monitor switcher (`M1`/`M2` showing real resolution & DPI scale), `LIVE 1Hz / ECO 3Hz` toggle, `PIN` (Always on Top), `DIM` (Normal → Dim 45% → OLED Night Clock), `F11` borderless fullscreen, and System Tray icon.
- **Dual-Hero Telemetry (`SYS-01`)**:
  - **NVIDIA GPU** via `nvml.dll` P/Invoke (Load %, Temp °C, Power W, Clock MHz, Fan %, VRAM, 24-seg LED bar).
  - **CPU** total % + model name + live GHz + **per-core LED strip** + **Smart Hybrid CPU Temperature** (auto HWiNFO64 shared memory without Admin, plus built-in `LibreHardwareMonitorLib` via 1-click `TEMP [ADMIN]`).
  - Calibrated **Dual-Trace Oscilloscope** (`GPU` vs `CPU`) with crisp unstretched HTML axis labels.
  - **4 Always-Visible Meter Rails**: `VRAM` | `RAM` | `NET ↓/↑` | `DISK` (click to cycle `C: → D: → E: → F:`).
- **Chrono, Weather & Transport (`CLK-02` / `AUD-03`)**:
  - Large clock (12h/24h), uptime, keyless Open-Meteo weather with city search.
  - WinRT SMTC Now Playing with cover art, **live timeline progress bar (`MM:SS / MM:SS`)**, tactile transport keycaps, and pointer-draggable **Vertical Mixer Fader** (`MUTE` LED).
- **Collapsible 11-Module Bottom Utility Dock** (customizable in Settings):
  - `01 TASKS` — Checklist + auto-saving Scratchpad (Thai & English)
  - `02 TIMER` — Focus / Short / Long Pomodoro timer with LED bar & gentle chime
  - `03 LAUNCH` — Tactile Macro Keypad for apps, folders, URLs, and URI schemes
  - `04 PROCS` — Top processes ledger (sort by CPU / RAM)
  - `05 NET` — Dual-trace Network Oscilloscope + all fixed drive volumes & R/W MB/s
  - `06 MIXER` — 1-click Audio Output Device Switcher + Per-App Volume Mixer
  - `07 SYSTEM` — Power Plan Switcher + Lock, Display Off, Sleep, Settings, Restart Explorer
  - `08 PING` — Live Ping / Average / Jitter / Loss % Oscilloscope + Local IP
  - `09 CLIP` — Event-driven Clipboard History (`WM_CLIPBOARDUPDATE`) + Pinned Snippets
  - `10 CALC` — **Braun ET66** tactile hardware calculator with full keyboard input & `COPY`
  - `11 CAL` — Monthly calendar grid + Deadlines & Countdowns (`D-X` / `TODAY`)

## Keyboard Shortcuts

- `F11` — Toggle borderless fullscreen
- `Esc` — Close Settings / wake OLED Night Clock / collapse Utility Dock / exit fullscreen
- `1`–`5` — Toggle Utility Dock modules `01`–`05` (disabled while typing or using `10 CALC`)

## Build & Install

```powershell
# Full Release build (UI + .NET 8 x64)
.\scripts\build.ps1

# Create Start Menu & Desktop shortcuts with custom icon
.\scripts\install-shortcut.ps1

# Run unit tests
dotnet test .\AuxBay.sln -c Release
```
