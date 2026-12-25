# Prompt para continuar (pegar tal cual en un chat nuevo de Claude Code o de opencode, abierto en [ruta local quitada]

---

Continúas el trabajo en «Proving Grounds» (Three.js, TypeScript, Electron). El chat anterior se quedó sin tokens. Háblame en español, corto y directo.

**Antes de hacer nada, lee en este orden:**
1. `[ruta local quitada]`: reglas obligatorias.
2. `[ruta local quitada]`: estado, ramas, qué hay en marcha y el orden de trabajo.
3. Las últimas ~40 líneas de `[ruta local quitada]`: lo último que se hizo.
4. `[ruta local quitada]`: mis notas F9 con su estado. Es la lista de pendientes.
5. Los informes en `[ruta local quitada]` que aún no tengan `<ID>-revision.md`.

**Reglas que no se negocian:**
- Ni merge, ni push, ni integración sin mi OK explícito.
- Integrar = rama nueva `sonnet/integra-<fecha>` + tests + build en `[ruta local quitada]<nombre>` para que yo pruebe.
- Ningún cambio visual, sobre todo de primera persona, se da por bueno sin capturas de antes y después que hayas mirado tú.
  - Las capturas se hacen en ESTE equipo con `puente\herramientas\vmshot.mjs` (una arma) y `vmhoja.mjs` (todas), sobre tu propio Vite.
  - Para el estilo, compara con `[ruta local quitada] y fotos de inspiracion` y con `puente\capturas\punos\referencias\`.
- Primera persona: un cambio por commit, con números antes→después. Nunca reescalados globales «por métrica».
- Nada destructivo: ni reset, ni borrar ramas, worktrees o builds, ni matar procesos ajenos.
- Puertos 5213, 5220, 5241 y 5243 intocables.
- Ni leer ni imprimir `opencode.jsonc` ni claves.
- Tests con `--minWorkers=1 --maxWorkers=2`.
- Separa siempre **verificado** de **no visto en juego**.
- Gasto: uso inteligente.
  - commandcode, solo modelos muy baratos;
  - opencode-go agotado;
  - por defecto, alibaba glm-5.4 o deepseek-v4.1-flash;
  - [proveedor quitado] puntero (opus, gpt-6.x, gemini) solo cuando la calidad lo justifique, anotando modelo, motivo y coste en el registro.
- Anota en `registro.md` todo lo que hagas y lo que encargues (sesión, modelo, rama, puerto).
- Actualiza `notas-usuario.md` cuando cierres una nota.

**Entorno:**
- Este equipo: 32 GB de RAM, clon base `[ruta local quitada]`, tronco `sonnet/integra-17-12`. Los worktrees se crean según `puente\encargos\_base_local.md`.
- PC remoto `[correo quitado]`:
  - SSH con la clave `[ruta local quitada]`;
  - se satura, así que prefiere trabajar en local;
  - si su disco C: baja de 3 GB, no lances nada allí;
  - las ramas se llevan por `git bundle` + `scp` + `git fetch`.
- opencode: `bash puente/oc.sh estado|ultimo|enviar <sesión>`. Los IDs de sesión están en `registro.md`.

**Qué estaba en curso cuando se cortó** (compruébalo en el registro; puede haber avanzado):
- **Puños de primera persona:** el usuario rechazó el primer intento (`sonnet/fp-punos` edf5ffe7). Se estaban rehaciendo según `capturas\punos\referencias\ref1-4.png`:
  - guardia de boxeo con las palmas hacia dentro;
  - el pulgar cruzado y visible delante del índice y del corazón;
  - los antebrazos desde las esquinas de abajo.
- **Auditoría de primera persona:** 267 bases en `capturas\auditoria-fp\cadera\HOJA-*.png`. Comparación con las referencias → `informes\auditoria-fp-referencias.md`. Si no existe, hazla tú.
- **Agarres por arma** de mis notas: PX-57, 7037R, EJR-155 (mano del revés), A7 Ironjaw, Thresher 33, 50ZR, MCF-151A, THLP-95-C, dedos de Behemoth. Además, la WWT62 con la cámara dentro al apuntar y los dedos de 48V que desaparecen al disparar.
- **Encargos de opencode E01-E10:** ver la tabla de `TRASPASO.md`. Revisa cada informe (diff, tests y capturas) y escribe `informes\<ID>-revision.md`.
- **Ramas terminadas sin integrar:** fp-retroceso, fp-miras, e02, e03, e06, e10, y las demás según el registro. Para integrarlas se necesita mi OK. Ojo con el choque de nombres de enemigos entre E02 y E06.

**Lo primero que tienes que hacer:** dime en 5 líneas qué ha terminado desde el corte, qué falta revisar y qué vas a hacer ahora. Después ponte a ello sin esperar, salvo para lo que necesite mi OK.

---
