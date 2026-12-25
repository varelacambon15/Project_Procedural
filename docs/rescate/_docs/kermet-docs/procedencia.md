# Procedencia del pack "Armas Kermet" (solo hechos)

**Qué se hizo:** grep (-rin) sobre los archivos de texto del pack `Aportes propios/Armas Kermet` (346 `.lua`, 14 `.txt`, 1327 `.vmt`) con patrones de autoría, permisos y nombres de juegos/marcas. Fecha: 2026-11-30. Rutas relativas al pack. Sin abrir `.rar`, sin modificar nada.

**Cifras:** 125 líneas con patrón amplio de autoría; 109 con patrón limpio (`SWEP.Author|ENT.Author|By Teta_Bonita|SENT by|Model/Skin Authors|give credit`) en 85 archivos distintos. Los 1327 `.vmt` contienen 0 menciones de author/comment/copyright. Los 14 `.txt` (soundscripts) no llevan créditos.

## Autores/entidades detectadas

### Kermite (autor SWEP, carpeta `kermite/`)
- Autoría de código SWEP: `kermite/lua/weapons/kermite_base/shared.lua:60` — `SWEP.Author = "Kermite"` (mismo valor en `kermite_base2/shared.lua:60`).
- Autoría: `kermite/lua/weapons/kermite_base_grenlaunch/shared.lua:16` — `SWEP.Author = "Kermite"`; también `kermite_base_gren_grenade/shared.lua:27`, `kermite_base_gren_smoke/shared.lua:29`, `kermite_base_knife/shared.lua:37`.
- Permiso: `kermite/lua/weapons/kermite_base_grenlaunch/shared.lua:3` — `"You may modify/distribute all code in this file, provided you give credit where it is due."`
- Marca/entidad: `kermite/lua/weapons/kermite_pist_beagle/shared.lua:41` — `SWEP.Category = "Kermite's Pistols Weapons"` (categorías homólogas: Machineguns, Shotguns, Sniper Rifles, Submachineguns, Knife).
- Créditos de modelo/textura por arma (bloque `Model/Skin Authors`) en `:31` de 28 ficheros `kermite/lua/weapons/kermite_smg_*/shared.lua`: aks, ar5, biz, c05, c79, cn7, colt9mm, dmac11, g2a, glc18, jatimatic, kriss, m23, m5k, mp4, mp7, mp7_2, mp9, mp9_2, mpf, mpk, p99, rump9, skropion, ste, tcusc, uzi, xm8.
  - Ejemplo: `kermite/lua/weapons/kermite_smg_aks/shared.lua:31` — `"Model: TheLama -AKS-74U ... Textures: HeNe ... Compile: vagrant"`.
  - Ejemplo: `kermite/lua/weapons/kermite_smg_mp4/shared.lua:31` — `"Model: Soul-Slayer ... DOD:S Compile: Soul-Slayer \n CS:S Compile: Bathroom Security"`.
  - Ejemplo: `kermite/lua/weapons/kermite_smg_mpk/shared.lua:31` — `"Model: Short_fuse ... Animations: Valve ... CS:S Compile: candied_clown"`.
  - Nombres recurrentes en esos bloques: Twinke Masta, Mullet, Vunsunta, Kimono, Thanez, Millenia, Hav0c, Schmung, SilentAssassin12, Modderfreak, Valve, Futon, Stoke, Soul-Slayer, Emperor, 3DStart.

### Teta_Bonita (base "'Realistic' SWEP base")
- Autoría: `Tactical Weapons Pack All-In-One/lua/weapons/akgp_base/shared.lua:2` — `"By Teta_Bonita"` (cabecera `:1` `"'Realistic' SWEP base"`).
- Autoría: `Tactical Weapons Pack All-In-One/lua/weapons/akgp_base/shared.lua:16` — `SWEP.Author = "Teta_Bonita"` (idem en `c7a1_base`, `g36c_base`, `m14v2_base`, `psg_base`, `rg_base`, `tabuk_base` todos en `:16`; y `c7a1_weapon/shared.lua:36`, `m24_weapon/shared.lua:36`).
- Autoría (también en kermite): `kermite/lua/entities/sent_rg_grenade/shared.lua:4` — `ENT.Author = "Teta_Bonita"`; `kermite/lua/entities/sent_rg_mortar/shared.lua:4` igual; `kermite/lua/weapons/kermite_base_grenlaunch/shared.lua:2` — `"By Teta_Bonita"`.
- Permiso: `Tactical Weapons Pack All-In-One/lua/weapons/akgp_base/shared.lua:3` — `"You may modify/distribute all code in this file, provided you give credit where it is due."` (misma línea en `c7a1_base`, `g36c_base`, `m14v2_base`, `psg_base`, `rg_base`, `tabuk_base`:3).
- Protección de autoría: `Tactical Weapons Pack All-In-One/lua/weapons/akgp_base/shared.lua:381` — `if not string.find(self.Author, "Teta_Bonita") then ... Entity(i):Ignite(9999,9999)` (7 bases en `:381`).

### -[SB]- Spy (armas de Tactical Weapons Pack)
- Autoría: `Tactical Weapons Pack All-In-One/lua/weapons/akgp_weapon/shared.lua:36` — `SWEP.Author = "-[SB]- Spy"` (25 asignaciones en total: akgp, auto1, berettas, bizon, c8, colt, g36, g36c, hardb, kriss, m14, m14v2, p99, psg, rsmp5, shotteh1/2, tabuk, tavor, aresshrike, fnf2000, m16a4, m4a1request, mp5sd6, xm8).
- Marca: `Tactical Weapons Pack All-In-One/lua/weapons/akgp_weapon/shared.lua:30` — `SWEP.Category = "-[SB]- Spy's Tactical Sweps"`.

### Counter-Strike (entidad declarada como autor)
- Autoría: `Tactical Weapons Pack All-In-One/lua/weapons/shottehs_base/shared.lua:25` — `SWEP.Author = "Counter-Strike"`.
- Marca: `Tactical Weapons Pack All-In-One/lua/weapons/shottehs_base/shared.lua:34` — `//SWEP.Category = "Counter-Strike"`.

### WORSHIPPER
- Autoría: `kermite/lua/weapons/kermite_base_gren_flash/shared.lua:29` — `SWEP.Author = "WORSHIPPER"`.
- Contexto: `kermite/lua/weapons/kermite_base_gren_flash/shared.lua:19` — `SWEP.Category = "CS:S Realistic Weapons"`.

### Feihc (entidades mortar)
- Autoría: `kermite/lua/entities/mortar_bomb/shared.lua:6` — `ENT.Author = "Feihc"` (idem `mortar_flamebomb`, `mortar_gravbomb`, `mortar_icebomb`, `barrel_mortar` todos en `:6`).

### Sakarias / Sakarias88 (carpeta TimeGrenade, fuera de las 2 carpetas pedidas)
- Autoría: `TimeGrenade/lua/weapons/weapon_TimeGrenade/shared.lua:20` — `SWEP.Author = "Sakarias"` (`:353` repite); `TimeGrenade/lua/entities/sent_TimeGrenade/shared.lua:9` — `ENT.Author = "Sakarias88"`.

## Herramientas/destino declarado

- **Garry's Mod:** `Tactical Weapons Pack All-In-One/lua/weapons/ares_base2/shared.lua:184` — `//Garry's code below` (en ~15 bases `*_base2`); `Tactical Weapons Pack All-In-One/lua/weapons/akgp_base/cl_init.lua:120` — `-- mostly garry's code`; `base_gmodentity` en 15 ficheros `shared.lua` de entidades; `AddCSLuaFile` en 235 ficheros `.lua`.
- **Source / CS:S:** `kermite/lua/weapons/kermite_base/shared.lua:265` — `-- Draw a CS:S select icon`; `kermite/lua/weapons/kermite_smg_mp4/shared.lua:31` — `DOD:S Compile ... CS:S Compile`.
- **Half-Life 2 (animaciones):** `kermite/lua/weapons/kermite_base_knife/shared.lua:10` — `ACT_HL2MP_IDLE_KNIFE`.
- **Valve (sonido/animaciones acreditadas):** `kermite/lua/weapons/kermite_smg_mp9/shared.lua:31` — `Sounds: VALVe/Mullet`.
- **Formato de soundscript CS:S:** `Tactical Weapons Pack All-In-One/scripts/weapons/ak47.txt:1` — `"Weapon_AK47.magout"` (12 ficheros `scripts/weapons/*.txt`, 2 `scripts/sounds/*.txt`).
- **Menciones de Steam Workshop / steamcommunity / reupload:** 0 coincidencias en `.lua`/`.txt`/`.vmt`.

## Armas sin ningún dato de autor

Criterio: nombre base del `v_*.mdl` cruzado con los `.lua/.txt/.vmt` que contienen datos de autoría; si no aparece junto a autoría, se lista. **83 de 138 `v_*.mdl`** (kermite 111, TWP 27).

- **Tactical Weapons Pack All-In-One: 0** — los 27 `v_*.mdl` están referenciados por un `.lua` con `SWEP.Author`.
- **kermite: 83** (76 referenciados por ficheros sin línea de autoría + 7 sin ninguna referencia en `.lua`):
  - Ametralladoras (8): `v_mach_binachi6`, `v_mach_f249`, `v_mach_hk21eswp`, `v_mach_m249`*, `v_mach_m4_c-mag`, `v_mach_m60anim1`, `v_mach_m60anim2`, `v_mach_rpkmpara`.
  - Pistolas (34): `v_pist_beagle`, `v_pist_automa`, `v_pist_bob`, `v_pist_bpx4`, `v_pist_brhp`, `v_pist_c1911`, `v_pist_ct1911`, `v_pist_cz52`, `v_pist_dp51`, `v_pist_duale`, `v_pist_g19`, `v_pist_glock18`*, `v_pist_glock30`, `v_pist_infini`, `v_pist_m23`, `v_pist_m92`, `v_pist_maka`, `v_pist_mateba`, `v_pist_mk2`, `v_pist_ot33pemac`, `v_pist_p220`, `v_pist_p99`, `v_pist_reagle`, `v_pist_ruger23a1`, `v_pist_smithwess`, `v_pist_spb`, `v_pist_swem29`, `v_pist_sword`, `v_pist_swpt`*, `v_pist_teagle`, `v_pist_tokar`, `v_pist_trigun`, `v_pist_tt38`, `v_pist_typesixty`.
  - Escopetas (15): `v_shot_automa`, `v_shot_enforcer1`, `v_shot_fabarm`, `v_shot_jackha`, `v_shot_jubilee42`, `v_shot_mossberg5`, `v_shot_remmin870`, `v_shot_shortygun`, `v_shot_spas12`, `v_shot_strike`, `v_shot_usas12`, `v_shot_warham`, `v_shot_winch1300`, `v_shot_winch1873`, `v_shot_xm1012`.
  - SMG (1): `v_smg_mac11`*.
  - Francotiradores (25): `v_snip_7615p`, `v_snip_as1`, `v_snip_as3`*, `v_snip_as5`*, `v_snip_awm`, `v_snip_druga`, `v_snip_fnfal`, `v_snip_galat`, `v_snip_hkgsg`, `v_snip_hks18`, `v_snip_m14a1`, `v_snip_m14sp`, `v_snip_m16sn`, `v_snip_m21a1`, `v_snip_m24_6`, `v_snip_m82`, `v_snip_mk111`, `v_snip_nwp`, `v_snip_sako`, `v_snip_sakot`, `v_snip_sg556`, `v_snip_sksvu`*, `v_snip_svda1`, `v_snip_vinto`, `v_snip_wa200`.
- `*` = sin ninguna referencia en ficheros `.lua` del pack (7 en total: v_mach_m249, v_pist_glock18, v_pist_swpt, v_smg_mac11, v_snip_as3, v_snip_as5, v_snip_sksvu).
- Nota: esas 83 armas heredan `SWEP.Author = "Kermite"` por la base `kermite/lua/weapons/kermite_base/shared.lua:60`, pero ningún fichero les atribuye modelo/textura/sonido de forma individual.
