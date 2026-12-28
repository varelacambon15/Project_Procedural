# RELEVO de Proving Grounds

**Si acabas de llegar para llevar el proyecto, empieza aquí.** Escrito el 28/12/2026 con la versión 0.50.0. Manda sobre los traspasos anteriores, que quedan como historia en `docs/historia/`, `docs/PROMPT_RELEVO.md`, `docs/HANDOFF-CLAUDE.md` y `docs/PLAN-LARGO.md`. Si algo de aquí contradice al código o a git, mandan ellos.

Quien dirija actualiza §2, §4 y §5 al cerrar cada bloque.

## 1. Los primeros diez minutos

```bash
git fetch origin
git switch kimi/direccion
git merge --ff-only origin/claude/version-0.30
npm ci
npx tsc --noEmit -p .
npx vite --port 5199 --strictPort
```

El `merge` avanza sin conflictos: el 28/12 `kimi/direccion` no tenía nada propio que no estuviera ya en `claude/version-0.30`. Si git se niega, no fuerces: mira qué commits hay (`git log origin/claude/version-0.30..kimi/direccion`).

Después: lee `AGENTS.md` (reglas), abre el juego en el navegador, mira el título, el hall y un nivel, y elige trabajo en §5 por orden. En OpenCode hay tres órdenes preparadas: `/seguir`, `/notas` y `/entrega`.

Mensaje para arrancar un chat nuevo:

> Llevas la dirección de Proving Grounds. Lee `AGENTS.md` y `RELEVO.md` enteros y sigue por el primer punto de §5. Háblame en español de España, de tú. Mira las capturas antes de dar nada por bueno.

## 2. Ramas

| Rama | Qué es | Qué hacer |
|---|---|---|
| `kimi/direccion` | Rama de quien dirige desde OpenCode | Trabajar y empujar aquí |
| `claude/version-0.30` | **La más avanzada** a 28/12: todo lo entregado hasta la 0.50.0 | Partir de ella; no empujarla |
| `astra/sol-1` | Astra (Codex): armas, animaciones, mecanismos y rendimiento. Contiene también `astra/armas-3` | No tocar lo suyo; unir a la nuestra cuando avise el usuario (§4.1) |
| `astra/sol-2` | Siguiente tanda de Astra, según `docs/astra/ENCARGO-SOL-2.md` | Igual |
| `deepseek/<tarea>` | Encargos sueltos | Revisar y unir |
| `main`, `sonnet/*`, `opus/*`, `trabajo-24-11`, `ccr-*` | Históricas o ajenas | Nada |

## 3. Cómo trabajar con el usuario

### El ciclo que funciona
1. El usuario juega y deja **notas** (tecla F9, o el botón de nota) con captura automática. En PC se guardan en `Documentos/ProvingGrounds/sesiones/`. Léelas enteras, con su captura y su contexto (arma, modo, calidad).
2. Cada nota es una tarea. **Reprodúcela primero** con el arma o la semilla exacta y mira la captura. No arregles de memoria.
3. Busca la causa, no el síntoma. El mismo fallo suele estar en toda una familia: mide la familia entera antes y después.
4. Arregla, mira capturas, pasa tests, commit con números.
5. Contéstale nota por nota: qué has hecho, qué no y qué no has podido comprobar.
6. Cuando hay varias cosas hechas, compila una versión y entrégala con capturas.

Delega las decisiones: decide con criterio y sigue sin parar. **Contenido nuevo que se juegue o se vea se le propone antes en dos líneas**; fallos, rendimiento y lo que ya ha pedido, no. Lo hecho sin consultarle está en `docs/POR-REVISAR.md`: no lo amplíes ni lo defiendas.

### Ejemplo de causa y no síntoma
Nota: «Mal agarrada esta arma». La mano quedaba 3 cm baja. Subir la mano en esa arma habría sido el parche. Midiendo 30 armas salió que fallaban todas las de caja, tambor y cinta: la inclinación de la empuñadura se medía por vértices y salía al revés. Se tomó del diseño y se arreglaron todas (`8f83647a`).

### Gusto
- Ciencia ficción cercana y realista, a lo *Coded Arms*. Todo detallado. «Parece de juguete» y «plastilina» son sus críticas más repetidas.
- Efectos espectaculares, a lo *Sparking Zero* o *Jump Force*, sin ser anime del todo. El Coloso, el disco cortante y la destrucción parcial le encantan.
- Sonidos contundentes y serios, con mezclas de grabaciones (`tools/mezcla-sonidos.py`). Nada de pitidos.
- Movimientos suaves, con anticipación, acción y asentamiento.
- Se guía con luz, espacio y sonido, no con marcadores flotantes.

### Decisiones cerradas
- **Into the ProcNet** (campaña): niveles hechos a mano, una temática por etapa. 1 centro de datos, 2 fundición, 3 biolaboratorio, 4 laberinto, 5 núcleo. Referencias: *System Shock* y *Coded Arms* (`docs/REFERENCIAS-DISENO.md`).
- **A los jefes y a los mech se les mata disparando.** Los mecanismos del escenario ayudan, nunca son la única forma.
- Asalto es el modo antiguo (`raid*.ts` en el código); Raid, el nuevo del edificio (`src/game/autor/edificio.ts`).
- Shaft: se entra con los puños; un tema por planta; cuanto más abajo, más largo. Purgador: gigantesco, lento, casi imposible de matar, cuerpo a cuerpo y bolas de energía, aura y rayos oscuros, música de urgencia.
- Perder créditos al morir se queda. Torretas y torres, con vida y duración; aparatos, 30 s como mucho.
- Enemigos solo con vida, sin escudos; no salen en el mapa si no se marcan. Pistolas al principio y armas mejores después.
- Una sola mira por arma y miras bajas. Puntos de tritio o rojos solo en armas futuristas.
- Bullpup es una disposición, no una categoría. La granada no se ve en la mano al lanzarla. Las habilidades no copian efectos de armas.
- Aparcado, sin preguntar: seis súperes más, zona de tensión, dron de asalto.
- La familia de armas que se lanzan al recargar se llama **Throwaway**. El nombre antiguo no debe aparecer en ningún sitio.

### Preguntas abiertas (de una en una, sin insistir)
- Ranuras Misc: se le han dado sugerencias; no implementar hasta que elija.
- Variantes de los humanoides: falta que explique la idea.
- Estados de control en efectos de armas (nota en `src/data/recipes.json`).
- ¿Aclarar más los objetivos del 1-1 y del 1-8?
- Las once decisiones de mundo y economía de `docs/historia/RELEVO_25-12.md` §3: **no se aplican sin su sí**.
- ¿Limpiar los documentos y guiones antiguos que llevan rutas de equipo? Están en `docs/EQUIPO-GLB-17-12.md`, `docs/ESTADO_24-12.md`, `docs/INFORME-ARMAS-17-12.md`, `docs/MODO_DIRECTOR.md`, `docs/estado-al-dia-informe.md` y `tools/capture/{vmhoja,closeup,combinaciones}.mjs`.

## 4. Estado

### 4.1 Astra
Lleva armas, animaciones, mecanismos de disparo, retículas en el cristal y dedos y rendimiento en `astra/sol-1` (incluye `astra/armas-3`; el 28/12, 34 commits sin unir, informe en `docs/astra/SOL-1.md` de esa rama). El encargo siguiente es `docs/astra/ENCARGO-SOL-2.md`: su primera tarea es traer lo nuestro y dejar la unión sin conflictos. Las **notas** del usuario sobre armas sí las arregla quien dirige.
Para unir: rama aparte desde la nuestra, `git merge` de su rama terminada, resolver, capturas de dos armas por familia antes y después (`tools/relevo/taller/`), y solo lo que se vea mejor. Conflictos probables: `gun.ts`, `assembler.ts`, `longmesh.ts`. Sobre los agarres largos y la recarga de revólver manda lo nuestro (notas del usuario).

### 4.2 Campaña
Etapa 1 y etapa 2, completas a mano: diez niveles cada una (`src/data/niveles/e1n*.ts`, `e2n*.ts`; diseño en `docs/procnet-etapa1.md` y `docs/procnet-etapa2.md`). El robot `tools/relevo/juega-nivel.mjs` las termina, pero no mide dificultad. **Etapa 3: hechos a mano del 3-1 al 3-9** (`e3n*.ts`, `docs/procnet-etapa3.md`), cada uno con su máquina propia; falta el 3-10, el jefe. La etapa sigue cerrada en el mapa, pero `ADELANTO` (`src/game/campaign.ts`) deja jugar los hechos al vencer al jefe de la 2. Nadie los ha jugado con las manos: solo el robot, las pruebas y capturas. De la 4 en adelante, por generador.

### 4.3 Shaft
Hecho: módulos, cofres, santuarios, condiciones, afijos, cinco tiendas, catorce eventos, trece salas especiales (tragaperras, doble o nada, cebo, nido, dianas, caja fuerte, piñata, estampida, lluvia, bomba, duelo, parpadeo, ingrávida), ocho salas compuestas, diez temas, pozo diario, Purgador nuevo y los jefes **Fundidor** (temas reactor, fundición y arena) y **Archivista** (archivo, nexo y biolaboratorio): `src/game/shaftjefemodelo.ts` (modelo y poses) y `src/game/shaftjefes.ts` (pelea y todos sus números en `JEFE`); los otros cuatro temas siguen con el Warden. Se ven con `tools/relevo/taller/jefe.mjs`. Al usuario le gustan los diseños amenazantes y pidió que el Archivista fuera poco voluminoso. Falta: el resto de salas y los jefes de los demás temas (`docs/DISENO_SHAFT_TORRE.md` §3.5 y §3.6). La música y los sonidos del Purgador no los ha escuchado nadie: solo están medidos.

### 4.4 Raid y Asalto
Funcionan los dos, con desafíos, partida del día y de la semana. Falta subir su calidad a la de los niveles a mano (`docs/RAID-Y-ASALTO.md`) y jugarlos con mando y en Android.

### 4.5 Notas del usuario del 28/12
Las 16, atendidas: `docs/NOTAS-28-12.md`, cada una con su commit.

### 4.6 Rojos conocidos
`balance-e05`: 1,10005 frente a un tope de 1,1; ya dicho al usuario. `tests/effects.test.ts` no se pasa por orden suya.

### 4.7 Sin uso
`src/game/raidmissions.ts`, `salamodels.ts` y `assets/sala/*.glb` no los usa el juego. Preguntar antes de borrar.

## 5. Qué toca, por orden
1. **Notas nuevas del usuario.**
2. **Shaft:** más salas de §3.5 y, si al usuario le gustan el Fundidor y el Archivista, los jefes de los demás temas (diseño §8.2).
3. **Unir a Astra** cuando el usuario diga que ha terminado un bloque.
4. **Etapa 3, archivo, a mano.** En marcha: el usuario respondió «Continúa» a la propuesta de `docs/procnet-etapa3.md`. Ahí está qué niveles hay hechos, cómo y con qué piezas; solo falta el 3-10, con los pasos escritos. Después, la etapa 5 (biolaboratorio) o la que diga el usuario: propón antes los diez niveles en una tabla. Moldes: `src/data/niveles/e3n*.ts` y `e2n*.ts`. Para medir algo dentro de un nivel, `tools/relevo/sonda-nivel.mjs`.
5. **Asalto y Raid** con calidad de nivel a mano.
6. **Android:** rendimiento, y mando completo en menús e inventario.

Cómo repartir encargos: `docs/DELEGAR.md`. Qué modelo para cada cosa: §10.

## 6. Mapa del código

| Sitio | Qué hay |
|---|---|
| `src/game/main.ts` | Une todo. Expone `window.__game` |
| `src/game/gun.ts`, `arms.ts`, `armmodel.ts` | Arma y brazos. Agarre: `measuredGripSection` → `geoJob` → `clearGrip` |
| `src/game/vmpose.ts`, `vmtracks.ts`, `gunpose.ts`, `vmfit.ts` | Animación por pistas: claves `gun` [x,y,z,cabeceo,guiñada,alabeo] y `left` (mano) |
| `src/weapons/` | Generador: `generator.ts` elige, `longmesh.ts` y `pistolmesh.ts` dibujan, `assembler.ts` monta, `accbank.ts` accesorios, `finish.ts` pinta, `zonas.ts` marca metal, `ligera.ts` versión de enemigos |
| `src/game/dummies.ts`, `enemymodels.ts`, `foedefs.ts`, `squad*.ts`, `facciones.ts` | Enemigos e IA |
| `src/game/lugar/`, `src/data/niveles/` | Niveles a mano: piezas, luz, guion y un fichero por nivel |
| `src/game/torre*.ts` | Shaft: `torreplanta` reparte, `torreobra` y `torresitio` construyen, `torreeventos`, `torresalas`, `torreretos`, `torretiendas` |
| `src/game/autor/` | Generadores de Raid (`edificio.ts`) y Asalto (`asalto.ts`) |
| `src/game/grenades.ts`, `energia*.ts`, `gadgets.ts`, `remote.ts` | Granadas, poderes de energía y equipamiento |
| `src/game/super*.ts`, `coloso.ts`, `discocorte.ts`, `animefx.ts` | Súperes y efectos |
| `src/game/mezclas.ts`, `src/data/mezclas.json` | Sonido por mezclas |
| `src/game/hall*.ts`, `ocio.ts` | Hall e Intendencia |
| `src/game/session.ts` | Notas y registro de partida |
| `src/game/ui/` | Menús, inventario y taller |

El color de vértice de las armas lleva la oclusión en rojo y verde, y en azul también la marca de metal: léelo siempre con `marcaDe` (`zonas.ts`).

## 7. Probar

- **Tests sueltos:** `npx vitest run tests/<fichero>.test.ts`. **Suite entera:** `bash tools/relevo/suite.sh registros/<nombre nuevo>`; tarda bastante más de media hora con cuatro núcleos. En Windows, con Git Bash.
- **En el juego:** `g = window.__game`. Partida nueva: `g.newGame(); g.start.close(); g.state = "play"`. Con `g.debug.manual = true` avanzas tú con `g.step(1/60)`; con `g.debug.noDraw = true` va mucho más rápido. `g.guard.parts` lista los fallos tragados.
- **Capturas y medidas:** `tools/relevo/taller/LEEME.md` (armas, manos, animaciones, Shaft, Purgador, niveles) y `tools/relevo/`.
- **Niveles a mano:** `node tools/relevo/juega-nivel.mjs http://localhost:5199/ e2-l10 7 900`.

## 8. Compilar y entregar

1. Suite en verde, salvo lo de §4.6. Sube `version` en `package.json` y haz commit.
2. `node tools/compila.mjs pc` en Windows. Sale en `release/`.
3. `node tools/compila.mjs apk <código>`, con Java 17 o 21, `ANDROID_HOME` y `PG_KEYSTORE`. La 0.50.0 usa el 5000; el siguiente tiene que ser mayor.
4. **Arranca el exe y mira la pantalla** antes de darlo por bueno: una versión se entregó sin abrir.
5. Enséñale capturas y dile qué hay nuevo, qué no has comprobado y qué toca.

**Clave de la APK:** no está en el repositorio; la tiene el usuario (`debug.keystore`). Con otra clave, Android obliga a desinstalar y **se pierde la partida**: avísale antes para que la exporte (Partidas → Exportar).

El enlace para jugar en el navegador se actualizaba desde Claude (`tools/enlace.mjs` lo prepara). Desde OpenCode no se puede actualizar: entrega el exe y la APK.

## 9. Modelos 3D

Se acabaron los créditos de Tripo y el usuario no quiere gastar más ahí. Por orden:
1. **Por código o Blender.** Va bien para armas, robots y objetos. Moldes: `src/weapons/longmesh.ts`, `src/game/purgadormodel.ts`, `.delegaciones/blender/equipo/_comun.py`.
2. **TRELLIS.2, gratis, para lo orgánico y lo complejo.** Probado el 28/12 con un sabueso: calidad muy cercana a la de Tripo, en menos de dos minutos. Fallos vistos: inventa lo que no sale en la foto (le puso dos colas), aristas algo blandas y una sola pieza. La cuenta gratuita tiene pocos minutos de GPU al día.
   Con el conector de Hugging Face (`https://huggingface.co/mcp?login`, también vale en OpenCode), con la herramienta `dynamic_space` en modo `invoke`:
   - Imagen: demo `mcp-tools/Z-Image-Turbo`. Pide «full body, three-quarter front view, legs clearly separated, plain light grey background, even studio lighting, no text, no logos».
   - Modelo: demo `hugging-apps/trellis-2-turbo`, herramienta `trellis_2_turbo_generate`, con `image` = la dirección de la imagen, `resolution` "1024", `decimation_target` 200000 y `texture_size` 2048. Descarga el GLB enseguida: el enlace caduca.
   - Mira el resultado desde todos los lados: `node tools/relevo/taller/glbver.mjs salida.jpg /ruta.glb`.
   - Cupo real (28/12): un modelo a 1024 pide 150 s de GPU, así que con la cuenta gratuita salen dos o tres al día. A 512 pide menos y para un enemigo basta.
   - **De malla suelta a enemigo articulado:** `python3 tools/trellis/jefe.py raw/trellis/<id>.json raw/trellis/<id>.glb assets/jefes/<id>.glb hoja.jpg` (numpy, scipy y Pillow). La receta JSON dice dónde empieza cada hueso (fracciones de la altura), cuánto se afina (`escala`), qué se tira (`fuera`, así se fueron las alas del Archivista) y el tope de triángulos. Baja de 200.000 a 6.000, cuece color, relieve y luz propia, y proyecta la imagen de partida sobre lo que mira al frente, que es lo que devuelve el detalle. Originales y recetas en `raw/trellis/`.
   - Pide la imagen **de frente**, con brazos separados del cuerpo: se usa también como textura.
   - La cuenta y sus límites son del usuario. Si se acaba el cupo, se espera; no se paga sin su sí.
3. Cualquier GLB entra con `node tools/importar-modelo.mjs` (`docs/TRIPO.md`). No trae piezas separadas ni esqueleto: hay que partirlo con la receta (`separar`, como en `raw/tripo/robot-sabueso.json`).

## 10. Qué modelo para cada cosa

Ninguno barato sustituye del todo a uno grande dirigiendo; lo que más protege la calidad es partir en encargos cerrados, mirar capturas y no saltarse los tests.

| Trabajo | Modelo | Por qué |
|---|---|---|
| Dirigir a diario | Muse Ember 1.1 | El más barato que ve imágenes; ya dirigió este proyecto y repasó bien |
| Lo difícil: fallos que se resisten, arquitectura, juzgar si algo se ve bien | Kimi K3.1 Pro | Mejor criterio; caro, solo cuando haga falta |
| Implementar una pieza cerrada | DeepSeek V4.1 Flash | Barato y fiable si el encargo es concreto |
| Explorar, leer y resumir | GLM-5.3 Flash o MiMo V2.6 Flash | Buenos lectores |

Los agentes de `.opencode/agents/` ya usan este reparto. Resultados reales de cada uno: `docs/DELEGAR.md` §7. Los precios y los cupos cambian: compruébalos en https://models.dev.

Regla práctica: si un modelo barato falla dos veces en lo mismo, pásalo al fuerte con lo que se ha probado ya. Abre un chat nuevo por bloque: los largos pierden detalles.
