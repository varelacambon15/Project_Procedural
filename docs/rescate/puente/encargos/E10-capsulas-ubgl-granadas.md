# E10 — Cápsulas, iconos de granada y munición del lanzagranadas (rama `sonnet/e10`)
Notas: «al abrir las otras cápsulas también quiero animación, sean armaduras o granadas»; «las granadas todavía no tienen el icono como en Half-Life»;
«que la munición de reserva de estas armas (lanzagranadas bajo el cañón) se recargue lentamente».
1. Animación de apertura de cápsula para armaduras y granadas, reutilizando el `reveal` de armas en `ui/shop.ts`.
2. Iconos de granada en el HUD estilo Half-Life (silueta plana monocroma con contador), uno por tipo.
3. UBGL (`ubgl.ts`): la reserva se regenera 1 proyectil cada ~20 s fuera de combate (configurable), sin superar el máximo. Test.
