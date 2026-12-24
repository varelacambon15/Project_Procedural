# Recursos: peso y palancas (24-12)

Base `08354af1`. `tools/audit/recursos.mjs` reutiliza la auditoría del 17-12 y añade hashes, OGG canónico, cobertura por manifiesto y lista a 24-12. Solo lee; nada borrado.

`assets/` 245,51 MB/1382 (weapons 149,61; music 40,74; sonidos 28,05); `public/` 5,64 MB. Dist estimado: 251,16 MB (assets+materials 5,11+basis 0,54; sin bundle JS).

| Palanca | MB | Método/tipo |
|---|---:|---|
| PNG sin ruta de carga | 10,02 | heurístico: sin literal ni uri · MEDIDO |
| Armas excluidas no servidas | 3,48 | manifiesto · MEDIDO (riesgo) |
| GLB sin uso (2) | 0,21 | manifiesto/corpus · MEDIDO |
| Duplicados OGG mismo flujo | 0,13 | hash canónico · MEDIDO |
| Meshopt en weapons (149,61) | 90–105 | 60–70 % típico · ESTIMADO |
| WAV→OGG ia+voces (24,06) | no medido | inventario · ESTIMADO |

Total medido sin solape: 13,84 MB.

## Top pesados

`music/ambient-03.ogg` 10,53; `weapons/manifest.json` 2,18; `music/i1.ogg` 2,11; `weapons/misc/acc/_hoja.png` 1,22. Top 40 completo: salida del script.

## Duplicados

Exactos SHA-256: 0. OGG canónico: 15 grupos, 0,130 MB extra (`fly_sniper_bf` ×4, lejos shotgun=sniper, seco pistol=revolver…). WAV por `data`: 0.

## Candidatos sin uso

- PNG sin ruta: 59, 10,02 MB (equipo 4,48; weapons 2,73; hall 1,17; sala 0,94; resto 0,70). Sin literal en `src`/HTML ni `uri` en GLB: renders a revisar. `gadgetthumb.ts` no carga `equipo/*.png` (sin literal `./equipo/`; usa `equipo3d/`).
- `weapons/modern/w-minigun.glb` 0,16: en disco sí, en manifiesto no (557+21 `misc/acc`+1=579). `generator.ts:257/307` cita el id, pero sin entrada no hay `entry.file` (`430-432`): por eso constaba como no listado.
- `shaft/shaft_marco.glb` 0,05: sin manifiesto, plantilla ni stem (su PNG va arriba).
- Excluidas: 40, 3,48 MB; no huérfanas (`generator.ts:432` lee guardadas). El 17-12 pesaban 13,24 MB: esos GLB bajaron ≈73 %.
- `ambient-03.ogg`: 10,53 MB, 78 kbps, 1125,6 s, estéreo; fuera de `musica.json`, en `HALL_PLAYLIST` (`music.ts:12`). Resto: mediana 120 s/139 kbps.

## No verificado

Sin abrir el juego: descarga por escena, meshopt y conversión WAV no medidos/probados. `tsc`/tests no ejecutados (línea base en otro clon). Contraste sin checkout: `claude/reloj` sí toca `brazo_v2_L.glb`, contra lo recibido.
