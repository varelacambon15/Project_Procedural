# Estado del proyecto — 19-12 (análisis de solo lectura sobre `sonnet/integra-17-12` c036e3ac)

Hecho por un subagente de Claude leyendo código (git grep/show). «Verificado» = visto en código; nada probado en juego.

## Sistemas
| Sistema | Estado | Nota |
|---|---|---|
| Armas | casi completo | 376 armas; faltan 4 legendarias de mecánica nueva, ~17 efectos A/B, montura de raíl |
| Viewmodel/manos | a medias | agarres SMG con fallos; poses reales solo en algunas clases (lo lleva Claude) |
| Enemigos/IA | a medias | ~40 tipos; IA fase 1 hecha, fases 2-3 y melee en altura pendientes |
| Granadas/gadgets/supers | a medias | falta animación de lanzar, reclasificación, 4º slot, GLB de equipamiento, pulir efectos |
| Niveles | a medias | ProcNet `OPEN_STAGES = 3` (etapas 4-10 bloqueadas; ramas procnet-e4..e8 sin integrar), jefes provisionales |
| HUD/menús/inventario | casi completo | bugs por pulir |
| Audio/voces | a medias | 70 sonidos nuevos sin conectar; música dinámica cortada |
| Armaduras | a medias | lógica hecha; solo piloto Blender «mediana»; icono holo rescatado en `sonnet/holo` |
| VFX | a medias | fogonazo, casquillos, trazadoras, impactos por material |
| Guardado | completo | v5 con migraciones |

Fuentes de pendientes: `.delegaciones/LISTA_PENDIENTES.md`, `docs/AUDITORIA-COLA-ANTIGUA-17-12.md`, `docs/INTEGRACION-19-12.md`, `.delegaciones/PLAN_*.md`.

## Notas del usuario (sesión 19-12) — qué existe
| Nota | Existe | Estado | Esfuerzo |
|---|---|---|---|
| Cibersoldados con balas | soldados con `gun:"rifle"/"sniper"` (dummies.ts:36,88); modelos `raw/pack18_soldados_seg` | ausente | M |
| Nombres ProcNet repetidos («dummy») | i18n `dummy.*` | ausente | S |
| Barras de vida lejanas | `showAllBars` (<30 m) dummies.ts:1869 | parcial | S |
| Muerto en time stop suspendido | `Dummy.suspend`, `phys.holdZones` main.ts:2937 | existe (verificar en juego) | S |
| Torreta se mueve/atraviesa/daño | `turret` dummies.ts:58 y gadget | a revisar | M |
| Feedback de impacto | `flinch`, `hitSound("body")`, hitfx | parcial | S |
| Granadas (anim, icono HL, charco fuego, Gravity Well, arpón) | gestos throw en anim.ts, iconos 3D, incendiary/singularity | a medias | M |
| Supers estilo Xenoverse | superfx.ts | a medias | L |
| Explosiones dañan al jugador | selfDamage leve gun.ts:3525 | parcial | S |
| Número de escudo / barra vida | barra segmentada; sin número | parcial | S |
| Heartbeat en el arma | `mod-heartbeat` gun.ts:621 | hecho como módulo | — |
| Minimapa de zona | radar #radarhud; mapa de zona no | ausente | M-L |
| Inventario sube y baja solo | ui/inventory.ts | bug sin diagnosticar | S-M |
| Animación de cápsulas | `reveal` solo armas | parcial | M |
| UBGL anim + reserva regenerable | ubgl.ts, reserva fija | parcial | M |
| Throwaway rematerializar | gun.ts:1372 | parcial | S-M |
| Daño/alcance escopetas y revólveres | falloff gun.ts:3466 | calibrar | S |
| ProcNet marcador y enemigos en radar | objspot.ts | parcial | S-M |
| Volver al lobby no al SHAFT | shaftpartida.ts | ajustar | S |
| Sonido time stop | main.ts:622 | cambiar | S |

## Top a medias / desconectado
1. 70 sonidos sin conectar (S-M) · 2. GLB de equipamiento (M-L) · 3. `FIT_ENABLED=false` (apagado a propósito: empeoraba) ·
4. ProcNet 4-10 (XL; hay ramas) · 5. Armaduras Blender (L) · 6. Granadas: reclasificación/4º slot/animaciones (M) ·
7. Legendarias + efectos A/B (L) · 8. IA fases 2-3 (M; rama ia-fases) · 9. Cierre campo de tiro (S-M) · 10. Mapa de zona + radar (M)
