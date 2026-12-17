# Propuesta: montura de raíl instalable (punto 19, «más adelante»)

Estado: propuesta, sin implementar. La variedad de perfiles de óptica (aumento, retícula y
estadísticas propios por familia) va en su propio cambio; esto es el diseño aparte que pide la lista.

## Objetivo

Que una mira que no trae montura pueda instalarse sobre un raíl real del arma (superior o lateral)
y que la pieza quede asentada en el raíl, no flotando ni atravesando la carcasa.

## Modelo de datos propuesto (mínimo)

- Cada óptica con montura desmontable declara `mount?: "rail" | "integrated"` y unas medidas de
  pinza (`clamp?: { min: number; max: number; height: number }`), no una posición fija.
- El arma expone sus raíles con el mismo `anchors` que ya usan las miras de hierro del kit
  (`raíl_superior`, `raíl_frontal`) más `railLength` y `railTop`. En armas sin ancla se derivan del
  socket `optic`/`rail` que ya lee el ensamblador.
- El estado guardado de la montura es `{ rail: "top" | "side", at: number }` (posición normalizada
  0–1 a lo largo del raíl), dentro de `tweaks`. Sin él, la mira va al socket de siempre (compatible).

## Reglas de encaje (puras, en `accbank.ts`)

1. La pinza debe caber en el tramo libre del raíl (`railLength >= clamp.min`) y no pisar el alza
   delantera ni otra pieza montada en el mismo raíl.
2. Si el raíl no existe o es más corto que `clamp.min`, `canMount` devuelve motivo nuevo
   (`acc.railShort` / `acc.noRailTop`); `acc.noRail` ya existe para luces («necesita un raíl lateral»)
   y conviene no cambiarle el texto.
3. La altura de puntería se recalcula con el raíl elegido; el ensamblador coloca la mira sobre
   `railTop` y añade el elevador solo si hace falta (misma lógica que hoy).
4. El banco y la banda de poder no cambian: la montura no altera estadísticas por sí sola.

## Fases sugeridas

1. Datos: `mount`/`clamp` en las definiciones de óptica y lectura de raíles del manifiesto.
2. Lógica pura: encaje y bloqueo de solapes + tests de `accbank` (montar/desmontar/ida y vuelta).
3. Ensamblador y UI del taller: elegir raíl/posición con vista previa; icono y etiqueta.
4. Migración suave: armas guardadas sin `mount` conservan su posición actual.

## Riesgos / fuera de alcance

- No requiere tocar `generator.ts`: la oferta de miras sigue saliendo de `opticOptions`.
- El ajuste visual fino (pinza, tornillos, sombra) necesita captura en el juego; esta propuesta
  no incluye cambios de modelo.
