# Encargo E01 — Diagnóstico de armas rotas (SOLO LECTURA)

Te dirige Claude (Claude Code). Responde en español. Informe final ≤400 palabras.

## Contexto
Juego "Proving Grounds" (Three.js + TypeScript), armas generadas por piezas. El usuario ha marcado en juego varias armas
como «rotas» o «horribles». Quiero saber POR QUÉ, una a una, antes de arreglar nada.

Armas citadas (nombre tal como sale en el juego):
- AT-762 Mk II — «esta arma está rota, hay que arreglarla»
- TSF-6845N — «quiero saber qué le ha pasado a esta arma, es horrible»; «esta mira está fatal»
- Finch 57-A Mk II — «qué desastre»
- EJR-155 O — «mal agarrada y rota», «la mano del revés»
- 48V O Mk II — «hay que arreglarla, aunque me gusta la idea»
- PC-10C SD — «¿qué es esa cosa que tiene arriba?» y dispara «gritos raros»
- A7 Ironjaw — «el diseño es un palo»

## Acceso
PC de proyectos por SSH (Windows, PowerShell 5.1), reintenta si hay timeout:
`ssh -n -i [ruta local quitada] -o BatchMode=yes -o ConnectTimeout=25 [correo quitado] "..."`
Código de referencia (solo lectura): worktree `[ruta local quitada]` (rama `sonnet/fpreg-claude-17-12`).
Generador: `src/weapons/generator.ts` (`WeaponGenerator.generate(seed, type?, rarity?)`), piezas en `assets/weapons/manifest.json`.
Hojas laterales numeradas de todas las bases (para comparar): `[ruta local quitada]` (en ESTE equipo).

## Qué hacer
1. Localiza cada arma: los nombres los da el generador; busca semillas/tipo/rareza cuyo `name` empiece por ese nombre
   (puedes escribir un script temporal en `%TEMP%` del PC y ejecutarlo con `npx tsx` desde el worktree; NO lo guardes en el repo).
2. Para cada una: base (`parts[0].from`), piezas y accesorios, arquetipo, y qué falla probablemente: pieza mal anclada,
   escala/rotación, pieza de otra familia que no encaja, accesorio absurdo, sockets ausentes, sonido de otra clase, etc.
   Señala archivo y línea o entrada del manifest responsable.
3. Si puedes, render lateral de cada una con `[ruta local quitada]` (ver su cabecera; necesita servidor Vite:
   usa SOLO el puerto 5263 con `--strictPort`, arráncalo y páralo tú mismo dentro del mismo script, matando solo tu PID).
   Guarda las imágenes en `[ruta local quitada]` del PC.
4. Propón la corrección concreta por arma (sin aplicarla) y si es de código/datos o requiere Blender.

## Reglas estrictas
- SOLO LECTURA en los repos: nada de commit, checkout, merge, reset, stash, borrar ni editar archivos del repo.
- Nunca leas ni imprimas `opencode.jsonc` ni secretos.
- Puertos prohibidos: 5213, 5220, 5241, 5243, 5262. Mata solo procesos que tú arranques.
- Tests, si los ejecutas: `--minWorkers=1 --maxWorkers=2`. No ejecutes `tests/effects.test.ts` completo.
- Si C: del PC baja de 2 GB libres, para y avisa.
- Gasta poco: no reintentes en bucle; si algo se bloquea, anótalo y sigue con la siguiente arma.

## Entrega
Tabla: arma | semilla/tipo/rareza | base y piezas clave | causa probable (verificada / deducida) | arreglo propuesto | código o Blender.
Separa lo verificado de lo deducido.
