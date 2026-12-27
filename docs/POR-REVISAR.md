# Por revisar: lo que se añadió sin consultar al usuario

El usuario lo ha dicho claro: había que avanzar, pero **mucho de esto se quitará o cambiará**. Nada de esta lista es una decisión cerrada, aunque esté programado, probado y descrito en otros documentos.

**Cómo tratarlo:**
- No construyas encima ni lo amplíes hasta que el usuario lo haya visto. Arreglar fallos, sí.
- No lo defiendas por el trabajo que costó. Si dice que fuera, fuera.
- Contenido nuevo que se vea o se juegue: se le propone antes en dos líneas. Fallos, rendimiento y lo que ya ha pedido no necesitan permiso.
- Cuando decida, apunta aquí el resultado: se queda, cambia o fuera.

| Qué | Qué pidió él | Qué se decidió sin él | Dónde | Decisión |
|---|---|---|---|---|
| SHAFT// | El modo, con el formato y las reglas de §0 de `DISENO_SHAFT_TORRE.md` | Los 31 módulos y sus números, 6 combinaciones, 6 condiciones, afijos, 5 tiendas con sus precios, 10 eventos, santuarios, tragaperras, doble o nada, cofres cebo | `src/game/torre*.ts` | |
| Llegada del Purgador | Que fuese lo más pulido | La escena entera: silencio, apagón, puerta, música lenta | `torre.ts` | |
| Armas inestables y corruptas | – | Sus efectos y números | `torrearmas.ts` | |
| Pozo diario | – | Puntos, 15 plantas y premio de hasta 450 CR | `challenges.ts` | |
| Etapa 1, del 1-2 al 1-10 | Niveles a mano, temática única, buen ritmo, sin historia. El 1-1 le encanta | La planta, el objetivo y la idea de cada nivel; el perseguidor del 1-8; la huida del 1-9; el jefe de tres circuitos del 1-10 | `src/data/niveles/` | |
| Cámaras y cabinas de curación | Fijarse en *System Shock* | Qué hacen, dónde están y sus usos | `src/game/lugar/` | |
| Facciones por etapa | Fijarse en *Coded Arms* | Qué enemigos tocan en cada etapa | `facciones.ts` | |
| Progresión | Mostradores y modos que se desbloquean; empezar con pistolas | El nivel en que se abre cada cosa | `progreso.ts` | |
| Intendencia | Muebles comprables y cosas divertidas | Los 28 artículos, los 10 conjuntos de zona y todos los precios | `ocio.ts`, `hall*.ts` | |
| Hall | Más aire, más variedad y luego más vacío | El reparto en siete zonas | `hall*.ts` | |
| Pinturas de armas | Mejor coloración | Los tonos de cada familia | `finish-data.ts`, `finishes.json` | |
| Sonidos | Serios, sin pitidos | Las 113 mezclas. Nadie las ha escuchado | `mezclas.json` | |
| Dieciséis enemigos nuevos | Muchos, variantes de lo que hay | Qué hace cada uno, su color y en qué niveles sale | `docs/version-0.36-informe.md`, `foedefs.ts` | |
| Muertes de jefes | – | Las fases de cada muerte | `dummies.ts` | |
| Animaciones de Astra | Unirlas | Qué entró y qué se descartó (`RELEVO.md` §4.2) | `gun.ts` | |
