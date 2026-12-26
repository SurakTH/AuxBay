# Changelog

All notable changes to **AuxBay** are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.1.0] - 2026-12-26

### Added
- **Minimal Vector Top Bezel Icons**: Replaced text chips (`PIN`, `DIM`, `F11`, `SET`) with uniform monochrome vector icons (pushpin, moon with active mode pip, expand/exit fullscreen, and 8-tooth precision gear) with dynamic tooltips.
- **Chrono & Weather Forecast Upgrades (`CLK-02`)**: Capped vertical height to eliminate empty voids, added a **7-day week strip** + **`DAY XX%`** progress bar, and extended Open-Meteo single-request polling with **Hi/Lo**, **Rain %**, and **4 upcoming 3-hour forecast slots**.
- **Always-Visible Inline `APP MIXER` (`AUD-03`)**: Kept the compact per-app audio mixer live and scrollable beneath `PREV / PLAY / NEXT` even when the Bottom Utility Dock is expanded.
- **`12 QR` Utility Dock Module (Offline Decoder & Generator)**:
  - **`12A // QR DECODER`**: Decodes QR codes 100% offline via `jsqr` from `Ctrl+V` (`Win+Shift+S` snips), native Windows Clipboard image paste button (`clipboard:readImage`), Drag & Drop, or File Picker — with **COPY**, **OPEN URL**, **TO GEN →**, and recent history.
  - **`12B // QR GENERATOR`**: Generates high-contrast scannable QR codes offline via `qrcode` inside a white quiet-zone plate.
- **`SYS-01` Selectable Graph Modes**: Added a persisted 3-way toggle (`DUAL` | `GPU` | `CPU CORES`) featuring a Task Manager–style OLED multi-core waveform matrix for every logical CPU thread.
- **Clickable `NET` Interface Switcher**: Clicking the `NET` rail (or `NIC` chip in `05 NET`) cycles `AUTO → 1/N`, persists the selection, and syncs the `05 NET` oscilloscope trace.
- **HWiNFO64 Gadget Registry & `TEMP ?` Setup Guide**: Added zero-admin `HKCU\SOFTWARE\HWiNFO64\VSB` support (never hits HWiNFO Free's 12-hour Shared Memory timeout) plus a live diagnostic `TEMP ?` setup modal.

### Changed
- **Defender-Safe Built-In Sensor**: Upgraded `LibreHardwareMonitorLib` from `0.9.4` to **`0.9.6`** (Microsoft-signed **PawnIO**), completely removing the legacy `WinRing0x64.sys` driver flagged by Windows Defender (`0` `WinRing0` files in Release builds).

### Fixed
- **`AUTO` 16:9 Cover Art Detection**: Fixed synchronous `data:` URL `useEffect` race condition and added offscreen canvas symmetric top/bottom letterbox detection so `4:3` and `1:1`-padded YouTube thumbnails automatically expand to full-bleed `16:9`.
- **12 Audited Stability & Accuracy Fixes** (`ecfe027`): Media timeline stutter & Base64 IPC flood, 4K 200% Restore Down DPI shrink, missing CPU thermal alert on Top Bezel, HWiNFO64 shared-memory struct offsets, `state:save` overwriting `DimMode`/`AutoStart`, `PingMonitorService` concurrent host-switch race, non-NVIDIA `nvidia-smi` fallback backoff, UAC cancel mutex reacquisition, per-app mixer slider debouncing, Pomodoro `AudioContext` leak + live collapsed countdown, virtual NIC double-counting, and tray icon handle disposal.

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
