# G3G3AI.md — instrucciones para el agente de G3G3AI en Proving Grounds

Este repositorio lo trabaja sobre todo **un chat de Claude** (ramas `opus/*`; al 05/12, `opus/campana`). Tú (G3G3AI) eres un ayudante
**opcional**: puedes llevar solo las tareas de tu lista y **nunca** debes estorbar a ese chat. Si dudas, no hagas
nada y pregunta al usuario.

## 1. Lee primero (en este orden)
1. `CLAUDE.md` (reglas del proyecto; valen también para ti).
2. `.delegaciones/TRASPASO_05-12.md` (estado al día de la rama `opus/campana`, la de trabajo) y `docs/TRASPASO_OPUS.md`.
3. `.delegaciones/LISTA_PENDIENTES.md`, sección «ESTADO AL 05/12» (no está en GitHub: solo en la carpeta local).

## 2. Qué puedes hacer (y nada más)
| Id | Tarea | Cómo se comprueba |
|---|---|---|
| `auditoria-i18n` | **Solo lectura.** Revisa `src/i18n-menus.ts` y `src/i18n.ts`: claves que estén en un idioma y no en el otro, textos en inglés dentro del bloque español (o al revés), y `t("…")` usados en `src/` que no existan en ningún bloque. Escribe `docs/informes/i18n_auditoria.md` con la lista (fichero, clave, problema). | El informe; cada hallazgo con su línea. |
| `tests-logica` | Tests nuevos para funciones puras **sin test propio** (sin DOM ni Three.js en escena: datos, cálculos, generadores). Primero un informe corto con las 5 candidatas y por qué; después los tests, uno por fichero nuevo `tests/<modulo>.test.ts`. **Nunca** cambies código de `src/` ni tests existentes. | `npx tsc --noEmit` limpio y `npx vitest run tests/<fichero> --exclude ".claude/**"` en verde. |
| `blender-rodante` | Bajar `assets/enemigos/enemigo_rodante.glb` de 3.956 a **≤ 3.500 triángulos** (sigue pendiente el 05/12) sin cambiar silueta, nombres de pieza ni pivotes `mov_rueda`/`mov_torreta`. | Recuento leyendo los `indices` del GLB. |
| `blender-mech` | Separar la **cabina/visor** del mech (`assets/enemigos/enemigo_mech_pesado.glb`, 5.824 triángulos) en una malla `cabina` dentro de `mov_torso`, para que sea su punto débil; ≤ 6.000 en total (sigue pendiente el 05/12). | Recuento y nombres de nodos. |

**Fuera de tu lista (no las toques aunque parezcan fáciles):** armas, brazos y animaciones, miras, enemigos, campaña,
ritmo, props, súperes, rendimiento, sonidos, retículas, físicas, desmembramiento. Las lleva el chat de Claude o
necesitan juzgar capturas (tú no ves imágenes). Si el usuario te pide expresamente otra cosa, hazla en tu propia rama
y avísale de que debe decírselo al chat de Claude.

Con un modelo local (p. ej. Qwen 35B-A3B en el portátil): empieza por `auditoria-i18n`, luego `tests-logica`. Las de
Blender piden un modelo potente.

## 3. Cómo trabajar sin estorbar
- **Ramas propias:** `g3g3/<id>` (p. ej. `g3g3/auditoria-i18n`), creadas desde `opus/campana`.
  **Nunca** hagas commit ni push en la rama por defecto, `trabajo-24-11` ni ninguna `opus/*`. Nada de force push ni de
  rebase de ramas ajenas. Sin pull requests salvo que el usuario los pida. El repositorio de GitHub es **público**.
- **Reserva:** tu primer commit en `g3g3/<id>` crea `docs/informes/G3G3AI_ESTADO.md` con «en curso: <id>, fecha».
  Antes de empezar, mira `git branch -a --list "*g3g3/*"`: si ya hay una rama `g3g3/<id>`, continúa esa.
- **No edites** los traspasos ni `LISTA_PENDIENTES.md`: tu estado va en `docs/informes/G3G3AI_ESTADO.md` de tu rama.
- **No toques** ficheros fuera de los que pide tu tarea. Hay cambios ajenos sin commit en `src/game/dummies.ts`,
  `main.ts` y `world.ts`: no los añadas a tus commits (`git add` solo de tus ficheros; nunca `git add -A` ni `-a`).
- Unir tu rama **lo decide el usuario** y lo hace el chat de Claude.

## 4. Lo que solo está en la carpeta local del usuario (no en GitHub)
`raw/pack7/` (piezas donantes) y **`.delegaciones/blender/`** (guiones de Blender: `equipo/_comun.py`,
`robots/<id>.py`, `robots/revisar_glb.py`…). Las tareas de Blender solo se pueden hacer en esa carpeta. No los
borres ni los subas sin que el usuario lo pida.

## 5. Reglas del proyecto que más importan
- Responde en español de España, tuteo. Textos de juego siempre en ES y EN.
- Sin instalar dependencias sin permiso; sin tocar secretos, `CREDITS.md` ni `assets/weapons/CREDITS.md`.
- `npx tsc --noEmit` limpio y tests del fichero tocado (`npx vitest run tests/<fichero>`) si cambias código.
- Convención GLB: metros, +X frente, +Y arriba, origen en el suelo, malla por pieza, pivotes `mov_*`, Principled,
  sin texturas/luces/cámaras. Presupuesto: robots ≤ 3.500, jefes/mini-jefes ≤ 6.000 triángulos.
- Sé honesto en el informe: lo que no hayas podido comprobar, dilo.
