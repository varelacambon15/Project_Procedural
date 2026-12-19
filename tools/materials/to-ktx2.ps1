<#
.SYNOPSIS
  Convierte los PNG empaquetados (albedo/normal/orm) a KTX2 con toktx de
  KTX-Software, listo para Three.js 0.160 (KTX2Loader):
    albedo  1024^2 sRGB   -> ETC1S   (--encode etc1s --qlevel 200 --assign_oetf srgb)
    normal   512^2 lineal -> ETC1S   (--encode etc1s --qlevel 128 --assign_oetf linear --normal_mode)
    orm     1024^2 lineal -> ETC1S   (--encode etc1s --qlevel 200 --assign_oetf linear)
  Con mipmaps (--genmipmap). SIN --zcmp: toktx prohibe --zcmp con etc1s
  («Only one of '--encode etc1s | --bcmp' and --zcmp can be specified»);
  ETC1S ya lleva BasisLZ integrado.

  OPCION DE COMPRESION ELEGIDA (Paso A, medidas reales M04/PaintedMetal014,
  toktx v4.4.2, objetivo: media <=300 KB/mapa a 1024^2, <=100 KB a 512^2,
  ningun mapa por encima de su objetivo, total 12 materiales << 80 MB):
    albedo1024 ETC1S q200 .......... 239.508 B  (q255: 267.219 / q170: 218.515)
    orm1024    ETC1S q200 .......... 231.300 B  (q255: 252.929 / q170: 210.521)
    normal512  ETC1S q128 nm .......  89.874 B  (q170: 103.517 / q255: 139.309)
    media mapas 1024^2 = 235.404 B <= 300 KB OK; total/material ~0,56 MB.
  OPCIONES MEDIDAS Y RECHAZADAS (M04, mismas PNG de entrada):
    UASTC RDO2+Zstd22 1024^2: albedo 1.172.310 / normal 1.223.959 / orm 1.100.648 B
      -> ~1,2 MB/mapa incumple el tope (12x3 mapas > 36 MB solo en bruto;
         con mipmaps el lote completo superaria 80 MB). Tambien RDO1 orm: 1.195.361 B.
    normal1024 ETC1S q128 nm: 349.239 B (q150: 365.343 / q170: 379.497 / q200: 400.120)
      -> media del material 273 KB cumpliria, pero el mapa individual supera
         300 KB; por eso la normal va a 512^2 (opcion 1 del director: solo
         normales a menor resolucion), donde q128 cumple <=100 KB.
    normal512 UASTC (RDO0,5): 304.040 B y ETC1S q255: 139.309 B -> ambos >100 KB.
  [sin confirmar] Calidad visual de normal 512^2 q128 y transcodificacion
  ETC1S->BC1/BC4 en navegador (RX 580 WebGL2): comportamiento estandar del
  transcoder Basis, no probado en motor en este lote (capturas prohibidas).
  El pack debe entregar la normal a 512^2 (pack-orm --normal-size 512).

.DESCRIPTION
  Uso un material (carpeta con albedo.png/normal.png/orm.png):
    .\to-ktx2.ps1 -InputDir <dir> -OutputDir <dir> [-Material M04]
  Uso por lote (carpetas hijas por material):
    .\to-ktx2.ps1 -InputDir <raiz> -OutputDir <raizKtX2>
  Salida: <OutputDir>\[<mat>\]<mat>_albedo.ktx2, _normal.ktx2, _orm.ktx2.
  Imprime el tamano de cada KTX2 generado.

  HUECO CERRADO «instalador Windows» (tecnico §6.1/§6.2):
  - La rama v5.0 de KTX-Software ELIMINA las herramientas legacy (toktx);
    la ultima v4 estable es v4.4.2. Este script usa toktx (v4) a proposito.
  - Si toktx.exe/toktx no esta en PATH ni en .\bin, descargar el instalador
    oficial v4.4.2 y extraer bin\ SIN instalar en el sistema:
      https://github.com/KhronosGroup/KTX-Software/releases/download/v4.4.2/KTX-Software-4.4.2-Windows-x64.exe
      sha256: 1f323b0fec19794f5e6c0425a61d4b1da396872a10be862d105f4f4b2d2957fe
    Extraccion sin instalar (NSIS): con 7-Zip
      7z x KTX-Software-4.4.2-Windows-x64.exe -o.\bin
    y copiar el contenido de bin\ (toktx.exe + ktx.dll) a esta carpeta bin\.
    Alternativa: instalacion silenciosa a carpeta local
      .\KTX-Software-4.4.2-Windows-x64.exe /S /D=C:\...\tools\materials\bin
  - Los flags de filtro de mipmap (--mip_srgb/--mip_linear) NO se usan: no
    aparecen en la ayuda oficial [tecnico §1.2, sin confirmar]; se deja el
    filtro por defecto de toktx.

.PARAMETER InputDir
  Carpeta con los PNG de UN material, o raiz con una subcarpeta por material.
.PARAMETER OutputDir
  Carpeta de salida para los .ktx2.
.PARAMETER Material
  Nombre/codigo del material (prefijo de salida). Por defecto: nombre de la
  carpeta de entrada.
.PARAMETER ToktxPath
  Ruta a toktx.exe. Por defecto: .\bin\toktx.exe junto a este script, o toktx en PATH.
#>
param(
  [Parameter(Mandatory = $true)][string]$InputDir,
  [Parameter(Mandatory = $true)][string]$OutputDir,
  [string]$Material,
  [string]$ToktxPath,
  [int]$AlbedoQ = 200,
  [int]$NormalQ = 128,
  [int]$OrmQ = 200
)

$ErrorActionPreference = 'Stop'

function Resolve-Toktx {
  if ($ToktxPath) {
    if (Test-Path -LiteralPath $ToktxPath) { return (Resolve-Path -LiteralPath $ToktxPath).Path }
    throw "ToktxPath no existe: $ToktxPath"
  }
  $localBin = Join-Path $PSScriptRoot 'bin\toktx.exe'
  if (Test-Path -LiteralPath $localBin) { return $localBin }
  $cmd = Get-Command toktx -ErrorAction SilentlyContinue
  if ($cmd) { return $cmd.Source }
  throw ("No encuentro toktx.exe. Ponlo en tools\materials\bin\ o en PATH, o pasa -ToktxPath. " +
         "Descarga oficial v4.4.2 (ver cabecera de este script): " +
         "https://github.com/KhronosGroup/KTX-Software/releases/download/v4.4.2/KTX-Software-4.4.2-Windows-x64.exe")
}

function Invoke-Toktx([string]$OutKtX2, [string[]]$CommonArgs, [string]$InPng) {
  # ETC1S ya supercomprime (BasisLZ): NUNCA --zcmp aqui (toktx lo rechaza con etc1s).
  $argsList = @('--t2', '--encode', 'etc1s', '--genmipmap') + $CommonArgs +
              @($OutKtX2, $InPng)
  & $script:ToktxExe @argsList
  if ($LASTEXITCODE -ne 0) { throw "toktx fallo (codigo $LASTEXITCODE) para $OutKtX2" }
  $size = (Get-Item -LiteralPath $OutKtX2).Length
  Write-Host ("  {0}  {1:N0} B" -f (Split-Path -Leaf $OutKtX2), $size)
}

function Convert-Material([string]$MatDir, [string]$MatName, [string]$DestDir) {
  Write-Host "[KTX2] $MatName  <- $MatDir"
  New-Item -ItemType Directory -Force -Path $DestDir | Out-Null
  $albedo = Join-Path $MatDir 'albedo.png'
  $normal = Join-Path $MatDir 'normal.png'
  $orm    = Join-Path $MatDir 'orm.png'
  foreach ($req in @($albedo, $normal, $orm)) {
    if (-not (Test-Path -LiteralPath $req)) { throw "Falta $req (ejecuta pack-orm/stylize antes)" }
  }
  # ETC1S (ver cabecera): albedo sRGB q200, normal lineal q128 + --normal_mode
  # (esperada a 512^2 desde pack-orm), orm lineal q200.
  Invoke-Toktx (Join-Path $DestDir "${MatName}_albedo.ktx2") @('--qlevel', "$AlbedoQ", '--assign_oetf', 'srgb') $albedo
  Invoke-Toktx (Join-Path $DestDir "${MatName}_normal.ktx2") @('--qlevel', "$NormalQ", '--assign_oetf', 'linear', '--normal_mode') $normal
  Invoke-Toktx (Join-Path $DestDir "${MatName}_orm.ktx2")    @('--qlevel', "$OrmQ", '--assign_oetf', 'linear') $orm
}

$script:ToktxExe = Resolve-Toktx
Write-Host "[KTX2] toktx: $script:ToktxExe"

if (Test-Path -LiteralPath (Join-Path $InputDir 'albedo.png')) {
  $name = if ($Material) { $Material } else { Split-Path -Leaf (Resolve-Path -LiteralPath $InputDir).Path }
  Convert-Material $InputDir $name (Join-Path $OutputDir $name)
} else {
  $subs = Get-ChildItem -LiteralPath $InputDir -Directory |
          Where-Object { Test-Path -LiteralPath (Join-Path $_.FullName 'albedo.png') }
  if (-not $subs) { throw "Sin albedo.png en $InputDir ni en sus subcarpetas" }
  foreach ($sub in $subs) {
    Convert-Material $sub.FullName $sub.Name (Join-Path $OutputDir $sub.Name)
  }
}
Write-Host "[DONE] KTX2 generados en $OutputDir"
