# E31, piezas mal integradas: informe

Rama `claude/e31-piezas`, desde `sonnet/e31`. Del WIP se conserva el control de grosor; la regla de altura se ha rehecho.

## Causa
1. **Altura:** el guardamanos ajeno se colocaba igualando la altura de la boca, aunque quedara un escalón con el cajón.
2. **Ancho:** se calculaba con la caja del arma entera: guardamanos al doble de ancho o culatas a la mitad.

La versión a medias medía una sola columna: un alza, un asa o una malla del revés la engañaban.

## Regla
- Altura: se miden el cuerpo macizo y el perfil entre 6 y 60 mm de la junta. La pieza se mueve (35 mm como mucho) solo si mejoran los dos.
- Ancho: entre ×0,7 y ×1,35 de la pieza original, con tope de deformación.

## 360 armas (60 por tipo largo), antes → después
| Medida | Esta rama | Todas las ramas juntas |
|---|---|---|
| Escalón medio del guardamanos | 11,8 → 6,1 mm | 10,9 → 5,1 mm |
| Escalones de más de 15 mm (184) | 59 → 18 | 57 → 15 |
| Piezas ajenas con ancho fuera de ×0,65-1,4 | 80 → 29 de 326 | 84 → 33 de 328 |
| Huecos de más de 2 mm | 31 → 30 | 9 → 8 |

(A la derecha, «antes» = las otras ramas sin e31.)

## Peores bases (escalón medio, esta rama)
| Base | Antes | Después |
|---|---|---|
| x-k-vectra-8 (AX-556) | 37 | 2 |
| x-subfusil-4 | 36 | 3 |
| x-k-sirocco-t | 33 | 0 |
| x-k-hollow-24 | 33 | 15 |
| x-fusil-1 | 32 | 4 |
| x-fusil-3 | 32 | 13 |
| x-k-falke-36 | 29 | 2 |
| x-arx-160 | 29 | 10 |
| x-p6-gseries | 28 | 22 |

## Tests
Verdes: `e31piezas` (nuevo, 3) y otros 21 de armas, agarre y miras (`generator`, `grip*`, `miras_*`, `kit`, `canones`…). `tsc` limpio.

## Sin resolver
- Los huecos y accesorios flotantes se corrigen en `claude/armas-pack`, no aquí.
- 11 armas empeoran más de 2 mm. La peor, krone-7 con guardamanos de krone-5k: sube unos 35 mm.
- 38WH conserva un escalón de unos 2 cm (tope de 35 mm).
- Culatas: 57 de 248 con escalón de más de 15 mm, como antes.
- «AK866» no apareció con ese nombre.

## Verificado
Capturas de 14 armas sueltas, antes y después, con SwiftShader. Primera persona, sin mirar.
