# 75b — Sala de mando: reorganización e integración de los GLB (coder; después de 75a)

Contexto: `src/game/world.ts` ~475-547 (sala B: mesa holográfica, bancos de consolas, columnas, ordenadores de
modos `modePcs` en fila pegados a la pared x = NX0 + 9). Modelos nuevos en `assets/sala/` (encargo 75a). Mira cómo
cargan GLB `src/game/gadgetmodel.ts` / `sentrymodel.ts` y reutiliza ese patrón (carga una vez, clona).

## Antes de tocar
Captura la sala tal cual (960×470 y 1280×720, desde la puerta y desde el centro) en
`docs/capturas/sala_mando/antes_*.png` con Playwright (`window.__game`, dev server `npm run dev`, puerto 5199 si
está libre; si no, otro puerto con `--port`).

## Nueva organización
- Pasarela de entrada → estrado con la mesa holográfica en el centro (se mantiene el holograma actual encima).
- Los 4 puestos de modo en SEMICÍRCULO alrededor del estrado, de cara a quien entra, cada uno con su zona:
  franja de suelo emisiva y rótulo del color del modo (Incursión cian, Supervivencia rojo, Defensa ámbar, Into the
  ProcNet violeta), separación clara entre ellos y el rótulo legible desde la puerta. Into the ProcNet en el
  centro/más destacado.
- Los bancos de consolas a lo largo de las paredes laterales y del fondo, sin tapar la pantalla de misión.
- Columnas nuevas en las mismas posiciones; techo se queda.
- **Pantalla grande del fondo (pedido del usuario, le gusta): ESTADO DEL CONTENIDO DESBLOQUEADO.** Sustituye el mapa
  decorativo actual por un panel legible desde la puerta (ES/EN): Into the ProcNet (etapas 1-5 con candado/estrellas
  x/15 y jefe vencido), récords de Supervivencia y Defensa, súperes desbloqueadas x/total, nivel del jugador.
  Datos reales del guardado; se redibuja al entrar en la sala o al volver de una partida (no cada frame).
- Mismos `Interactable` id/etiquetas y misma interacción que hoy (solo cambian posiciones/modelos); actualiza los
  colliders a la nueva colocación. Pantallas de los puestos: la textura de canvas actual (rótulo + icono) aplicada a
  `pantalla_principal`; la `franja_color` tintada al color del modo.
- Si un GLB falla al cargar, que quede el modelo viejo (no pantalla vacía).
- Sin luces nuevas (todo brillo emisivo/aditivo). Respeta rendimiento: clona geometría/materiales compartidos.

## Verificación
`npx tsc --noEmit` limpio; tests de lo que toques. Capturas `docs/capturas/sala_mando/despues_*.png` en los mismos
encuadres; míralas y describe honestamente qué mejora y qué no. Comprueba que los 4 modos se pueden abrir
andando hasta su puesto. No commit. Solo `world.ts` (+ un módulo nuevo `salamodels.ts` si hace falta) y capturas.
