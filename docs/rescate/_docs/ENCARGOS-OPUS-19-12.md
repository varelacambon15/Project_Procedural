# Encargos para Opus — 19/12/2026

Contexto: el barrido de bases >6.000 tris del manifest de `ee3469e` está **completo al 100 %** (todas rehechas en ramas locales `sonnet/*-17-12`, verificadas por el director, **sin integrar**). La cola nocturna quedó agotada; esto es lo que sigue, por orden de prioridad.

**Estado al ampliar (19/12, mañana):** los encargos **4 (SK-256: no existe en las 257 ramas; búsqueda con evidencia ya hecha)** y **6 (doblemira: 4/4 en fusil_6, fusil_4 y Krone-5F vía Node)** están **cerrados por el director: no repetir**. Tampoco duplicar lo que otros agentes tienen en curso esta mañana: siguiente tanda de efectos, IA de escaleras (melee), Miras T1, cadena de etapas ProcNet hechas a mano (E3–E5 verificadas, E6 en curso), temas sci-fi de raid y muerte/zonas de tensión. Cerrados y verificados anoche, listos para integrar: cámara paso 16 (`sonnet/cam16-17-12`), Tediore reales (`sonnet/tediore-17-12`), ProcNet 5×5 garantizado por test (`sonnet/procnet5x5-17-12`) y las etapas ProcNet E3–E5 en su cadena (`b3f2d44`→…→`81c2d186`).

## Reglas comunes a todos los encargos

- Repo real en el PC por SSH: `ssh -n -i [ruta local quitada] -o BatchMode=yes -o ConnectTimeout=25 [correo quitado]`. Reintentar a los 5 s si hay Connection closed/reset/timeout (hasta 8). Scripts complejos por PowerShell `-EncodedCommand` (base64 UTF-16LE) **en primer plano** con timeouts acotados; evitar WMI/`Get-CimInstance` (lento en este PC).
- Un worktree propio por tarea desde `ee3469e` (plantilla: `git worktree add --no-checkout -b sonnet/<slug>-17-12 <ruta> ee3469e`, sparse-checkout `src tests tools assets/weapons raw/kit39 raw/pack2 raw/pack3 raw/pack4 raw/pack5 raw/pack6`, junction `node_modules`, copia de `raw/pack19_kermet/juego` si hace falta). Commits por paso, **sin push ni merge**, sin tocar `main`, sin borrar nada.
- PC justo de recursos: RAM ~3,9 GB libres, disco ~32 GB. Tests con `--minWorkers=1 --maxWorkers=2`. `raw/pack19_kermet/` siempre untracked, nunca se commitea.
- Secretos solo por variables de entorno; jamás leer ni imprimir `opencode.jsonc`.
- Medir el GLB real primitiva a primitiva antes de tocar nada: el conteo del manifest puede mentir por abajo (causa en código: `finish()` en `tools/convert.js` cuenta antes de `bakeAO`/`subdivideLarge`).
- Informe por tarea ≤300 palabras con commits, antes/después medido y checks ejecutados. Si te niegas o te bloqueas, registra el motivo literal (REFUSAL) y sigue con el siguiente encargo independiente.

## 1. PBR: bajar draw calls de 415–515 a ≤350 (candidato expreso para Opus)

Las sondas/texturas BC7/UASTC ya están (parcial: los draw calls siguen altos). Mide draw calls por escena/arma en el juego, identifica los mayores contribuyentes (materiales por pieza, texturas, objetos repetidos) y reduce con criterio (fusión/instanciado/atlas lo que aplique) hasta ≤350 sin regresión visual. Evidencia: conteo antes/después + captura comparativa + tests del kit en verde. No volver a pedir assets PBR nuevos al usuario: es optimización de lo que hay.

## 2. Integración de ramas en `sonnet/pruebas` (solo preparar, sin push)

Hay ~105 ramas sin integrar. Prepara la rama de integración **sin push ni merge a main**: fusiona `manifest.json`/catálogos por entradas JSON y resuelve los solapes ya conocidos —`enemigos-variedad`/`enemigos2`, `granadas`/`granadas-clasif`, tests `*1612`—, dejando lista de conflictos que no puedas resolver con criterio. Verifica con tests (`kit.test.ts`, `compat`, `montaje_largas`) en primer plano. El push/merge final lo da el usuario en su sesión.

## 3. Validación visual en Chrome de lo ya rehecho

Todo lo demás quedó verificado por números/tests; falta el ojo humano en el juego. Capturas en Chrome de: gripcheck 18/18, alza rústica en ADS, barrido de sala, recarga doble, ópticas, puños, gancho, efectos —y ver en primera persona las bases rehechas esta noche (fotos laterales ya en `galeria\resultados\armas\revisar-17-12`, incluida la de fusil_7 por render directo). Incluye revisión visual de los flips de normales del clustering ya contados por base (borgia-12: 607, colossus: 260, pioneer-4: 246, krone-5f: 230, volkov-30: 220, ranger-21: 193, laker-8k: 170, krone-45: 232, krone-5k: 162, sirocco-t: 121, fx05: 252, gseries: 142, ak12: 108, kestrel-9: 93, lpm1: 32; en w-m249/volkov-u/bullpup-b el recuento final fue 0 con normales planas). Si un flip se ve, repórtalo con captura; no redecimes a ojo sin medir.

## 4. SK-256: búsqueda profunda con evidencia

En `ee3469e` no existe: 0 hits, 376 armas revisadas, único «SK» = `x-k-skarn-61` (3.682 tris). Se menciona solo en `_docs\ENCARGOS-ARMAS-17-12.md`. Busca en todas las ramas, historial, packs raw y docs del repo (variantes: `SK-256`, `SK256`, `sk_256`…). Si aparece: mide manifest vs GLB real y, si tiene sobrepeso o grosores malos, rehazla con el mismo objetivo doble (<6.000 con margen **y** proporciones sanas) y contrato intacto. Si no aparece: informe de bloqueo con la búsqueda exacta (rutas/comandos) para poder pedir el dato con precisión.

## 5. Avisos y sockets desajustados ya medidos (lote de arreglos pequeños)

- `boca_diametro_m` de fusil_7; juntas de sniper_0/fusil_7; sockets top/rail de SR410.
- Sockets muzzle preexistentes desajustados (la punta real no casa con el `diameter`): `x-k-volkov-k` (tubo 1,6–2,2 cm vs Ø2,83 cm), `a-shotgun` (`diameter` 0,1101 conservado con cañón de 2,7 cm), `x-k-laker-8k` (punta 19,0×17,7 mm vs Ø20,4 mm), `x-k-volkov-30` (punta 1,46×1,44 cm vs Ø1,18 cm). Decide por base, con medida antes/después, si se corrige el socket o el tubo; no toques contrato sin dejar evidencia.
- Confirmar que las 3 combos de REV-H usan base `x-rev-h` sin donantes; si no es así, corregir y dejar test/comprobación.

## 6. `doblemira` inconcluso en tres bases

Quedó sin concluir por timeout en fusil_6 y fusil_4, y ni se lanzó en Krone-5F (exige servidor :5199 + Chromium). Relánzalo en condiciones (o acota el timeout con margen y di el estado si el entorno falla), en las tres bases, y reporta resultado por base. Si un timeout se repite, diagnostica dónde cuelga en vez de reintentar en silencio.

## 7. SHAFT// — continuar desde lo que ya hay (T2 en adelante)

Ya existen y están verificadas por sus autores: T1 (`sonnet/shaft-t1-17-12`, `b63eb10`: plano de torre puro + tests) y las ramas `shaft-run` (7b6d306), `shaft-economia` (b6b0950) y `shaft-purgador` (ae173d0). Antes de seguir, audita solapes entre esas tres y el diseño (`_docs\DISENO_SHAFT_TORRE.md`, §15) para no duplicar: lo siguiente en la lista es **T2** (estratos de 5 plantas con tema por semilla, jefe en la 5.ª, cofre del estrato y salida al hall), en lógica pura con tests como T1, en worktree propio desde el tip que corresponda según la auditoría —dilo en el informe—.

## Encargos adicionales (ampliación 19/12, tras los anteriores)

### 8. Integración fase 2: ejecutar el merge por tandas (tras el encargo 2, con OK del usuario)

Cuando el usuario dé el OK expreso de merge/push (decisión pendiente en `seguimiento.html`), ejecuta la integración preparada en el encargo 2 **por tandas verificadas**, sin saltarte el orden: primero la cadena ProcNet (`sonnet/procnet-niveles-17-12` `b3f2d44` trae las etapas 1–2 y cuelga de `ee3469e`; encima E3–E5 `e72cebef`/`5da3b0e8`/`81c2d186` y las que sigan), luego el barrido de bases, y después el resto (cam16, tediore, shaft-t1, efectos…). Fusiona `manifest.json`/catálogos por entradas JSON, corre `kit.test.ts` + `compat`/`montaje`/`procnetlevels`/`campaign` por tanda en primer plano y deja registro de solapes resueltos y de los que queden abiertos. Sin push hasta OK expreso, como siempre.

### 9. SHAFT// T3 + T4 (tras cerrar T2)

- **T3:** arma de entrada (pistola o revólver, vuelve siempre al hall) + extracción de 1 objeto y transportador. Lógica pura y datos primero (sin render nuevo): la partida en el pozo empieza con el arma de entrada, al extraer sales al hall con el objeto y el transportador queda registrado.
- **T4:** corrupción por planta (fases, Codicia y ecos), sin luces reales nuevas. Determinista por semilla/planta, con tests.
Ambas sobre el tip que deje la auditoría del encargo 7, con tests en el estilo de `shafttower.test.ts` y sin tocar lo verificado de T1.

### 10. SHAFT// T5/T6 El Purgador: cerrar desde `shaft-purgador`

Audita la rama existente (`sonnet/shaft-purgador-17-12`, `ae173d0`) contra el diseño (`DISENO_SHAFT_TORRE.md` §15): llegada, estados Acecho/Caza/Furia, habilidades por aparición, sonido y pulido visual. Cierra los huecos con lógica pura + tests donde aplique (el pulido visual/sonido con captura o declaración explícita de lo no visto). No rehagas lo que la rama ya traiga bien; dilo con evidencia por bloque.

### 11. Blender: enemigos E1 + piloto de animación (E2)

Según `_docs\INVENTARIO-BLENDER-19-12.md`: rediseña por fragmentación `dron_bombardero` (3.464 tris/123 meshes), `dron_reparador` (2.628/84) y `arañita` (1.404 tris/65 primitivas) con objetivo ≤4.000 tris y ≤45 meshes, **preservando los pivotes `mov_*`** que usa la animación procedural actual. Después, un piloto de animación real en 1 enemigo (andar, atacar, recibir daño, caer) decidiendo con evidencia clips GLB vs procedural mejorado (hoy: 0 clips en 74 GLB). Criterio: conteo de tris/meshes/materiales antes-después + captura; sin captura, dilo.

### 12. IA de enemigos: fases 2–3

Implementa las fases 2–3 de la IA de enemigos sobre el sistema vigente (FSM/comportamiento actual), en lógica pura con tests deterministas (transiciones de fase, condiciones de entrada/salida sin oscilaciones). Coordinación: el pathing melee a escaleras lo lleva otro agente en paralelo —no pises su grafo de rutas; si tus fases necesitan coste de escaleras, apóyate en lo que haya en `ee3469e` y deja el resto anotado—.

### 13. Modo Raid completo sobre el generador vigente

Sobre `raidgen.ts` (niveles aleatorios ya existentes): desafíos por partida, misiones diarias y semanales (semilla por fecha, deterministas y testables) y sus recompensas en datos, reutilizando objetivos/modificadores/eventos ya soportados. Sin tocar los temas de raid (hay un agente con los temas sci-fi en paralelo): tu capa es misiones/desafíos/recompensas, con tests de determinismo por fecha y de no solape con el sistema de campaña.

### 14. Armas donantes y accesorios nuevos (Blender + integración)

Importa con el patrón ya probado (medir GLB real, <6.000 tris con margen y proporciones sanas, contrato de piezas/sockets intacto, fotos laterales de la serie `revisar-17-12`): donantes M4A1, AK15, AR-15 Hera, LAM MK23 y holográfica SMGSUPP; y accesorios nuevos bocas/chokes/bípode (Blender + integración en el kit). Una base/accesorio por commit en su rama, con `kit.test.ts` en verde y la foto lateral generada por el mismo método de render directo usado para fusil_7/pistol_1.

### 15. Hall: sala de mando, pantallas de carga y mobiliario

Rediseño del hall con la sala de mando, pantallas de carga para las transiciones y mobiliario (tienda, radio/MP3, TV local/YouTube), reutilizando los sistemas de UI/escena vigentes y sin assets nuevos que no puedas generar/medir. Verificación con capturas en Chrome de cada pantalla/espacio tocado (sin captura no hay entrega, como en el encargo 3) y tests de UI existentes en verde.

## Fuera de alcance

- No reabrir el barrido >6.000: está cerrado y verificado base a base (detalle en `seguimiento.html`); solo SK-256 (encargo 4).
- No volver a pedir PBR ni decisiones ya anotadas como «esperan de ti» en `seguimiento.html` (color de MP412REX, Spirit Nova/ficha 21, cápsulas/precios, modo cacería, caída de grandes, poses reales, cámara/FOV paso 16, mapeo SK-256).
