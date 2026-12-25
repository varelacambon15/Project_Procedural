# E05 — Balance de escopetas/revólveres + habilidad «perdigonada» para revólveres (rama `sonnet/e05`)
Notas del usuario: «las escopetas necesitan mejora en alcance en general», «las escopetas deben hacer un poco más de daño»,
«el revólver pesado de cargador reducido debería hacer mucho más daño», y «quiero una habilidad nueva para revólveres de púrpura en adelante
que haga que disparen como si fuese una escopeta».
1. Mide primero (script/test): daño por disparo, perdigones, caída por distancia (`falloff` en gun.ts ~3466, `alcance`) y TTK contra un enemigo
   estándar de su nivel para escopetas y revólveres frente a fusiles/subfusiles. Escribe la tabla antes→después.
2. Escopetas: +15 % daño y +25 % alcance efectivo (ajusta por datos/curva, no por casos sueltos). Revólveres pesados (cargador ≤5, cadencia baja):
   +25-35 % daño. Justifica con el TTK resultante (que no superen a un francotirador).
3. Habilidad nueva en `src/data/effects.json` + `src/weapons/effects.ts`: solo revólveres de rareza épica/púrpura o superior; cada disparo sale
   como ráfaga de 6 perdigones en cono (~6°) con el daño total ×1,1 repartido. Revisa si ya existe algo parecido antes (multiply/pellets).
   i18n es/en, icono, coste en la banda de su nivel, y test de que solo sale en revólveres púrpura+.
Toca gun.ts SOLO si el daño/alcance no se puede ajustar por datos.
