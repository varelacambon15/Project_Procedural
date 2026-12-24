# Ambiente por zonas: las 17 zonas resuelven enteras

Zonas: `AMBIENCES` (`ambdefs.ts:36-104`); selector `ambScene()` (`:215-228`, desde `main.ts:3160`); síntesis en `TEXTURES`/`EVENTS` (`ambsynth.ts:93/:227`). **Sin ficheros de audio**: todo síntesis (`assets/sonidos` es el pack de armas, `audio.ts:205`). Herramienta `tools/ambiente-zonas.mjs`, ANTES de tocar nada: **sin FAIL ni WARN**. El test importa las fuentes y recorre `ambScene()` hasta cubrir las 17.

| Zona | Sonido (capas · sucesos) | Caja / espacio | Antes | Después |
|---|---|---|---|---|
| datacore | ventiladores/zumbido/electrico/tension · 7 | incursión | ok | ok |
| foundry | horno/cinta/grave/tension · 8 | incursión | ok | ok |
| labyrinth | piedra/viento/grave/tension · 6 | incursión | ok | ok |
| arena | publico/viento/zumbido/tension · 7 | incursión | ok | ok |
| biolab | fluido/aire/zumbido/tension · 7 | incursión | ok | ok |
| archive | papel/relojes/grave/tension · 7 | incursión | ok | ok |
| reactor | nucleo/aire/electrico/tension · 8 | incursión | ok | ok |
| skyline | viento/ciudad/zumbido/tension · 7 | incursión | ok | ok |
| nexus | vacio/grave/electrico/tension · 6 | incursión | ok | ok |
| citadel | motor/aire/electrico/tension · 7 | incursión | ok | ok |
| hall | aire/zumbido · 5 | 48×28×7,5 | ok | ok |
| command | ventiladores/zumbido/electrico · 3 | 32×28×6,5 | ok | ok |
| range | viento/grave · 5 | 80×48×9 | ok | ok |
| night | ciudad/lluvia/electrico · 7 | 80×48×9 | ok | ok |
| city | ciudad/viento/zumbido/tension · 8 | 60×14×14 | ok | ok |
| survival | aire/publico/zumbido/tension · 7 | caja de oleadas | ok | ok |
| shaft | cabina/viento/tension · 5 | 4×4×3,3 | ok | ok |

También: `finish` en `Finish`/`ABSORB`, `trim` finito, `every` 0<min≤max, `debris` y reacciones (6×17) con síntesis, pesos >0, filtros/LFO en rango. Las 13 claves de `STYLE_EVENTS` son alcanzables (`raid.ts:1579` pasa `[style, shape]`; `foso` por forma) y las 20 texturas/35 sucesos se usan: sin muerte. Tema desconocido → defecto declarado `nexus` (`:107`), existente.

**Arreglos: ninguno.** Resuelve entero sin tocar datos.

**Órdenes.** `node tools/ambiente-zonas.mjs` → sin FAIL. `npx tsc --noEmit -p .` → 0. `vitest ambiente-zonas` → 6/6; `audio-ambiente` + `audio-ambiente-sala` → 18/18 (`--minWorkers=1 --maxWorkers=2`).

**Peticiones:** ninguna.

**No verificado.** Ninguna escucha real en juego (sin navegador nuevo): solo datos, síntesis registrada y selección de zona en test.
