# Compila una versión jugable sin ayuda: exe de Windows (en release\ProvingGrounds-unida) y APK de Android.
# Uso (desde la raíz del repo, con los cambios ya en un commit):
#   powershell -ExecutionPolicy Bypass -File tools\release.ps1            # exe + apk
#   powershell -ExecutionPolicy Bypass -File tools\release.ps1 -SoloExe   # solo el exe
# Requisitos: node_modules instalado en el repo; para el APK, JDK 17 y el SDK de Android (ya los tienes) e internet
# la primera vez (descarga Capacitor 6.2 en una carpeta temporal, sin tocar el node_modules del proyecto).
# Cierra el juego antes: si ProvingGrounds.exe está abierto no se puede reemplazar.
param([switch]$SoloExe)
$ErrorActionPreference = "Stop"
$repo = (Resolve-Path "$PSScriptRoot\..").Path
Set-Location $repo
$ver = (Get-Content package.json -Raw | ConvertFrom-Json).version
Write-Host "== Proving Grounds $ver =="
if (Get-Process ProvingGrounds -ErrorAction SilentlyContinue) { throw "Cierra ProvingGrounds.exe antes de compilar." }

# 1. Copia limpia del commit actual (los cambios sin commit NO entran) con el node_modules del repo enlazado
$B = Join-Path $env:TEMP "pg_build"
if (Test-Path $B) { if (Test-Path "$B\node_modules") { cmd /c rmdir "$B\node_modules" }; git worktree remove --force $B; git worktree prune }
git worktree add -q --detach $B HEAD
New-Item -ItemType Junction -Path "$B\node_modules" -Target "$repo\node_modules" | Out-Null
# (voces y voz de la IA no están versionadas: se copian a mano)
foreach ($d in "voces", "ia") { if (Test-Path "assets\sonidos\$d") { Copy-Item -Recurse "assets\sonidos\$d" "$B\assets\sonidos\" } }

# 2. Compilación web
Push-Location $B
npx tsc --noEmit; if ($LASTEXITCODE) { Pop-Location; throw "Errores de TypeScript" }
npx vite build; if ($LASTEXITCODE) { Pop-Location; throw "Falló vite build" }
Pop-Location

# 3. Exe: se sustituye la web dentro del Electron ya empaquetado y se pone la versión
$app = "$repo\release\ProvingGrounds-unida\resources\app"
Remove-Item -Recurse -Force "$app\dist" -Confirm:$false
Copy-Item -Recurse "$B\dist" "$app\dist"
Copy-Item -Force "$repo\desktop\*" "$app\desktop\"
$p = Get-Content "$app\package.json" -Raw
$p = $p -replace '"version":"[0-9.]+"', ('"version":"' + $ver + '"')
[IO.File]::WriteAllText("$app\package.json", $p)
Write-Host "Exe listo: release\ProvingGrounds-unida\ProvingGrounds.exe ($ver)"

# 4. APK de depuración (Capacitor 6.2 en una carpeta aparte)
if (-not $SoloExe) {
  $A = Join-Path $env:TEMP "pg_apk"
  if (Test-Path $A) { Remove-Item -Recurse -Force $A -Confirm:$false }
  New-Item -ItemType Directory $A | Out-Null
  Copy-Item capacitor.config.json $A; Copy-Item -Recurse "$B\dist" "$A\dist"
  Set-Content -Encoding ascii "$A\package.json" ('{"name":"pg-apk","version":"' + $ver + '","private":true}')
  Push-Location $A
  npm install --no-audit --no-fund @capacitor/core@6.2.0 @capacitor/cli@6.2.0 @capacitor/android@6.2.0 @capacitor/app@6.0.2
  npx cap add android; npx cap sync android
  $m = "android\app\src\main\AndroidManifest.xml"
  (Get-Content $m -Raw).Replace("<activity", '<activity android:screenOrientation="sensorLandscape"').Replace("Theme.SplashScreen", "Theme.AppCompat.NoActionBar").Replace("AppTheme.NoActionBarLaunch", "AppTheme.NoActionBar") | Set-Content -Encoding utf8 $m
  $code = [int]($ver.Split(".")[1]) * 100 + [int]($ver.Split(".")[2])
  (Get-Content android\app\build.gradle -Raw) -replace 'versionName "1.0"', ('versionName "' + $ver + '"') -replace 'versionCode 1\b', "versionCode $code" | Set-Content -Encoding utf8 android\app\build.gradle
  Set-Content -Encoding ascii android\local.properties ("sdk.dir=" + ("$env:LOCALAPPDATA\Android\Sdk" -replace '\\', '/'))
  Push-Location android
  .\gradlew.bat assembleDebug --no-daemon -q; $ok = $LASTEXITCODE
  Pop-Location; Pop-Location
  if ($ok) { throw "Falló la compilación del APK" }
  New-Item -ItemType Directory -Force "$repo\release\apk" | Out-Null
  Copy-Item -Force "$A\android\app\build\outputs\apk\debug\app-debug.apk" "$repo\release\apk\ProvingGrounds-$ver-android.apk"
  Write-Host "APK listo: release\apk\ProvingGrounds-$ver-android.apk"
}

# 5. Limpieza de la copia (el enlace primero, para no borrar el node_modules del repo)
cmd /c rmdir "$B\node_modules"
git worktree remove --force $B; git worktree prune
Write-Host "Hecho."
