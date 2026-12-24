# Habilidades: textos

Base `49e9068d`. Inventario: `node tools/habilidades-inventario.mjs`. Catálogo: `SUPER_IDS` (`supers.ts:6-7`). Nombre `sp.${id}`, descripción `sp.d.${sel}`+`spArgs` (`inventory.ts:193,233-245`). Barrido.

| Súper | Nombre EN / ES | Descripción {huecos} | Antes→Después |
|---|---|---|---|
| overload | Overload / Sobrecarga | {a} | completa→completa |
| shockwave | Shockwave / Onda de choque | {d,r} | completa→completa |
| storm | Lightning storm / Tormenta eléctrica | {a,d} | completa→completa |
| inferno | Fire nova / Nova ígnea | {d,r} | completa→completa |
| stasis | Stasis / Estasis | {a,r,v} | completa→completa |
| orbital | Orbital strike / Bombardeo orbital | {d,r} | completa→completa |
| seekers | Seeker swarm / Enjambre buscador | {d,n} | completa→completa |
| aegis | Aegis / Égida | {a,g} | completa→completa |
| deadeye | Deadeye / Ojo letal | {a,c} | completa→completa |
| vortex | Vortex / Vórtice | {a,d} | completa→completa |
| sentry | Sentry turret / Torreta centinela | {a,d} | completa→completa |
| zerog | Zero gravity / Gravedad cero | {a,r} | completa→completa |
| timestop | Time stop / Parada del tiempo | {a} | completa→completa |
| leech | Leech / Sanguijuela | {a,h,n} | completa→completa |
| decoy | Hologram decoy / Holograma señuelo | {a,d} | completa→completa |
| spirit | Spirit nova / Nova espiritual | {d,r} | completa→completa |
| railgun | Railgun / Cañón de riel | {d} | completa→completa |
| dash | Phase dash / Impulso de fase | {a,d} | completa→completa |
| dome | Containment dome / Cúpula de contención | {a,r} | completa→completa |
| shards | Crystal fan / Abanico de cristal | {d,n} | completa→completa |
| core | Core detonation / Detonación de núcleo | — | completa→completa |
| torrent | Crystal torrent / Torrente de cristal | — | completa→completa |

Sistema: 26 claves del panel (`inventory.ts:233-252`) y avisos (`main.ts:1374-1405,3260,3449`), con par ES+EN y huecos suministrados (`inventory.ts:235,241`; `main.ts:1383,1386,1395,1405`); completas/usadas.

`sp.*` 72→71 en diccionarios. Todo 0→0 (falta, vacías, huecos, sin uso, súper sin clave); clave sin súper 1→0. `sp.tab.armor` conservada (fuera de alcance).

## Arreglos

`sp.stats` retirada (0 hits fuera de `i18n.ts`; ausente de `SUPER_IDS` y `TABS`, `inventory.ts:314`), commit propio.

## Peticiones

Ninguna.

## Pruebas

Inventario DESPUÉS: 70/70 completas/usadas. Tests `supers`+`i18n`+`e20`: 16/16. `npx tsc --noEmit -p .` = 0.

## No verificado

El panel de habilidades visto en juego.
