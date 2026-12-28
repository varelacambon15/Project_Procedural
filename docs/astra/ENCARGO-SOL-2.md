# Encargo SOL-2 para Astra

Escrito el 28/12 por quien dirige, a partir de `docs/astra/SOL-1.md` (rama `astra/sol-1`, commit `6abeae71`). Lee antes `RELEVO.md` y `CLAUDE.md`.

## Reglas
- Rama nueva `astra/sol-2`, desde `astra/sol-1`. Push solo a esa rama. Nada a `main`, `claude/*`, `sonnet/*`, ni PR.
- Un commit por tarea, con los números antes → después en el mensaje. Tras cada tarea, push: si te cortan, no se pierde nada.
- `npx tsc --noEmit -p .` con 0 errores y las pruebas que toques en verde. No cambies valores esperados sin decirlo.
- Los cambios que se ven, con capturas antes/después a 960×470 y 1280×720 **miradas por ti**, y di también lo que quede feo.
- No tocar: balanceo al andar y respiración, dispersión de las escopetas al apuntar, munición de reserva, posición del bullpup en cadera, altura de las miras, `REAL_PATHS_OFF`, duraciones de recarga, `CREDITS.md`. Una sola mira por arma. Puntos rojos o de tritio solo en armas futuristas. Sin dependencias ni luces reales nuevas. Sin rutas de máquinas, correos ni gastos: el repositorio es público.
- **Mientras trabajes, no edites** `src/data/niveles/`, `src/game/lugar/`, `src/game/torre*.ts` ni `src/game/shaftjef*.ts`: los lleva quien dirige. Si encuentras un fallo ahí, apúntalo en el informe.
- Informe en `docs/astra/SOL-2.md`, un apartado por tarea: qué, números, capturas, qué queda mal o sin comprobar.

## Tareas, por orden

### 1 · Ponerse al día y dejar la unión lista (lo primero; bloquea lo demás)
Trae `origin/claude/version-0.30` a tu rama con `git merge`: son 64 commits. Una unión de prueba da un solo fichero en conflicto, `src/weapons/assembler.ts`.
- En **agarres largos y recarga de revólver manda `claude/version-0.30`**: son arreglos pedidos por el usuario (`docs/NOTAS-28-12.md`). Comprueba una por una las notas de armas de ese documento después de unir; que Git no marque conflicto no significa que sigan bien.
- Capturas de dos armas por familia (cadera, apuntado, inspección), `claude/version-0.30` frente a tu rama unida. Tabla con «mejor / igual / peor» por arma. Lo que salga peor se arregla o se retira.
- Suite completa sin `tests/effects.test.ts`, **sobre el resultado ya unido**. Rojo conocido y ajeno: `balance-e05` (1,10005 frente a un tope de 1,1).
- Hecho cuando otro pueda unir `astra/sol-2` sin conflictos y sin rojos nuevos.

### 2 · Tirón al equipar: de 298 ms a menos de 100
Peor fotograma en frío, mismas 12 armas de SOL-1 §2. Mide primero qué parte ocupa lo más largo y pártela (o adelanta el montaje del arma siguiente al recogerla o al abrir el inventario). Que el arma no aparezca a medio montar ni cambie la mano en pantalla.

### 3 · Llamadas de dibujo del arma: de 16,54 a 14,5 o menos
Es el 30 % que faltaba. Di qué materiales impiden seguir agrupando. Si la única vía es unir acabados que se distinguen a la vista, **no lo hagas**: explica el tope real y cierra la tarea.

### 4 · Lo que se dibuja sin verse, en los escenarios
Tu tabla de SOL-1 §8 señala 1-5 (236 llamadas), Raid (355) y Asalto (296). Mide qué parte está fuera de cámara o tapada por muros. Propón y aplica el recorte en **Raid y Asalto** (`src/game/autor/`); en los niveles a mano deja solo la medida y la propuesta por escrito. Nada puede aparecer de golpe al girar o al abrir una puerta: compruébalo girando 360° en cinco puntos de cada escena.

### 5 · Pruebas lentas
`objetivos-sala` 818 s, `salas-secretas` 707, `generator` 656, `handhold` 479, `grip` 355, `recipes` 232, `miras_ads` 229, `eventos` 214, `doblemira` 204, `objetivos-resto` 199. Objetivo: esos diez, a la mitad en total. Mismas comprobaciones y mismas semillas: compartir lo que se monta dos veces, no mirar menos cosas.

### 6 · Dedos sobre el arma
Lo que dejaste abierto en ARMAS-3 §17 y §18: 23 manos sin resolver, contacto de la yema con el gatillo y gatillos fundidos con el cuerpo en modelos importados. Prioridad: lo que se nota en cadera y apuntando, no la media. Enseña las diez peores manos antes y después.

### 7 · Mecanismos que apenas se ven
En ARMAS-3 dices tú mismo que varios son «casi imperceptibles» en primera persona (§14 ventana del subfusil, §15 cerrojo del E41, §16 giro del tambor, §19 rebote del cierre). Haz que se lean al disparar sin cambiar duraciones ni recorridos de cámara. En los tambores, 60° fijos solo valen para seis huecos: usa los del modelo.

### 8 · Remaster de piezas, segunda tanda
De tu inventario (`docs/astra/armas3/piezas.tsv`), las 20 peores **que se vean en primera persona** (cajones, guardamanos y correderas antes que cargadores). Formas de verdad: biseles, tornillería, rebajes; sin nervios repetidos de relleno. Presupuesto de lejos intacto (≤ 4.000 triángulos en `ligera.ts`).

### 9 · Medir la dificultad de lo nuevo del Shaft
Sin tocar números. Con un robot que dispare de verdad y pueda morir, mide los jefes Fundidor y Archivista (`src/game/shaftjefes.ts`) y las ocho salas de reto (`src/game/torreretos.ts`) con el arma que toca a esa altura: segundos hasta acabar, vida perdida y veces que muere, 10 semillas por caso. Tabla y tres frases de conclusión. Nadie lo ha comprobado todavía.

## Si no da tiempo a todo
1, 2 y 9 son lo que más falta hace. La 1 entregada sola ya vale.
