# Selección propuesta (30/11, director; spb y c7a1s recuperadas por el usuario) — 60 de 127; duales fuera por orden del usuario
- Rifles (11): c8g, gp-30, tavor21, xm8s, g36, m16_a4mm, c7a1s, sako, fnfal, sg556 (las tres venían como precisión: sin óptica de serie ni silenciador fijo; cañón y proporciones de fusil de asalto), warham (como fusil de asalto bullpup, no escopeta: adaptar cargador, boca y proporciones)
- Ametralladoras (6): f249, hk21eswp, m60anim1, rpkmpara, m4_c-mag, ares_shrikesb
- Escopetas (6): remmin870, spas12, usas12, fabarm, mossberg5, shortygun
- Subfusiles (11): aks, biz, c05, mp6, mp9, mpf, mpk, rump9, skorp, tcusc, uzi
- Pistolas (15): automa, beagle, brhp, cz52, glock30, infini, m23, maka, mateba, p220, ruger23a1, smithwess, swem29, trigun, spb
- Precisión (11): as1, awm, druga, galat, hkgsg, m21a1, m24_6, m82, nwp, sakot, svda1
Fuera: duplicados (m249, as3, as5, m60anim2, teagle, reagle, kannoe99, xm1012), sin textura (bpx4, swpt, jubilee42, smg_m23, mac11, sksvu), malla/textura mala (fnf2000, hks18, m14sp, bob, binachi6, ar5, c79), descartadas por el usuario (kis, mp4, p99, ste, wa200, jackha, strike, winch1873, enforcer1), duales (c1911, duale, sword, tokar, smg_dmac11).
Datos por arma: $TEMP/sonda/pack93/ficha.csv. Script de lectura: ficha93.cjs, mdl93.cjs, hojas93.py.
## Al entrar el pack (decisión del usuario, 30/11)
Quitar del juego las armas de cuerpo entero (83, hojas en `docs/capturas/enteras/`); el usuario quiere ver antes la lista y confirmar cuáles. 33 `x-` ya tienen piezas (posible mezcla), 50 son de un bloque.
DECIDIDO (usuario, 30/11): al entrar el pack se quitan las 50 de un bloque (lista: las de `$TEMP/sonda/enteras.json` sin `x-`); las 33 `x-` se mezclan por piezas y se quitan las que no encajen. Ids en `enteras83.json`.

## Omitidas al despiezar (01/12)
- m23, rump9: no se despiezan bien.
- c05: cuerpo de un bloque, boca diminuta y sin textura.
- sako, fnfal y sg556: pierden la óptica de serie y el silenciador (pasan a fusil de asalto).
Quedan 57 armas en cortes95.json. Sin textura o con zonas blancas: g36 (entera), sakot, druga, gp-30, spas12 (bombeo), m24_6 (mira).

## Retiradas al mezclar (01/12)
- Del pack: x-k-anvil-50, x-k-valdern-s, x-k-orsini-6 (no encajan), x-k-tidal-12 (malla rota por la izquierda). Quedan 53.
- Solo como donantes (nunca base): borgia-12, cobb-500, desperado, krone-5k, lark-22, morava-52, negev-b, onyx-30, skarn-61, valdern-12.
- De antes, ya no salen como base: x-pistol-3, x-pistol-4, x-p4-apb, x-p6-mauser, x-p4-ssg69, x-p5-mg338.
- Las 100 de cuerpo no modular del manifiesto ya no salen como base (solo a-launcher en lanzadores). Comprobado en 9.163 armas: 0 enteras.
