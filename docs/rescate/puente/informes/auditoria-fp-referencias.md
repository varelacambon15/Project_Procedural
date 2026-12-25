# Auditoría FP desde la cadera frente a las referencias (2026-12-19)

Encargo de solo lectura: no se ha tocado código ni se ha hecho ningún commit. Imagen: `puente\capturas\auditoria-fp\comparativa.png`.
Material: 8 referencias locales (callofdutymw3_8, Captura 001028, 001146, bullpup, BF2042 png, maxresdefault 2, 4 y 5) y las 23 hojas, ampliando unas 15 capturas sueltas. No hizo falta buscar en internet: las referencias locales cubren todas las clases salvo la ametralladora ligera, y la he juzgado con el mismo criterio que el fusil.

## Estándar de las referencias
1. **Posición:** el arma va abajo a la derecha. El cajón queda en torno al 60-65 % del ancho y al 65-75 % del alto. La boca apunta en diagonal hacia el centro sin taparlo.
2. **Tamaño:** una pistola ocupa unos 10 % del ancho más la mano. Un arma larga ocupa el 35-45 % del ancho y no pasa de la mitad de la altura.
3. **Ángulo:** se ve sobre todo el lomo y la parte trasera del arma, nunca el perfil. **La culata queda fuera del cuadro**, por abajo a la derecha.
4. **Pistola y revólver:** van a una mano (REF B) o a dos manos juntas bajo el arma. El antebrazo entra desde abajo a la derecha y se ven el pulgar y el dorso del guante.
5. **Armas largas:** la mano izquierda agarra el guardamanos a media distancia, no en la boca. El antebrazo entra desde abajo a la izquierda, algo doblado.
6. **Escopeta:** la mano izquierda va en el corredor, cerca del cajón (maxres 001146).
7. **Manga:** se ven entre 1/4 y 1/3 del antebrazo, con manga y guante. La mano nunca tapa el arma: deja visibles el lomo y las miras.
8. **Óptica:** en los francotiradores la mira telescópica está dentro del cuadro y no tapa el centro.

## Resultado (267 bases)
| Clase | OK | Leve | Grave |
|---|---|---|---|
| Pistola (40) | 14 | 18 | 8 |
| Revólver (40) | 19 | 8 | 13 |
| Subfusil (22) | 0 | 12 | 10 |
| Fusil (25) | 0 | 19 | 6 |
| Bullpup (40) | 0 | 0 | 40 |
| Escopeta (40) | 0 | 35 | 5 |
| Francotirador (20) | 0 | 13 | 7 |
| Ametralladora ligera (40) | 0 | 39 | 1 |
| **Total** | **33** | **144** | **90** |

**OK:** 001 005 007 010 018 020 022 023 030 032 033 034 035 038 041 042 045 046 047 051 053 054 056 057 058 059 060 065 068 069 077 078 080. **Leve:** todos los demás números que no aparecen en la lista de graves.

## Patrones, ordenados por cuántas armas afectan
| # | Patrón | Nº | Ejemplos | Arreglo que propongo (opinión) | ¿Claro u opinión? |
|---|---|---|---|---|---|
| P1 | Armas largas de perfil y algo altas: la culata entra enorme por el borde derecho | ~180 (todas las largas) | 112, 221, 253 | **Rotación por clase:** girar unos grados para enseñar el lomo e inclinar hacia abajo, de modo que la culata salga por abajo. Bajar y llevar a la derecha la posición. Sin escalar. | Claro que la culata se ve; los grados son opinión |
| P2 | Brazo izquierdo recto, como un palo, con la mano en la boca del cañón | ~187 (todas las largas) | 106, 175, 253 | **Agarre:** retrasar el ancla de la mano de apoyo a media distancia del guardamanos (en escopetas, al corredor) y doblar el codo | Claro |
| P3 | Bullpups gigantes que tapan media pantalla y salen por arriba | 40 | 133, 157, 161 | **Posición por clase:** adelantar y bajar el arma. Como la empuñadura está atrás, el cuerpo del arma queda junto a la cámara. Solo si eso no basta, reducir la escala de esta clase y únicamente de esta clase, con captura antes/después frente a bullpup.png | Claro |
| P4 | Bloque de culata o cuerpo gigante (piezas «x-subfusil», «x-fusil», «x-sniper», «sbox») | ~20 | 088, 214, 124 | Revisar la geometría de esas bases (la culata del modelo es enorme), no el encuadre | Claro; la causa es opinión |
| P5 | Revólver con la mano por encima, envolviendo el arma | 9 | 048, 063, 073 | **Agarre** por base (rsuper, rmagnum-scifi o modern, rheavy-modern): el ancla de la empuñadura parece detectada en el lomo | Claro |
| P6 | Antebrazo izquierdo cruzado en horizontal desde la izquierda | 9 | 002, 019, 049 | **Agarre:** la mano de apoyo debe entrar desde abajo, bajo la empuñadura | Claro |
| P7 | Arma girada sobre su eje (canteada 20-30°) | ~10 (leve) | 026, 055, 062 | **Rotación:** corregir el giro lateral por base | Opinión |
| P8 | Antebrazo derecho horizontal desde el borde derecho | 4 | 013, 064, 074 | **Agarre / IK del codo** de esas bases | Claro |
| P9 | Piezas sueltas o barras hacia la cámara | 5 | 211, 040, 102 | Revisar el montaje de accesorios (culata o brazo de pistola, mira) | Claro |

## Graves (90)
- **Pistolas:**
  - 002, 008, 011, 019 y 039: antebrazo izquierdo cruzado (P6).
  - 013: antebrazo derecho horizontal (P8).
  - 017 y 040: barra larga hacia la cámara (P9).
- **Revólveres:**
  - 044: el antebrazo tapa el arma.
  - 048, 063, 066, 071 y 073: mano por encima (P5).
  - 049, 050, 075 y 079: mano por encima y además brazo izquierdo cruzado (P5 + P6).
  - 064, 070 y 074: antebrazo derecho horizontal (P8).
- **Subfusiles:**
  - 088, 091, 095, 096 y 099: culata o cuerpo gigante (P4).
  - 089 y 092: arma pegada a la cámara, con la mano encima.
  - 094: amasijo de piezas, arma girada.
  - 097: enorme y sale por arriba.
  - 102: piezas sueltas y arma girada.
- **Fusiles:**
  - 104, 112 y 124: culata gigante.
  - 109, 114 y 123: cuerpo enorme que sale por arriba.
- **Bullpups:** del 128 al 167, los 40: demasiado grandes, tapan la mitad derecha (P3).
- **Escopetas:** 184, 196, 199, 200 y 202: culata o cuerpo gigante (P4).
- **Francotiradores:**
  - 208, 214 y 217: bloque gigante.
  - 211: poste con disco flotando junto al arma.
  - 220: la óptica sale del cuadro y hay un bloque.
  - 221: culata en bloque que tapa un tercio de la pantalla.
  - 227: mano izquierda abierta y suelta, sin agarrar.
- **Ametralladora ligera:** 257: arma vista de frente, en vertical.

## Verificado y no visto en juego
- **Verificado en las capturas:** la clasificación anterior y los patrones P1-P3, P5, P6, P8 y P9.
- **Opinión:**
  - las causas (anclas de agarre, pivote del bullpup, geometría);
  - el reparto entre OK y leve en las pistolas, porque la miniatura es pequeña;
  - el pulgar: desde la cadera y a este tamaño no se juzga bien, hace falta una captura de cerca.
- **No visto en juego:** el movimiento (balanceo y retroceso) y la vista con mira.
- **Prudencia:** ningún patrón exige un reescalado global. Solo P3 podría necesitar escala, y únicamente para la clase bullpup, en un commit propio y con captura antes/después.
