# Encargo 72 — Soldados y humanoides de Blender en el juego (sustituyen a los muñecos de primitivas)

Repo `C:\Github\Project_Procedural-ccr-9154dbc6-lqpjb5`, rama `opus/campana` (hay muchos cambios sin commit de otros
encargos: NO los deshagas). NO commit, NO instalar. Dev server propio: `npx vite --port 5203 --strictPort` en segundo plano.

## Material
`raw/pack18_soldados_seg/*.glb` (9 montados ya partidos por codo y rodilla) + `pivotes.json` + `LEEME.md`. Nodos:
`pelvis, mov_torso, mov_cabeza, mov_brazo_izq/der, mov_antebrazo_izq/der, mov_muslo_izq/der, mov_espinilla_izq/der`,
piezas especiales `pieza_*` emparentadas. Convención: metros, +X frente, +Y arriba, izquierda −Z, origen entre los pies.
Materiales por ranura `mat_traje, mat_oscuro, mat_chaleco, mat_visor (emisivo), mat_acento`. (Otro agente puede rebajar
triángulos de comandante/francotirador/pesado mientras trabajas: los nombres de nodo no cambian; vuelve a copiar al final.)

## Qué hacer
1. Copia los 9 GLB a `assets/enemigos/` (`soldado_*.glb`, `humanoide_*.glb`).
2. En `src/game/enemymodels.ts` añade la carga de estos modelos (como `MODEL_SHAPES`/`CORE_SHAPES`: caché, clon,
   precarga en `preloadEnemyModels`), y en `src/game/dummies.ts` haz que los humanoides (`shape` humanoid, hoy `build`
   + `dressKind`) usen el GLB que les toca con reserva al muñeco actual si el GLB no ha cargado. Propuesta de reparto
   (ajústala si en el código hay tipos que encajan mejor y dilo en el informe): `basic`→soldado_base,
   `small`→humanoide_asesino, `large`/`sturdy`→soldado_pesado, `elite`→soldado_comandante, `caster`→humanoide_invocador,
   `boss`/`warden`→humanoide_berserker (escalado como hoy), y si existen tipos granadero/incinerador/francotirador,
   sus modelos. Mantén `scale`, `cy`, `top`, alturas de cabeza (tiro a la cabeza) y cajas de impacto coherentes con el
   modelo (mide con el GLB).
3. Color por tipo: recolorea `mat_traje`/`mat_acento`/`mat_visor` con la paleta que hoy usa cada tipo (que se sigan
   distinguiendo de lejos); clona materiales por enemigo solo si hace falta (tinte al recibir daño, etc.).
4. Animación: andar (muslo/espinilla/brazos), ataque con el brazo (lo que hoy hace `armsH`/`attackT`), cabeza que mira
   al jugador; giros SIEMPRE por los nodos `mov_*` sobre su pivote.
5. Ragdoll (`ragdollParts`, `src/game/ragdoll.ts`, segmentos `torso, head, armL, foreL, armR, foreR, thighL, shinL,
   thighR, shinR`): mapea cada segmento a su nodo; el ragdoll del encargo 70 debe seguir sin atravesar el suelo.
6. Desmembramiento en píxeles (`Dummy.dismember`): DECISIÓN CERRADA, se mantiene igual también con estos modelos y con
   ragdoll (las piezas que se desprenden son los nodos del GLB).
7. No añadas luces reales. Los visores emisivos ya brillan con el material.

## Aceptación
- `npx tsc --noEmit` limpio; tests existentes de dummies/ragdoll/enemyai (uno a uno, `npx vitest run tests/<f>`) en
  verde sin cambiar valores esperados; añade un test que compruebe que cada tipo humanoide tiene modelo asignado y que
  sus nodos `mov_*` existen en el GLB (léelo con el GLTFLoader en node o con un parser simple del JSON del GLB).
- Capturas a 960×470 y 1280×720 en `docs/capturas/soldados72/`: campo de tiro con un ejemplar de cada tipo a 6 m y a
  20 m, uno andando, uno atacando, ragdoll tras disparo y desmembramiento por tiro a la cabeza. MÍRALAS TÚ (escala,
  pies en el suelo, colores, nada flotando ni girado 90°). Informe breve con el reparto final y lo que veas mal.
- Solo tocas `src/game/enemymodels.ts`, `src/game/dummies.ts`, `src/game/ragdoll.ts` (solo si hace falta para el
  mapeo), `assets/enemigos/`, tests nuevos y `docs/capturas/soldados72/`. NO toques `waves.ts` ni `src/game/ui/`. Tope 90 min.
