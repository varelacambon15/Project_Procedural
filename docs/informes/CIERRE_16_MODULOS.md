# Punto 16 (módulos) — cierre y cobertura (auditoría 17/12)

Estado: implementado en `c9d7cfe` (83a), `6bbff4a` (83b), `1342ac2` (83d-A), `d2aa1e7`/`136e93b`/`a2ad84f`/`6ddb6d0` (83d-B/C) y `47729aa` (83c).
La auditoría no encuentra huecos de código: no se toca `src/`. Verificación en `sonnet/modulos-17-12`: `npx tsc --noEmit` sale 0 y pasan 77 tests (`modules`, `infomodules`, `modulepaint`, `ubgl`, `underbarrel`, `accdupes`, `accbank`, `save`, `save-migration`, `workshopflow`).

## Cobertura por requisito

- Ranura Módulo en todas las armas; linterna/láser exigen raíl lateral: `src/weapons/accbank.ts:86-101` (`accZones`), `:105-149` (`canMount`, motivo `acc.noRail`), `src/weapons/modules.ts:60`; tests `tests/modules.test.ts:36-53`.
- Catálogo y multiplicadores (cargador ampliado/rápido, estabilizador, telémetro, selectores auto/semi/ráfaga, cerrojo ligero, amortiguador, gatillo de pelo, asa de desenfunde, 4 módulos info): `src/weapons/modules.ts:37-107`; test de montaje/banda `tests/modules.test.ts:54-70`; i18n `tests/modules.test.ts:105-113,217-221`.
- Aplicación en juego: `src/weapons/effects.ts:195` (apuntado), `:261-262` (disparo), `:422-423` (recarga), `:456` (sacar/guardar), `:458` (cadencia de ráfaga); `src/game/gun.ts:798,815` (equipMult), `:1103` (reloadMult), `:1511` (adsMult), `:1531-1538` (burst), `:3203,3216` (disparo).
- Selectores como tres módulos fijos: `effectiveFireMode`/`effectiveBurst` (`src/weapons/modules.ts:67,69`) usados en `src/game/gun.ts:1530,1538`; restricciones `canSwitchMode`/`moduleFit` (`modules.ts:72-90`); una sola ranura devuelve el módulo anterior y restaura el modo (`accbank.ts:163-201`); tests `tests/modules.test.ts:116-161,208-216`.
- Piezas internas de control: tests `tests/modules.test.ts:164-221` (cerrojo ligero `:165-172`, amortiguador `:173-184`, gatillo de pelo `:185-198`, asa de desenfunde `:199-207`).
- Gatillo de pelo cableado al juego real (`sinceShot`): `src/game/gun.ts:727,1547` acumula segundos sin disparar, `:3203` pasa `sprayT` a `fx.shot`, `:3216` lo reinicia al disparar; `src/weapons/effects.ts:261` y `src/weapons/modules.ts:97-101` aplican `spreadGap` de 0,6 s.
- Exclusividad módulo/lanzador: `isModule` incluye `isUbgl` (`src/weapons/modules.ts:60`); `canMount` bloquea `device` con lanzador y `fitsZone` valida el hueco (`src/weapons/accbank.ts:105-149,151-166`); `attach` devuelve la pieza desplazada (`accbank.ts:228+`); tests `tests/ubgl.test.ts:53-68`.
- Lanzadores bajo el cañón (munición, recarga, regeneración, guardado): `src/game/ubgl.ts`; tests `tests/ubgl.test.ts:14-123`.
- Módulos de información (seno de latidos, marcador, indicador de munición, alerta de flanco): lógica `src/weapons/infomodules.ts`; HUD `src/game/ui/modulehud.ts`; enganche `src/game/main.ts:1377,1383,1413-1453,1632,2977`; tests `tests/infomodules.test.ts:11-199`.
- Pantallas físicas en el arma (83d-C): dibujo `src/game/modulepaint.ts`; montaje y pintado `src/game/gun.ts:579-642,911`; tests `tests/modulepaint.test.ts`.
- Contador de bajas (pantallita en el arma): `src/weapons/lights.ts:15,53`; `src/game/gun.ts:545`; `src/game/main.ts:483`.
- 83c accesorios sin rarezas: `AccItem`/`newAcc` sin rareza (`src/weapons/accbank.ts:18-21`), banco apilado por id y sin color de rareza (`src/game/ui/workshop.ts:132-156,343`), desguace fijo a 8 CR (`src/weapons/accbank.ts:251-266`), migración al cargar descarta `rarity` sin perder piezas (`src/game/save.ts:138-146`); tests `tests/accdupes.test.ts`, `tests/save.test.ts`.

## Decisiones registradas (no son huecos)

- Ciclo con T: el encabezado antiguo decía «T recorre modos», pero la nota del 29/11 lo sustituye por tres módulos fijos (`mod-select-auto/semi/burst`). `KeyT` está ocupado por linterna/láser/lanzador (`src/game/input.ts:34`; `src/game/main.ts:2835-2839`; `src/game/gun.ts:465`). No se añade ciclo T.
- Sensor de latidos «no muestra a los silenciosos/quietos»: no existe bandera de enemigo silencioso en el juego; se filtra por inmóviles (`src/weapons/infomodules.ts:27`; tests `tests/infomodules.test.ts:73-89`).
- Migración del banco: las piezas repetidas de partidas antiguas no se borran al cargar; se descarta `rarity`, se apilan por id en el taller y el botón de duplicados las desguaza a 8 CR (`tests/save.test.ts`, `tests/accdupes.test.ts`).
