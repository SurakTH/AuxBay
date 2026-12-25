# Contributing to AuxBay

Thanks for your interest in improving **AuxBay**!

## Prerequisites

- Windows 10 (19041+) or Windows 11 (x64)
- [.NET 8 SDK](https://dotnet.microsoft.com/download/dotnet/8.0)
- [Node.js 20+](https://nodejs.org/)
- Microsoft Edge WebView2 Runtime (pre-installed on Windows 11)

## Local Development

### 1. Run Frontend in Dev Mode (Browser Mock Mode)
You can develop and preview the React UI standalone with live mock telemetry:

```powershell
cd ui
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

### 2. Run Full Desktop App Connected to Vite Dev Server
Keep `npm run dev` running in `ui/`, then in a second terminal:

```powershell
dotnet run --project .\src\AuxBay.App -- --dev
```

DevTools are automatically enabled in `--dev` mode.

### 3. Full Release Build & Tests
```powershell
.\scripts\build.ps1
dotnet test .\AuxBay.sln -c Release
```

## Guidelines

- **Performance first**: AuxBay runs beside games on secondary monitors. Avoid continuous `requestAnimationFrame` loops, heavy CSS `backdrop-filter: blur()`, or spawning child processes on every telemetry tick.
- **Zero external icon packs**: Add any new SVG glyphs to `ui/src/components/icons/HardwareIcons.tsx` following the `16×16` square-cap / miter-join (`1.5px` stroke) Braun hardware aesthetic.
- **Mixed-DPI safety**: Always test window sizing and bezel rendering across different DPI scaling factors (e.g., `125%` and `200%`).
- **Pull requests**: Make sure `npm run typecheck`, `npm run build`, and `dotnet test .\AuxBay.sln -c Release` all pass with `0` warnings and `0` errors before opening a PR.
