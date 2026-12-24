# Forja comprensible: recorrido, clics y huecos (propuesta, nada aplicado)

Recorrido por código (sin capturas: navegador ocupado, 34 procesos ajenos). Detalle: `docs/forja-comprensible-datos.md`.

**Entrada y clics.** Uso en el hall → `openForge` (`main.ts:3301,3345,1046`); foco navegable para mando/teclado (`main.ts:1074`), botones táctiles HTML. Sin confirmación ni deshacer: pago y ejecución en el mismo clic (`main.ts:1078,1088-1102`).

| Acción | Clics | Sobra |
|---|---|---|
| Subir nivel (+1) | 1 por nivel | 5 niveles = 5 clics/pagos, sin «al tope» |
| Reforjar efecto | 1 | nada; falta vista previa |
| Subir rareza | 1 | nada |
| Fabricar pieza | 2 (pestaña + botón) | no marca lo ya fabricado |

**Se entiende bien.** Coste en el botón y saldos CR·DT en cabecera (`main.ts:1051,1071`); destino y resultado con texto (`fg.upgrade`, `fg.reforged`); bloqueos explicados: firma (`fg.signature`), sin alternativas (`fg.noPool`), ya subida (`fg.upDone`), tope de nivel (`fg.levelCap`).

**No se entiende.** 1) Botón deshabilitado sin motivo: ¿faltan CR o DT? (`main.ts:1051`). 2) La reforja es al azar entre el pool y el coste crece ×1,5 por intento (`forge.ts:57`): la UI no lo dice. 3) Subir de rareza añade efectos al azar (`forge.ts:94-98`) sin comparativa. 4) El DT: `fg.dataNote` no nombra el modo Hack ni cantidades; en incursión el DT nunca sube. 5) «Subir nivel» es +1 por clic sin avisar.

**Propuestas (carril C).** Motivo «faltan X DT/CR» en botones deshabilitados; texto de azar y ×1,5 en Reforjar; botón «subir al tope» con coste total; nota DT con modos y cantidades; vista previa de rareza y marca «en tu banco» al fabricar.

**No verificado.** Sin ver la pantalla: legibilidad real, en móvil y con mando, quedan por confirmar con captura cuando haya navegador libre.
