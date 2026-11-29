# 73 — Renombrar el modo «Hack» a «Into the ProcNet»

Objetivo: el NOMBRE visible del modo/campaña pasa a ser **Into the ProcNet** (igual en español e inglés; es nombre propio).

Rutas: `src/i18n.ts` (líneas ~74 en inglés y ~171 en español) y `src/i18n-menus.ts` (~54 y ~109). Nada más salvo que un texto visible del nombre esté en otro sitio (búscalo con grep en `src/` y `index.html`; si lo hay, dilo en el informe antes de tocarlo).

Qué cambiar (solo VALORES de texto, nunca las claves):
- Títulos y etiquetas del modo: «HACK», «Hack», «HACK · nivel {n}: {name}», «Empezar hack», «Start hack», cartel `sign.hack` → «INTO THE PROCNET», «Into the ProcNet», «PROCNET · nivel {n}: {name}» / «PROCNET · level {n}: {name}», «Entrar en la ProcNet» / «Enter the ProcNet».
- Frases que nombran el modo («El modo hackeo…», «Hack mode…», «HACKEA MÁS HONDO» / «HACK DEEPER», guardianes del modo hackeo) → que hablen de la ProcNet («Cuanto más hondo bajas en la ProcNet…», «BAJA MÁS HONDO EN LA PROCNET» / «DIVE DEEPER INTO THE PROCNET», etc.).
- NO cambies el objetivo de juego «hackear un terminal» (`cp.obj.hack`, `cp.goal.hack`, `cp.done.hack`, «Terminal hackeado»): eso es una acción, no el nombre del modo.

Restricciones: no cambies claves, ids, nombres de archivo, `campaign.json` ni código. No commit. No toques tests salvo que alguno compare literalmente uno de esos textos (si pasa, avisa en el informe y no cambies el valor esperado).

Aceptación y verificación:
- `npx tsc --noEmit` limpio.
- `grep -n -i "hack" src/i18n.ts src/i18n-menus.ts` solo deja claves y los textos de la acción de hackear terminal.
- Informe: lista antes → después de cada texto cambiado.
