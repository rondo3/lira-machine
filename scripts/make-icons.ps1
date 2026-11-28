# Generates the app icons (PNG) with System.Drawing (Windows PowerShell).
# Usage: powershell -ExecutionPolicy Bypass -File scripts\make-icons.ps1
Add-Type -AssemblyName System.Drawing

$out = Join-Path $PSScriptRoot '..\public\icons'
New-Item -ItemType Directory -Force $out | Out-Null

function Get-Brush([string]$hex) {
  return New-Object System.Drawing.SolidBrush ([System.Drawing.ColorTranslator]::FromHtml($hex))
}

function New-Icon([int]$size, [string]$name, [double]$pad) {
  $bmp = New-Object System.Drawing.Bitmap $size, $size
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias

  # Background (beige, full bleed so maskable crops are safe)
  $g.FillRectangle((Get-Brush '#F6F3EC'), 0, 0, $size, $size)

  # Draw a 100x100 design, inset by pad
  $k = $size * (1 - 2 * $pad) / 100.0
  $o = $size * $pad

  $leafBack = Get-Brush '#4E8F45'
  $leaf = Get-Brush '#6BAF5B'
  $leafLight = Get-Brush '#8CC97A'
  $gold = Get-Brush '#E2A72E'
  $navy = Get-Brush '#1B2230'
  $beige = Get-Brush '#F6F3EC'
  $trunk = Get-Brush '#8A5A3B'

  # Trunk
  $g.FillRectangle($trunk, [float]($o + 45 * $k), [float]($o + 40 * $k), [float](10 * $k), [float](26 * $k))
  # Leaves (back outline, then front)
  foreach ($e in @(@(22, 24, 30), @(48, 24, 30), @(30, 8, 40))) {
    $g.FillEllipse($leafBack, [float]($o + ($e[0] - 1.5) * $k), [float]($o + ($e[1] - 1.5) * $k), [float](($e[2] + 3) * $k), [float](($e[2] + 3) * $k))
  }
  $g.FillEllipse($leaf, [float]($o + 22 * $k), [float]($o + 24 * $k), [float](30 * $k), [float](30 * $k))
  $g.FillEllipse($leafLight, [float]($o + 48 * $k), [float]($o + 24 * $k), [float](30 * $k), [float](30 * $k))
  $g.FillEllipse($leaf, [float]($o + 30 * $k), [float]($o + 8 * $k), [float](40 * $k), [float](40 * $k))
  # Fruits
  foreach ($f in @(@(38, 18), @(55, 16), @(46, 30), @(29, 36), @(63, 36), @(50, 44))) {
    $g.FillEllipse($gold, [float]($o + $f[0] * $k), [float]($o + $f[1] * $k), [float](7 * $k), [float](7 * $k))
  }
  # Pot
  $pts = [System.Drawing.PointF[]]@(
    (New-Object System.Drawing.PointF ([float]($o + 26 * $k)), ([float]($o + 66 * $k))),
    (New-Object System.Drawing.PointF ([float]($o + 74 * $k)), ([float]($o + 66 * $k))),
    (New-Object System.Drawing.PointF ([float]($o + 68 * $k)), ([float]($o + 93 * $k))),
    (New-Object System.Drawing.PointF ([float]($o + 32 * $k)), ([float]($o + 93 * $k)))
  )
  $g.FillPolygon($navy, $pts)
  $g.FillRectangle($gold, [float]($o + 23 * $k), [float]($o + 61 * $k), [float](54 * $k), [float](7 * $k))
  # Face
  if ($size -ge 64) {
    $g.FillEllipse($beige, [float]($o + 40 * $k), [float]($o + 75 * $k), [float](4.5 * $k), [float](4.5 * $k))
    $g.FillEllipse($beige, [float]($o + 55.5 * $k), [float]($o + 75 * $k), [float](4.5 * $k), [float](4.5 * $k))
    $pen = New-Object System.Drawing.Pen ([System.Drawing.ColorTranslator]::FromHtml('#F6F3EC')), ([float](2.2 * $k))
    $pen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
    $pen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
    $g.DrawArc($pen, [float]($o + 45 * $k), [float]($o + 78 * $k), [float](10 * $k), [float](6 * $k), [float]20, [float]140)
  }

  $bmp.Save((Join-Path $out $name), [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose()
  $bmp.Dispose()
}

New-Icon 192 'icon-192.png' 0.04
New-Icon 512 'icon-512.png' 0.04
New-Icon 512 'icon-maskable-512.png' 0.14
New-Icon 180 'apple-touch-icon.png' 0.06
New-Icon 32 'favicon-32.png' 0.0
Get-ChildItem $out | Select-Object Name, Length
