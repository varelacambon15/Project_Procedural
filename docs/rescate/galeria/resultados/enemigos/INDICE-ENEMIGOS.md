# Índice E01–E35 (hojas de modelos de enemigos)

Lote de capturas 16-12 · rama `sonnet/enemigos-15-12`. Cada fila = un tipo; la vida es la
**vida real** medida en vivo (`maxHp` del dato tras el `spawnAt` del arnés, con multiplicadores
del modo aplicados), no la cifra de tabla.

- Hoja DESPUÉS (`E-modelos-despues.png`): 1096×14556 px, 35 filas × 3 vistas = 105 celdas.
- Hoja ANTES (`E-modelos-antes.png`, commit `ee3469e`): 380×14556 px, 35 filas × 1 vista (3/4).
- QA DESPUÉS: brillo medio 51–146 (umbral 50–200), ocupación vertical 0.62–0.79 (umbral ≥ 0,60).

| E | Tipo (clave) | Nombre en hoja | Vistas DESPUÉS | Vida real | Origen modelo | ANTES |
|---|---|---|---|---|---|---|
| E01 | `small` | Pequeno | frente, 3/4, perfil | 56 | GLB humanoide | sí |
| E02 | `basic` | Basico | frente, 3/4, perfil | 112 | GLB humanoide | sí |
| E03 | `large` | Grande | frente, 3/4, perfil | 599 | GLB humanoide | sí |
| E04 | `sturdy` | Robusto | frente, 3/4, perfil | 281 | GLB humanoide | sí |
| E05 | `elite` | Elite | frente, 3/4, perfil | 524 | GLB humanoide | sí |
| E06 | `boss` | Jefe oleadas | frente, 3/4, perfil | 3274 | GLB humanoide | sí |
| E07 | `caster` | Lanzador | frente, 3/4, perfil | 157 | GLB humanoide | sí |
| E08 | `warden` | Guardian de oleadas | frente, 3/4, perfil | 4645 | GLB humanoide | sí |
| E09 | `drone` | Dron | frente, 3/4, perfil | 97 | mallas procedurales | sí |
| E10 | `spider` | Arana | frente, 3/4, perfil | 142 | mallas procedurales | sí |
| E11 | `roller` | Rodante | frente, 3/4, perfil | 45 | mallas procedurales | sí |
| E12 | `turret` | Torreta | frente, 3/4, perfil | 225 | mallas procedurales | sí |
| E13 | `hound` | Sabueso | frente, 3/4, perfil | 127 | GLB no humanoide | sí |
| E14 | `repairer` | Reparador | frente, 3/4, perfil | 90 | GLB no humanoide | sí |
| E15 | `sentinel` | Centinela | frente, 3/4, perfil | 337 | GLB no humanoide | sí |
| E16 | `gunroller` | Rodante artillero | frente, 3/4, perfil | 157 | GLB no humanoide | sí |
| E17 | `bomber` | Bombardero | frente, 3/4, perfil | 142 | GLB no humanoide | sí |
| E18 | `swarmling` | Enjambre | frente, 3/4, perfil | 17 | GLB no humanoide | sí |
| E19 | `pylon` | Generador | frente, 3/4, perfil | 337 | mallas procedurales | sí |
| E20 | `mech` | Mech | frente, 3/4, perfil | 3040 | GLB no humanoide | sí |
| E21 | `core` | Nucleo final | frente, 3/4, perfil | 5613 | GLB no humanoide | sí |
| E22 | `carrion` | Carrona (jefe e3) | frente, 3/4, perfil | 4210 | GLB humanoide | sí |
| E23 | `butcher` | Verdugo (jefe e4) | frente, 3/4, perfil | 3976 | GLB humanoide | sí |
| E24 | `overcharge` | Sobrecarga (jefe e7) | frente, 3/4, perfil | 4677 | GLB no humanoide | sí |
| E25 | `polymorph` | Polimorfo (jefe e9) | frente, 3/4, perfil | 4444 | GLB humanoide | sí |
| E26 | `nodule` | Nodulo | frente, 3/4, perfil | 337 | GLB no humanoide | sí |
| E27 | `condenser` | Condensador | frente, 3/4, perfil | 374 | GLB no humanoide | sí |
| E28 | `mirror` | Espejo (clon) | frente, 3/4, perfil | 486 | GLB humanoide | sí |
| E29 | `coremod` | Modulo nucleo | frente, 3/4, perfil | 262 | GLB no humanoide | sí |
| E30 | `guardian` | Guardian escudo | frente, 3/4, perfil | 674 | GLB humanoide | sí |
| E31 | `gunner` | Tirador | frente, 3/4, perfil | 135 | GLB humanoide | sí |
| E32 | `sniper` | Francotirador | frente, 3/4, perfil | 90 | GLB humanoide | sí |
| E33 | `medic` | Medico | frente, 3/4, perfil | 120 | GLB humanoide | sí |
| E34 | `commander` | Comandante | frente, 3/4, perfil | 599 | GLB humanoide | sí |
| E35 | `glitch` | Fallo de codigo | frente, 3/4, perfil | 157 | GLB humanoide | sí |

## Secuencias DESPUÉS

- `alerta` E02 (basic): 8/8 fotogramas · alerta s 0 → 0 → 0 → 0.2 → 0.1 → 0 → 0 → 0 · ve 00011111 · rotY 4.042 → 4.042 → 4.042 → 2.475 → 2.475 → 2.475 → 2.475 → 2.475 · cadera 0 → 0 → 0 → 0.038 → 0.047 → 0.009 → 0 → 0 · pecho 0 → 0 → 0 → 0 → 0 → 0 → 0 → 0
- `alerta` E13 (hound): 8/8 fotogramas · alerta s 0 → 0 → 0 → 0.2 → 0.1 → 0 → 0 → 0 · ve 00011111 · rotY 4.042 → 4.042 → 4.042 → 2.442 → 2.44 → 2.44 → 2.637 → 2.637 · cadera 0 → 0 → 0 → 0.038 → 0.047 → 0.009 → 0 → 0 · pecho 0 → 0 → 0 → 0 → 0 → 0 → 0 → 0
- `carrera` E13 (hound): 8/8 fotogramas · vel tope 5.6 m/s · v 0 → 3.72 → 4.97 → 5.39 → 5.53 → 5.58 → 5.59 → 5.6 · x -3.2 → -2.66 → -2.12 → -1.57 → -1.03 → -0.49 → 0.05 → 0.59 · nodo pata `mov_pata_1`
  - avance del reloj del paso por fotograma: 0.59 · 1.09 · 1.28 · 1.29 · 1.3 · 1.3 · 1.3 · zancada 0 → 0.481 → -0.604 → 0.131 → 0.506 → -0.78 → 0.477 → 0.178
- `carrera` E10 (spider): 8/8 fotogramas · vel tope 5 m/s · v 0 → 3.33 → 4.44 → 4.81 → 4.94 → 4.98 → 4.99 → 5 · x -3.2 → -2.7 → -2.2 → -1.7 → -1.2 → -0.7 → -0.2 → 0.3 · nodo pata `pata_aranita`
  - avance del reloj del paso por fotograma: 0.54 · 0.93 · 1.14 · 1.2 · 1.22 · 1.22 · 1.23 · zancada 0.5 → 0.887 → 0.14 → 0.802 → 0.206 → 0.806 → 0.176 → 0.843
- `carrera` E11 (roller): 8/8 fotogramas · vel tope 6.5 m/s · v 0 → 4.32 → 5.77 → 6.26 → 6.42 → 6.47 → 6.49 → 6.5 · x -3.2 → -2.55 → -1.9 → -1.25 → -0.6 → 0.05 → 0.7 → 1.35 · nodo pata `bola`
  - avance del reloj del paso por fotograma: 0.5 · 0.5 · 0.5 · 0.5 · 0.5 · 0.5 · 0.5 · zancada 0 → 0.942 → 2.265 → 3.789 → 5.38 → 6.98 → 8.58 → 10.18

## Secuencias ANTES

- `alerta` E02 (basic): 8/8 fotogramas · alerta s 0 → 0 → 0 → 0 → 0 → 0 → 0 → 0 · ve 00011111 · rotY 4.042 → 4.042 → 4.042 → 3.342 → 2.642 → 2.475 → 2.475 → 2.475 · cadera 0 → 0 → 0 → -0.011 → -0.011 → -0.011 → -0.011 → -0.011 · pecho 0 → 0 → 0 → 0 → 0 → 0 → 0 → 0
- `alerta` E13 (hound): 8/8 fotogramas · alerta s 0 → 0 → 0 → 0 → 0 → 0 → 0 → 0 · ve 00011111 · rotY 4.042 → 4.042 → 4.042 → 2.642 → 2.242 → 2.242 → 2.242 → 2.242 · cadera 0 → 0 → 0 → 0 → 0 → 0 → 0 → 0 · pecho 0 → 0 → 0 → 0 → 0 → 0 → 0 → 0
- `carrera` E13 (hound): 8/8 fotogramas · vel tope 5.6 m/s · v 0 → 3.72 → 4.97 → 5.39 → 5.53 → 5.58 → 5.59 → 5.6 · x -3.2 → -2.66 → -2.12 → -1.57 → -1.03 → -0.49 → 0.05 → 0.59 · nodo pata `mov_pata_1`
  - avance del reloj del paso por fotograma: 0.5 · 0.5 · 0.5 · 0.5 · 0.5 · 0.5 · 0.5 · zancada 0 → 0.598 → -0.037 → -0.599 → 0.012 → 0.6 → 0.013 → -0.599
- `carrera` E10 (spider): 8/8 fotogramas · vel tope 5 m/s · v 0 → 3.33 → 4.44 → 4.81 → 4.94 → 4.98 → 4.99 → 5 · x -3.2 → -2.7 → -2.2 → -1.7 → -1.2 → -0.7 → -0.2 → 0.3 · nodo pata `pata_aranita`
  - avance del reloj del paso por fotograma: 0.5 · 0.5 · 0.5 · 0.5 · 0.5 · 0.5 · 0.5 · zancada 0.5 → 0.893 → 0.676 → 0.201 → 0.164 → 0.62 → 0.9 → 0.594
- `carrera` E11 (roller): 8/8 fotogramas · vel tope 6.5 m/s · v 0 → 4.32 → 5.77 → 6.26 → 6.42 → 6.47 → 6.49 → 6.5 · x -3.2 → -2.55 → -1.9 → -1.25 → -0.6 → 0.05 → 0.7 → 1.35 · nodo pata `bola`
  - avance del reloj del paso por fotograma: 0.5 · 0.5 · 0.5 · 0.5 · 0.5 · 0.5 · 0.5 · zancada 0 → 0.9 → 1.8 → 2.7 → 3.6 → 4.5 → 5.4 → 6.3

## Diferencias medidas (ANTES vs DESPUÉS)

| Secuencia | Tipo | Métrica | ANTES | DESPUÉS |
|---|---|---|---|---|
| alerta | `basic` | `alertT` máx (s) | 0 | 0.2 |
| alerta | `basic` | cadera máx (m, respingo) | 0.011 | 0.047 |
| alerta | `basic` | giro hacia el jugador en los primeros 100 ms (rad) | 0.7 | 1.57 |
| alerta | `hound` | `alertT` máx (s) | 0 | 0.2 |
| alerta | `hound` | cadera máx (m, respingo) | 0 | 0.047 |
| alerta | `hound` | giro hacia el jugador en los primeros 100 ms (rad) | 1.4 | 1.6 |
| carrera | `hound` | zancada máx (rad) | 0.6 | 0.78 |
| carrera | `hound` | reloj del paso en 0,7 s | 3.5 | 8.15 |
| carrera | `hound` | velocidad final (m/s) | 5.6 | 5.6 |
| carrera | `spider` | zancada máx (rad) | 0.9 | 0.887 |
| carrera | `spider` | reloj del paso en 0,7 s | 3.5 | 7.48 |
| carrera | `spider` | velocidad final (m/s) | 5 | 5 |
| carrera | `roller` | zancada máx (rad) | 6.3 | 10.18 |
| carrera | `roller` | reloj del paso en 0,7 s | 3.5 | 3.5 |
| carrera | `roller` | velocidad final (m/s) | 6.5 | 6.5 |

`alertT`, `speedNow` y `walkT` son campos del enemigo en vivo; la zancada es el eje de rotación de
la pata o la bola (`legName` dice qué nodo se miró en cada forma).
