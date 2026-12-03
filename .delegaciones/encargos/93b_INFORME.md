# 93b — Lanzadores bajo el cañón, integración: informe (03/12/2026)

Hecho por DeepSeek V4.1 Flash gratis (OpenCode) hasta agotar la cuota; lo terminó y revisó el director.

## Qué hay
- **`src/game/ubgl.ts` (puro):** munición, recarga, disparo y vuelta sola al arma. Daño por perdigón de la escopeta auxiliar = 60 % de una escopeta.
- **Datos:** los tres lanzadores en `accessories.ts` (`ubgl`, solo armas largas; el lanzabolas solo en armas scifi o mejoradas).
- **Montaje:** en `accbank.ts`, `modules.ts`, `loadouts.ts` y el taller. Ocupa la ranura Módulo; lo que hubiera bajo el cañón vuelve al banco y esa ranura queda bloqueada.
- **Juego (`gun.ts`, `main.ts`):** la acción «Activar módulo» (T / cruceta arriba) alterna entre arma y lanzador, con disparo y recarga propios.
- **HUD:** «LG c / r», en ámbar si está activo y en gris si no. Marca de alza al apuntar.
- **Munición:** las cajas rellenan la reserva.
- **Guardado:** `spec.ubglAmmo`, saneado al cargar.
- **Botín:** un 15 % del botín legendario de enemigos es un lanzador. El agente puso 35 %; el director lo bajó.

## Correcciones del director
- **Test de guardado:** usaba un fusil cualquiera con el lanzabolas. Ahora elige uno de era scifi.
- **Textos:** faltaban en inglés y faltaba `acc.eraOnly`.
- **Colocación:** se buscaban vértices cerca de la x del montaje, y las piezas de pocos polígonos no tienen; ahora se usa un rayo desde abajo, en coordenadas del arma.

## Pendiente
- **Modelos 93a:** el primer lanzagranadas salió mal (tubo y placas torcidos y una pieza suelta). Está apartado en el scratchpad y hay que rehacer los tres. Mientras, se usa la pieza provisional hecha por código.
- **Disparo en partida:** sin probar con capturas (lógica cubierta por tests).
- **Tienda (nivel 15+) y cofre de jefe:** sin hacer; de momento solo el botín legendario.
- **Pose de recarga de la mano de apoyo:** no comprobada visualmente.
- **Hueco bajo el guardamanos:** en guardamanos con un saliente, la pieza toca el saliente y queda separada por delante. Se ajustará con la abrazadera del GLB definitivo.

## Tests
- `ubgl` 5/5.
- `accbank`, `save`, `loadouts`, `acctune`, `workshopflow`, `gunplay`, `grenades` e `i18n`: en verde.
- `tsc` limpio.
