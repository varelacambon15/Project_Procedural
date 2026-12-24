# Niveles sanos: 2.000 semillas por generador

Herramienta: `tools/niveles-sanos.ts`, en puro sobre los datos del generador
(`RoomGrid` dentro de cada sala y `corridorLegs`/`corridorRects` en pasillos;
no monta Three). Comando ejecutado antes y después de los arreglos:

`npx vite-node tools/niveles-sanos.ts 2000 1 --ejemplos=8`

Semillas 1–2000 en raid, hack, distrito y secreta; arena genera 6.000
(temática, clásica y mutada por semilla) y hack revisa 16.725 salas de
nodo (16.741 tras el arreglo de opciones, que crea 16 nodos más).

## Fallos por 1.000 niveles, antes → después

|Generador|Tipo|Antes|Después|
|---|---|---|---|
|raid|puerta invadida|100,5|0|
|raid|centro tapado|2|0|
|raid|puerta aislada|2,5|0|
|raid|sin cobertura|5,5|0|
|hack|puerta invadida|311,5|0|
|hack|opciones raras|0,5|0|
|arena|solapes|1|0|
|district|—|0|0|
|secret|—|0|0|

## Causas y arreglos

- Las bocas miden hasta 10 m y varias franjas de seguridad suponían 5 m:
  `roomsets` recibe ahora el ancho real de cada puerta (y corrige su huella
  a lo largo de la pared en e/w); en `raidgen`, la franja genérica y los
  topes de las esquinas recortadas usan ese ancho, cruzando los ejes.
- El balcón de respaldo de `plaza` podía salir por una pared con puerta:
  sale solo por pared libre y, con las cuatro ocupadas, va a una esquina
  con escalera lateral fuera de ambas bocas.
- El núcleo de un anillo en cruz sellaba dos puertas: se recorta a los
  brazos libres. Una sala de combate podía quedar sin cobertura al
  rechazarlo todo su estilo: se garantiza una caja fuera de las bocas.
- Las salas temáticas con bocas anchas se quedaban con 2–3 piezas: el
  relleno mínimo busca esquinas y franjas laterales fuera de cada boca.
- Hack: con mala suerte quedaba 1 sola opción (semilla 1130, prof. 2);
  se rellena desde el pool. Arena mutada: las coberturas movidas o nuevas
  ya no se meten en el atrezo sólido.

## Pruebas

`tsc --noEmit` limpio. Tests por fichero, todos verdes: hack (2),
arenavariedad (4), districtgen (4), roomsets (4), raidvertical (3),
raid (5), raidvariedad (9), raidmissions (15), puertas-libres (11),
puertas (6) y salas-secretas (24). Sin tocar expectativas de tests
ni `main.ts`.

## Peticiones

Ninguna.

## No verificado

Sin captura en juego: todo es comprobación de datos (alcance a pie,
bocas, solapes, grafos), sin montar Three ni renderizar. La secreta se
prueba con `planExtras` por defecto sobre los mapas generados; no se
ejecutó la suite completa (mandado: tests por fichero).
