# Raid y Asalto: encargo del usuario (27/12) y diseño

## Nombres (decisión del usuario, 27/12)
«Quiero cambiar el nombre de raid… Raid será este nivel nuevo, y el original será asalto.»
- **ASALTO** = el modo que ya existía (en el código sigue siendo `raid*.ts`; en pantalla era «Incursión»): niveles parecidos a la campaña.
- **RAID** = el modo nuevo: espacio abierto con un edificio al que se entra como se quiera.

## Lo que pidió
- **Asalto (antes raid).** «Quiero que su sistema de creación de niveles sea excelente y produzca niveles de tanta calidad como hechos a mano. Quiero que añadas desafíos, niveles semanales… Todo eso.» «Genera niveles parecidos a la campaña.»
- **Raid (nuevo).** «Empiezas en una zona abierta, de temática aleatoria (puede ser una de las del juego) y tienes que asaltar un edificio, un rascacielos, una torre, un garaje… Una estructura aleatoria llena de enemigos para conseguir un objetivo. Puede ser eliminarlos a todos, puede ser descargar información en un usb, puede ser plantar una bomba… Quiero que los objetos y lo demás del entorno sea destruible. Piensa en Rainbow Six Siege en Terrorist Hunt o en Cruelty Squad.» «Un espacio abierto con un edificio en el que debes de entrar de cualquier manera.» Debe aprovechar habilidades, equipamiento y granadas.

## Punto de partida
- `raidmissions.ts` (partida del día con nombre, tema, rasgo y modificadores; 3 misiones diarias y 2 semanales con racha) está escrito y probado, pero **no está conectado al juego**.
- Los niveles a mano (`src/data/niveles`, `src/game/lugar`) ya resuelven sitios creíbles: plantas, puertas, luz, texturas, maquinaria, tareas, guardias que patrullan.
- Las coberturas y columnas ya se rompen (`breakables.ts`).

## Idea común
Un planificador de **plantas** compartido (Asalto lo usa para niveles enteros; Raid, para el interior del edificio), que piense como quien diseña a mano y escriba en el mismo formato que los niveles a mano, para heredar su luz, materiales, sonido e IA:
1. **Programa:** qué es el sitio (oficinas, garaje, almacén, laboratorio, hotel…) y qué habitaciones necesita, con tamaño y vecindad.
2. **Recorrido:** camino principal con bucles; toda sala importante con dos entradas como mínimo; un punto que se ve pronto y se alcanza tarde.
3. **Habitaciones de autor** con variantes, no muebles sueltos al azar.
4. **Ritmo:** tensión, combate, respiro, sorpresa y clímax; nunca dos salas seguidas con lo mismo.
5. **Control de calidad:** se generan varios candidatos por semilla, se puntúan (líneas de tiro, coberturas, rodeos, callejones, variedad, tiempo de recorrido) y se queda el mejor.

## Asalto
Conectar misiones, asalto del día y de la semana (misma semilla para todos, reglas fijas, premio una vez y récord propio), desafíos por partida y después cambiar el generador de salas en cuadrícula por uno que monte niveles como los de campaña (sitio reconocible, tareas, atajos, guardias y clímax).

## Raid
- **Fuera:** explanada con coberturas, vigías y varias entradas a la vista (puerta principal, muelle, ventana, azotea).
- **Entrar a tu manera:** puertas y tabiques que se revientan; el gancho y el salto sirven para subir; el dron, para mirar antes.
- **Dentro:** grupos que defienden zonas, patrullas y reacción al ruido. Caen tabiques, muebles, ventanas y barricadas, nunca lo que sostiene una planta.
- **Objetivos:** limpiar, descargar datos y salir, poner una carga y defenderla; más adelante, rescate o captura.

## Estado (27/12)
- **Puestos separados** en el hall y **dificultad general** en Ajustes (no en cada modo), por decisión del usuario.
- **Raid:** `src/game/autor/edificio.ts`, 8 edificios × 5 encargos. Vigías en las ventanas (`asoma`): rompen el cristal al verte y dejan el sitio si entras en su planta. Prueba: `tests/autor-raid.test.ts`.
- **Asalto:** `src/game/autor/asalto.ts`. 8 sitios, 3 duraciones, 5 tareas y 3 cierres. Bloques alrededor de un corazón (patio, atrio o nave); la compuerta del final se ve al llegar y se abre la última; atajos que se abren desde dentro. `juega()` lo recorre entero sin saltarse puertas y descarta lo que no se puede terminar; de los que valen se queda el de mejor nota. Prueba: `tests/autor-asalto.test.ts`.
- **Motivos para volver:** `src/game/retos.ts`. Tres desafíos por partida, partida del día y de la semana (premio una vez y mejor tiempo) y cinco encargos (tres del día, dos de la semana). Prueba: `tests/retos.test.ts`.
- `raidmissions.ts` sigue sin usarse: sus misiones medían las salas en fila de antes. `startRaid` (salas en fila) ya no sale en el menú; lo usan herramientas de prueba.
- **Falta:** jugarlo entero a mano, con mando y en Android; medir en un móvil.
- **Zona de tensión:** aparcada en todos los modos por decisión del usuario (`TENSION_ACTIVA` en `src/game/tension.ts`).

### Menús y desbloqueo (27/12, decisión del usuario)
- El encargo de Raid sale siempre al azar; no se elige.
- Los edificios se abren en orden (`ORDEN_EDIFICIOS` en `src/game/retos.ts`): ganar en uno abre el siguiente. «Al azar» solo reparte entre los abiertos; las partidas del día y de la semana pueden tocar cualquiera.
- Pantalla de partida común a todos los modos: `src/game/ui/partida.ts`. Fotos en `assets/menu/`, hechas con `tools/capture/portadas.mjs`.
