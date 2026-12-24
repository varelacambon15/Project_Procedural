# Forja comprensible: datos (recorrido por código; sin capturas)

Resumen: `docs/forja-comprensible-informe.md`. Sin navegador libre (34 procesos ajenos): nada afirmado «al verlo».

## Recorrido (fichero:línea)
1. Entrada: interactuable `forge` del hall; prompt `fg.use` (`main.ts:3301`), tecla/pad de uso → `openForge()` (`main.ts:3345`). Cartel `sign.forge` («FORJA DIGITAL»).
2. Pantalla: `openForge` (`main.ts:1046-1076`): cabecera con saldos CR·DT (`:1071`), 2 pestañas Armas/Fabricar (`:1072`), nota DT (`fg.dataNote`), lista de armas a la izquierda y detalle a la derecha (`:1054-1066`). Foco inicial para teclado/mando: `nav.setRoot(el); nav.first()` (`:1074`) — la navegación por foco existe (sistema `nav` de `ui/common`), también para táctil (botones HTML).
3. Acciones (sin confirmación ni deshacer: pago inmediato `forgePay`, `main.ts:1078`; cada acción re-renderiza con `openForge()`):
   - **Subir nivel** (+1 por clic): botón con coste `levelUpCost` (`forge.ts:44-46`: 50+12·destino CR, 3+0,8·destino DT); tope = nivel del jugador (`forge.ts:38`, texto `fg.levelCap`).
   - **Reforjar efecto**: botón por efecto con `reforgeCost` (`forge.ts:56-59`: 120 CR+8 DT ×1,5^nº); resultado aleatorio del pool legal del mismo nivel (`forge.ts:61-77`), determinista por semilla pero no mostrado. Firma L bloqueada (`fg.signature`), sin pool → `fg.noPool` (`main.ts:1058`).
   - **Subir rareza** (una vez, hasta épica): coste por destino (`forge.ts:25,87`); añade efectos aleatorios de los niveles que falten (`forge.ts:94-98`) sin vista previa. Textos `fg.upDone`/`fg.upMax` (`main.ts:1059`).
   - **Fabricar**: pestaña con todo el catálogo `CRAFTABLE` (`forge.ts:113-116`, sin legendarias ni ubgl), coste por clase (`:29,117`), compatibilidad `for` listada (`main.ts:1068`); la copia va al banco (`fg.craftNote`), a montar en el taller.
4. Errores: botón deshabilitado si `!canPay` (CR **o** DT, `forge.ts:120`) sin decir cuál falta (`main.ts:1051`); toast solo tras el éxito (`fg.reforged/upgraded/lvlUp/crafted`, `main.ts:1088-1102`). Sin armas: `fg.noWeapon`.

## Clics con ratón (desde el hall)
| Acción | Clics | Pasos sobrantes |
|---|---|---|
| Abrir la forja | 1 (uso) | — |
| Subir nivel 1 vez | 1 (+1 si el arma no es la 1.ª de la lista) | repetido por nivel: +5 niveles = 5 clics, sin «subir al tope» |
| Reforjar un efecto | 1 | 0 de más; pero tampoco confirmación ni vista previa |
| Subir rareza | 1 | 0 |
| Fabricar una pieza | 2 (pestaña + botón) | la lista no marca las ya fabricadas/en el banco |

Teclado/mando: foco navegable (`nav.first`, `main.ts:1074`); sin atajos propios de forja en el código leído. Táctil: botones HTML, sin gestos.

## Qué se entiende / qué no
**Bien:** coste visible en el propio botón antes de pagar y saldos en cabecera (`main.ts:1051,1071`); destino de rareza/nivel y resultado en toast; bloqueos con texto (`fg.signature`, `fg.noPool`, `fg.upDone`, `fg.upMax`, `fg.levelCap`); nota DT (`fg.dataNote`); la copia fabricada va al banco (`fg.craftNote`).
**Mal:** (a) botón deshabilitado sin motivo (¿CR o DT?) — el jugador no sabe qué farming le falta. (b) Reforja: no se explica que el efecto nuevo sale al azar entre el pool ni que el coste se multiplica ×1,5 en cada intento (`forge.ts:57`); solo se ve el contador `fg.reforges`. (c) Subida de rareza: no se dice que ganará efectos nuevos al azar ni cuánto cambiará el arma (sin comparativa antes/después). (d) «Subir nivel» es +1 por clic: subir 10 niveles, 10 clics y 10 pagos, sin aviso. (e) DT: `fg.dataNote` dice «extracciones y niveles de campaña» sin nombrar el modo Hack ni las cantidades (20 % de lo extraído, `forge.ts:31,122`; 12 DT/nivel de campaña ×2 si primera vez, `main.ts:2240`) — en incursión/defensa el DT nunca sube y la nota no lo aclara. (f) Sin la vista previa el coste crece sin que la UI lo anticipe.

**Texto que promete de más:** ninguno falso en sentido estricto — `fg.dataNote` (i18n.ts:284) menciona «extracciones», que sí existen (modo Hack, `main.ts:2698` vía menú de incursión), pero sin nombrarlo el jugador de incursión no las encontrará. El crecimiento ×1,5 y la aleatoriedad no se prometen ni se explican: simplemente no están.

## Propuestas (sin aplicar)
1. (Carril C, `main.ts:1051`) Motivo junto al botón deshabilitado: «Faltan X DT» / «Faltan X CR» (tooltip o texto bajo el botón). Ganancia: comprensión del bloqueo, 0 clics.
2. (Carril C, `main.ts:1058`) En Reforjar: «Efecto al azar entre N alternativas» + «siguiente coste ×1,5». (D dueño `forge.ts:23` si se suaviza el crecimiento.)
3. (Carril C, `main.ts:1061`) Botón «Subir al tope (coste total)» además del +1: ahorra hasta (tope−nivel) clics.
4. (Carril C, `main.ts:1072`) Nota DT con modos y cantidades: «DT: solo campaña (12/nivel) y Hack (20 % al salir); incursión/defensa no dan DT».
5. (Carril C) Vista previa en Subir rareza (efectos que se añadirían) y marca «en tu banco» en Fabricar (`main.ts:1068`; deshacer como en el taller, que sí tiene `UndoStack` en `ui/workshop.ts:28`).
