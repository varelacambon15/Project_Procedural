# Detalle de armas: informe

Rama `claude/detalle-armas`, desde `sonnet/integra-20-12`. Origen: «parecen juguetes», «quiero más triángulos y líneas», «se siguen viendo muy cuadradas».

## Commits
| Commit | Qué |
|---|---|
| `a0f617bb` | Textura de 64 a 128 píxeles por defecto |
| `6ef75f8c` | Grabado del cañón |
| `6a36bab4` | Malla nueva de armas largas: juntas, tornillos, ranuras, raíles |
| `d4b59e48` | Siluetas redondeadas |
| `00137b33` | Pistolas y revólveres |
| `21513f9c` | Montaje: 91 → 20 mallas por arma larga |
| `d21f6f79` | Culatas, guardamanos y bocas |
| `05ce3e5e` | Cargadores de tambor bien orientados |

## Triángulos por arma (media / máx.)
| Familia | Antes | Ahora |
|---|---|---|
| Bullpup | 3.662 / 4.952 | 11.833 / 15.189 |
| Ametralladora | 5.255 / 7.904 | 17.415 / 21.814 |
| Escopeta | 4.439 / 6.380 | 13.474 / 19.823 |
| Arpón | 4.273 / 5.516 | 14.550 / 17.118 |
| Carabina | 5.006 | 12.773 / 14.543 |
| Cargador delantero | 5.517 | 11.409 / 13.917 |
| Pistola automática | 4.918 / 6.928 | 10.857 / 13.937 |
| Revólver | 5.540 / 6.208 | 9.396 / 10.556 |

**Se supera el tope de ×2 del encargo** (llega a ×3,4), porque después se pidieron más triángulos. No hay un commit por familia: las largas comparten generador de malla.

## Valores de tests cambiados
En `tests/revolvermesh.test.ts`:
- Tope del revólver: 6.500 → 11.500 triángulos.
- Pistolas: en vez de un número exacto de triángulos y mallas, se pide más de ×1,5 y menos de 13.000.

## Tests
`detalle-armas` (nuevo, 10) y los tocados, en verde. `tsc` limpio.

## Verificado
Capturas del arma suelta, antes y después, con SwiftShader.

## No verificado
- Rendimiento con GPU y en Android.
- El montaje tarda entre 2 y 4 veces más en este equipo sin GPU (9-122 → 13-332 ms).

## Avisos
- Las partidas guardadas conservan la textura a 64: hay que subirla a 128 en opciones.
- 118 de 1.200 semillas dan un arma distinta; las guardadas conservan su ficha.
