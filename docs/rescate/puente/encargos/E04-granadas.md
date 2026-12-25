# E04 — Granadas: Gravity Well, incendiaria y arpón (rama `sonnet/e04-granadas`)

Notas del usuario (19-12):
1. «Gravity well fuera, ya tenemos la singularity. Eso o que los atraiga y ralentice, pero no que haga daño»:
   localiza la granada/gadget Gravity Well y conviértela en control: atrae y ralentiza (p. ej. −50 % velocidad durante el efecto), DAÑO 0.
   Que no se solape con `singularity` (que sí daña): revisa nombres y descripciones i18n (es/en).
2. «La granada incendiaria que deje durante un pequeño tiempo un pequeño círculo de fuego»: al explotar deja una zona de fuego
   (radio ~2,5 m, 4 s, daño por segundo moderado y quema con el estado `fuego` existente si lo hay), con un efecto visual barato (decal/disco emisivo + partículas existentes).
3. «El shock harpoon apenas tiene animación y es un rayito fino azul, debería ser más contundente y grueso»: engrosa el rayo/cable
   (×3 de grosor), añade un destello en el impacto y un pequeño arco eléctrico; reutiliza VFX existentes (`combatfx`, `gadgetfx`).
4. «La torreta de supresión hace mucho daño. Recuerda que es equipamiento»: baja su daño por disparo a un nivel de apoyo
   (que matar a un enemigo estándar le cueste ≥3× más que con un arma común de su nivel); deja anotados valores antes→después.
Archivos probables: `src/game/grenades*.ts`, `gadgetfx.ts`, `combatfx.ts`, datos JSON de gadgets/granadas, i18n.
