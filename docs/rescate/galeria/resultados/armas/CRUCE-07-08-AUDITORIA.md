# Cruce 07 × 08 con la auditoría de armas (16-12)

**Límite de fuentes:** `AUDITORIA-ARMAS-16-12.md` **no existe en el portátil** (buscado en `[ruta local quitada]` y
`[ruta local quitada]`; `[ruta local quitada]` no existe aquí). Los defectos medidos se toman de
`INDICE-ARMAS.md` y de los `metricas_*.json` de `armas\A01–A36`; lo de 09, de `09-armas-primera-persona\NOTAS.md`
y su `metricas_vmcheck_despues.json`. Por eso **no hay archivo:línea de la auditoría** y los costes S/M/L son
**estimación propia**. Diseño: `DISENO-ARMAS-1-PASADA.md` (07) y `VIEWMODEL-PRIMERA-PERSONA.md` (08).

## 1. Familia a familia: diseño → defecto → 09 → abierto

| Familia | Diseño (doc 07) | Defecto medido (INDICE-ARMAS) | Arreglado en 09 | Abierto |
|---|---|---|---|---|
| Pistola | 0,19–0,22 m; cargador asoma 8–12 mm (§5, §2.2) | Caja 0,342–0,385 m (fuera de rango); 13,4 % de ancho antes; 13–18 solapes (8–10 graves) | Cadera 33,4×39,8 %; ADS ≤1 px | Tamaño de malla; recuento con criterio nuevo; cargador asoma ~32 mm bajo empuñadura (cálculo propio sobre `metricas_pistol_comun.json`) |
| Revólver | 0,24–0,38 m; tambor Ø 40–58; contrapeso completo (§6) | Caja 0,152–0,185 m: **muy por debajo** — el «parece un juguete» está medido | Cadera 31,6×49,6 %; mano de apoyo saliendo del cuadro (y=1,018) detectada | Masa de la malla; delta `hip[1] −0,0925→−0,06` calculado y **sin aplicar** |
| Subfusil | 0,64–0,70 m (§4) | Caja común 0,497 m, corta; 73,5×148,7 % antes; 10–17 solapes | Cadera 36,8×34,3 % | ADS 2,43 % puntos tras cámara (JSON 09); solapes |
| Fusil | 0,90–1,02 m (§3) | Caja 0,891–0,916 m (en rango); 124,7×224 % antes; 16–36 solapes (21 graves) | Cadera 33,3×39,9 % | Antebrazo 0,666/0,667; delta `aim[0] −0,11→−0,13` **sin aplicar**; ADS 28,97 % tras cámara |
| Escopeta | corredera 0,98–1,08 (recortada 0,70–0,78) (§7) | Caja 0,758 m (talla recortada); solapes sin declarar; 16–25 | Cadera 43,7×40 %; solapes reales confirmados: guardamanos↔cañón 12×29 mm y culata-varilla↔empuñadura 17 mm, constantes en las 4 rarezas | `kitPlacements` (paso 4, **sin aplicar**); `ok:false` en JSON sin motivo en NOTAS |
| Francotirador | 1,10–1,35 m (§8) | Caja 1,308–1,448 m (épica/legendaria pasan del máximo); tras cámara antes | Cadera 37,3×33,6 %; ADS 1 px | Antebrazo 0,665/0,667; delta **sin aplicar**; ADS 9,22 % tras cámara; longitud épica/legendaria |
| Bullpup | 0,70–0,78 m; alto 240–265 mm (§9) | Caja 0,72–0,90 m y alto 0,33 m (fuera); 1077×1614 % antes; tras cámara | Cadera 31,4×36,7 % | `ok:false` en JSON sin explicar; crecimiento por rareza vs §2.5; 12–23 solapes |
| LMG | 1,05–1,40 m (§10) | Caja 1,19–1,27 m (en rango); 59×138,5 % antes; 20–33 solapes | Cadera 42,9×34,6 % | `ok:false` en JSON sin explicar; ADS 25,88 % tras cámara; solapes |
| Lanzarpones | 0,90–1,00 m (§11) | Caja 0,766 m, corta; 489×953 % antes; tras cámara | Cadera 42,6×35,1 % | Longitud bajo objetivo; ADS 20,48 % tras cámara; 11–24 solapes |

## 2. Arreglos abiertos priorizados (coste = estimación propia)

1. **Aplicar los 3 deltas de manos ya calculados** (S — fusil, francotirador, revólver): cambios de pose en
   `anim.json` vía `edit_anim2.cjs` (NOTAS 09); no tocan kit ni sockets; re-medir con `vmhand.mjs`.
2. **Guardamanos de escopeta en `kitPlacements`** (S/M): la cota fija 12 mm es constante, luego es placement,
   no azar del generador (NOTAS 09). Apoyar la pieza en la cara del cañón manteniendo la unión declarada y
   sockets `support`/`grip`; verificar con `solapes.mjs` malla↔malla.
3. **Dar masa al revólver** (M/L): caja 0,15–0,19 m vs 0,24–0,38 m de diseño — contrapeso inferior completo y
   tambor Ø ≥ 40 mm como piezas nuevas del kit, sin tocar el contrato de sockets ni la pose del paso 2. Es la
   queja literal del jugador.
4. **Re-medir el catálogo con el criterio de solapes corregido y hoja por familia** (S, las 9): `armas.mjs`
   preparado (NOTAS 09); sin esto los «13–36 solapes» de INDICE-ARMAS no son comparables.
5. **Piezas tras el plano de cámara en ADS** (M, 6 familias, hasta 28,97 %): el doc 08 §2.2 permite que la
   culata quede detrás si se recorta sin huecos ni caras interiores; comprobar recorte con la sonda de
   profundidad. Verificación pendiente, no fallo confirmado.
6. **Regla del cargador §2.2** (M, pistola y armas largas): exposición ≤1,10 M no aparece en INDICE-ARMAS;
   medir en la hoja por familia. `shortcut: sin hoja, el punto queda abierto hasta re-medir.`

## 3. Conflictos diseño ↔ auditoría ↔ 09

- **Culata de varilla:** doc 07 §2.1 la prohíbe como pieza principal; el kit de escopeta usa
  `stock:k-stock-rod-01` y además solapa 17 mm con la empuñadura (NOTAS 09).
- **Rareza que agranda:** doc 07 §2.5 permite +3/+5 %; las cajas crecen +12,6 % (pistola rara), +10,7 %
  (francotirador épica), +25 % (bullpup épica). Podrían ser silenciadores «SD» del generador, no escala —
  **no se puede confirmar**: la auditoría md no está.
- **Bandas incompatibles:** doc 08 §1.1 pide a la pistola 24–30 % de alto (1080p); 09 aceptó 39,8 % (720p)
  con banda propia 30–45/≤60. Nadie ha reconciliado los criterios.
- **FOV obsoleto:** doc 08 congela 41,9° de base; 09 usa 62° real (commit `79cc681`). Las bandas [estimado]
  del doc habría que recalcularlas o jubilarlas.
- **Ruido del criterio viejo:** en `metricas_pistol_comun.json` hay «graves» con `unionDeclarada:true`
  (slide↔frame); 09 corrigió a intersección 3 ejes y el recuento bajó a 4–16. Las cifras de INDICE-ARMAS
  quedan desactualizadas.
- **NOTAS vs JSON de 09:** NOTAS dice «en banda: sí» en las 9; el JSON marca `ok:false` en LMG, bullpup y
  escopeta sin motivo escrito.

## 4. Lo que pide el doc 08 y no está en el juego ni en 09

| Petición (doc 08) | ¿09 lo midió? |
|---|---|
| Mano ≈0,19 m (M del doc 07; escala 1 en armas, §3.2) | **Sí**: 0,185 m en `metricas_pistol_comun.json` — coherente, sin delta |
| Antebrazos por el tercio inferior, sin muñón (§2.2, B2) | **Medido, no arreglado**: rifle 0,666, francotirador 0,665 vs 0,667; mano revólver y=1,018; deltas sin aplicar (NOTAS 09) |
| Palma ≤1,0 cm, ≥3 dedos, penetración ≤0,3 cm (§3.1, C1–C4) | **No medido**; base de fallos 2,3–3,2 cm citada del ESTADO |
| Área opaca mínima (§1.1, A1–A4) | **No medida** (no hay área en NOTAS ni JSON) |
| Caja de exclusión a píxel en 1080p; borde superior ≥55 % (§2.4, A5) | **Parcial**: 09 midió bbox a 720p; por su JSON, revólver (0,449) y pistola (0,535) incumplirían el techo del doc — lectura propia |
| Ventana ADS: círculo 8 % con ≥80 % mundo (B3) | **No medido** (09 solo centrado ≤1 px) |
| Cargador con hueco ≥2 mm a pistolete/mano (C5) | **No medido** (09 midió arma↔arma, no mano↔cargador) |
| Animación D1–D6 y peso E1–E3 (§4–§5) | **Nada** en 09 ni en estas fuentes |
| ≥0,30 m al plano cercano (B4) | **No declarado** en 09 |

**Sin comprobar:** lo que solo vivía en el md de la auditoría (costes reales, archivo:línea) y las imágenes
A01–A36 (no abiertas: encargo sin capturas).
