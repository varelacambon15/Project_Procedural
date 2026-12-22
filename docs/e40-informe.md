# E40 · Efectos de arma: informe

Rama `claude/e40-efectos`, desde `sonnet/integra-20-12` (0.26.0). Auditoría: `docs/e40-auditoria-efectos.md`.

## Commits y efectos

**Tanda 6** (d19e8ed7)
- Aliento de combate (A): +6% de cadencia tras 10 s sin recibir daño.
- Munición térmica (B): marca de 2 s; el siguiente disparo, +35%.
- Cadena de bajas (B): 3 bajas (≤3 s entre ellas); rayo de ×1,2 a 3 enemigos.
- Conversión elemental (B): rota fuego, eléctrico y explosivo al recargar.

**Tanda 7** (5e5f7a85)
- Doble recarga (B): recargar en vacío llena la otra arma.
- Ventana de oportunidad (B): +25% al deslizarte y 3 s después.
- Lluvia ácida (B): 4+5% del daño por segundo; 3 pilas, 4 s.
- Modo de ruptura (B): 10 impactos; 6 s en automático, −35% de retroceso.
- Modo por apuntado (B): ráfaga de 3; apuntando, tiro suelto con +45%.

**Tanda 8** (7f460c85)
- Cañón fantasma (L): cada 7 disparos, ×2,5 a través de todo.
- Patas (L): 5 s disparando al 45%; explosión al 50% de «Usar y tirar».
- Bumerán (L): al 35%, hasta 3 enemigos; explosión al 60%.
- Órbita (L): esfera perseguidora; explosión al 100%.

Sabueso y Racimo también se reconstruyen ahora en la mano.

## DPS simulado (jefe / grupo, respecto al arma sin efecto)

| | Fusil | Revólver |
|---|---|---|
| Cañón fantasma | 1,29/1,37 | 1,23/1,20 |
| Patas | 1,52/1,69 | 2,48/2,72 |
| Bumerán | 1,36/1,73 | 1,82/3,01 |
| Órbita | 1,29/1,45 | 1,51/1,75 |
| Recarga detonante | 1,77/2,06 | 3,48/4,08 |
| Núcleo Solar | **0,54/0,97** | 2,12/2,89 |

El **Núcleo Solar** ya era la legendaria de esferas; no lo he tocado.

## Verificado

- `tsc` y `vite build`: OK. `effects.test.ts` (aparte): 35/35.
- Suite: 1.461 pasan, 2 omitidas y **no está en verde**: fallan `search`, `e04` y `materials` (falta `pngjs`). Los tres fallan igual en la 0.26.0 sin mis cambios.
- Tests nuevos: 19 (`tests/e40-efectos.test.ts`, `tests/e40-dps.test.ts`).
- En el juego (sala de tiro): vuelos, daño y reconstrucción de las tres lanzables; veneno, réplica, rayo, ráfaga, automático y doble recarga.

## No visto

- Partida real, sonido, móvil ni pasillos estrechos.
- De lejos, las patas apenas se distinguen.

## Para decidir

- ¿Subir el Núcleo Solar en fusil y subfusil?
- Fallo anterior: los rayos de las armas eléctricas usan el número de objetivos como metros (2-4 m de alcance). Corregirlo cambia el equilibrio.
