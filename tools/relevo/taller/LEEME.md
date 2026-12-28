# Guiones de captura y medida (28/12)

Los que ha usado la última dirección a diario. Son guiones rápidos: lee la primera línea de cada uno antes de lanzarlo.

**Antes de nada**, desde la raíz del repositorio:
1. Playwright (no está en `package.json`; en un equipo nuevo pide permiso para instalarlo): `npm install --no-save playwright` y `npx playwright install chromium`.
2. Servidor en marcha: `npx vite --port 5199 --strictPort`. Con otro puerto: `URL_JUEGO=http://localhost:5312/`.
3. Un solo navegador a la vez, y no mientras corren tests. No edites `src/` durante una captura: recarga la página.

La primera captura tras cargar puede salir gris: se están compilando los sombreadores, no es un fallo del juego.

| Guion | Para qué |
|---|---|
| `arma.mjs salida.jpg cols ancho tipo:semilla …` | Lámina de armas de lado |
| `fp.mjs salida.png tipo:semilla …` | Primera persona en cadera y de lado |
| `agarres_base.mjs --armas shotgun:45,lmg:7 --url … --out f.png --w 640 --h 360 [--solo cadera]` | Manos: vista del juego y tres vistas auxiliares |
| `insp.mjs salida.jpg "tipo:semilla[:mod[:óptica]];…" "t1,t2,…" [insp\|cock\|rel]` | Tira de fotogramas de inspección, montar o recargar |
| `indice.mjs tipo n [semilla0]` | Altura del índice sobre el guardamonte. Bien: +0,012…+0,035 m. Negativo: mano baja |
| `quien.mjs`, `cara.mjs`, `pulso.mjs` | Sección de la empuñadura, caras y saltos de una animación |
| `bajo.mjs salida "tipo\|semilla\|id,…"` | Accesorio bajo el cañón montado |
| `vis.mjs salida.jpg "ópticas,…" "t,…"` y `optz.mjs salida.jpg id,…` | Apuntar con cada óptica, y la óptica sola |
| `ener.mjs salida.jpg tipo[:arma] "s,s,…" [ancho alto]` | Lanzar una granada o un poder |
| `jf.mjs salida.jpg nivel "x,y,z,rumbo,cabeceo[,marcas[,segundos]]" …` | Fotos de un nivel a mano desde cualquier punto |
| `shaftver.mjs salida "semilla:planta,…" [fotos]` | Shaft: monta plantas y comprueba puertas, cofres, muebles y paso |
| `shaftobra.mjs`, `retos2.mjs`, `maq.mjs` | Shaft: salas compuestas, eventos y retos, tragaperras |
| `jefe.mjs salida semilla "s:orden,…" W H planta` | Fundidor (semillas 1 y 2) o Archivista (19 y 22): golpe, colada, anillos, media, zarpa, paginas, columnas, archiva, tumba, mata |
| `purga.mjs salida "t,…" W H semilla lejos\|garra\|cerca\|llega`, `purgaver.mjs` | El Purgador en el juego y solo |
| `raidfoto.mjs`, `asalfoto.mjs`, `portada.mjs`, `hall2.mjs`, `mando2.mjs` | Raid, Asalto, portada, hall y sala de mando |
| `glbver.mjs salida.jpg /a.glb /b.glb` | Compara modelos GLB: cuatro vistas y la malla sin textura |
| `reto.mjs salida.jpg "caja:1/7,pinata:1.5" W H` | Salas de reto del Shaft; con la máquina cargada, una sala por llamada |
| `perf2.mjs`, `progs.mjs` | Coste por fotograma y sombreadores que se compilan en partida |
| `hunks.py fichero regex` | Mete en el índice de git solo los trozos que casan |

Semillas útiles del Shaft (`semilla:planta`): laberinto 1:6 y 61:7, azoteas 1:7, fundición 2:8, archivo 3:6, reactor 4:8, arena 6:8, centro de datos 7:8, biolaboratorio 3:7, ciudadela 2:6, nexo 1:8.
Revólveres de acción simple: semillas 2, 4, 13, 16, 43, 44, 47, 49 y 69.
