# E07 — ProcNet: marcador, radar y vuelta al lobby (rama `sonnet/e07`)
Notas: «En ProcNet no hay marcador de destino ni enemigos en el minimapa»; «volver al lobby en vez de al SHAFT».
1. Marcador de objetivo/destino visible en ProcNet (reutiliza `objspot.ts`/`objMarkHud`): que apunte a la salida o al objetivo activo de la sala.
2. Enemigos en el radar (`#radarhud`, main.ts ~2617): puntos rojos de enemigos a ≤ 30 m, sin atravesar plantas (misma altura ±3 m).
3. Al terminar o abandonar ProcNet/campaña, volver al lobby (hall) y no al SHAFT; localiza el flujo (`shaftpartida.ts`, `shaftrun`, campaignrun) y
   corrígelo sin romper el flujo propio del SHAFT. Tests del flujo.
