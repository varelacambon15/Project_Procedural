# Encargos de armas 17-12 (plan recibido, de Claude)

Medidas del manifest (`assets/weapons/manifest.json`, piezas en metros) comparadas con una base buena del mismo tipo.
El conversor (`tools/convert/convert.js`, `convertKit39`) escala uniforme al largo del tipo (revólver 0,26 m, bullpup 0,75 m…), así que un modelo achaparrado se estira y todo lo demás sale grande.

## Reglas comunes
- Contrato de kit39 (`raw/kit39/LEEME_integracion.md`): mismas piezas (cuerpo, culata, guardamanos_canon, empunadura, cargador, mira), mismos puntos de unión (cara_culata, cara_guardamanos, cara_empunadura, pozo_cargador, raíl_superior, boca…), escala real, un material liso por pieza, <6.000 triángulos por arma.
- Cada pieza contiene solo lo suyo: el cañón va en `guardamanos_canon`, no en `cuerpo`.
- Detalle low-poly barato: biseles 1–2 mm en aristas largas, paneles hundidos, tornillos hexagonales, estrías en empuñadura y corredera, ventana de expulsión, guardamonte con forma, cilindros de 12–16 lados en cañones y tambores.
- Comprobación: `tools/build-assets.mjs`, 3 combinaciones laterales, primera persona, guardamanos de otras armas sin huecos.

## Prioridad alta
1. **REV-H** (`x-rev-h`, raw/kit39/REV-H; refs JUDGE-44/MAGNUM): cañón 40 % → 57–60 %; alto/largo 0,55 → 0,42; tambor 4,4 → ~3,2 cm (armazón 2,2); empuñadura 30 % → 23–25 % curvada con lomo y talón; puente del armazón bajo el tambor (grúa); estrías del tambor, varilla extractora, martillo con espuela, guardamonte redondeado, cachas con relieve; 1.220 → ~3.500 tris.
2. **RB-454** (`x-p2-rb-454`, raw/pack2/RB-454; ref MAGNUM): empuñadura 71 % del alto y 3 cm → bajar 30 %, 2,2 cm, ángulo ~15° atrás; curva del armazón tras el tambor; redistribuir ~4.400 tris hacia estrías del tambor, martillo y tornillos laterales.
3. **fusil_7** (`x-fusil-7`, raw/kit39/fusil_7; ref TAR-21): guardamanos igual de alto que el cajón (~15 cm) → 60–70 % hacia la boca; grosor 7,4–8,3 → ~6,2 cm; culata ~6 cm; separar cajón de armazón inferior; biseles, ventana de expulsión, cantonera de goma, raíl con ranuras. Alternativa: donante.
4. **MAULER-B** (`x-k-mauler-b`, raw/pack19_kermet/juego/mauler-b): tambor 14 cm de grosor → cilindro real 12–16 lados, ~10 cm diámetro, <6 cm grosor; cañón cilíndrico + guardamanos fino (hoy tablón de 12 cm); bajar de 7.431 tris a <6.000.
5. **SR-1216** (`x-p2-sr-1216`, raw/pack2/SR-1216; refs ESC1/COBB-500): culata marco abierto de 25 cm → esqueleto con esquinas redondeadas, apoyo de mejilla y cantonera; marcar tapas de los tubos de cargador; cajón: ventana de expulsión, palanca de carga, paneles.
6. **SR410** (`x-p5-sr410`, raw/pack5/SR410): cuerpo −0,20..+0,42 y guardamanos +0,07..+0,47; el cuerpo contiene el cañón → cortar cuerpo en cara_guardamanos (~+0,07) y pasar cañón a `guardamanos_canon`; culata 2,8 cm → 4–4,5 cm; no tiene empuñadura propia (integrada en culata): separarla o marcar base «sin cambio de empuñadura» en el generador.
7. **sniper_0** (`x-sniper-0`, raw/kit39/sniper_0; refs DRAVA-76/MOSIN): grosor 22–28 cm → 7–8 cm (~35 %); calados del armazón pasantes → hundidos con marco; largo 1,31 → 1,2 m. Alternativa: donante.
8. **sniper_2** (`x-sniper-2`, raw/kit39/sniper_2): cuerpo 51 % → ~35 cm, cañón 37 % → más largo; empuñadura 20 cm → 8–10 cm con ángulo; cargador 19 → 10–12 cm; cañón estriado (hex/8 lados), freno de boca, cerrojo con maneta, raíl con ranuras. Ya va sobrado de tris (6.547): bajar de 6.000.

## Prioridad media (pulido)
- **MP412REX** (`x-p6-mp412rex`, raw/pack6): separar materiales (cachas de otro color, metal más claro en tambor y cañón). Generador: V017/V018 salen iguales → obligar a que las 3 combinaciones de una base cambien ≥2 piezas.
- **AA-12** (w-aa12, modern/objmulti) y **QB327** (`x-p4-qb327`): biseles, ranuras de ventilación, nervios en cargadores; cargador QB327 demasiado alto.
- **LEV-12** (`x-lev-12`, raw/kit39): culata de varilla de E014/E015 → rellenar o quitarla de sus culatas posibles.
- **shotgun_1** (`x-shotgun-1`): redondear cajón, separar guardamanos de bombeo.
- **HARROW-60** (`x-k-harrow-60`), **LS-556** (`x-p2-ls-556`), **M249** (w-m249): volumen en culata, tapa de alimentación con bisagra y asa de transporte, cañones cilíndricos.
- **subfusil_2/3/4, fusil_2/3/4, SK-256, pistol_1**: mismo patrón de cajas; medirlos una a una como los anteriores antes de tocar.
- Bases con nombre interno: nombre visible en manifest (`label`) e i18n.

## Orden sugerido
1. SR410 (fallo estructural, rompe E031). 2. REV-H y RB-454. 3. Decidir fusil_7 y sniper_0 (donantes vs rehacer). 4. MAULER-B (<6.000 tris). 5. Resto por lotes.
