# Changelog

All notable changes to **AuxBay** are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2026-12-26

### Added
- **Industrial Hardware Instrument UI (Matte Carbon + Signal Orange)** inspired by Teenage Engineering, Braun, and Nothing, with bundled offline `Space Grotesk` and `IBM Plex Mono` fonts and 4 switchable signal accents (`Orange`, `Red`, `Cyan`, `Amber`).
- **Native WPF Top Bezel (`36px`)** using `SingleBorderWindow` + `WindowChrome`:
  - True `PerMonitorV2` Mixed-DPI crispness across `2K 125%` and `4K 200%` monitors with 2-phase DPI-aware monitor switching (`M1`/`M2`).
  - Restore Down / Maximize (`☐` ↔ `❐`) with native **Windows 11 Snap Layouts** hover flyout (`WM_NCHITTEST` `HTMAXBUTTON`), double-click maximize, Aero Snap, `PIN` (Always on Top), `F11` borderless fullscreen, and System Tray icon.
  - **OLED Night / Dimmer Mode (`DIM`)** cycling `Normal` → `Dim 45%` → `OLED Night Clock` (pure `#000000` with 60s pixel-shift burn-in protection).
- **Dual-Hero Telemetry (`SYS-01`)**:
  - **NVIDIA GPU** direct P/Invoke via `nvml.dll` (Load %, Temp °C, Power W / Limit W, Core Clock MHz, Fan %, VRAM, 24-seg LED meter) with `nvidia-smi` fallback.
  - **CPU** total % + per-core utilization (`NtQuerySystemInformation`), live GHz, per-core LED strip, and **Smart Hybrid CPU Temperature** (auto HWiNFO64 shared memory without Admin + built-in `LibreHardwareMonitorLib` via 1-click `TEMP [ADMIN]`).
  - Calibrated **Dual-Trace Oscilloscope** (`GPU` vs `CPU`) with crisp HTML axis labels.
  - **4 Always-Visible System Meter Rails**: `VRAM`, `RAM`, `NET ↓/↑`, and click-to-cycle `DISK` (`C: → D: → E: → F:`).
- **Chrono, Weather & Transport (`CLK-02` / `AUD-03`)**:
  - Large clock (`12h`/`24h`), uptime, and keyless Open-Meteo weather with city search.
  - WinRT SMTC Now Playing with cover art, live timeline progress bar (`MM:SS / MM:SS`), tactile transport keycaps, and pointer-draggable **Vertical Mixer Fader** (`MUTE` LED).
- **Collapsible 11-Module Bottom Utility Dock** (customizable in Settings):
  - `01 TASKS` (checklist + auto-saving Thai/English scratchpad)
  - `02 TIMER` (Focus / Short / Long Pomodoro timer with LED bar & gentle chime)
  - `03 LAUNCH` (Macro Keypad for apps, folders, URLs, and URI schemes)
  - `04 PROCS` (Top processes ledger sortable by CPU / RAM)
  - `05 NET` (Dual-trace Network Oscilloscope + all drive volumes & R/W MB/s)
  - `06 MIXER` (1-click Audio Output Device Switcher + Per-App Volume Mixer)
  - `07 SYSTEM` (Power Plan Switcher + Lock, Display Off, Sleep, Settings, Restart Explorer)
  - `08 PING` (Live Ping / Average / Jitter / Loss % Oscilloscope + Local IP)
  - `09 CLIP` (Zero-polling Clipboard History via `WM_CLIPBOARDUPDATE` + Pinned Snippets)
  - `10 CALC` (Braun ET66 tactile hardware calculator with full keyboard input & `COPY`)
  - `11 CAL` (Monthly calendar grid + Deadlines & Countdowns)
- **Auto Gaming / Eco Mode**: Automatically detects D3D fullscreen games via `SHQueryUserNotificationState`, throttling polling from `1 Hz` to `3s` and disabling UI transitions.
- **Split Dual-Bay Monolith Brand Mark** (`auxbay-logo.svg`, 7-size `auxbay.ico`, Start Menu & Desktop shortcut installer, and bespoke zero-dependency Braun / Stereo Deck SVG icon library).
