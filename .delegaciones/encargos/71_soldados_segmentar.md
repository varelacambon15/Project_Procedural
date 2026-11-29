# Encargo 71 — Soldados y humanoides: partir brazos y piernas por codo y rodilla (para ragdoll y animación)

Repo `C:\Github\Project_Procedural-ccr-9154dbc6-lqpjb5`. Blender headless por línea de comandos (NO MCP):
`"C:/Program Files/Blender Foundation/Blender 5.3/blender.exe" -b --python ...`. NO commit. No toques `src/` ni `assets/`.

## Contexto
Los soldados de `raw/pack11_soldado/` (`soldado_base`, `soldado_comandante`, `soldado_francotirador`,
`soldado_pesado`; ver su `LEEME.md`) y los humanoides de `raw/pack14_humanoides/` (`humanoide_asesino`, `_berserker`,
`_granadero`, `_incinerador`, `_invocador`; ver `LEEME.md`) van a sustituir a los muñecos de primitivas del juego.
Pero cada brazo y pierna es UNA malla (`mov_brazo_izq`, `mov_pierna_izq`…) y el juego necesita, para el ragdoll
(`src/game/ragdoll.ts`: segmentos `torso, head, armL, foreL, armR, foreR, thighL, shinL, thighR, shinR`), el
desmembramiento y la animación al andar, piezas separadas por codo y rodilla.

## Qué hacer
Script `.delegaciones/blender/soldado/segmentar.py` que, para los 9 GLB montados, genere
`raw/pack18_soldados_seg/<nombre>.glb` con estos nodos (raíces independientes, como el original, pivote en la
articulación, misma convención +X frente, +Y arriba, izquierda −Z, origen entre los pies):
`pelvis`, `mov_torso`, `mov_cabeza`, `mov_brazo_izq`, `mov_antebrazo_izq` (pivote en el codo, incluye mano),
`mov_brazo_der`, `mov_antebrazo_der`, `mov_muslo_izq`, `mov_espinilla_izq` (pivote en la rodilla, incluye bota),
`mov_muslo_der`, `mov_espinilla_der`. Las piezas especiales (cuchillas, exobrazos, depósito, capa…) se emparentan al
segmento correcto (cuchilla y guante → antebrazo; exobrazo → brazo o antebrazo según donde esté; capa/depósito/mochila →
torso) y se nombran `pieza_<nombre>` dentro de ese nodo… o como nodo hijo con ese nombre.
- Corte limpio: en el codo y la rodilla, cierra el corte (tapa) o solapa 1 cm las piezas para que al doblar 90° no se
  vea hueco. Mismos materiales con sus nombres de ranura (`mat_traje`, `mat_oscuro`, `mat_chaleco`, `mat_visor`,
  `mat_acento`). Mismo tope de triángulos (≤ 4.000 por montado).
- `raw/pack18_soldados_seg/pivotes.json`: por modelo, posición de cada pivote (hombro, codo, cadera, rodilla, cuello,
  cintura) y largo de cada segmento.

## Verificación (mira tú las imágenes)
`raw/pack18_soldados_seg/hoja.png`: los 9 modelos en una pose de prueba (codo derecho a 90°, rodilla izquierda a 60°,
cabeza girada 20°) aplicada girando los nodos por sus pivotes: sin huecos ni piezas especiales sueltas. Informe breve
con triángulos por modelo y cualquier pieza dudosa. Tope 75 min.
