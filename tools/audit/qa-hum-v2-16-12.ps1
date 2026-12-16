# QA por pixeles de la hoja de humanoides 16-12 (brillo, sd, MAD vs E-modelos-despues.png).
# Pixelado en C# compilado (Add-Type): PowerShell puro sobre 3,5 M pixeles era lento y se comia los errores.
param(
  [Parameter(Mandatory=$true)][string]$Man,
  [Parameter(Mandatory=$true)][string]$NewPng,
  [Parameter(Mandatory=$true)][string]$OldPng,
  [string]$NewSec = 'after-v2',
  [string]$OldSec = 'after-hum'
)
$src = @"
using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;
public class Img {
  public int W, H, Stride; public byte[] Buf;
  public static Img Load(string path) {
    using (Bitmap b = new Bitmap(path)) {
      Rectangle r = new Rectangle(0, 0, b.Width, b.Height);
      BitmapData d = b.LockBits(r, ImageLockMode.ReadOnly, PixelFormat.Format24bppRgb);
      Img im = new Img(); im.W = b.Width; im.H = b.Height; im.Stride = d.Stride;
      im.Buf = new byte[d.Stride * b.Height];
      Marshal.Copy(d.Scan0, im.Buf, 0, im.Buf.Length);
      b.UnlockBits(d);
      return im;
    }
  }
  public double Lum(int x, int y) { int i = y * Stride + x * 3; return 0.0722 * Buf[i] + 0.7152 * Buf[i + 1] + 0.2126 * Buf[i + 2]; }
  public double[] Stats(int x, int y, int w, int h) {
    double s = 0, s2 = 0; long n = 0;
    for (int yy = y; yy < y + h; yy++) { int base_ = yy * Stride + x * 3;
      for (int xx = 0; xx < w; xx++) { int i = base_ + xx * 3;
        double l = 0.0722 * Buf[i] + 0.7152 * Buf[i + 1] + 0.2126 * Buf[i + 2];
        s += l; s2 += l * l; n++; } }
    double mean = s / n;
    return new double[] { Math.Round(mean, 1), Math.Round(Math.Sqrt(Math.Max(0, s2 / n - mean * mean)), 1) };
  }
  public static double MAD(Img a, int ax, int ay, Img b, int bx, int by, int w, int h) {
    double s = 0; long n = 0;
    for (int j = 0; j < h; j += 2) for (int i = 0; i < w; i += 2) {
      s += Math.Abs(a.Lum(ax + i, ay + j) - b.Lum(bx + i, by + j)); n++; }
    return Math.Round(s / n, 2);
  }
}
"@
Add-Type -TypeDefinition $src -ReferencedAssemblies System.Drawing
$m = Get-Content $Man -Raw -Encoding UTF8 | ConvertFrom-Json
$new = $m.$NewSec; $old = $m.$OldSec
if (-not $new -or -not $old) { Write-Error "manifiesto sin secciones ($NewSec=$($null -ne $new) $OldSec=$($null -ne $old))"; exit 1 }
 $IM = [Img]::Load($NewPng); $OM = [Img]::Load($OldPng)
"nueva $($new.W)x$($new.H) png $($IM.W)x$($IM.H) · antes $($old.W)x$($old.H) png $($OM.W)x$($OM.H)"
if ($IM.W -ne $new.W -or $IM.H -ne $new.H) { Write-Error 'PNG nueva no cuadra con el manifiesto'; exit 1 }
$x0 = 14; $cw = 348; $ch = 372; $gap = 10; $rowH = 414; $top0 = 52; $views = @('front','threequarter','profile')
$oldIdx = @{}; for ($i = 0; $i -lt $old.rows.Count; $i++) { $oldIdx[$old.rows[$i].eNum] = @{ row = $old.rows[$i]; y = $top0 + $i * $rowH } }
function Get-Rect($row, $vi, $rowY) {
  $vm = $row.views.($views[$vi]); if (-not $vm -or -not $vm.dbg -or -not $vm.dbg.dw) { return $null }
  $cellX = $x0 + $vi * ($cw + $gap); $dw = [int]$vm.dbg.dw; $dh = [int]$vm.dbg.dh; $my = [int]$vm.dbg.my
  $dx = $cellX + [math]::Round(($cw - $dw) / 2); $dy = $rowY + 30 + [math]::Round(($ch - $dh) / 2)
  $h = $dy + $dh - $my; if ($dw -lt 12 -or $h -lt 12) { return $null }
  return @{ rx = $dx - $cellX; ry = $my - $rowY; w = $dw; h = $h }
}
$out = @()
for ($ri = 0; $ri -lt $new.rows.Count; $ri++) {
  $row = $new.rows[$ri]; $rowY = $top0 + $ri * $rowH; $cellX0 = $x0 + $ri * 0
  for ($vi = 0; $vi -lt 3; $vi++) {
    $cellX = $x0 + $vi * ($cw + $gap)
    $rn = Get-Rect $row $vi $rowY
    if (-not $rn) { $out += [pscustomobject]@{ e=$row.eNum; kind=$row.kind; view=$views[$vi]; lum=-1; sd=-1; mad=-1; nota='sin celda' }; continue }
    $st = $IM.Stats($cellX + $rn.rx, $rowY + $rn.ry, $rn.w, $rn.h)
    $o = $oldIdx[$row.eNum]; $mad = -2
    if ($o) {
      $ro = Get-Rect $o.row $vi $o.y
      if ($ro) {
        # solapamiento en coordenadas relativas a la celda (misma columna en ambas hojas)
        $x = [math]::Max($rn.rx, $ro.rx); $y = [math]::Max($rn.ry, $ro.ry)
        $xe = [math]::Min($rn.rx + $rn.w, $ro.rx + $ro.w); $ye = [math]::Min($rn.ry + $rn.h, $ro.ry + $ro.h)
        $wd = $xe - $x; $hd = $ye - $y
        if ($wd -ge 40 -and $hd -ge 40) {
          $mad = [Img]::MAD($IM, $cellX + $x, $rowY + $y, $OM, $cellX + $x, $o.y + $y, $wd, $hd)
        } else { $mad = -3 }
      } else { $mad = -3 }
    }
    $nota = ''
    if ($st[0] -lt 8 -or $st[1] -lt 3) { $nota += 'VACIA/NEGRA ' }
    if ($mad -ge 0 -and $mad -le 2) { $nota += 'IGUAL-ANTES ' }
    $out += [pscustomobject]@{ e=$row.eNum; kind=$row.kind; view=$views[$vi]; lum=$st[0]; sd=$st[1]; mad=$mad; nota=$nota.Trim() }
  }
}
$out | ForEach-Object { '{0} {1,-10} {2,-12} lum={3,6} sd={4,6} MAD={5,6} {6}' -f $_.e, $_.kind, $_.view, $_.lum, $_.sd, $_.mad, $_.nota }
$ok = @($out | Where-Object { $_.lum -ge 0 })
$cmp = @($ok | Where-Object { $_.mad -ge 0 })
'resumen: celdas={0} comparadas={1} · lum min/max {2}/{3} · sd min {4} · MAD min/max {5}/{6} · fuera de umbral: {7}' -f `
  $ok.Count, $cmp.Count, ($ok | Measure-Object lum -Minimum).Minimum, ($ok | Measure-Object lum -Maximum).Maximum, `
  ($ok | Measure-Object sd -Minimum).Minimum, ($cmp | Measure-Object mad -Minimum).Minimum, ($cmp | Measure-Object mad -Maximum).Maximum, `
  (@($out | Where-Object { $_.nota }).Count)
$out | ConvertTo-Json -Compress | Set-Content -Encoding UTF8 ($NewPng + '.qa.json')

