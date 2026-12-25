# Criba de lo rescatado (25/12/2026)

Origen: ramas `kimi/rescate-*`. Comparado con `claude/version-0.30`.

## SHAFT//: diseño de la torre (18/12, 781 líneas) contra el juego

| Parte del diseño | Estado | Qué se hace |
|---|---|---|
| Plantas de varias salas, cabina de llegada y de bajada, niebla en el mapa | Hecho (4–7 salas; el diseño pide 5–9) | Se queda; subir a 9 en estratos hondos cuando haya más tipos de sala |
| Entrada solo con pistola o revólver, que siempre vuelve | Hecho | — |
| Corrupción, Codicia, arrastre entre plantas | Hecho | — |
| Purgador: acecho, caza, furia, dispersión y habilidades por aparición | Hecho | Falta su llegada (silencio, apagón, puerta que se abre sola) y la música al revés |
| Jefe cada 5 plantas, cofre, salir con un arma o seguir | Hecho (los jefes del juego) | Faltan Archivista y Fundidor |
| Fragmentos y conversión a créditos | Hecho (1,2 por fragmento al salir; el diseño decía 1) | Se queda el 1,2: lo recomendó la simulación posterior |
| **Módulos (48) y sinergias (16)** | **Faltaba. Hecho ahora: 31 y 6** | Resto por tandas |
| Transportador | Hecho a medias: se envía desde la cabina, siempre y barato | Por decidir: volver a la sala propia, 1 de cada 3 plantas, y a los precios por rareza |
| Cofres por calidad y llaves | Falta | Implementar |
| 8 tiendas | Hay 1 | Implementar por tandas |
| Santuarios (tratos) | Falta | Implementar |
| 36 salas especiales, 17 eventos convertidos en sala | Falta | Implementar por tandas |
| 20 eventos de planta y 8 de viaje | Falta | Implementar por tandas |
| 10 condiciones de planta | Falta | Implementar |
| 12 afijos de élite y familias de enemigos por tema | Falta | Implementar |
| Ecos, armas inestables y corruptas | Falta | Implementar |
| Pozo diario | Falta | Al final |

**Obsoleto del diseño:** la radio de la IA, las voces y cualquier texto de ficción (decisión posterior: la historia la cuenta el escenario y la hace el usuario); «Tu propio hall» y «Campo corrupto» tal como estaban, porque el hall ha cambiado.

## El resto

| Rescatado | Veredicto |
|---|---|
| Manos de revólver (`rescate-e28-manos`) | Obsoleto: los agarres de pistolas y revólveres se rehicieron el 23 y 24/12 |
| Torreta clavada a su base (parche `161643b2`) | Ya está |
| Otros 8 parches sueltos | Marcas vacías, sin código |
| Textos de logros | Ya está: el aviso de medallas pendientes tiene uso |
| Robot de pruebas (`tools/robot.mjs`) | Útil como herramienta; no entra en el juego |
| Notas de partida (F9) | Casi todo hecho; queda lo de abajo |
| Encargos E01–E29, informes y prompts | Históricos |

**De las notas, sigue pendiente:** Throwaway que se lanza, explota y se rehace en la mano (comprobar), cilindros y cachas de los revólveres más pobres, radio y música en el hall, montura de raíl instalable y donantes M4A1/AK15/AR-15 Hera/LAM MK23.

## Módulos, comprobado

- `tests/torremods.test.ts` 7/7: tres cartas distintas y repetibles, nunca tres comunes, una maldita como mucho; efectos, sinergias, iconos y textos ES/EN.
- En el juego: remate al 15 % de vida, onda de Descarga, Segundo aliento con respiro, Vida de reserva a la mitad, dos Placas 40 → 30,3 de daño, Avaricia con Purgador al 80 % y Contraseña (se va y la barra queda en el 60 %).
- Sin comprobar: equilibrio en partidas largas.
