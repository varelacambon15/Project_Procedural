# Diagnóstico de bases por tipo de arma

Datos sacados de `assets/weapons/manifest.json` (376 armas, 124 piezas de kit) y `src/weapons/generator.ts` del repo principal en `ee3469e` (solo lectura; no se modificó código). El diagnóstico no depende del cambio de lanzaarpones.

## 1. Embudo del manifiesto al pozo (por tipo)

| tipo | manifiesto | excluded | donor | RETIRED | WHOLE_OUT | pozo `byType` | bases con body/receiver | modulares | mixables | BASE_OUT | bases válidas |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| pistol | 60 | 7 | 0 | 2 | 7 | 44 | 41 | 28 | 28 | 3 | 25 |
| revolver | 25 | 2 | 0 | 1 | 5 | 17 | 17 | 8 | 8 | 1 | 7 |
| smg | 66 | 12 | 0 | 6 | 12 | 36 | 36 | 27 | 26 | 0 | 26 |
| rifle | 103 | 8 | 36 | 5 | 15 | 39 | 39 | 33 | 26 | 0 | 26 |
| sniper | 46 | 3 | 0 | 1 | 6 | 36 | 36 | 28 | 24 | 2 | 22 |
| shotgun | 42 | 4 | 0 | 8 | 5 | 25 | 25 | 17 | 14 | 0 | 14 |
| lmg | 13 | 0 | 0 | 1 | 1 | 11 | 11 | 11 | 11 | 1 | 10 |
| bullpup | 11 | 3 | 0 | 2 | 0 | 6 | 6 | 4 | 4 | 0 | 4 |

`bases válidas` = `modular && mixable && !BASE_OUT` con `mixable = !!sockets.magazine || pack === "kit39"`. En todos los tipos hay al menos una base válida, así que el generador descarta las no modulares/no mixables como base (no entran en el sorteo de cuerpo). Tamaños globales de las cribas: WHOLE_OUT 53 ids, RETIRED 27, BASE_OUT 7.

Bases que quedan fuera por BASE_OUT: pistol `x-p4-apb`, `x-p6-mauser`, `x-k-whisper-6`; revolver `x-k-desperado`; sniper `x-p4-ssg69`, `x-k-albion-m`; lmg `x-p5-mg338`.

## 2. Bases válidas: pack y peso de selección

Peso por base = `(PACK_WEIGHT[pack] ?? 1) * 2` (todas son modulares). `PACK_WEIGHT = { modern: 4, asimov: 2.5, misc: 2.5, wp2: 2.5, zsky: 2, quaternius: 1.5, cosmo: 1 }`; **kit39 no tiene entrada** → 1 → peso 2. Modern pesa 8 (4× una base de kit39).

| tipo | modern (bases / peso) | kit39 (bases / peso) | total peso | reparto del sorteo de base |
|---|---:|---:|---:|---|
| pistol | 0 / 0 | 25 / 50 | 50 | kit39 100 % |
| revolver | 0 / 0 | 7 / 14 | 14 | kit39 100 % |
| smg | 1 / 8 (`w-uzi`) | 25 / 50 | 58 | modern 13,8 % / kit39 86,2 % |
| rifle | 2 / 16 (`w-xm8`, `w-scarh`) | 24 / 48 | 64 | modern 25,0 % / kit39 75,0 % |
| sniper | 1 / 8 (`w-l115`) | 21 / 42 | 50 | modern 16,0 % / kit39 84,0 % |
| shotgun | 1 / 8 (`w-aa12`) | 13 / 26 | 34 | modern 23,5 % / kit39 76,5 % |
| lmg | 0 / 0 | 10 / 20 | 20 | kit39 100 % |
| bullpup | 0 / 0 | 4 / 8 | 8 | kit39 100 % |

## 3. Por qué fusil/subfusil/francotirador se quedan en ~20-26 bases

- **Sin generación procedural larga**: `PROC_LONG_SHARE = { bullpup: 0.82, lmg: 0.85, shotgun: 0.6, harpoon: 1 }`. smg/rifle/sniper tienen 0, y `longArchesFor` solo devuelve arquetipos para las familias existentes de `LONG_ARCHES`: bullpup 6 arq / 17 arq-era, lmg 6 / 14, shotgun 6 / 17, harpoon 1 / 4. smg/rifle/sniper: 0 arq / 0 arq-era.
- **Pistolas y revólveres sí tienen proc**: `PROC_PISTOL_SHARE = 0.65` y `PROC_REVOLVER_SHARE = 0.65`; `PISTOL_ARCHES` aporta 19 arquetipos y 44 arq-era (pistol 13 arq / 26 arq-era; revolver 6 / 18).
- **Kit modular**: `kit.types()` = `{ rifle, pistol, shotgun }` (124 piezas). `KIT_SHARE = { rifle: 0.3, pistol: 0.04, shotgun: 0.4 }`. smg y sniper no admiten kit; rifle sí, pero solo el 30 % (el 70 % restante cae al pozo de bases). En cambio escopeta reparte 60 % proc-long + 40 % kit; pistol 4 % kit + 65 % proc; bullpup y lmg 82-85 % proc-long.
- **Embudo de bases**: rifle 103 entradas → 36 donors + 15 WHOLE_OUT + 8 excluded + 5 RETIRED = 39 en pozo, 33 modulares, 26 mixables, 26 válidas (todas kit39 salvo `w-xm8`/`w-scarh`). smg 66 → 36 → 26 válidas (25 kit39 + `w-uzi`). sniper 46 → 36 → 22 válidas (21 kit39 + `w-l115`). La mayoría de armas de packs no-kit39 son `noMod` y no pueden ser base; otras son modulares pero sin pozo de cargador (`noMix`, p. ej. 7 en rifle, 4 en sniper).
- **Peso**: kit39 pesa 2 por base y modern 8. En rifle 2 bases modern se llevan 16/64 = 25 % del sorteo frente a 24 de kit39; en smg 1 de 26 bases se lleva 13,8 %; en sniper 16 %. Eso concentra todavía más las tiradas en muy pocas bases.

Resultado: pistol/revólver/escopeta/ametralladora/bullpup multiplican variantes por arquetipos procedurales (y kit en escopeta/rifle), mientras smg/rifle/sniper solo varían alrededor de 22-26 bases reales (en su mayoría kit39) con `mixLong`/`vary`.

## 4. Opciones de arreglo (solo propuestas, sin implementar)

1. **Dar entrada a kit39 en `PACK_WEIGHT`** (p. ej. 2,5-4) o subir su peso: reduce el sobrepeso de modern sobre kit39 (con 4, rifle pasaría de 25 % a ~7,7 % para modern) y reparte el sorteo entre las 24-25 bases kit39.
2. **Ampliar `KIT_SHARE`/kit a smg y sniper** (si el kit tiene plataformas compatibles) y subir el peso de rifle: convierte parte del 70-100 % que cae a bases en armas kit con combinaciones de 124 piezas; efecto esperado: más variantes sin crear bases nuevas.
3. **Crear arquetipos procedurales en `longgen` para smg/rifle/sniper** (familias + `LONG_ARCHES` + `PROC_LONG_SHARE` ~0,5-0,8): es la palanca más directa; bullpup/lmg ya obtienen 17/14 arq-era y el efecto sería decenas de variantes por arquetipo, era y mutación.
4. **Permitir más bases**: sacar de WHOLE_OUT/RETIRED/BASE_OUT algunas tras revisión visual o admitir bases no modulares como arma entera (`layout body`) cuando no haya mezcla. Disponibles: rifle +13 (6 noMod + 7 noMix), sniper +14 (8 noMod + 4 noMix + 2 BASE_OUT), smg +10 (9 noMod + 1 noMix), pistol +16 (13 noMod + 3 BASE_OUT), revolver +10 (9 noMod + 1 BASE_OUT), escopeta +11, lmg +1, bullpup +2. Efecto: pozo de bases reales de 22-26 a ~35-50 por tipo, con el riesgo de las piezas que motivaron la criba.
