# Suite rápida: informe antes/después

Solo tests (sin tocar `src/`): se memoiza la generación de specs en
`ubgl`, `loadouts` y `miras_ads`, y en `salabot.ts` el BFS va por índice
(`DIRS` elevado, sin `at()` por nodo ni `path.shift()`).

Tiempos de pared por fichero (s), dos pasadas antes y dos después,
siempre en verde (41/41, 24/24, 4/4, 10/10, 7/7):

| Fichero | Antes p1 | Antes p2 | Después p1 | Después p2 |
|---|---:|---:|---:|---:|
| objetivos-sala | 922,2 | 1208,5 | 1305,2 | 1153,1 |
| salas-secretas | 749,4 | 1035,6 | 1162,5 | 1004,5 |
| miras_ads | 444,8 | 779,0 | 562,1 | 584,0 |
| ubgl | 121,3 | 119,0 | 32,4 | 28,8 |
| loadouts | 198,6 | 192,6 | 40,6 | 31,7 |

Lectura honesta. Las pasadas «después» corrieron con los cuatro carriles
del coordinador trabajando a la vez: hay carga compartida y la varianza
entre pasadas es alta. `objetivos-sala` y `salas-secretas` están
dominados por `raid.start` en `src/` (fuera del alcance de esta tarea,
solo tests): sin ganancia atribuible ahí, y `salabot` no se tradujo en
segundos medibles bajo esa carga. `miras_ads` mejora en la segunda
pasada (−25 %) pero no es concluyente.

Ganancias reales y repetidas en ambas pasadas: `ubgl` −73 %/−76 % y
`loadouts` −80 %/−84 % (memoización de specs: se generan una vez por
fichero y se clonan al usarlas). `tsc --noEmit` = 0.

Sin verificar: tiempos con la máquina parada (sin carriles), que
dirán el número limpio de `salas-secretas` y `miras_ads`; y el coste
de `raid.start` en `src/`, que es el siguiente objetivo si se quiere
atacar de verdad el tiempo de suite.
