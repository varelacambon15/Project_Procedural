# Auditoría de ambiente del hub (17/12/2026)

Alcance: pasos 06 (campo de tiro y recepción), 17 (gradación de ambiente por zona en el hub) y 07 (barrido holográfico de materialización de sala). Rama `sonnet/ambiente-hub-17-12` desde `ee3469e`; los números de línea son los del árbol tras los commits `256d25c`, `3301543` y `8563286`.

Método y límites:

- Validación estática con `npx tsc --noEmit` y tests puros con Vitest (`--minWorkers=1 --maxWorkers=2`), 17 archivos / 71 tests en verde.
- No se lanzó Chrome ni se abrieron capturas en esta máquina; no hay medida de draw calls en navegador. El coste de abajo es estimado por construcción (materiales y cajas).
- No se tocaron `src/game/arms.ts`, el escudo de `dummies.ts` ni `generator.ts`. Sin push ni merge.
- REFUSAL: sin REFUSAL.

## Matriz hecho / falta

| Paso | Hecho | Falta | Evidencia (archivo:línea) | Propuesta |
|---|---|---|---|---|
| **06** Campo de tiro y recepción | Raíles de blancos en el techo con colgantes y carros (6 calles); focos emisivos por calle y línea de distancia (42); paneles acústicos laterales con textura procedural de cuñas; mostrador de recepción en el hall con colisión y bloqueo de mobiliario; calles y distancias unificadas con el resto de `world.ts` | Capturas 06 (línea de tiro día/noche, paneles laterales, mostrador desde el centro del hall); comprobar en navegador solapes finos, cuñas repetidas y draw calls reales | Layout puro: `src/game/rangeprops.ts:5-14,20-36,40-58`; colocación: `src/game/world.ts:21,75,316,343-358,536-540`; bloqueo de muebles: `src/game/furnplace.ts:42-43`; tests: `tests/rangeprops.test.ts:10-102` | Pasada de capturas en equipo con GPU (06: línea de tiro y mostrador) y anotar `renderer.info.render.calls` antes/después. Estimado: 194 cajas de campo y 9 de mostrador (≈2.440 triángulos); materiales nuevos `acust` y `spotLens` (fusionados por `mergeStatic`, `world.ts:951`), el mostrador reutiliza `dark`, `steel`, `neonC` |
| **17** Atmósfera por zonas del hub | Tabla pura por zona y día/noche: hall conserva la base (0x8b99a6 / 0x2a1f40, hemi 0,95 / 0,85), campo de tiro cálido, sala de mando cian; `applyAtmo` solo cambia `hemi` (colores e intensidad) y `scene.fog` (color, near, far); se aplica al cambiar de zona en `update` y al fijar día/noche; fuera del hub (arena) vuelve a la base; no pisa niebla ajena (`instanceof THREE.Fog`) | Capturas 17 por zona de día y de noche; confirmar que la sala de mando de noche no quema con bloom y que la bruma cálida del campo de tiro no oculta los blancos a 75 m | Tabla y límites: `src/game/hubatmo.ts:13-17,26-37,40-52`; integración: `src/game/world.ts:20,910-917,944,974-975`; tests: `tests/hubatmo.test.ts:9-60` (incluye recuento de luces de `world.ts` sin `SpotLight`/`RectAreaLight`/`AmbientLight` nuevos) | Capturas 17 (hall, campo de tiro, sala de mando; día y noche) y ajuste solo de constantes en `src/game/hubatmo.ts:26-37` si hiciera falta |
| **07** Materialización de sala | Barrido holográfico al entrar por primera vez en cada sala: plano aditivo con retícula procedural (`scanTex`) que sube del suelo al techo en 0,6 s con un solo pulso de opacidad (0 → 0,3 → 0, sin parpadeos, máx. 1,67 pulsos/s), sin luces ni cambios en materiales ajenos; se dispara una vez por sala (`Set` de vistas), no se repite al seguir dentro ni al volver, y no se activa en calidad Baja (`settings.quality === "low"` vía hook `low`), cortando en seco si se cambia a Baja; avanza con el `dt` real de `raid.update` (ajeno a `hitstop`/time-stop) y se limpia en `end()` | Capturas 07 (barrido a ~0,15/0,4/0,65 s tras entrar y misma sala en calidad Baja sin barrido); confirmar en navegador que la retícula se lee bien sobre cada tema y que no tapa HUD/puertas | Lógica pura: `src/game/materialize.ts:4-14,39-45,48-53,59-82`; integración: `src/game/raid.ts:7,49-50,106-116,126-128,276,1125-1130,1258-1275`; hook de calidad: `src/game/main.ts:1693`; tests: `tests/materialize.test.ts:5-103` (4 puros + 2 de integración) | Capturas 07 con el comando de abajo y ajuste solo de `MATERIALIZE.peakOpacity`/`dur` (`src/game/materialize.ts:4-14`) o del color `pal.accent` si no se lee; coste: 1 malla, 1 material y 1 textura de 64×64 nuevos (fuera de `mergeStatic` por `noMerge`), 1 draw call solo durante los 0,6 s de cada sala nueva |

## Captura pendiente (07)

Comando exacto para validar el barrido en Chrome (dos terminales; la primera levanta Vite y la segunda captura 150, 400 y 650 ms tras entrar en una sala, más el control en calidad Baja a 250 ms):

```powershell
# Terminal 1 (raíz del repo con dependencias)
npm run dev -- --port 5199 --strictPort

# Terminal 2 (PowerShell, desde la raíz del repo)
$env:NODE_PATH = (Get-ChildItem "$env:LOCALAPPDATA\npm-cache\_npx" -Directory -Recurse -Filter playwright -ErrorAction SilentlyContinue | Where-Object { $_.Parent.Name -eq "node_modules" } | Select-Object -First 1 -ExpandProperty Parent).FullName
@'
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const OUT = process.argv[2] ?? "docs/capturas/barrido"; mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
try {
  const p = await b.newPage({ viewport: { width: 960, height: 470 } });
  await p.goto("http://localhost:5199/", { waitUntil: "domcontentloaded", timeout: 120000 });
  await p.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
  await p.waitForTimeout(2500);
  await p.evaluate(() => {
    const g = window.__game; g.setSetting("physics", false); g.newGame(); g.start.close(); g.state = "play";
    const st = document.createElement("style"); st.textContent = "body > *:not(canvas):not(#bars){visibility:hidden !important} canvas{visibility:visible !important}"; document.head.appendChild(st);
    g.debug.manual = true;
  });
  const step = (ms) => p.evaluate((ms) => { const g = window.__game, n = Math.max(1, Math.round(ms / (1000 / 60))); for (let i = 0; i < n; i++) g.step(1 / 60); }, ms);
  const enter = (low) => p.evaluate((low) => {
    const g = window.__game; g.setSetting("quality", low ? "low" : "high");
    g.raid.start(4242, { rooms: 6, difficulty: 0 });
    const r = g.raid.map.rooms.find((x) => x.kind !== "start" && x.kind !== "boss" && x.kind !== "loot") ?? g.raid.map.rooms[1];
    g.player.pos.set(700 + r.cx - r.w / 2 + 1.6, 0, r.cz - r.d / 2 + 1.6);
    g.player.yaw = Math.atan2(-(r.w / 2 - 1.6), -(r.d / 2 - 1.6)); g.player.pitch = -0.03;
    return { i: r.i, w: r.w, d: r.d, h: r.h };
  }, low);
  await enter(false);
  let t = 0;
  for (const at of [150, 400, 650]) {
    await step(at - t); t = at;
    await p.screenshot({ path: `${OUT}/barrido_${at}ms.png`, timeout: 120000, animations: "disabled" });
  }
  await enter(true); await step(250);
  await p.screenshot({ path: `${OUT}/barrido_baja_250ms.png`, timeout: 120000, animations: "disabled" });
} finally { await b.close(); }
'@ | Set-Content -Encoding UTF8 $env:TEMP\barrido.mjs
node $env:TEMP\barrido.mjs docs/capturas/barrido
```

Si `NODE_PATH` queda vacío, Playwright no está en la caché de npx: `npm i -D playwright` o instálalo fuera del proyecto y ajusta `NODE_PATH`.

## Verificación ejecutada

- `npx tsc --noEmit`: código 0 tras el paso 17, tras el paso 06 y tras el paso 07.
- `npx vitest run tests/materialize.test.ts tests/rangeprops.test.ts tests/hubatmo.test.ts tests/hallkit.test.ts tests/hallatrezo.test.ts tests/hallbot.test.ts tests/furnplace.test.ts tests/salas_sentido.test.ts tests/i18n.test.ts tests/themes.test.ts tests/envmap.test.ts tests/notas-entorno.test.ts tests/raid.test.ts tests/roomsets.test.ts tests/raidvariedad.test.ts tests/codos.test.ts tests/hack-objetivo.test.ts --minWorkers=1 --maxWorkers=2`: 17 archivos, 71 tests, 0 fallos.
- Tests puros nuevos: `tests/hubatmo.test.ts` (5: clasificación de zonas, base del hall, tinte cálido/cian, contrato solo niebla+hemisferio, recuento de luces en `world.ts`), `tests/rangeprops.test.ts` (7: raíles y colgantes bajo techo, 42 focos despejados >4,5 m, paneles acústicos sin tapar rótulos, uso real del layout en `world.ts`, mostrador dentro del hall y fuera de puertas/puestos/zona central, bloqueo en `HALL_BLOCKERS`, coherencia de la geometría) y `tests/materialize.test.ts` (6: duración 0,6 s y progreso monótono hasta 1; proporcionalidad y un solo pulso de opacidad; en Baja nunca se activa y corta en seco; no se repite dentro de la sala ni al volver y se rearma con reset; lógica pura sin Three/DOM y `raid.ts` sin luces nuevas; integración en `raid.ts`/`main.ts` con `chrono` y `onLook` intactos).
- Commits en la rama: `256d25c` (17: atmósfera por zona), `3301543` (06: atrezo del campo de tiro y recepción), `8563286` (07: barrido de materialización de sala) y `142403b` (auditoría inicial). Este documento va en un commit aparte.

## Coste y riesgos

- Sin luces nuevas: se mantienen los mismos constructores de luz en `world.ts` (hemi, direccional, terminal, banco y lámparas); los focos del campo de tiro son material emisivo (`world.ts:355-357`). `raid.ts` sigue sin crear luces y el barrido es un material aditivo (`MeshBasicMaterial`, `depthWrite: false`).
- 06/17: todo lo añadido es estático, usa `box()` como el resto de la sala y no está en el conjunto de exclusión de `mergeStatic` (`world.ts:951`), así que se fusiona por material y sombras.
- 07: una malla `PlaneGeometry(1,1)`, un `MeshBasicMaterial` y una `CanvasTexture` de 64×64 (`scanTex`, `src/game/raid.ts:106-116`); `userData.noMerge = true` la deja fuera de `mergeStatic` y `disposeObject3D(this.group)` la libera en `end()` junto con `resetMaterializeState` (`raid.ts:274-276`). Coste estimado: +1 draw call solo durante 0,6 s por sala nueva. No toca `body.chrono`, `hitstop` ni `sfx.timeScale`: se anima con el `dt` real de `raid.update`.
- Riesgo visual no verificado: los paneles acústicos de 06 (y 0,4–1,9 m, z −3 a −79 m) quedan por debajo de los rótulos de distancia (desde y 1,95 m) y de los paneles de datos; de noche los focos cálidos siguen encendidos sobre la estética de calle urbana; el mostrador (x 17, z 2,2) queda a más de 3 m de la puerta derecha y a más de 10 m de la del fondo, fuera de la zona central y sin solapar otros bloqueadores. En 07, el plano barre toda la altura de la sala (incluidas salas con balcones o pasarelas) y la retícula aditiva puede verse fuerte sobre temas claros; si ocurre, bajar `peakOpacity` o cambiar el tinte a `pal.accent` en `materialize.ts:4-14`/`raid.ts:1128`.
