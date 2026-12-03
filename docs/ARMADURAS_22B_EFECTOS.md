# Armaduras 22b: catálogo de efectos para aprobar — 03/12/2026

**Qué hay hoy (`src/game/armor.ts`):**
- 3 ranuras: casco, torso y piernas;
- 3 variantes: ligera, estándar y pesada (la mediana pedida ya existe como «estándar»; solo cambia el nombre que se ve);
- 5 rarezas;
- reducción de daño, con un tope del 60 %;
- 1–2 ventajas numéricas (vida, regeneración, velocidad, súper, resistencia a explosiones o fuego…).

**Lo que falta:** que las épicas y las legendarias se noten al jugar, que haya bonus de conjunto y que los efectos se vean.

## Regla general
- **Común a rara:** solo números, como hoy.
- **Épica (violeta):** los números más **un efecto único** de una lista por ranura (abajo). Lleva brillo violeta en sus líneas.
- **Legendaria:** los números más **un efecto legendario** fijo por modelo, con nombre propio, silueta distinta y animación de emisión.
- **Conjunto:** 2 o 3 piezas de la misma **línea** (ligera, estándar o pesada) y de rareza épica o mejor dan un bonus de línea.

## Efectos épicos (uno al azar de su ranura)

| Ranura | ES | EN | Qué hace | Visual |
|---|---|---|---|---|
| Casco | Ojo de halcón | Hawkeye | Al apuntar 1 s, marca a los enemigos que ves durante 4 s | Contorno naranja en los marcados |
| Casco | Sobrecarga neural | Neural Surge | Una baja por la cabeza recarga un 15 % de la súper | Destello cian en el visor |
| Casco | Radar pasivo | Ping | Cada 8 s, un pulso revela a los enemigos a 20 m tras las paredes | Onda en el suelo |
| Casco | Calma | Steady | Al apuntar, el retroceso baja un 20 % si llevas 2 s sin recibir daño | Línea del visor fija |
| Torso | Escudo de emergencia | Last Stand | Bajo el 25 % de vida, escudo de 40 puntos durante 3 s (enfriamiento de 30 s) | Burbuja hexagonal |
| Torso | Vampiro | Leech | Las bajas devuelven 8 de vida | Hilo rojo desde el enemigo |
| Torso | Placa reactiva | Reactive Plate | Recibir una explosión empuja a los enemigos cercanos | Anillo de choque |
| Torso | Disipador | Heatsink | Inmune a quemarse; el fuego te recarga la granada | Vapor en los hombros |
| Piernas | Impulso | Kick-off | Deslizarte te da +25 % de velocidad durante 2 s | Estela en los pies |
| Piernas | Aterrizaje duro | Hard Landing | Caer desde más de 2 m hace un pequeño golpe sísmico | Polvo y onda |
| Piernas | Recarga en carrera | Run & Gun | Recargas sin perder velocidad al esprintar | — |
| Piernas | Paso fantasma | Ghost Step | Agachado, los enemigos tardan un 50 % más en verte | Parpadeo de fallo digital |

## Legendarias (una por conjunto, con nombre y aspecto propio)

| Nombre | Ranura y línea | Efecto | Visual |
|---|---|---|---|
| **Corona del Arquitecto** / Architect's Crown | Casco ligero | Las bajas por la cabeza dejan una **copia de ti** (holograma) que distrae 3 s | Halo de datos sobre la cabeza |
| **Corazón de Reactor** / Reactor Heart | Torso pesado | Al llenarse la súper, **pulso** que aturde a los enemigos a 8 m | Núcleo naranja que late en el pecho |
| **Zancada Cero** / Zero Stride | Piernas ligeras | **Doble salto** corto, con impulso en el aire | Propulsores en los tobillos |
| **Espejo Negro** / Black Mirror | Torso estándar | Un 15 % de las balas recibidas **rebotan** al tirador | Reflejo de fallo digital en las placas |
| **Ojo del Pozo** / Shaft Eye | Casco estándar | Ves la **vida de los enemigos** y sus puntos débiles brillan | Monóculo naranja (como la referencia 04) |
| **Pistones Titán** / Titan Pistons | Piernas pesadas | Sin penalización de velocidad de la pesada; **embestida** al esprintar | Pistones con vapor al andar |

## Bonus de conjunto (épica o mejor)

| Línea | 2 piezas | 3 piezas |
|---|---|---|
| Ligera | +6 % velocidad | El primer disparo tras deslizarte hace +30 % de daño |
| Estándar | +10 % de recarga de granada | Al recargar el cargador vacío, +15 % de cadencia durante 3 s |
| Pesada | Las explosiones te hacen un 20 % menos | Al recibir más de 50 de daño en 1 s, 2 s de reducción extra del 25 % |

## Cómo se ve al activarse (sin luces reales nuevas)
- Solo emisión y partículas, como el resto del juego.
- Una pista sonora corta por efecto (los 70 sonidos del encargo 24 tienen huecos libres).
- Texto flotante pequeño la primera vez que salta cada efecto en la partida.

## Plan después de aprobarlo
1. **Código:**
   - en `armor.ts`, `epic?: EpicId`, `legendary?: LegendaryId` y `line` (tests de lógica pura);
   - enganches en `main.ts`: daño, bajas, deslizamiento, salto, súper;
   - textos ES y EN;
   - sin migración: las partidas son desechables.
2. **Piloto en Blender:** un conjunto mediano completo (casco, torso y piernas, ≤3.000 triángulos por pieza), con el
   listón de los soldados de `raw/pack18_soldados_seg/` y de la referencia `04_negra_monocular.jpg`.
3. Después, las variantes ligera y pesada, y las 6 legendarias.

## Preguntas para ti
1. ¿Te gustan los efectos? Marca los que quitarías o cambiarías.
2. **Zancada Cero** da doble salto: ¿encaja con el movimiento del juego, o lo prefieres como impulso de deslizamiento largo?
3. **Espejo Negro** devuelve balas: ¿demasiado fuerte para el modo campaña?
4. El nombre que se ve de la variante «estándar»: ¿**mediana**, como dijiste, o **asalto**?
