# Plan: enemigos que se comportan como lo que son (APROBADO 29/11/2026)

Base: `.delegaciones/VOCES_TIPOS.md` (cómo atacan hoy). Hoy casi todos solo persiguen y pegan/disparan.

| Tipo | Nuevo comportamiento | Equipo |
|---|---|---|
| gunner | Se cubre tras columnas, asoma y dispara ráfagas | Granada de fragmentación si te quedas quieto tras cobertura |
| commander | Órdenes reales: uno flanquea, otro te cubre | Despliega torreta (1 por combate) |
| sniper | Cambia de posición tras cada disparo | Deja mina si te acercas y huye |
| medic | Se queda detrás de los suyos | Cúpula de escudo sobre aliado malherido |
| guardian | Escolta al soldado más cercano, lo tapa con el escudo | — |
| small | Te rodea por la espalda | — |
| large / sturdy | Carga en línea recta cuando te tiene a tiro | — |
| elite | Esquiva lateral cuando le apuntas | — |
| caster, glitch, warden, boss | Sin cambios | — |

Reglas de juego limpio: todo equipo/granada se telegrafía (sonido + callout de radio + marca en el suelo),
cada enemigo tiene enfriamiento y hay límite por sala. Reutilizar los GLB de equipo del jugador (Blender).

Fases (una a la vez, glm-5.4 solo si flash no basta):
1. Cobertura + granada del gunner (base común: puntos de cobertura, telegrafiado, enfriamientos).
2. Comandante (órdenes + torreta) y sanitario (cúpula).
3. Sniper (reposición + mina), guardian, small, large/sturdy, elite.
Después: enganchar las voces (`PLAN_VOCES.md`) a estos eventos reales.
