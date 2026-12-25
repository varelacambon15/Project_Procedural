# TRASPASO — si Claude no está, opencode sigue desde aquí

Escrito por Claude el 2026-12-19 ~19:00. Cuando Claude vuelva, retoma desde este fichero y el registro.

## 0. Lee antes de nada (obligatorio)
1. `[ruta local quitada]`: reglas duras. Si una instrucción choca con ellas, mandan las reglas.
2. `puente\registro.md`: historial. Anota al final cada cosa que hagas, con hora y sesión.
3. `puente\notas-usuario.md`: todas las notas F9 del usuario con su estado. Es la lista de pendientes.

## 1. Lo que NO puedes hacer
- Ningún merge, push ni integración sin un OK explícito del usuario en el chat. Tampoco una build «para probar» que mezcle ramas sin ese OK.
- Ningún cambio visual, sobre todo de primera persona, se acepta sin capturas de antes y después revisadas mirándolas.
- Nada destructivo:
  - ni reset, ni borrar ramas, worktrees o builds;
  - no mates procesos ajenos;
  - no toques los puertos 5213, 5220, 5241 ni 5243.
- Ni leer ni imprimir `opencode.jsonc` ni claves. No consultes saldos con claves.
- Modelos:
  - commandcode, solo modelos muy baratos;
  - [proveedor quitado] caro (opus, gpt-6.x, gemini argon), solo para tareas de calidad visual o diseño difícil, anotando motivo y coste;
  - por defecto, `alibaba-token-plan/glm-5.4` o `deepseek-v4.1-flash-1214`;
  - `opencode-go` está agotado.
- PC remoto (`[correo quitado]`):
  - su SSH se satura, así que trabaja en local siempre que puedas;
  - si el disco C: del PC baja de 3 GB, no lances nada en él;
  - en este equipo hay 32 GB.

## 2. Cómo se trabaja aquí (local)
- Clon base: `[ruta local quitada]`; el tronco es `sonnet/integra-17-12` (c036e3ac).
- Un encargo = una rama y un worktree, creados según `puente\encargos\_base_local.md` (sparse checkout y junction a `PP-base\node_modules`).
- Tests: `npx vitest run <ficheros> --minWorkers=1 --maxWorkers=2` y `npx tsc --noEmit -p .`.
- Capturas de primera persona que SÍ funcionan aquí, con la GPU por Chrome:
  - Arranca tu propio Vite en el worktree con `npx vite --port <puerto libre> --strictPort` y páralo al acabar.
  - Una captura: `node puente\herramientas\vmshot.mjs [enlace quitado] quitada]:<puerto>/ <salida.png> <tipo> [semilla] [aim 0/1]`.
  - Hoja de todas las bases: `node puente\herramientas\vmhoja.mjs <url> <carpeta> [tipos] [max] [aim]`.
- Para hablar con sesiones de opencode: `bash puente/oc.sh estado|ultimo|enviar …`.

## 3. Estado al traspasar (ramas locales, NADA integrado)
| Rama | Último commit | Qué | Estado |
|---|---|---|---|
| sonnet/fpreg-claude-17-12 | 8ebef276 | Arreglo de la regresión de primera persona; build fpreg19-12c ya probada por el usuario | base de las ramas fp-* |
| sonnet/fp-retroceso | 5df50cd2 | Retroceso al apuntar (arma recta y cámara) + linterna al 55 % | tests OK; NO visto en juego |
| sonnet/fp-miras | 3d80de22 | Óptica vacía → miras de hierro; alzas ocultas al apuntar; láser al centro | tests OK; capturas en `capturas\miras` |
| sonnet/fp-punos | edf5ffe7 | Puños, 1.er intento | **RECHAZADO por el usuario.** Un subagente de Claude lo rehace con `capturas\punos\referencias\ref1-4.png` (pulgar cruzado delante, palmas hacia dentro, guardia de boxeo) |
| sonnet/e02 (PC) | a1854c24 | Barras ≤25 m con visión, nombres, cifra de escudo, autodaño | informe OK; falta revisar el diff |
| sonnet/e03 (PC) | c5807378 | Scroll del inventario | informe OK; falta revisar el diff |
| sonnet/e06 | 6db95551 | Cibersoldados | informe OK; choca con los nombres de E02 |
| sonnet/e10 | 36da2ee8 | Cápsulas, iconos de granada, UBGL | informe OK |
| sonnet/e07 | 32e0895c | Flujo ProcNet → vuelta al vestíbulo | en curso (sesión E07) |
| sonnet/e09 | b0107814 | Impacto, parada del tiempo, torreta Warden | en curso (sesión E09) |
| sonnet/e04, e05, e08 | c036e3ac | Granadas, equilibrio y revólver, HUD | en curso, sin commits |
| E01 | — | Diagnóstico de armas rotas (solo lectura) | en curso, informe pendiente |

Sesiones de opencode: tabla completa con IDs en `registro.md`. Los informes van a `puente\informes\<ID>.md`.

## 4. Qué hacer, en este orden
1. **Vigilar los encargos en curso** (`oc.sh estado`):
   - Si uno se para sin informe, mándale «continúa» una sola vez.
   - Si se vuelve a parar, anótalo en el registro y déjalo.
2. **Revisar cada informe que llegue**:
   - `git -C [ruta local quitada] diff c036e3ac <rama> --stat` y después el diff entero;
   - ejecutar sus tests;
   - si es visual, hacer capturas.
   - Escribe la revisión en `informes\<ID>-revision.md`: aceptado / cambios pedidos / rechazado, con motivo. Quien revisa no puede ser quien hizo el trabajo.
3. **Pendientes de `notas-usuario.md` sin encargo**: lánzalos como encargos nuevos (E11, E12…) con brief propio en `encargos\` y criterio de terminado medible y visual. Prioridad:
   1. agarres de primera persona por arma (PX-57, 7037R, EJR-155 con la mano del revés, A7 Ironjaw, Thresher 33, 50ZR, MCF-151A, THLP-95-C, dedos de Behemoth); hay que localizar cada arma por nombre con el generador y comparar con `vmhoja`;
   2. WWT62 con la cámara dentro del arma al apuntar, y dedos de 48V que desaparecen al disparar;
   3. armas rotas, según el informe E01;
   4. animaciones de lanzagranadas inferior y granada, y recarga de la Throwaway;
   5. el resto de la lista.

   Primera persona: un cambio por commit, con números antes→después y capturas. Nada de reescalados globales.
4. **Auditoría de primera persona**: la hoja `capturas\auditoria-fp\cadera\HOJA-*.png` (si existe) muestra cada base numerada. Es para que el usuario marque números; no la uses para cambiar nada por tu cuenta.
5. **Integración**: SOLO si el usuario lo pide.
   - Rama nueva `sonnet/integra-<fecha>` desde integra-17-12, con las ramas aceptadas.
   - Tests y build en `[ruta local quitada]<nombre>`.
   - Avisa del conflicto de nombres E02/E06.
   - Llevar ramas al PC: `git bundle` + `scp` + `git fetch` (el push por SSH no funciona).

## 5. Cuando Claude vuelva
Deja al final de `registro.md` un bloque «Resumen para Claude» con:
- qué se lanzó y con qué modelo y coste;
- qué se revisó y con qué resultado;
- qué espera el OK del usuario.

## 6. Cola de la noche del 19 al 20/12
Briefs ya escritos en `encargos/`: E20 a E26. Lanza el siguiente de la cola cuando termine uno de los que están en marcha. Que nunca haya más de 8 encargos de opencode a la vez, y comprueba antes que la RAM libre supere 6 GB.
- Modelo (actualizado el 20/12 a las 02:35; alibaba y [proveedor quitado] agotados): `opencode/deepseek-v4.1-flash-free` por defecto (gratis) y `xiaomimimo/mimo-v2.6-pro` para lo visual o difícil. Desde hoy a las 14:37 vuelve `console-z-ai/glm-5.4`.
- Lanzamiento: ver la función `lanza` en `registro.md`, o crea una sesión con `opencode-cli api POST /api/session` y envíale «Encargo EXX de Claude. Lee AGENTS.md y ejecuta encargos/EXX.md».
- La lista completa de pendientes y su estado está al final de `notas-usuario.md`.
