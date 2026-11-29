# 76 — Banco de voces de soldados (generación local, sin tocar el juego)

Lee `.delegaciones/PLAN_VOCES.md` (sección final «Reparto APROBADO»). La cadena de sonido APROBADA es
`tools/voces/radio3.py` y NO se cambia ningún parámetro (velocidad 1,22, recorte 160 ms, -1,5 st, temblor, jadeo,
función `radio`). Entorno: `tools/voces/.venv/Scripts/python`, modelo en `tools/voces/modelo/`.

## Qué hacer
1. `radio3.py` genera al importarse: añade SOLO la guarda `if __name__ == "__main__":` alrededor de su bucle final
   (como en radio2.py) sin cambiar nada más.
2. Crea `tools/voces/banco.py` que importe de radio3 (`recortar_silencios`, `tono_tembloroso`, `jadeo`, `radio`, `k`)
   y genere un WAV por frase con exactamente el mismo proceso que el bucle de radio3 (create speed 1.22 → recortar
   160 → tono -1.5 → jadeo delante → radio). Semilla fija por archivo (reproducible).
3. Salida: `assets/sonidos/voces/<voz>/<situacion>_<n>.wav`, y `assets/sonidos/voces/indice.json` con
   { voz, situacion, n, texto, archivo, duracion_s }. Voces: `am_onyx`, `am_adam`, `bm_george`, `bm_lewis`
   (cada voz dice TODAS las frases; lang en-us para am_*, en-gb para bm_*).
4. Frases (texto exacto, inglés):
   - spot: "Contact! Contact! He's right there!" · "Eyes on target! Light him up!" · "Hostile spotted! Over there!" · "There he is! Move, move!"
   - lost: "Lost visual! Where'd he go?!" · "I can't see him! Spread out!" · "He's gone dark! Find him!"
   - suppress: "Suppressing fire! Keep his head down!" · "Pinning him! Go, go!" · "Covering fire!"
   - man_down: "Man down! Man down!" · "We lost one! Damn it!" · "He's down! Somebody help him!"
   - kill: "Target down. Target down." · "He's done. Confirmed." · "Got him! He's out!"
   - charge: "Get him!" · "Rush him! Now!" · "Coming for you!"
   - taunt: "Is that all you got?!" · "Come out and fight!" · "You can't hide forever!"
   - healing: "Hang in there, I've got you!" · "Patching you up, stay down!" · "Hold still! Almost there!"
   - order_advance: "Push forward! All units, push!" · "Advance! Don't give him room!"
   - order_flank: "Flank him! Left side, go!" · "Go around! Cut him off!"
   - order_suppress: "Pin him down! Suppress!" · "Keep firing! Don't let up!"
   - order_retreat: "Fall back! Regroup on me!" · "Pull back! Pull back now!"
   - last: "I'm alone here! I need backup!" · "Everyone's down! Send help!"
5. Hoja de escucha: `tools/voces/muestras/banco_<voz>.wav` = todas las frases de esa voz seguidas con 0,4 s de silencio.

## Restricciones
No toques nada fuera de `tools/voces/` y `assets/sonidos/voces/`. No instales nada. No commit. No cambies la cadena
de sonido. No uses las voces de `Aportes propios/`.

## Verificación
Informe: nº de archivos (debe ser 4 voces × 37 frases = 148), duración mínima/media/máxima, y cualquier frase
que haya salido vacía o >3 s.
