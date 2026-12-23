# Parte del chat de mundo (23/12)

Mundo, enemigos, modos, interfaz y sonido.

## 1. Hecho (ramas `claude/…`)

| Rama | Commit | Resultado |
|---|---|---|
| e24-graficos | 28405633 | Materiales PBR reales |
| musica-entradas | ca11bf4a | Entradas musicales |
| niveles-variedad | 376e4851 | Más variedad de salas |
| enemigos-pulido | 9a7cff8f | Modelos de enemigos |
| props-detalle | c158836c | 20 objetos rehechos |
| puertas | 16eebbc6 | Mecanismo y tres estados |
| suelos-techos | c5ba909b | Paños por tema |
| luminarias | 81b03bcb | Lámparas con forma y halo |
| carteleria | 10d87ac1 | 0 → 33-73 señales por mapa |
| cielos | dbe05c4c | Exteriores sin borde |
| campo-tiro | ceb92acc | Distancias verdaderas |
| enemigos-variantes | a1ae0c7a | 11 uniformes, 4 rangos |
| enemigos-armas | 07ad3f40 | Agarre a dos manos |
| enemigos-animacion | 4b4f7438 | Pies sin resbalar; caen los grandes |
| ia-fase3 | f3462dd1 | Flanqueo, cobertura, retirada |
| muertes | 936f8423 | Según zona y arma |
| botin-visual | 3ab00a24 | Rareza visible de lejos |
| avisos-ataque | d0ee01d8 | Todos ≥350 ms |
| objetivos | 9f2012d3 | 5 objetivos nuevos |
| eventos | 0403b169 | 16 % de salas con evento |
| economia-sim | 1a393f23 | 18 desajustes, nada cambiado |
| tutorial | a1e17d52 | 8 avisos de primera vez |
| logros | 41fb668e | 20 logros × 3 grados |
| menus-pulido | 94f76ba7 | 960×470: 490 → 4 fallos |
| inventario-ux | 6d7bd5d3 | Comparar, filtrar, vender en lote |
| mapa | 877d6d50 | Mapa grande (M) |
| audio-ambiente | 94463e36 | 17 ambientes con reverberación |
| audio-enemigos | 83e28c15 | 35 tipos con pasos o motor |
| textos | 3156b8b7 | 40 textos corregidos |
| pruebas-jugando | 9699ad1f | Bot: 7 modos × 20 semillas |
| guardado | 99f5b67d | Copias y rescate |

## 2. A medias o sin empezar

- **A medias, subidas**: `salas-secretas` (dbe8f6ef, falta informe), `ajustes` (8e350ec4, falta el tamaño del texto), `memoria` (d9d12a2a, faltan arena y cacería), `carga` (39565028: menú en 4 s en vez de 9; falta informe).
- **Sin empezar**: rendimiento-mundo, temas-oscuros, dificultad, campana-etapa4, jefes-pulido, mando, movil, hall-detalle y suite-rapida. Iban detrás en la cola.

## 3. Ficheros compartidos tocados

- `main.ts` (21 ramas): conectar cada sistema nuevo.
- `raid.ts` (17): decorado, objetivos, eventos, mapa y sonido.
- `save.ts` (guardado, logros): copias y contador de logros.
- `i18n.ts` (11) e `i18n-menus.ts` (8): textos.
- También `dummies.ts`, `waves.ts`, `audio.ts`, `settings.ts`, `pickups.ts` y `world.ts`.
- **Zona del chat de armas: ninguno.**

## 4. Fallos de armas y equipamiento vistos

- **Escopeta del enemigo grande**: 19.400 triángulos, frente a unos 4.000 de las demás. Semilla: la fija que `Dummy.weaponProvider` saca del nombre del enemigo.
- **Granada de tiempo**: cinco MP3 que suman 1,65 MB, y 1,97 MB de modelos de granada. Pesan demasiado en el arranque.
- **Gancho doble**: gasta cargas y el normal no; es peor que el normal.
- **Sin capturas** de ninguno.

## 5. Lo que necesito del chat de armas

1. Versión ligera (≤4.000 triángulos) de las armas que llevan los enemigos.
2. Sonidos de la granada de tiempo en OGG.
3. Confirmar si `textures.ts` ya usa 128 píxeles con filtro lineal: `e24-graficos` lo dejó pendiente.
4. Avisar si cambia la boca o el agarre que devuelve el ensamblador: los enemigos apuntan y sujetan con ellos.

## 6. Decisiones del director

| Duda | Recomiendo |
|---|---|
| Legendaria al ganar Pesadilla (50 % siempre) | 15/30/50 % con 4/6/8 salas |
| Datos de forja en incursión (0) | 15/25/40 según dificultad |
| Defensa paga 160 CR/min | Bajarla a unos 108 |
| Salida del ascensor sin el +50 % | Añadirlo |
| Campaña: morada en 11 min | Primera vez ×1,5 y −25 % |
| Gancho doble | Sin cargas y con más alcance |
| «Hackear» o «piratear» | «Hackear» |
| Asistente del hall: habla en masculino e insulta | Neutro y sin insultos |
| `raidmissions.ts` sin conectar | Retirarlo: los objetivos nuevos lo cubren |
| Modo Hack sin botón de entrada | Ponerlo junto a los demás modos |
| Premios de logros (13.800 CR en total) | Dejarlos |

## 7. Sin comprobar

- Una partida a mano, el sonido oído, un mando y un móvil físicos.
- Fluidez en una tarjeta gráfica real: aquí se dibuja por software.
- Todas las ramas juntas: es el siguiente paso (`claude/integra-mundo`).
- La campaña entera: 4 de 20 partidas del bot no acababan; arreglado en `objetivos`, falta repetirlo.
