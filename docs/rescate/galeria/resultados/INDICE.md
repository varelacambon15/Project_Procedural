# Resultados de la noche del 15 al 16 de diciembre — índex numerado para tu revisión

Cada resultado lleva un número fijo. En `NN-nombre/` están las capturas (antes y después) y un `NOTAS.md` con qué cambió, qué está verificado y qué no se ha visto en juego.
Los números no se reutilizan. Si un lote se rechaza, queda aquí marcado como RECHAZADO con su motivo.

| Nº | Ámbito | Qué es | Estado |
|---|---|---|---|
| 01 | Nivel | Biseles en cajas con colisión (chaflán ≤ 6 cm) | Aceptado en código (`522eb8e`, `7307958`); capturas limpias revisadas en `..\detalle\15-12\b\` (`01be37e`). Efecto sutil en spawn, visible de cerca; +12,6 % triángulos, mismas llamadas |
| 02 | Armas | Auditoría de todas las armas: tamaño, agarre, posición, piezas | Hecho: 36 armas medidas, informe `AUDITORIA-ARMAS-16-12.md` (`16469bb`). Fotos en `armas\` (A01–A36, índice `INDICE-ARMAS.md`). Los primeros planos de banco siguen sin luz (no sirven); los de juego sí |
| 03c | Enemigos | Conceptos de referencia para los soldados (no entran en el juego) | Hecho: 5 hojas en `enemigos\\conceptos\\` (básico, jefe, grande/élite, tirador, comandante), 6 vistas cada una, generadas desde la foto real de cada tipo. Diagnóstico del ojo de pago: 3,5/10 |
| 02b | Armas | Combinaciones laterales: 124 bases × 3 (372), tabla por categoría + PNG/JSON/HTML | Hecho: 8 tablas en `armas\combinaciones\TABLA-*.png`, QA 372/372 (124/124 bases), visor `armas\combinaciones\TABLAS-ARMAS.html`. Revisadas a ojo las 8 hojas (a escala de página): celdas completas, boca a la izquierda, fondo plano y etiquetas; algunas armas con margen amplio en la celda, sin defecto grave |
| 02c | Armas | Listado Kermet: bases vs piezas | Hecho: `armas\KERMET-LISTADO.md` y `.json`. 57 del pack: 43 base, 10 nunca base (7 solo piezas + 3 BASE_OUT), 4 retiradas; 19 nombres de hojas sin entrar; 124 bases alcanzables (43 Kermet) |
| 03d | Enemigos | Arreglo de pose y arma de los 17 tipos humanos (peana, brazos, arma en mano) | Capturas hechas: `enemigos\E-humanoides-v2.png` (18×3; QA 54/54). Revisada a ojo: legible en conjunto; **defecto visible:** el escudo de E30 Guardian salía como losa blanca sin textura. Corregido en rama `sonnet/escudo-guardian-16-12` (`0f179b6` tinte+textura, `3b83b58` vertical delante del torso; worktree `C:/Github/PP-escudo`, `tsc` limpio y 21 tests). Captura `enemigos\E30-guardian-escudo-fix.png` (3 vistas, QA 3/3): placa azul con textura y tira naranja. **Falta merge** |
| 09 | Armas | Arreglo de posición y tamaño en primera persona, manos y piezas atravesadas | Capturas y commits en `09-armas-primera-persona\` (`2c26559`, `9879d51`); parejas `*-antes.png` / `*-despues.png` revisadas a ojo (cambio sutil en dedos; fusil/sniper muy oscuros y cerca). Pendiente veredicto del usuario |
| 03b | Enemigos | Primeros planos de los 35 tipos, antes y después | Hecho: `enemigos\\E-modelos-despues.png` (105 celdas), `E-modelos-antes.png` (35), índice `INDICE-ENEMIGOS.md` |
| 03 | Enemigos | Estado de alerta al ser visto | Aceptado en código (`651c592`). Hojas de alerta revisadas en `enemigos\\` (E-alerta-antes/despues.png) |
| 04 | Enemigos | Ciclo de carrera (hound, spider, roller) | Aceptado en código (`d57c8fa`). Hojas de carrera revisadas en `enemigos\\` (E-carrera-antes/despues.png) |
| 05 | HUD | Cola de 7 puntos (dígitos de munición, créditos, granadas, barra de vida, mira, barra de súper) | Aceptado en código (`69d35ab`, `9de7713`; 12/12 tests según el agente). Capturas completas revisadas en `05-hud\completos\`. **Decisión tuya:** vida v1 o v2, súper v1 o v2 |
| 06 | Materiales | Conjunto de 12 materiales con relieve y desgaste | Parcial: 12 materiales PBR KTX2; normales re-exportados UASTC (12/12, NaN 0) y plan B de albedos en `06-materiales\PLAN-B-DATOS.md`. **Pendiente:** verlo en motor con Chrome libre (las sondas S1/S2 salieron sólidas y S3 falló) y confirmar BC7 y llamadas en RX 580 |
| 07 | Armas | Diseños por familia (primera pasada, sobre papel) | Documento escrito; cruzado con la auditoría en `armas\CRUCE-07-08-AUDITORIA.md` (el md de la auditoría no está en el portátil: cruce hecho con `INDICE-ARMAS.md` + métricas JSON) |
| 08 | Arma en primera persona | Criterios de tamaño, agarre y animación | Documento escrito (74 cifras estimadas); cruzado con la auditoría y con lo medido en 09 en `armas\CRUCE-07-08-AUDITORIA.md` |
| — | Enemigos | Primeros planos E01–E35 antes/después | Capturas en curso |

## 03c (conceptos de soldados) — qué son y qué no

Cada hoja sale de la foto real del juego (`enemigos\\tiras\\`) y mantiene tipo, color y visor del original; sube el detalle a nivel de referencia. Sirven de guía para los workers y para juzgar el resultado: no son modelos, el juego no las carga. Las armas que salen en los dibujos son invento del generador; en el juego se usan las del generador propio. Generadas por el plan de Alibaba, coste 0 $ en [proveedor quitado].

## Cómo darme tu input
Basta con el número y lo que opines, por ejemplo: «01 bien», «03 se ve poco», «05 la barra B». Si hay variantes (v1/v2) di la letra de la variante.


## 03 y 04 (enemigos) — capturas completas

En `enemigos/`: `E-modelos-despues.png` (1096x14556, 35 tipos x 3 vistas = 105 celdas),
`E-modelos-antes.png` (380x14556), `E-alerta-antes.png` / `E-alerta-despues.png` (1872x1578),
`E-carrera-antes.png` / `E-carrera-despues.png` (1872x2334), mas `INDICE-ENEMIGOS.md` (E01-E35 con
tipo, vistas, vida real y las cifras de la diferencia) y `NOTAS.md`. QA por pixeles: 105/105 celdas
dentro de umbral. La luz calida que preguntabas del estado de dano es decorado estatico (PointLight
#fff4e6, intensidad 22, 0 Hz): detalle y datos en `enemigos/NOTAS.md`.

Aviso para lotes viejos: el puerto `5211` sirve el worktree ANTES, no esta rama. La primera pasada de
la hoja DESPUES de hoy salio de ahi y fue desechada; si alguna captura del 15-12 etiquetada «despues»
salio de `5211`, hay que repetirla.
