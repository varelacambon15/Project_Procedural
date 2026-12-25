# E14 — Throwaway: recarga «lanzar, explotar y rematerializar»
Rama `sonnet/e14`, worktree `[ruta local quitada]`, desde `sonnet/integra-17-12`. Puerto 5287.
El arma «Throwaway» (fabricante tipo Tediore: busca `tediore` y `throwaway` en src) debe recargar así:
- en vez de la recarga normal, el jugador LANZA el arma;
- el arma vuela con física simple y explota al tocar algo o a los ~1,5 s, con daño en área proporcional a la munición que le quedaba;
- un arma nueva se materializa en la mano con un efecto digital de 0,4-0,6 s.
Revisa la rama `sonnet/tediore` (git log --all --grep=tediore): puede que ya esté medio hecho. Si es así, PARTE de ella y dilo en el informe.
Primera persona: no toques el encuadre ni los agarres.
## Reglas
- Sigue `_base_local.md` (local), `[ruta local quitada]` y `[ruta local quitada]`.
- Un commit por cambio, con números antes→después.
- Todo lo visual se entrega con capturas de antes y después en `[ruta local quitada]<id>\`, hechas en este equipo con GPU (`[ruta local quitada]`) y MIRADAS por ti.
- tsc y tests relacionados en verde (`--minWorkers=1 --maxWorkers=2`).
- Sin merge ni push. Para tu Vite al acabar (solo tu PID).
- Informe de 400 palabras como máximo en `[ruta local quitada]<ID>.md`, separando lo verificado de lo no visto en juego. Anota una línea en el registro.
