# Auditoría de armas — 16/12/2026 (rama sonnet/diseno-15-12)

Medición automática con el arnés `tools/capture/armas.mjs` (vite dev + Playwright, chrome-headless uno cada
vez). **Nadie miró una sola imagen**: los criterios son sondas de píxeles del lienzo y matrices del motor.
Base de código: HEAD `7ee006a` + arreglos del arnés (verificados en pistola común, commit `6c74e93`).

## Universo medido (lista real del código, no a ojo)

- Tipos (`src/weapons/types.ts:3`): pistol, revolver, smg, rifle, bullpup, shotgun, sniper, launcher, flamethrower, harpoon, lmg + `accessory`.
- Rarezas (`src/weapons/generator.ts:84`): comun, poco, rara, epica, legendaria (pesos 40/28/18/10/4).
- Arcos de pistola (`src/weapons/pistolgen.ts:80-101`): service[auto], compact[auto], target[auto], heavy[auto], machine[auto], burst[auto], officer[auto], pocket[auto], pipe[auto], vector[auto], broom[frontmag], lancer[frontmag], carbine[carbine], rmicro[revolver], rlight[revolver], rmedium[revolver], rheavy[revolver], rmagnum[revolver], rsuper[revolver].
- Arcos de larga (`src/weapons/longgen.ts`): shell, bhandle, bcarbine, compact, bdmr, slabpup, belt, ldrum, light, topmag, jacket, heavyslab, pump, semi, double, coach, sdrum, sbox, spear.
- Capturado: 36 variantes — todas las familias en `comun` (4 vistas + viewmodel en juego) y rara/épica/legendaria en trescuartos.
- **No medibles por el generador**: `launcher` y `flamethrower` están declarados en `src/weapons/types.ts:3` y en
  `TYPE_INFO` (`generator.ts:153-154`), pero `WeaponGenerator.types` (`generator.ts:397`) los filtra y `generate()` lanza
  «No weapons of type …» para 6.000 semillas (sondea `tools/capture/sonda_tipos.mjs`, 16/12 2:23). El lanzador vive como
  acoplado bajo el cañón (`UbglAmmo`, `types.ts:136`) y el lanzallamas como super/gadget, no como arma del banco.
  → Incoherencia entre el tipo declarado y el catálogo del generador (arreglo M, no es defecto visual).

## Criteriones de calidad de captura (todos superados salvo que se indique)

Brillo del arma en primer plano 60–170, desviación típica >15, lado mayor 50–85 % del encuadre,
fondo neutro (luma ~69), viewmodel de juego con DOM limpio (sin capas pintadas, state=play) y brillo
>25; volcado `.dom.json` previo a cada PNG. Los PNG van fuera de git; el JSON de métricas está commiteado.

## Problemas de captura conocidos (bandera del propio arnés)

- `sniper_comun` · frontal: desviación típica 2.3 ≤15

## Tabla de defectos por severidad

### DEFORME (48)

| Arma | Medida | Causa en código | Arreglo |
|---|---|---|---|
| harpoon_legendaria (Scatterbrain) | 18 solapes graves de piezas (0 sin declarar; máx 0.336 m) | src/weapons/generator.ts:51 (partAllowed/PART_OUT) y :63 (jointOk); escalados en :1599 (jointScale) y :1613 (pieceScale) | M |
| rifle_legendaria (Crit Ricochet) | 21 solapes graves de piezas (0 sin declarar; máx 0.286 m) | src/weapons/generator.ts:51 (partAllowed/PART_OUT) y :63 (jointOk); escalados en :1599 (jointScale) y :1613 (pieceScale) | M |
| rifle_legendaria (Crit Ricochet) | proporción de caja 14.83: arma tipo tabla | proporción de la caja del tipo: src/weapons/generator.ts:111 (TYPE_INFO) | L |
| shotgun_legendaria (Hunter-Killer) | 17 solapes graves de piezas (2 sin declarar; máx 0.401 m) | src/weapons/generator.ts:51 (partAllowed/PART_OUT) y :63 (jointOk); escalados en :1599 (jointScale) y :1613 (pieceScale) | M |
| sniper_legendaria (Forge Heart) | 15 solapes graves de piezas (0 sin declarar; máx 0.393 m) | src/weapons/generator.ts:51 (partAllowed/PART_OUT) y :63 (jointOk); escalados en :1599 (jointScale) y :1613 (pieceScale) | M |
| sniper_legendaria (Forge Heart) | proporción de caja 16.66: arma tipo tabla | proporción de la caja del tipo: src/weapons/generator.ts:111 (TYPE_INFO) | L |
| lmg_legendaria (Throwaway) | 17 solapes graves de piezas (0 sin declarar; máx 0.528 m) | src/weapons/generator.ts:51 (partAllowed/PART_OUT) y :63 (jointOk); escalados en :1599 (jointScale) y :1613 (pieceScale) | M |
| lmg_legendaria (Throwaway) | proporción de caja 15.1: arma tipo tabla | proporción de la caja del tipo: src/weapons/generator.ts:111 (TYPE_INFO) | L |
| bullpup_legendaria (Old Dog) | 13 solapes graves de piezas (0 sin declarar; máx 0.491 m) | src/weapons/generator.ts:51 (partAllowed/PART_OUT) y :63 (jointOk); escalados en :1599 (jointScale) y :1613 (pieceScale) | M |
| bullpup_legendaria (Old Dog) | proporción de caja 14.49: arma tipo tabla | proporción de la caja del tipo: src/weapons/generator.ts:111 (TYPE_INFO) | L |
| harpoon_epica (WG56C O Mk III) | 12 solapes graves de piezas (0 sin declarar; máx 0.300 m) | src/weapons/generator.ts:51 (partAllowed/PART_OUT) y :63 (jointOk); escalados en :1599 (jointScale) y :1613 (pieceScale) | M |
| bullpup_epica (SWP-2657X SD Mk III) | 11 solapes graves de piezas (0 sin declarar; máx 0.463 m) | src/weapons/generator.ts:51 (partAllowed/PART_OUT) y :63 (jointOk); escalados en :1599 (jointScale) y :1613 (pieceScale) | M |
| bullpup_epica (SWP-2657X SD Mk III) | proporción de caja 14.53: arma tipo tabla | proporción de la caja del tipo: src/weapons/generator.ts:111 (TYPE_INFO) | L |
| rifle_rara (Ironside 556-B3 O Mk II) | 13 solapes graves de piezas (0 sin declarar; máx 0.245 m) | src/weapons/generator.ts:51 (partAllowed/PART_OUT) y :63 (jointOk); escalados en :1599 (jointScale) y :1613 (pieceScale) | M |
| rifle_rara (Ironside 556-B3 O Mk II) | proporción de caja 14.45: arma tipo tabla | proporción de la caja del tipo: src/weapons/generator.ts:111 (TYPE_INFO) | L |
| shotgun_rara (JJ-343Z O Mk II) | 10 solapes graves de piezas (2 sin declarar; máx 0.343 m) | src/weapons/generator.ts:51 (partAllowed/PART_OUT) y :63 (jointOk); escalados en :1599 (jointScale) y :1613 (pieceScale) | M |
| shotgun_epica (KV-2L O Mk III) | 10 solapes graves de piezas (2 sin declarar; máx 0.343 m) | src/weapons/generator.ts:51 (partAllowed/PART_OUT) y :63 (jointOk); escalados en :1599 (jointScale) y :1613 (pieceScale) | M |
| rifle_epica (Ironside 556-B3 SD O Mk III) | 12 solapes graves de piezas (0 sin declarar; máx 0.245 m) | src/weapons/generator.ts:51 (partAllowed/PART_OUT) y :63 (jointOk); escalados en :1599 (jointScale) y :1613 (pieceScale) | M |
| rifle_epica (Ironside 556-B3 SD O Mk III) | proporción de caja 15.44: arma tipo tabla | proporción de la caja del tipo: src/weapons/generator.ts:111 (TYPE_INFO) | L |
| sniper_epica (Z-4587 SD O Mk III) | 10 solapes graves de piezas (0 sin declarar; máx 0.393 m) | src/weapons/generator.ts:51 (partAllowed/PART_OUT) y :63 (jointOk); escalados en :1599 (jointScale) y :1613 (pieceScale) | M |
| sniper_epica (Z-4587 SD O Mk III) | proporción de caja 16.68: arma tipo tabla | proporción de la caja del tipo: src/weapons/generator.ts:111 (TYPE_INFO) | L |
| sniper_rara (4924B O Mk II) | 10 solapes graves de piezas (0 sin declarar; máx 0.393 m) | src/weapons/generator.ts:51 (partAllowed/PART_OUT) y :63 (jointOk); escalados en :1599 (jointScale) y :1613 (pieceScale) | M |
| sniper_rara (4924B O Mk II) | proporción de caja 15.08: arma tipo tabla | proporción de la caja del tipo: src/weapons/generator.ts:111 (TYPE_INFO) | L |
| bullpup_rara (BC-762 Mk II) | 8 solapes graves de piezas (0 sin declarar; máx 0.463 m) | src/weapons/generator.ts:51 (partAllowed/PART_OUT) y :63 (jointOk); escalados en :1599 (jointScale) y :1613 (pieceScale) | M |
| bullpup_comun (N-5) | 8 solapes graves de piezas (0 sin declarar; máx 0.463 m) | src/weapons/generator.ts:51 (partAllowed/PART_OUT) y :63 (jointOk); escalados en :1599 (jointScale) y :1613 (pieceScale) | M |
| lmg_comun (5622NV) | 11 solapes graves de piezas (0 sin declarar; máx 0.384 m) | src/weapons/generator.ts:51 (partAllowed/PART_OUT) y :63 (jointOk); escalados en :1599 (jointScale) y :1613 (pieceScale) | M |
| lmg_comun (5622NV) | proporción de caja 14.36: arma tipo tabla | proporción de la caja del tipo: src/weapons/generator.ts:111 (TYPE_INFO) | L |
| lmg_rara (Thunderhide 556 Mk II) | 11 solapes graves de piezas (0 sin declarar; máx 0.384 m) | src/weapons/generator.ts:51 (partAllowed/PART_OUT) y :63 (jointOk); escalados en :1599 (jointScale) y :1613 (pieceScale) | M |
| lmg_rara (Thunderhide 556 Mk II) | proporción de caja 15.34: arma tipo tabla | proporción de la caja del tipo: src/weapons/generator.ts:111 (TYPE_INFO) | L |
| lmg_epica (J35-AF Mk III) | 11 solapes graves de piezas (0 sin declarar; máx 0.384 m) | src/weapons/generator.ts:51 (partAllowed/PART_OUT) y :63 (jointOk); escalados en :1599 (jointScale) y :1613 (pieceScale) | M |
| lmg_epica (J35-AF Mk III) | proporción de caja 15.12: arma tipo tabla | proporción de la caja del tipo: src/weapons/generator.ts:111 (TYPE_INFO) | L |
| harpoon_comun (TD-962C) | 7 solapes graves de piezas (0 sin declarar; máx 0.300 m) | src/weapons/generator.ts:51 (partAllowed/PART_OUT) y :63 (jointOk); escalados en :1599 (jointScale) y :1613 (pieceScale) | M |
| harpoon_rara (Impaler Mk II) | 7 solapes graves de piezas (0 sin declarar; máx 0.300 m) | src/weapons/generator.ts:51 (partAllowed/PART_OUT) y :63 (jointOk); escalados en :1599 (jointScale) y :1613 (pieceScale) | M |
| smg_epica (LWVH-4019 SD Mk III) | 8 solapes graves de piezas (0 sin declarar; máx 0.090 m) | src/weapons/generator.ts:51 (partAllowed/PART_OUT) y :63 (jointOk); escalados en :1599 (jointScale) y :1613 (pieceScale) | M |
| smg_epica (LWVH-4019 SD Mk III) | proporción de caja 15.4: arma tipo tabla | proporción de la caja del tipo: src/weapons/generator.ts:111 (TYPE_INFO) | L |
| shotgun_comun (321BB) | 9 solapes graves de piezas (2 sin declarar; máx 0.343 m) | src/weapons/generator.ts:51 (partAllowed/PART_OUT) y :63 (jointOk); escalados en :1599 (jointScale) y :1613 (pieceScale) | M |
| smg_legendaria (Old Dog) | 7 solapes graves de piezas (0 sin declarar; máx 0.135 m) | src/weapons/generator.ts:51 (partAllowed/PART_OUT) y :63 (jointOk); escalados en :1599 (jointScale) y :1613 (pieceScale) | M |
| smg_legendaria (Old Dog) | proporción de caja 15.33: arma tipo tabla | proporción de la caja del tipo: src/weapons/generator.ts:111 (TYPE_INFO) | L |
| sniper_comun (S1-AADD) | 6 solapes graves de piezas (0 sin declarar; máx 0.153 m) | src/weapons/generator.ts:51 (partAllowed/PART_OUT) y :63 (jointOk); escalados en :1599 (jointScale) y :1613 (pieceScale) | M |
| sniper_comun (S1-AADD) | proporción de caja 15.08: arma tipo tabla | proporción de la caja del tipo: src/weapons/generator.ts:111 (TYPE_INFO) | L |
| pistol_legendaria (Scatterbrain) | 10 solapes graves de piezas (0 sin declarar; máx 0.124 m) | src/weapons/generator.ts:51 (partAllowed/PART_OUT) y :63 (jointOk); escalados en :1599 (jointScale) y :1613 (pieceScale) | M |
| smg_comun (SK-10) | 5 solapes graves de piezas (0 sin declarar; máx 0.090 m) | src/weapons/generator.ts:51 (partAllowed/PART_OUT) y :63 (jointOk); escalados en :1599 (jointScale) y :1613 (pieceScale) | M |
| smg_rara (DKEC-1969V Mk II) | 5 solapes graves de piezas (0 sin declarar; máx 0.090 m) | src/weapons/generator.ts:51 (partAllowed/PART_OUT) y :63 (jointOk); escalados en :1599 (jointScale) y :1613 (pieceScale) | M |
| rifle_comun (AL-556B3) | 6 solapes graves de piezas (0 sin declarar; máx 0.245 m) | src/weapons/generator.ts:51 (partAllowed/PART_OUT) y :63 (jointOk); escalados en :1599 (jointScale) y :1613 (pieceScale) | M |
| rifle_comun (AL-556B3) | proporción de caja 15.02: arma tipo tabla | proporción de la caja del tipo: src/weapons/generator.ts:111 (TYPE_INFO) | L |
| pistol_comun (Wasp) | 8 solapes graves de piezas (0 sin declarar; máx 0.124 m) | src/weapons/generator.ts:51 (partAllowed/PART_OUT) y :63 (jointOk); escalados en :1599 (jointScale) y :1613 (pieceScale) | M |
| pistol_rara (Ferret Mk II) | 8 solapes graves de piezas (0 sin declarar; máx 0.124 m) | src/weapons/generator.ts:51 (partAllowed/PART_OUT) y :63 (jointOk); escalados en :1599 (jointScale) y :1613 (pieceScale) | M |
| pistol_epica (Wasp Mk III) | 8 solapes graves de piezas (0 sin declarar; máx 0.124 m) | src/weapons/generator.ts:51 (partAllowed/PART_OUT) y :63 (jointOk); escalados en :1599 (jointScale) y :1613 (pieceScale) | M |

### PEQUEÑA (8)

Nota: en pistolas y revólveres el cañón va casi dentro del carro; el % mide solo la punta expuesta — valor bajo esperado, se lista para control.

| Arma | Medida | Causa en código | Arreglo |
|---|---|---|---|
| pistol_legendaria (Scatterbrain) | cañón 0.087% del ancho | src/game/vmfit.ts:13-31 (umbrales HIP_*/VM_SCALE) y :85 (hipScale) | S |
| pistol_comun (Wasp) | cañón 0.081% del ancho | src/game/vmfit.ts:13-31 (umbrales HIP_*/VM_SCALE) y :85 (hipScale) | S |
| pistol_rara (Ferret Mk II) | cañón 0.087% del ancho | src/game/vmfit.ts:13-31 (umbrales HIP_*/VM_SCALE) y :85 (hipScale) | S |
| pistol_epica (Wasp Mk III) | cañón 0.087% del ancho | src/game/vmfit.ts:13-31 (umbrales HIP_*/VM_SCALE) y :85 (hipScale) | S |
| revolver_legendaria (Old Dog) | cañón 0.058% del ancho | src/game/vmfit.ts:13-31 (umbrales HIP_*/VM_SCALE) y :85 (hipScale) | S |
| revolver_comun (Bushwhack) | cañón 0.051% del ancho | src/game/vmfit.ts:13-31 (umbrales HIP_*/VM_SCALE) y :85 (hipScale) | S |
| revolver_epica (RV-454 Mk III) | cañón 0.059% del ancho | src/game/vmfit.ts:13-31 (umbrales HIP_*/VM_SCALE) y :85 (hipScale) | S |
| revolver_rara (Z323-SE Mk II) | cañón 0.06% del ancho | src/game/vmfit.ts:13-31 (umbrales HIP_*/VM_SCALE) y :85 (hipScale) | S |

### MAL AGARRADA (0)

Sin casos.

### MAL POSICIONADA (120)

| Arma | Medida | Causa en código | Arreglo |
|---|---|---|---|
| harpoon_legendaria (Scatterbrain) | desborda la pantalla: 996.1% del alto | src/game/vmfit.ts:13-31 (umbrales HIP_*/VM_SCALE) y :85 (hipScale) | S |
| harpoon_legendaria (Scatterbrain) | mira descentrada [465,125] px en cadera | src/weapons/generator.ts:227 (ironRisers); anclaje de mira en src/weapons/assembler.ts:538-567 (raíles) | M |
| harpoon_legendaria (Scatterbrain) | fuera de encuadre: stock:pl-stock (tras la cámara) | src/game/vmfit.ts:85 (hipScale) y FOV del viewmodel (vmCam, src/game/main.ts) | S |
| harpoon_legendaria (Scatterbrain) | hay geometría detrás de la cámara | src/game/vmfit.ts:85 (hipScale) y FOV del viewmodel (vmCam, src/game/main.ts) | S |
| harpoon_legendaria (Scatterbrain) | caja proyectada cortada {"x0":0.593,"y0":0.551,"x1":5.462,"y1":10.512} | src/game/vmfit.ts:85 (hipScale) y FOV del viewmodel (vmCam, src/game/main.ts) | S |
| rifle_legendaria (Crit Ricochet) | desborda la pantalla: 228.6% del alto | src/game/vmfit.ts:13-31 (umbrales HIP_*/VM_SCALE) y :85 (hipScale) | S |
| rifle_legendaria (Crit Ricochet) | mira descentrada [253,76] px en cadera | src/weapons/generator.ts:227 (ironRisers); anclaje de mira en src/weapons/assembler.ts:538-567 (raíles) | M |
| rifle_legendaria (Crit Ricochet) | caja proyectada cortada {"x0":0.515,"y0":0.545,"x1":1.811,"y1":2.831} | src/game/vmfit.ts:85 (hipScale) y FOV del viewmodel (vmCam, src/game/main.ts) | S |
| shotgun_legendaria (Hunter-Killer) | mira descentrada [305,67] px en cadera | src/weapons/generator.ts:227 (ironRisers); anclaje de mira en src/weapons/assembler.ts:538-567 (raíles) | M |
| shotgun_legendaria (Hunter-Killer) | caja proyectada cortada {"x0":0.53,"y0":0.519,"x1":0.907,"y1":1.379} | src/game/vmfit.ts:85 (hipScale) y FOV del viewmodel (vmCam, src/game/main.ts) | S |
| sniper_legendaria (Forge Heart) | desborda la pantalla: 817.2% del alto | src/game/vmfit.ts:13-31 (umbrales HIP_*/VM_SCALE) y :85 (hipScale) | S |
| sniper_legendaria (Forge Heart) | mira descentrada [252,51] px en cadera | src/weapons/generator.ts:227 (ironRisers); anclaje de mira en src/weapons/assembler.ts:538-567 (raíles) | M |
| sniper_legendaria (Forge Heart) | fuera de encuadre: stock:x-k-volkov-30 (tras la cámara) | src/game/vmfit.ts:85 (hipScale) y FOV del viewmodel (vmCam, src/game/main.ts) | S |
| sniper_legendaria (Forge Heart) | hay geometría detrás de la cámara | src/game/vmfit.ts:85 (hipScale) y FOV del viewmodel (vmCam, src/game/main.ts) | S |
| sniper_legendaria (Forge Heart) | caja proyectada cortada {"x0":0.515,"y0":0.501,"x1":5.189,"y1":8.673} | src/game/vmfit.ts:85 (hipScale) y FOV del viewmodel (vmCam, src/game/main.ts) | S |
| lmg_legendaria (Throwaway) | desborda la pantalla: 137% del alto | src/game/vmfit.ts:13-31 (umbrales HIP_*/VM_SCALE) y :85 (hipScale) | S |
| lmg_legendaria (Throwaway) | mira descentrada [249,50] px en cadera | src/weapons/generator.ts:227 (ironRisers); anclaje de mira en src/weapons/assembler.ts:538-567 (raíles) | M |
| lmg_legendaria (Throwaway) | caja proyectada cortada {"x0":0.554,"y0":0.56,"x1":1.146,"y1":1.93} | src/game/vmfit.ts:85 (hipScale) y FOV del viewmodel (vmCam, src/game/main.ts) | S |
| bullpup_legendaria (Old Dog) | desborda la pantalla: 1643.1% del alto | src/game/vmfit.ts:13-31 (umbrales HIP_*/VM_SCALE) y :85 (hipScale) | S |
| bullpup_legendaria (Old Dog) | mira descentrada [380,1] px en cadera | src/weapons/generator.ts:227 (ironRisers); anclaje de mira en src/weapons/assembler.ts:538-567 (raíles) | M |
| bullpup_legendaria (Old Dog) | fuera de encuadre: receiver:pl-receiver (tras la cámara) | src/game/vmfit.ts:85 (hipScale) y FOV del viewmodel (vmCam, src/game/main.ts) | S |
| bullpup_legendaria (Old Dog) | hay geometría detrás de la cámara | src/game/vmfit.ts:85 (hipScale) y FOV del viewmodel (vmCam, src/game/main.ts) | S |
| bullpup_legendaria (Old Dog) | caja proyectada cortada {"x0":0.57,"y0":0.505,"x1":11.903,"y1":16.936} | src/game/vmfit.ts:85 (hipScale) y FOV del viewmodel (vmCam, src/game/main.ts) | S |
| harpoon_epica (WG56C O Mk III) | desborda la pantalla: 986% del alto | src/game/vmfit.ts:13-31 (umbrales HIP_*/VM_SCALE) y :85 (hipScale) | S |
| harpoon_epica (WG56C O Mk III) | mira descentrada [465,119] px en cadera | src/weapons/generator.ts:227 (ironRisers); anclaje de mira en src/weapons/assembler.ts:538-567 (raíles) | M |
| harpoon_epica (WG56C O Mk III) | fuera de encuadre: stock:pl-stock (tras la cámara) | src/game/vmfit.ts:85 (hipScale) y FOV del viewmodel (vmCam, src/game/main.ts) | S |
| harpoon_epica (WG56C O Mk III) | hay geometría detrás de la cámara | src/game/vmfit.ts:85 (hipScale) y FOV del viewmodel (vmCam, src/game/main.ts) | S |
| harpoon_epica (WG56C O Mk III) | caja proyectada cortada {"x0":0.593,"y0":0.547,"x1":5.469,"y1":10.407} | src/game/vmfit.ts:85 (hipScale) y FOV del viewmodel (vmCam, src/game/main.ts) | S |
| bullpup_epica (SWP-2657X SD Mk III) | desborda la pantalla: 1611.7% del alto | src/game/vmfit.ts:13-31 (umbrales HIP_*/VM_SCALE) y :85 (hipScale) | S |
| bullpup_epica (SWP-2657X SD Mk III) | mira descentrada [379,5] px en cadera | src/weapons/generator.ts:227 (ironRisers); anclaje de mira en src/weapons/assembler.ts:538-567 (raíles) | M |
| bullpup_epica (SWP-2657X SD Mk III) | fuera de encuadre: receiver:pl-receiver (tras la cámara) | src/game/vmfit.ts:85 (hipScale) y FOV del viewmodel (vmCam, src/game/main.ts) | S |
| bullpup_epica (SWP-2657X SD Mk III) | hay geometría detrás de la cámara | src/game/vmfit.ts:85 (hipScale) y FOV del viewmodel (vmCam, src/game/main.ts) | S |
| bullpup_epica (SWP-2657X SD Mk III) | caja proyectada cortada {"x0":0.57,"y0":0.509,"x1":11.389,"y1":16.626} | src/game/vmfit.ts:85 (hipScale) y FOV del viewmodel (vmCam, src/game/main.ts) | S |
| rifle_rara (Ironside 556-B3 O Mk II) | desborda la pantalla: 247.3% del alto | src/game/vmfit.ts:13-31 (umbrales HIP_*/VM_SCALE) y :85 (hipScale) | S |
| rifle_rara (Ironside 556-B3 O Mk II) | mira descentrada [252,74] px en cadera | src/weapons/generator.ts:227 (ironRisers); anclaje de mira en src/weapons/assembler.ts:538-567 (raíles) | M |
| rifle_rara (Ironside 556-B3 O Mk II) | caja proyectada cortada {"x0":0.516,"y0":0.538,"x1":1.933,"y1":3.012} | src/game/vmfit.ts:85 (hipScale) y FOV del viewmodel (vmCam, src/game/main.ts) | S |
| shotgun_rara (JJ-343Z O Mk II) | mira descentrada [305,76] px en cadera | src/weapons/generator.ts:227 (ironRisers); anclaje de mira en src/weapons/assembler.ts:538-567 (raíles) | M |
| shotgun_rara (JJ-343Z O Mk II) | caja proyectada cortada {"x0":0.53,"y0":0.526,"x1":0.907,"y1":1.377} | src/game/vmfit.ts:85 (hipScale) y FOV del viewmodel (vmCam, src/game/main.ts) | S |
| shotgun_epica (KV-2L O Mk III) | mira descentrada [305,83] px en cadera | src/weapons/generator.ts:227 (ironRisers); anclaje de mira en src/weapons/assembler.ts:538-567 (raíles) | M |
| shotgun_epica (KV-2L O Mk III) | caja proyectada cortada {"x0":0.53,"y0":0.535,"x1":0.907,"y1":1.385} | src/game/vmfit.ts:85 (hipScale) y FOV del viewmodel (vmCam, src/game/main.ts) | S |
| rifle_epica (Ironside 556-B3 SD O Mk III) | desborda la pantalla: 228.2% del alto | src/game/vmfit.ts:13-31 (umbrales HIP_*/VM_SCALE) y :85 (hipScale) | S |
| rifle_epica (Ironside 556-B3 SD O Mk III) | mira descentrada [252,79] px en cadera | src/weapons/generator.ts:227 (ironRisers); anclaje de mira en src/weapons/assembler.ts:538-567 (raíles) | M |
| rifle_epica (Ironside 556-B3 SD O Mk III) | caja proyectada cortada {"x0":0.515,"y0":0.55,"x1":1.808,"y1":2.832} | src/game/vmfit.ts:85 (hipScale) y FOV del viewmodel (vmCam, src/game/main.ts) | S |
| sniper_epica (Z-4587 SD O Mk III) | desborda la pantalla: 806.7% del alto | src/game/vmfit.ts:13-31 (umbrales HIP_*/VM_SCALE) y :85 (hipScale) | S |
| sniper_epica (Z-4587 SD O Mk III) | mira descentrada [252,44] px en cadera | src/weapons/generator.ts:227 (ironRisers); anclaje de mira en src/weapons/assembler.ts:538-567 (raíles) | M |
| sniper_epica (Z-4587 SD O Mk III) | fuera de encuadre: stock:x-k-volkov-30 (tras la cámara) | src/game/vmfit.ts:85 (hipScale) y FOV del viewmodel (vmCam, src/game/main.ts) | S |
| sniper_epica (Z-4587 SD O Mk III) | hay geometría detrás de la cámara | src/game/vmfit.ts:85 (hipScale) y FOV del viewmodel (vmCam, src/game/main.ts) | S |
| sniper_epica (Z-4587 SD O Mk III) | caja proyectada cortada {"x0":0.515,"y0":0.496,"x1":5.162,"y1":8.563} | src/game/vmfit.ts:85 (hipScale) y FOV del viewmodel (vmCam, src/game/main.ts) | S |
| sniper_rara (4924B O Mk II) | desborda la pantalla: 813.7% del alto | src/game/vmfit.ts:13-31 (umbrales HIP_*/VM_SCALE) y :85 (hipScale) | S |
| sniper_rara (4924B O Mk II) | mira descentrada [251,47] px en cadera | src/weapons/generator.ts:227 (ironRisers); anclaje de mira en src/weapons/assembler.ts:538-567 (raíles) | M |
| sniper_rara (4924B O Mk II) | fuera de encuadre: stock:x-k-volkov-30 (tras la cámara) | src/game/vmfit.ts:85 (hipScale) y FOV del viewmodel (vmCam, src/game/main.ts) | S |
| sniper_rara (4924B O Mk II) | hay geometría detrás de la cámara | src/game/vmfit.ts:85 (hipScale) y FOV del viewmodel (vmCam, src/game/main.ts) | S |
| sniper_rara (4924B O Mk II) | caja proyectada cortada {"x0":0.51,"y0":0.497,"x1":5.365,"y1":8.634} | src/game/vmfit.ts:85 (hipScale) y FOV del viewmodel (vmCam, src/game/main.ts) | S |
| bullpup_rara (BC-762 Mk II) | desborda la pantalla: 1604.5% del alto | src/game/vmfit.ts:13-31 (umbrales HIP_*/VM_SCALE) y :85 (hipScale) | S |
| bullpup_rara (BC-762 Mk II) | mira descentrada [380,5] px en cadera | src/weapons/generator.ts:227 (ironRisers); anclaje de mira en src/weapons/assembler.ts:538-567 (raíles) | M |
| bullpup_rara (BC-762 Mk II) | fuera de encuadre: receiver:pl-receiver (tras la cámara) | src/game/vmfit.ts:85 (hipScale) y FOV del viewmodel (vmCam, src/game/main.ts) | S |
| bullpup_rara (BC-762 Mk II) | hay geometría detrás de la cámara | src/game/vmfit.ts:85 (hipScale) y FOV del viewmodel (vmCam, src/game/main.ts) | S |
| bullpup_rara (BC-762 Mk II) | caja proyectada cortada {"x0":0.602,"y0":0.51,"x1":11.52,"y1":16.555} | src/game/vmfit.ts:85 (hipScale) y FOV del viewmodel (vmCam, src/game/main.ts) | S |
| bullpup_comun (N-5) | desborda la pantalla: 1614.4% del alto | src/game/vmfit.ts:13-31 (umbrales HIP_*/VM_SCALE) y :85 (hipScale) | S |
| bullpup_comun (N-5) | mira descentrada [379,6] px en cadera | src/weapons/generator.ts:227 (ironRisers); anclaje de mira en src/weapons/assembler.ts:538-567 (raíles) | M |
| bullpup_comun (N-5) | fuera de encuadre: receiver:pl-receiver (tras la cámara) | src/game/vmfit.ts:85 (hipScale) y FOV del viewmodel (vmCam, src/game/main.ts) | S |
| bullpup_comun (N-5) | hay geometría detrás de la cámara | src/game/vmfit.ts:85 (hipScale) y FOV del viewmodel (vmCam, src/game/main.ts) | S |
| bullpup_comun (N-5) | caja proyectada cortada {"x0":0.602,"y0":0.511,"x1":11.38,"y1":16.655} | src/game/vmfit.ts:85 (hipScale) y FOV del viewmodel (vmCam, src/game/main.ts) | S |
| lmg_comun (5622NV) | desborda la pantalla: 138.5% del alto | src/game/vmfit.ts:13-31 (umbrales HIP_*/VM_SCALE) y :85 (hipScale) | S |
| lmg_comun (5622NV) | mira descentrada [250,51] px en cadera | src/weapons/generator.ts:227 (ironRisers); anclaje de mira en src/weapons/assembler.ts:538-567 (raíles) | M |
| lmg_comun (5622NV) | caja proyectada cortada {"x0":0.554,"y0":0.56,"x1":1.145,"y1":1.946} | src/game/vmfit.ts:85 (hipScale) y FOV del viewmodel (vmCam, src/game/main.ts) | S |
| lmg_rara (Thunderhide 556 Mk II) | desborda la pantalla: 138.1% del alto | src/game/vmfit.ts:13-31 (umbrales HIP_*/VM_SCALE) y :85 (hipScale) | S |
| lmg_rara (Thunderhide 556 Mk II) | mira descentrada [249,53] px en cadera | src/weapons/generator.ts:227 (ironRisers); anclaje de mira en src/weapons/assembler.ts:538-567 (raíles) | M |
| lmg_rara (Thunderhide 556 Mk II) | caja proyectada cortada {"x0":0.553,"y0":0.562,"x1":1.146,"y1":1.943} | src/game/vmfit.ts:85 (hipScale) y FOV del viewmodel (vmCam, src/game/main.ts) | S |
| lmg_epica (J35-AF Mk III) | desborda la pantalla: 138.1% del alto | src/game/vmfit.ts:13-31 (umbrales HIP_*/VM_SCALE) y :85 (hipScale) | S |
| lmg_epica (J35-AF Mk III) | mira descentrada [249,53] px en cadera | src/weapons/generator.ts:227 (ironRisers); anclaje de mira en src/weapons/assembler.ts:538-567 (raíles) | M |
| lmg_epica (J35-AF Mk III) | caja proyectada cortada {"x0":0.554,"y0":0.562,"x1":1.146,"y1":1.943} | src/game/vmfit.ts:85 (hipScale) y FOV del viewmodel (vmCam, src/game/main.ts) | S |
| harpoon_comun (TD-962C) | desborda la pantalla: 953.1% del alto | src/game/vmfit.ts:13-31 (umbrales HIP_*/VM_SCALE) y :85 (hipScale) | S |
| harpoon_comun (TD-962C) | mira descentrada [419,65] px en cadera | src/weapons/generator.ts:227 (ironRisers); anclaje de mira en src/weapons/assembler.ts:538-567 (raíles) | M |
| harpoon_comun (TD-962C) | fuera de encuadre: stock:pl-stock (tras la cámara) | src/game/vmfit.ts:85 (hipScale) y FOV del viewmodel (vmCam, src/game/main.ts) | S |
| harpoon_comun (TD-962C) | hay geometría detrás de la cámara | src/game/vmfit.ts:85 (hipScale) y FOV del viewmodel (vmCam, src/game/main.ts) | S |
| harpoon_comun (TD-962C) | caja proyectada cortada {"x0":0.592,"y0":0.571,"x1":5.484,"y1":10.102} | src/game/vmfit.ts:85 (hipScale) y FOV del viewmodel (vmCam, src/game/main.ts) | S |
| harpoon_rara (Impaler Mk II) | desborda la pantalla: 958.5% del alto | src/game/vmfit.ts:13-31 (umbrales HIP_*/VM_SCALE) y :85 (hipScale) | S |
| harpoon_rara (Impaler Mk II) | mira descentrada [418,65] px en cadera | src/weapons/generator.ts:227 (ironRisers); anclaje de mira en src/weapons/assembler.ts:538-567 (raíles) | M |
| harpoon_rara (Impaler Mk II) | fuera de encuadre: stock:pl-stock (tras la cámara) | src/game/vmfit.ts:85 (hipScale) y FOV del viewmodel (vmCam, src/game/main.ts) | S |
| harpoon_rara (Impaler Mk II) | hay geometría detrás de la cámara | src/game/vmfit.ts:85 (hipScale) y FOV del viewmodel (vmCam, src/game/main.ts) | S |
| harpoon_rara (Impaler Mk II) | caja proyectada cortada {"x0":0.592,"y0":0.572,"x1":5.444,"y1":10.157} | src/game/vmfit.ts:85 (hipScale) y FOV del viewmodel (vmCam, src/game/main.ts) | S |
| smg_epica (LWVH-4019 SD Mk III) | desborda la pantalla: 147.9% del alto | src/game/vmfit.ts:13-31 (umbrales HIP_*/VM_SCALE) y :85 (hipScale) | S |
| smg_epica (LWVH-4019 SD Mk III) | mira descentrada [461,244] px en cadera | src/weapons/generator.ts:227 (ironRisers); anclaje de mira en src/weapons/assembler.ts:538-567 (raíles) | M |
| smg_epica (LWVH-4019 SD Mk III) | caja proyectada cortada {"x0":0.558,"y0":0.576,"x1":1.319,"y1":2.055} | src/game/vmfit.ts:85 (hipScale) y FOV del viewmodel (vmCam, src/game/main.ts) | S |
| shotgun_comun (321BB) | mira descentrada [192,83] px en cadera | src/weapons/generator.ts:227 (ironRisers); anclaje de mira en src/weapons/assembler.ts:538-567 (raíles) | M |
| shotgun_comun (321BB) | caja proyectada cortada {"x0":0.523,"y0":0.539,"x1":0.87,"y1":1.365} | src/game/vmfit.ts:85 (hipScale) y FOV del viewmodel (vmCam, src/game/main.ts) | S |
| smg_legendaria (Old Dog) | desborda la pantalla: 149.7% del alto | src/game/vmfit.ts:13-31 (umbrales HIP_*/VM_SCALE) y :85 (hipScale) | S |
| smg_legendaria (Old Dog) | mira descentrada [461,251] px en cadera | src/weapons/generator.ts:227 (ironRisers); anclaje de mira en src/weapons/assembler.ts:538-567 (raíles) | M |
| smg_legendaria (Old Dog) | caja proyectada cortada {"x0":0.558,"y0":0.578,"x1":1.32,"y1":2.075} | src/game/vmfit.ts:85 (hipScale) y FOV del viewmodel (vmCam, src/game/main.ts) | S |
| sniper_comun (S1-AADD) | desborda la pantalla: 928.9% del alto | src/game/vmfit.ts:13-31 (umbrales HIP_*/VM_SCALE) y :85 (hipScale) | S |
| sniper_comun (S1-AADD) | mira descentrada [286,79] px en cadera | src/weapons/generator.ts:227 (ironRisers); anclaje de mira en src/weapons/assembler.ts:538-567 (raíles) | M |
| sniper_comun (S1-AADD) | fuera de encuadre: stock:x-k-volkov-30 (tras la cámara) | src/game/vmfit.ts:85 (hipScale) y FOV del viewmodel (vmCam, src/game/main.ts) | S |
| sniper_comun (S1-AADD) | hay geometría detrás de la cámara | src/game/vmfit.ts:85 (hipScale) y FOV del viewmodel (vmCam, src/game/main.ts) | S |
| sniper_comun (S1-AADD) | caja proyectada cortada {"x0":0.51,"y0":0.541,"x1":5.754,"y1":9.83} | src/game/vmfit.ts:85 (hipScale) y FOV del viewmodel (vmCam, src/game/main.ts) | S |
| pistol_legendaria (Scatterbrain) | mira descentrada [191,86] px en cadera | src/weapons/generator.ts:227 (ironRisers); anclaje de mira en src/weapons/assembler.ts:538-567 (raíles) | M |
| pistol_legendaria (Scatterbrain) | caja proyectada cortada {"x0":0.507,"y0":0.545,"x1":0.643,"y1":1.155} | src/game/vmfit.ts:85 (hipScale) y FOV del viewmodel (vmCam, src/game/main.ts) | S |
| smg_comun (SK-10) | desborda la pantalla: 148.7% del alto | src/game/vmfit.ts:13-31 (umbrales HIP_*/VM_SCALE) y :85 (hipScale) | S |
| smg_comun (SK-10) | mira descentrada [462,256] px en cadera | src/weapons/generator.ts:227 (ironRisers); anclaje de mira en src/weapons/assembler.ts:538-567 (raíles) | M |
| smg_comun (SK-10) | caja proyectada cortada {"x0":0.587,"y0":0.604,"x1":1.322,"y1":2.091} | src/game/vmfit.ts:85 (hipScale) y FOV del viewmodel (vmCam, src/game/main.ts) | S |
| smg_rara (DKEC-1969V Mk II) | desborda la pantalla: 148% del alto | src/game/vmfit.ts:13-31 (umbrales HIP_*/VM_SCALE) y :85 (hipScale) | S |
| smg_rara (DKEC-1969V Mk II) | mira descentrada [461,253] px en cadera | src/weapons/generator.ts:227 (ironRisers); anclaje de mira en src/weapons/assembler.ts:538-567 (raíles) | M |
| smg_rara (DKEC-1969V Mk II) | caja proyectada cortada {"x0":0.574,"y0":0.599,"x1":1.32,"y1":2.079} | src/game/vmfit.ts:85 (hipScale) y FOV del viewmodel (vmCam, src/game/main.ts) | S |
| rifle_comun (AL-556B3) | desborda la pantalla: 224% del alto | src/game/vmfit.ts:13-31 (umbrales HIP_*/VM_SCALE) y :85 (hipScale) | S |
| rifle_comun (AL-556B3) | mira descentrada [243,49] px en cadera | src/weapons/generator.ts:227 (ironRisers); anclaje de mira en src/weapons/assembler.ts:538-567 (raíles) | M |
| rifle_comun (AL-556B3) | caja proyectada cortada {"x0":0.516,"y0":0.49,"x1":1.763,"y1":2.73} | src/game/vmfit.ts:85 (hipScale) y FOV del viewmodel (vmCam, src/game/main.ts) | S |
| pistol_comun (Wasp) | mira descentrada [191,89] px en cadera | src/weapons/generator.ts:227 (ironRisers); anclaje de mira en src/weapons/assembler.ts:538-567 (raíles) | M |
| pistol_comun (Wasp) | caja proyectada cortada {"x0":0.51,"y0":0.546,"x1":0.644,"y1":1.165} | src/game/vmfit.ts:85 (hipScale) y FOV del viewmodel (vmCam, src/game/main.ts) | S |
| pistol_rara (Ferret Mk II) | mira descentrada [191,90] px en cadera | src/weapons/generator.ts:227 (ironRisers); anclaje de mira en src/weapons/assembler.ts:538-567 (raíles) | M |
| pistol_rara (Ferret Mk II) | caja proyectada cortada {"x0":0.506,"y0":0.548,"x1":0.644,"y1":1.166} | src/game/vmfit.ts:85 (hipScale) y FOV del viewmodel (vmCam, src/game/main.ts) | S |
| pistol_epica (Wasp Mk III) | mira descentrada [191,88] px en cadera | src/weapons/generator.ts:227 (ironRisers); anclaje de mira en src/weapons/assembler.ts:538-567 (raíles) | M |
| pistol_epica (Wasp Mk III) | caja proyectada cortada {"x0":0.506,"y0":0.549,"x1":0.644,"y1":1.165} | src/game/vmfit.ts:85 (hipScale) y FOV del viewmodel (vmCam, src/game/main.ts) | S |
| revolver_legendaria (Old Dog) | mira descentrada [221,116] px en cadera | src/weapons/generator.ts:227 (ironRisers); anclaje de mira en src/weapons/assembler.ts:538-567 (raíles) | M |
| revolver_legendaria (Old Dog) | caja proyectada cortada {"x0":0.532,"y0":0.563,"x1":0.643,"y1":1.049} | src/game/vmfit.ts:85 (hipScale) y FOV del viewmodel (vmCam, src/game/main.ts) | S |
| revolver_comun (Bushwhack) | mira descentrada [221,111] px en cadera | src/weapons/generator.ts:227 (ironRisers); anclaje de mira en src/weapons/assembler.ts:538-567 (raíles) | M |
| revolver_comun (Bushwhack) | caja proyectada cortada {"x0":0.541,"y0":0.563,"x1":0.641,"y1":1.054} | src/game/vmfit.ts:85 (hipScale) y FOV del viewmodel (vmCam, src/game/main.ts) | S |
| revolver_epica (RV-454 Mk III) | mira descentrada [221,119] px en cadera | src/weapons/generator.ts:227 (ironRisers); anclaje de mira en src/weapons/assembler.ts:538-567 (raíles) | M |
| revolver_epica (RV-454 Mk III) | caja proyectada cortada {"x0":0.532,"y0":0.563,"x1":0.643,"y1":1.053} | src/game/vmfit.ts:85 (hipScale) y FOV del viewmodel (vmCam, src/game/main.ts) | S |
| revolver_rara (Z323-SE Mk II) | mira descentrada [220,114] px en cadera | src/weapons/generator.ts:227 (ironRisers); anclaje de mira en src/weapons/assembler.ts:538-567 (raíles) | M |
| revolver_rara (Z323-SE Mk II) | caja proyectada cortada {"x0":0.53,"y0":0.561,"x1":0.644,"y1":1.046} | src/game/vmfit.ts:85 (hipScale) y FOV del viewmodel (vmCam, src/game/main.ts) | S |

### PIEZAS MAL COMBINADAS (4)

| Arma | Medida | Causa en código | Arreglo |
|---|---|---|---|
| shotgun_legendaria (Hunter-Killer) | 2 solapes graves SIN unión declarada: barrel:k-barrel-12ga-01 ↔ pump:k-pumphandle-12ga-02 · stock:k-stock-rod-01 ↔ pump:k-pumphandle-12ga-02 | src/weapons/generator.ts:51 — falta la entrada en PART_OUT o la unión declarada no cubre el par | M |
| shotgun_rara (JJ-343Z O Mk II) | 2 solapes graves SIN unión declarada: barrel:k-barrel-12ga-01 ↔ pump:k-pumphandle-12ga-02 · stock:k-stock-rod-01 ↔ pump:k-pumphandle-12ga-02 | src/weapons/generator.ts:51 — falta la entrada en PART_OUT o la unión declarada no cubre el par | M |
| shotgun_epica (KV-2L O Mk III) | 2 solapes graves SIN unión declarada: barrel:k-barrel-12ga-01 ↔ pump:k-pumphandle-12ga-02 · stock:k-stock-rod-01 ↔ pump:k-pumphandle-12ga-02 | src/weapons/generator.ts:51 — falta la entrada en PART_OUT o la unión declarada no cubre el par | M |
| shotgun_comun (321BB) | 2 solapes graves SIN unión declarada: barrel:k-barrel-12ga-01 ↔ pump:k-pumphandle-12ga-02 · stock:k-stock-rod-01 ↔ pump:k-pumphandle-12ga-02 | src/weapons/generator.ts:51 — falta la entrada en PART_OUT o la unión declarada no cubre el par | M |

## Las 8 peores (por puntuación = solapes graves×2 + sin-declarar×3 + desbordes×3 + desvío de mira/50 + fuera-de-encuadre×2)

| # | Clave | Nombre | Puntos | Resumen medido |
|---|---|---|---|---|
| 1 | harpoon_legendaria | Scatterbrain | 52.3 | 996.1% alto, 24 solapes (18 graves), mira [465,125], geometría tras cámara |
| 2 | rifle_legendaria | Crit Ricochet | 50.1 | 228.6% alto, 36 solapes (21 graves), mira [253,76] |
| 3 | shotgun_legendaria | Hunter-Killer | 46.1 | 86.1% alto, 25 solapes (17 graves), mira [305,67] |
| 4 | sniper_legendaria | Forge Heart | 42.0 | 817.2% alto, 22 solapes (15 graves), mira [252,51], geometría tras cámara |
| 5 | lmg_legendaria | Throwaway | 42.0 | 137% alto, 33 solapes (17 graves), mira [249,50] |
| 6 | bullpup_legendaria | Old Dog | 40.6 | 1643.1% alto, 23 solapes (13 graves), mira [380,1], geometría tras cámara |
| 7 | harpoon_epica | WG56C O Mk III | 40.3 | 986% alto, 16 solapes (12 graves), mira [465,119], geometría tras cámara |
| 8 | bullpup_epica | SWP-2657X SD Mk III | 36.6 | 1611.7% alto, 19 solapes (11 graves), mira [379,5], geometría tras cámara |

## Verificado vs. no visto

**VERIFICADO por medición (JSON `armas_metricas_A.json`):** encuadres proyectados, brillo/contraste por
píxeles del lienzo (nunca mirado a ojo), ocupación del arma, solapes AABB entre piezas, distancias de
anclas de mano a malla, caja de las manos del rig vs. piezas, desviación de la línea de mira a pantalla,
piezas fuera de encuadre o tras la cámara, tamaños de caja en metros, mallas/triángulos, limpieza del DOM
en la foto de juego (`.dom.json`).

**NO VISTO (esta auditoría no lo cubre):** calidad estética real de las siluetas, texturas/pinturas,
animaciones de recarga/apunte en movimiento, sombras, oclusiones no AABB (mallas cóncavas), y el aspecto
final percibido por el jugador. Los números dicen "esto se solapa/esto desborda", no "esto se ve bien".

**Limitaciones medidas del propio arnés:** la caja de manos del rig v2 se aproxima con huesos de dedos
(±3,8 cm de palma); `antebrazoCercaDelCanion` no disponible en v2 (null); las capturas de closeup no
incluyen las manos del rig (solo el arma), por diseño del protocolo.

## Notas de proceso

- El PNG de juego solo se escribe con el plano limpio (patrón de `tools/capture/detalle.mjs`): sin capas
  DOM pintadas, state=play y brillo medio >25. Se volcó el `.dom.json` correspondiente.
- Un solo chrome-headless a la vez; el servidor vite se levanta y apaga por lote (taskkill al PID propio).
- Datos personales/ Internos: ninguno reproducido — solo claves de armas del generador procedural.
