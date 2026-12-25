param(
    [string]$PreviewOut = ""
)

$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Drawing

$root = Split-Path -Parent $PSScriptRoot
$outDir = Join-Path $root "src\AuxBay.App\Assets"
New-Item -ItemType Directory -Path $outDir -Force | Out-Null
$icoPath = Join-Path $outDir "auxbay.ico"

function New-RoundedRectPath([float]$x, [float]$y, [float]$w, [float]$h, [float]$r) {
    $path = New-Object System.Drawing.Drawing2D.GraphicsPath
    if ($r -le 0.5) {
        $path.AddRectangle([System.Drawing.RectangleF]::new($x, $y, $w, $h))
        return $path
    }
    $d = [Math]::Min($r * 2, [Math]::Min($w, $h))
    $path.AddArc($x, $y, $d, $d, 180, 90)
    $path.AddArc($x + $w - $d, $y, $d, $d, 270, 90)
    $path.AddArc($x + $w - $d, $y + $h - $d, $d, $d, 0, 90)
    $path.AddArc($x, $y + $h - $d, $d, $d, 90, 90)
    $path.CloseFigure()
    return $path
}

function Render-AuxBayBitmap([int]$sz) {
    $bmp = New-Object System.Drawing.Bitmap($sz, $sz, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.Clear([System.Drawing.Color]::Transparent)

    $s = $sz / 256.0

    if ($sz -le 24) {
        # Pixel-snapped crisp geometry for 16px / 24px System Tray
        $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::None
        $bChassis = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(13, 14, 16))
        $bRim = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(48, 53, 64), 1)
        $bOled = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(5, 6, 7))
        $bOrange = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 79, 0))
        $bChalk = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(239, 236, 230))

        $g.FillRectangle($bChassis, 0, 0, $sz, $sz)
        $g.DrawRectangle($bRim, 0, 0, $sz - 1, $sz - 1)

        $pad = [Math]::Max(2, [int][Math]::Round($sz * 0.125))
        $innerH = $sz - 2 * $pad
        $leftW = [int][Math]::Round(($sz - 2 * $pad) * 0.54)
        $gap = [Math]::Max(1, [int][Math]::Round($sz * 0.06))
        $rightX = $pad + $leftW + $gap
        $rightW = ($sz - $pad) - $rightX

        # Left dark OLED bay + chalk bar
        $g.FillRectangle($bOled, $pad, $pad, $leftW, $innerH)
        $barY = $pad + [int][Math]::Round($innerH * 0.45)
        $barH = [Math]::Max(2, [int][Math]::Round($sz * 0.12))
        $g.FillRectangle($bChalk, $pad + 1, $barY, [Math]::Max(2, $leftW - 2), $barH)

        # Right Signal Orange Aux Bay + bottom chalk pip
        $g.FillRectangle($bOrange, $rightX, $pad, $rightW, $innerH)
        if ($rightW -ge 3) {
            $pipH = [Math]::Max(2, [int][Math]::Round($sz * 0.12))
            $g.FillRectangle($bChassis, $rightX + 1, $pad + $innerH - $pipH - 1, $rightW - 2, $pipH)
        }

        $bChassis.Dispose(); $bRim.Dispose(); $bOled.Dispose(); $bOrange.Dispose(); $bChalk.Dispose()
    }
    else {
        $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
        $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality

        # Outer Matte Carbon Chassis
        $outerPath = New-RoundedRectPath (6 * $s) (6 * $s) (244 * $s) (244 * $s) (22 * $s)
        $bChassis = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(13, 14, 16))
        $g.FillPath($bChassis, $outerPath)

        $rimBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
            [System.Drawing.PointF]::new(0, 0),
            [System.Drawing.PointF]::new(0, $sz),
            [System.Drawing.Color]::FromArgb(56, 62, 74),
            [System.Drawing.Color]::FromArgb(26, 29, 36)
        )
        $rimPen = New-Object System.Drawing.Pen($rimBrush, [float][Math]::Max(1.2, 5 * $s))
        $g.DrawPath($rimPen, $outerPath)

        # Inner plate
        $platePath = New-RoundedRectPath (14 * $s) (14 * $s) (228 * $s) (228 * $s) (16 * $s)
        $bPlate = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(18, 19, 22))
        $g.FillPath($bPlate, $platePath)

        # Left Recessed OLED Bay
        $oledPath = New-RoundedRectPath (28 * $s) (30 * $s) (122 * $s) (196 * $s) (8 * $s)
        $bOled = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(5, 6, 7))
        $pOled = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(34, 37, 44), [float][Math]::Max(1.0, 3 * $s))
        $g.FillPath($bOled, $oledPath)
        $g.DrawPath($pOled, $oledPath)

        # Calibrated graticule lines (>= 64px)
        if ($sz -ge 64) {
            $pGrid = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(24, 27, 34), [float][Math]::Max(1.0, 2 * $s))
            foreach ($gy in @(78, 128, 178)) {
                $g.DrawLine($pGrid, [float](36 * $s), [float]($gy * $s), [float](142 * $s), [float]($gy * $s))
            }
            $pGrid.Dispose()
        }

        # Top micro indicators & bottom LED segments
        $bChalk = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(239, 236, 230))
        $bMuted = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(94, 99, 110))
        $bGreen = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(47, 214, 123))
        $bOrange = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 79, 0))
        $bOff = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(27, 30, 37))

        if ($sz -ge 48) {
            $g.FillRectangle($bChalk, [float](42 * $s), [float](48 * $s), [float](24 * $s), [float](8 * $s))
            $g.FillRectangle($bMuted, [float](72 * $s), [float](48 * $s), [float](14 * $s), [float](8 * $s))
            $g.FillRectangle($bGreen, [float](42 * $s), [float](196 * $s), [float](16 * $s), [float](12 * $s))
            $g.FillRectangle($bGreen, [float](62 * $s), [float](196 * $s), [float](16 * $s), [float](12 * $s))
            $g.FillRectangle($bChalk, [float](82 * $s), [float](196 * $s), [float](16 * $s), [float](12 * $s))
            $g.FillRectangle($bOrange, [float](102 * $s), [float](196 * $s), [float](16 * $s), [float](12 * $s))
            $g.FillRectangle($bOff, [float](122 * $s), [float](196 * $s), [float](14 * $s), [float](12 * $s))
        }

        # Crisp Oscilloscope Trace
        $pTrace = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(239, 236, 230), [float][Math]::Max(1.8, 6 * $s))
        $pTrace.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Miter
        $pts = @(
            [System.Drawing.PointF]::new(38 * $s, 154 * $s),
            [System.Drawing.PointF]::new(62 * $s, 154 * $s),
            [System.Drawing.PointF]::new(74 * $s, 104 * $s),
            [System.Drawing.PointF]::new(90 * $s, 142 * $s),
            [System.Drawing.PointF]::new(106 * $s, 96 * $s),
            [System.Drawing.PointF]::new(120 * $s, 130 * $s),
            [System.Drawing.PointF]::new(140 * $s, 118 * $s)
        )
        $g.DrawLines($pTrace, $pts)
        $dotR = [float][Math]::Max(1.6, 5 * $s)
        $g.FillEllipse($bOrange, [float](140 * $s - $dotR), [float](118 * $s - $dotR), $dotR * 2, $dotR * 2)

        # Right Signature Signal Orange Aux Bay
        $auxPath = New-RoundedRectPath (164 * $s) (30 * $s) (64 * $s) (196 * $s) (8 * $s)
        $auxGrad = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
            [System.Drawing.PointF]::new(164 * $s, 30 * $s),
            [System.Drawing.PointF]::new(164 * $s, 226 * $s),
            [System.Drawing.Color]::FromArgb(255, 94, 20),
            [System.Drawing.Color]::FromArgb(230, 66, 0)
        )
        $g.FillPath($auxGrad, $auxPath)

        # Tactile Slots inside Aux Bay
        $g.FillRectangle($bChassis, [float](180 * $s), [float](50 * $s), [float](32 * $s), [float](10 * $s))
        if ($sz -ge 48) {
            $bSemi = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(140, 13, 14, 16))
            $g.FillRectangle($bSemi, [float](180 * $s), [float](70 * $s), [float](20 * $s), [float](6 * $s))
            $bSemi.Dispose()
        }
        $g.FillRectangle($bChassis, [float](184 * $s), [float](188 * $s), [float](24 * $s), [float](20 * $s))
        if ($sz -ge 48) {
            $g.FillRectangle($bChalk, [float](191 * $s), [float](195 * $s), [float](10 * $s), [float](6 * $s))
        }

        $outerPath.Dispose(); $platePath.Dispose(); $oledPath.Dispose(); $auxPath.Dispose()
        $bChassis.Dispose(); $rimBrush.Dispose(); $rimPen.Dispose(); $bPlate.Dispose()
        $bOled.Dispose(); $pOled.Dispose(); $bChalk.Dispose(); $bMuted.Dispose()
        $bGreen.Dispose(); $bOrange.Dispose(); $bOff.Dispose(); $pTrace.Dispose(); $auxGrad.Dispose()
    }

    $g.Dispose()
    return $bmp
}

$sizes = @(16, 24, 32, 48, 64, 128, 256)
$pngBytes = @()
$rendered = @{}

foreach ($sz in $sizes) {
    $bmp = Render-AuxBayBitmap $sz
    $rendered[$sz] = $bmp
    $ms = New-Object System.IO.MemoryStream
    $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
    $pngBytes += ,$ms.ToArray()
    $ms.Dispose()
}

# Write multi-resolution PNG-in-ICO
$fs = [System.IO.File]::Create($icoPath)
$bw = New-Object System.IO.BinaryWriter($fs)
$bw.Write([uint16]0)
$bw.Write([uint16]1)
$bw.Write([uint16]$sizes.Count)

$offset = 6 + (16 * $sizes.Count)
for ($i = 0; $i -lt $sizes.Count; $i++) {
    $sz = $sizes[$i]
    $dim = if ($sz -ge 256) { [byte]0 } else { [byte]$sz }
    $bw.Write($dim)
    $bw.Write($dim)
    $bw.Write([byte]0)
    $bw.Write([byte]0)
    $bw.Write([uint16]1)
    $bw.Write([uint16]32)
    $bw.Write([uint32]$pngBytes[$i].Length)
    $bw.Write([uint32]$offset)
    $offset += $pngBytes[$i].Length
}
for ($i = 0; $i -lt $sizes.Count; $i++) {
    $bw.Write($pngBytes[$i])
}
$bw.Dispose()
$fs.Dispose()

if (-not [string]::IsNullOrWhiteSpace($PreviewOut)) {
    # Composite preview strip: 256 + 64 + 32 + 16 on dark & light swatches
    $prev = New-Object System.Drawing.Bitmap(460, 300)
    $pg = [System.Drawing.Graphics]::FromImage($prev)
    $pg.Clear([System.Drawing.Color]::FromArgb(20, 22, 26))
    $pg.DrawImage($rendered[256], 20, 22, 256, 256)
    $pg.DrawImage($rendered[64], 304, 30, 64, 64)
    $pg.DrawImage($rendered[48], 386, 38, 48, 48)
    $pg.DrawImage($rendered[32], 304, 126, 32, 32)
    $pg.DrawImage($rendered[24], 354, 130, 24, 24)
    $pg.DrawImage($rendered[16], 396, 134, 16, 16)
    # Light background check box
    $bLight = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(236, 236, 238))
    $pg.FillRectangle($bLight, 300, 190, 140, 88)
    $pg.DrawImage($rendered[48], 314, 210, 48, 48)
    $pg.DrawImage($rendered[32], 376, 218, 32, 32)
    $pg.DrawImage($rendered[16], 416, 226, 16, 16)
    $bLight.Dispose()
    $pg.Dispose()
    $prev.Save($PreviewOut, [System.Drawing.Imaging.ImageFormat]::Png)
    $prev.Dispose()
}

foreach ($bmp in $rendered.Values) { $bmp.Dispose() }

Write-Output "GENERATED_ICO=$icoPath SIZE=$((Get-Item $icoPath).Length)"
