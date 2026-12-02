# Draws art/fx/seal-win.png: a red seal with the character for "win" cut out of it, so no CJK font is needed at runtime.
# Run on Windows: powershell -File scripts/seal-art.ps1
Add-Type -AssemblyName System.Drawing
$size = 256
$bmp = New-Object System.Drawing.Bitmap($size, $size)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = 'AntiAlias'
$g.TextRenderingHint = 'AntiAlias'
$g.Clear([System.Drawing.Color]::Transparent)

function RoundRect([float]$x, [float]$y, [float]$w, [float]$h, [float]$r) {
	$p = New-Object System.Drawing.Drawing2D.GraphicsPath
	$p.AddArc($x, $y, 2 * $r, 2 * $r, 180, 90)
	$p.AddArc($x + $w - 2 * $r, $y, 2 * $r, 2 * $r, 270, 90)
	$p.AddArc($x + $w - 2 * $r, $y + $h - 2 * $r, 2 * $r, 2 * $r, 0, 90)
	$p.AddArc($x, $y + $h - 2 * $r, 2 * $r, 2 * $r, 90, 90)
	$p.CloseFigure()
	return $p
}

$red = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 178, 24, 30))
$g.FillPath($red, (RoundRect 10 10 236 236 26))

# Everything below cuts through the red: the inner frame, the character and the stamp's grain.
$g.CompositingMode = 'SourceCopy'
$clear = [System.Drawing.Color]::FromArgb(0, 0, 0, 0)
$g.DrawPath((New-Object System.Drawing.Pen($clear, 6)), (RoundRect 28 28 200 200 14))
$font = New-Object System.Drawing.FontFamily('Microsoft JhengHei')
$glyph = New-Object System.Drawing.Drawing2D.GraphicsPath
$format = New-Object System.Drawing.StringFormat
$format.Alignment = 'Center'
$format.LineAlignment = 'Center'
$glyph.AddString([string][char]0x52DD, $font, [int][System.Drawing.FontStyle]::Bold, 168, (New-Object System.Drawing.RectangleF(0, 4, $size, $size)), $format)
$g.FillPath((New-Object System.Drawing.SolidBrush($clear)), $glyph)
$rng = New-Object System.Random(7)
$hole = New-Object System.Drawing.SolidBrush($clear)
for ($i = 0; $i -lt 140; $i++) {
	$edge = $rng.Next(4)
	$t = $rng.Next(10, 246)
	$d = $rng.Next(8, 22)
	switch ($edge) { 0 { $x = $t; $y = $d } 1 { $x = $t; $y = $size - $d } 2 { $x = $d; $y = $t } 3 { $x = $size - $d; $y = $t } }
	$r = $rng.NextDouble() * 3.5 + 0.8
	$g.FillEllipse($hole, [float]($x - $r), [float]($y - $r), [float](2 * $r), [float](2 * $r))
}
for ($i = 0; $i -lt 90; $i++) {
	$r = $rng.NextDouble() * 1.6 + 0.5
	$g.FillEllipse($hole, [float]$rng.Next(14, 242), [float]$rng.Next(14, 242), [float](2 * $r), [float](2 * $r))
}
$g.Dispose()
$bmp.Save((Join-Path $PSScriptRoot '..\art\fx\seal-win.png'), [System.Drawing.Imaging.ImageFormat]::Png)
$bmp.Dispose()
