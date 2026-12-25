# Auditoría i18n — PP-base @ `sonnet/integra-17-12`

**Fecha:** 2026-12-20 20:03 · **Agente:** Mistral Vibe · **Alcance:** solo lectura sobre `src/` + `index.html`/`bench.html`. No se modificó el repo (sin commits ni push). **No visto en juego**: auditoría 100 % estática.

## Método (comprobado)
Parseo de los 4 diccionarios (`en`/`es` en `src/i18n.ts`; `MENUS_EN`/`MENUS_ES` en `src/i18n-menus.ts`; diccionario efectivo = core + menus por `Object.assign`, `src/i18n.ts:343`) + tokenizador propio de literales y templates en los 224 `.ts` de `src/` (maneja templates anidados y regex) + enumeración de familias dinámicas desde sus fuentes reales (código y `src/data/*.json`). Totales: **2146 claves por idioma** (1477 core + 672 menus, con 3 duplicados core/menus). Resultado: 1829 claves con uso verificado, 221 solo por patrón dinámico, 96 sin uso aparente.

## Lista 1 — Claves usadas pero no definidas

**Verificado estáticamente:**
- `paint.graphite`, `paint.arctic` — ids de `FINISHES` (`src/weapons/finish.ts:28-29`) que `paintName` traduce vía `` t(`paint.${p.id}`) `` (`src/weapons/labels.ts:53`); **ausentes en EN y en ES**. La era sci-fi los sortea (`src/data/eras.json`, finishes `graphite`/`arctic`; `src/weapons/generator.ts:638-640`), así que la ficha/taller de esas armas mostraría la clave cruda. Mismo patrón que el bug `LOAD.PHASE.ASSETS` de E11.

**Riesgo latente (supuesto, no confirmado en ejecución):**
- `gd.orb`, `gd.mine`, `gd.knife`, `gd.chain`, `gd.harpoon` (+ sus `gd.d.*`) — están en `GadgetKind` (`src/game/gadgets.ts:5`) y `` t(`gd.${kind}`) `` los pediría (`src/game/main.ts:720, 1397, 2734`; `src/game/ui/common.ts:445-446`), pero no existen en ningún diccionario. `GADGET_KIND_LIST` los filtra (`src/game/gadgets.ts:47`), así que solo los alcanzaría una partida guardada legacy.
- Literales `t("...")`: **0 no definidas**. Falsos positivos descartados (no son i18n): `manifest.json`, `musica.json`, `pp.session.notes`, `pp.settings`, `pp.pixel`.

## Lista 2 — Definidas en ES pero no en EN (y al revés)
- ES sin EN: **0**. EN sin ES: **0** (2146 = 2146; verificado por dos métodos independientes).
- Observación: 3 claves definidas en **ambos** archivos por idioma; gana `i18n-menus.ts` por `Object.assign` (`src/i18n.ts:343`):
  - `ui.intro`: `src/i18n.ts:112` (EN) / `:278` (ES), texto antiguo, vs `src/i18n-menus.ts:14` / `:105`, texto vivo y **distinto** → la versión core está muerta.
  - `ui.inHand`: `src/i18n.ts:118` / `:284` ("IN HAND"/"EN MANO") vs `src/i18n-menus.ts:26` / `:117` ("In hand"/"En mano").
  - `acc.reflex`: `src/i18n.ts:76` / `:244` vs `src/i18n-menus.ts:64` / `:155` (mismo texto; duplicado inofensivo).

## Lista 3 — Definidas que nadie usa (96)
Ninguna aparece como literal exacto en `src/`/HTML ni coincide con patrón dinámico; verificadas una a una por grep.

- **paint.\* legacy** — `src/i18n.ts:67` (EN) / `:233` (ES): `paint.original`, `paint.fdeblack`, `paint.olivefde`, `paint.grayblack`, `paint.fde`, `paint.gray` (FINISHES, `finish.ts:19-29`, no incluye estos ids).
- **hk.\* (modo ProcNet, legacy)** — `src/i18n.ts:100` / `:267`; `hk.guardNext`, `hk.guardIn` en `src/i18n-menus.ts:90` / `:181`: `hk.desc`, `hk.start`, `hk.depth`, `hk.dataU`, `hk.next`, `hk.node.fight/elite/loot/cipher/guardian`, `hk.nd.fight/elite/loot/cipher/guardian`, `hk.go.fight/elite/loot/cipher/guardian`, `hk.cipherFail`, `hk.howto`, `hk.guardNext`, `hk.guardIn`.
- **ui.\* legacy (antiguo UI de campo de tiro)** — `src/i18n.ts:110-125` / `:276-291`: `ui.play`, `ui.eyebrow`, `ui.slot`, `ui.dropHere`, `ui.invKeys`, `ui.preview`*, `ui.packCount`, `ui.looseParts`, `ui.scrap`, `ui.benchKeys`, `ui.parts`, `ui.drag`, `ui.remove`, `ui.noParts`, `ui.partsBox`, `ui.partsBoxInfo`, `ui.partsEmpty`, `ui.scrapWeapon`, `ui.scrapped`, `ui.openCrate`, `ui.tabToSee`, `ui.noWeapon`, `ui.nowInHand` (esta en `src/i18n-menus.ts:90`/`:181`); y en `src/i18n-menus.ts:30`/`:121`: `ui.before`, `ui.after`, `ui.beforeAfter`, `ui.afterVsBefore`, `ui.beforeVsAfter`. \*`ui.preview` solo la referencia `tests/i18n.test.ts:26`.
- **shop.\*** — `src/i18n-menus.ts:83-86` / `:174-177`: `shop.basic`, `shop.sellAcc`, `shop.soldAcc`, `shop.tname.t1`-`t4` (solo las referencia el test, `tests/i18n.test.ts`, mapa `fam`), `shop.locked`, `shop.levelNext`, `shop.levelMax`.
- **gd.\*** — `src/i18n-menus.ts:90` / `:181`: `gd.heal`, `gd.d.heal` (GadgetKind no incluye "heal"), `gd.title`, `gd.noneOwned`, `gd.stats` (el código usa `gd.title1`).
- **gr.\*** — `src/i18n.ts:100` / `:267`: `gr.title`, `gr.stats`, `gr.sell`, `gr.noneOwned` (el código usa `gr.title1`).
- **sala.content.\*** — `src/i18n-menus.ts:92` / `:183`: `sala.content.stage`, `sala.content.boss`, `sala.content.done` (`src/game/world.ts:623-649` usa el resto).
- **sb.\*** — `src/i18n.ts:147-148` / `:313-314`: `sb.parts.broken`, `sb.condenser.broken`.
- **cp.\*** — `src/i18n.ts:87` / `:254`: `cp.lv.h1`-`h5`, `cp.menu.title`.
- **sign.\*** — `src/i18n.ts:100`/`:267` y `:125`/`:291`; `sign.sealed` en `src/i18n-menus.ts:90`/`:181`: `sign.control`, `sign.inspect`, `sign.waves`, `sign.sealed`.
- **rt.\*** — `src/i18n.ts:136` / `:302`: `rt.shape`, `rt.color`.
- **Otros** — `fs.modeHelp` (`src/i18n-menus.ts:8`/`:99`); `c.menus` (`src/i18n.ts:115`/`:281`; el código usa `c.menus.d`).

## Supuesto / límites
- 221 claves solo alcanzables por patrones dinámicos cuyos valores no son enumerables estáticamente (`cp.obj.*`, `cp.goal.*`, `sh.ev.*`, `wm.*`, `wo.*`, `sv.event.*`, `acc.*` de kits de terceros…): clasificadas como «uso probable», no como muertas.
- `tests/` fuera de alcance (el encargo decía `src/`). Ojo: `tests/i18n.test.ts` ya comprueba que las claves usadas existen en ambos idiomas, pero con regex que no capturan las familias dinámicas (`paint.*`, `gd.*`) y con listas hardcodeadas que mantienen vivas claves muertas (`ui.preview`, `shop.tname.*`).
- `src/bench/main.ts` tiene un `t()` local (helper de texto 3D), excluido del análisis.
