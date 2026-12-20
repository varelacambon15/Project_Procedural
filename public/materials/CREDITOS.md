# Créditos de las texturas PBR (KTX2)

Todas las texturas de `public/materials/` son **CC0** (dominio público), procedentes de
[Poly Haven](https://polyhaven.com/license) y [ambientCG](https://docs.ambientcg.com/license/).
El lote, la conversión a KTX2 (ETC1S, `toktx` v4.4.2) y los ajustes de estilo están en
`tools/materials/` (`manifest.json` con URLs de origen, `SALIDA.json` con bytes reales, `to-ktx2.ps1`).
Los `.ktx2` no se versionan (`.gitignore`): se regeneran con ese pipeline o se copian de un build.

| Código | Uso | Fuente | Licencia |
|---|---|---|---|
| M01 | Suelo principal (naves, pasillos, rampas) | Poly Haven — [hangar_concrete_floor](https://polyhaven.com/a/hangar_concrete_floor) | CC0-1.0 |
| M02 | Paredes estructurales, pilares, muros | Poly Haven — [concrete_wall_008](https://polyhaven.com/a/concrete_wall_008) | CC0-1.0 |
| M03 | Techo de paneles metálicos | Poly Haven — [metal_plate](https://polyhaven.com/a/metal_plate) | CC0-1.0 |
| M04 | Metal pintado (paneles, puertas, tuberías) | ambientCG — [PaintedMetal014](https://ambientcg.com/a/PaintedMetal014) | CC0-1.0 |
| M05 | Chapa corrugada (cerramientos, contenedores, conductos) | ambientCG — [CorrugatedSteel005](https://ambientcg.com/a/CorrugatedSteel005) | CC0-1.0 |
| M06 | Hormigón liso (salas técnicas, zócalos, bancadas) | ambientCG — [Concrete034](https://ambientcg.com/a/Concrete034) | CC0-1.0 |
| M07 | Óxido (acentos: bordes, tuberías viejas) | Poly Haven — [rust_coarse_01](https://polyhaven.com/a/rust_coarse_01) | CC0-1.0 |
| M08 | Rejillas (suelo, ventilación, pasarelas) | Poly Haven — [metal_grate_rusty](https://polyhaven.com/a/metal_grate_rusty) | CC0-1.0 |
| M09 | Goma (cables, juntas, suelos de goma) | ambientCG — [Rubber001](https://ambientcg.com/a/Rubber001) | CC0-1.0 |
| M10 | Madera (cajas, palés, tableros) | Poly Haven — [weathered_planks](https://polyhaven.com/a/weathered_planks) | CC0-1.0 |
| M11 | Metal cepillado (carcasas, barandillas) | ambientCG — [Metal009](https://ambientcg.com/a/Metal009) | CC0-1.0 |
| M12 | Plástico (carcasas, cajas de herramientas) | ambientCG — [Plastic001](https://ambientcg.com/a/Plastic001) | CC0-1.0 |

Mapas por material: `albedo` (sRGB), `normal` (OpenGL Y+) y `orm` (R=AO, G=rugosidad, B=metalicidad).
Resolución 1024² para albedo/orm y 512² para normal (~0,5 MB por material; lote completo 6,03 MB en disco).
