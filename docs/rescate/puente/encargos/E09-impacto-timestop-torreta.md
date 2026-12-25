# E09 — Feedback de impacto, time stop y torreta Warden (rama `sonnet/e09`)
Notas: «necesito algo más de feedback visual en los enemigos de que les estoy acertando, en sus cuerpos: algún retroceso o sonido sutil»;
«un enemigo muerto en time stop se debe quedar suspendido en el aire con su postura de muerte (verifica si ya está)»; «el sonido del time stop»;
«esta torreta (Warden 65) se ve fatal, se mueve, escapa de mí y atraviesa paredes».
1. Impacto: retroceso/flinch visible en la zona golpeada (`flinch` dummies.ts ~231) + sonido de impacto en carne/metal sutil (hitfx, `hitSound`). Sin abusar.
2. Time stop: verifica con un test o leyendo el código (`Dummy.suspend`, `phys.holdZones` main.ts ~2937) que el que muere dentro queda congelado en su
   pose de muerte en el aire y cae al acabar; si no, arréglalo. Cambia el sonido del time stop por uno más «de reloj que se detiene» (sintético, audio.ts).
3. Torreta Warden: que no se desplace ni atraviese paredes (anclada al suelo, colisión) y mejora su aspecto con piezas existentes.
