# AuxBay

Lightweight, zero-stutter Windows second-monitor all-in-one dashboard built with **.NET 8 (WPF + WebView2)** and **React 19 + TypeScript + Vite**.

## Features

- **Low-overhead hardware telemetry (no Admin rights required)**:
  - **NVIDIA GPU** directly via `nvml.dll` P/Invoke (Load %, VRAM, Temp °C, Fan %, Power W / Limit W, Core & Memory Clock, 60-sample sparkline) with `nvidia-smi` fallback.
  - **CPU** total + per-core utilization via `NtQuerySystemInformation` (`ntdll.dll`).
  - **RAM** via `GlobalMemoryStatusEx` (`kernel32.dll`).
  - **Network** live download/upload throughput + active adapter info.
  - **Disk** fixed-drive capacity bars + live read/write throughput.
  - **Top Processes** sortable by CPU or RAM.
- **Everyday second-monitor hub**:
  - **Clock & Uptime** (12h/24h toggle).
  - **Weather** via keyless Open-Meteo (city search, cached 20 minutes).
  - **Now Playing** via WinRT SMTC (Spotify, Chrome/Edge YouTube, VLC, etc.) with cover art and media controls.
  - **Volume & Mute** via Windows Core Audio COM (`IAudioEndpointVolume`).
  - **Pomodoro / Focus Timer** with optional gentle completion chime.
  - **Quick Launcher** for apps, folders, URLs, and URI schemes (`steam://`, `discord://`).
  - **Notes & To-Do** auto-saving scratchpad + checklist (full Thai & English support).
- **Multi-monitor & gaming aware**:
  - Remembers last monitor, 1-click monitor switcher (`M1` / `M2`), borderless fullscreen (`F11`), Always-on-Top pin, System Tray icon, and optional Auto-Start with Windows (`HKCU\...\Run`).
  - **Auto Gaming / Eco Mode** detects D3D fullscreen games via `SHQueryUserNotificationState`, throttling polling from `1s` to `3s` and disabling CSS animations.
  - **Thermal & RAM Alerts** with customizable thresholds.
  - **Smart Bento Grid** with 3 presets (`Balanced`, `Gaming`, `Focus`), landscape 12-col / portrait 4-col reflow, and drag-to-reorder Customize Mode.
  - **4 Obsidian Precision Accent Themes**: Signal Ice, Amber Instrument, Phosphor Mint, Crimson Studio.

## Keyboard Shortcuts

- `F11` — Toggle borderless fullscreen on current monitor
- `Esc` — Exit fullscreen or close Settings / Customize panel

## Build & Run

### Full Release Build
```powershell
.\scripts\build.ps1
```

### Run Release App
```powershell
.\src\AuxBay.App\bin\x64\Release\net8.0-windows10.0.19041.0\AuxBay.App.exe
```

### Run UI Standalone (Browser Mock Mode)
```powershell
cd ui
npm install
npm run dev
```

### Run Backend + UI Dev Mode
Start `npm run dev` in `ui/`, then run:
```powershell
dotnet run --project .\src\AuxBay.App -- --dev
```

### Run Unit Tests
```powershell
dotnet test .\AuxBay.sln -c Release
```
