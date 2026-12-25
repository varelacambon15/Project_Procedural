# E12 — El maniquí solo en el campo de tiro; en combate, enemigos de verdad

Base: `encargos/_base_local.md` (local). Rama `sonnet/e12`, worktree `[ruta local quitada]` **desde `sonnet/e06`** (contiene los cibersoldados fusilero, pistolero y escopetero). Puerto Vite: 5279.

## Decisión del usuario (19/12)
La familia «maniquí» (basic, armored, shielded, sturdy, small, large, elite y boss «Coloso de prueba») debe existir SOLO en el campo de tiro. En oleadas, incursiones, ProcNet, defensa, hackeo, cacería y azoteas, esos huecos los ocupan enemigos propios de combate.

## Pasos
1. Inventario (sin tocar nada). Con `git grep` en `waves.ts`, `waves.json`, `dummies.ts`, `squadai.ts`, `procnet*`, raids, defense y hack, lista cada sitio donde un modo de combate crea un tipo de la familia maniquí, con número de línea. Anótalo en el informe.
2. Familia de combate «cibersoldado», que sustituye 1 a 1 a la del maniquí conservando el papel y el equilibrio (vida, velocidad, daño, peso de aparición):
   - basic → cibersoldado raso (cuerpo a cuerpo o el papel actual del basic);
   - armored → cibersoldado blindado;
   - shielded → cibersoldado con escudo;
   - sturdy → cibersoldado pesado;
   - elite → cibersoldado élite;
   - small y large → sustitúyelos por los que mejor encajen (p. ej. fusilero, pistolero) o quítalos de combate, y justifícalo;
   - boss «Coloso de prueba» → jefe de combate propio con nombre nuevo, o el mech pesado, y justifícalo.
   Usa los GLB que ya hay (base, asesino, pesado…) con tinte, silueta y accesorios distintos de los del maniquí. **De lejos no debe parecer un maniquí:** nada de cuerpo liso de muñeco.
3. Nombres i18n en es y en, con claves `foe.*`. Esto sustituye al renombrado de la rama E02 (`foe.*`); avisa en el informe de cómo casa con E02 al integrar.
4. El campo de tiro no cambia: sigue con sus maniquíes y nombres.
5. Tests:
   - uno que recorra todos los generadores de combate y compruebe que ninguno crea un tipo de la familia maniquí;
   - uno que compruebe que el campo de tiro sigue creándolos;
   - más `gunmen`, `waves`, `procnetlevels`, `soldados72`, `silueta1612` e i18n (`--minWorkers=1 --maxWorkers=2`), y tsc.
6. Capturas de antes y después de una oleada y de una sala de ProcNet, más una fila con los nuevos tipos de combate al lado de los maniquíes, en `puente/capturas/e12/`. Revísalas tú.

## Prohibido
- Tocar la primera persona (gun.ts salvo lo imprescindible, anim.*, vmfit, hipframe, arms).
- Merge o push.

## Informe
`puente/informes/E12.md`, de 400 palabras como máximo: inventario, tabla de sustituciones con su equilibrio antes→después, verificado frente a no visto, y capturas.

## ACTUALIZACIÓN del usuario (19/12 ~22:20): plantilla definitiva de enemigos medianos de combate
El «Tirador» (gunner) se FUSIONA con el cibersoldado: deja de existir como tipo aparte en combate. Los fusilero, pistolero y escopetero de E06 se reparten entre estos tipos:

| Tipo | Arma y comportamiento |
|---|---|
| **Cibersoldado** | Pistola o subfusil (variante por aparición). Es la tropa base. |
| **Cibersoldado CQC** | Escopeta; busca la distancia corta. |
| **Cibersoldado de asalto** | Rifle de asalto en ráfagas; de vez en cuando lanza una granada. |
| **Cibergranadero** | Ballesta con virotes explosivos LENTOS: se ven venir y se pueden esquivar. |
| **Cibersoldado de élite** | Rifle de asalto, más vida y precisión; también lanza granadas. |
| **Cibercapitán** | Pistola. Usa habilidades y equipamiento: mini torretas desplegables, granadas y otras. DIRIGE escuadras (con `squadai.ts`: órdenes y posiciones para los de su escuadra). |

- Cada uno con silueta, tinte y arma visibles distintos; ninguno parecido al maniquí.
- Equilibrio por papel: el capitán y el élite pesan poco en la aparición, el raso mucho.
- Si el encargo se alarga demasiado, entrega por fases con un commit cada una:
  1. fusión del tirador, cibersoldado, CQC y asalto;
  2. granadero y élite;
  3. capitán con sus habilidades y el mando de escuadra.
