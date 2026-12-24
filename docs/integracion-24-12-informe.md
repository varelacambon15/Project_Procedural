# Integración del 24/12 (0.29.0)

Rama `claude/integracion-24-12`.

| Tema | Antes | Ahora |
|---|---|---|
| Inventario | todo mezclado | armas, granadas y equipamiento por separado, con filtro |
| Mapa | todos los enemigos | solo los marcados o captados por el sensor de latidos |
| Tiradores, nivel 0 (6 a la vez) | 104 m/min, quietos 9 %, 28,7 de daño/s | 51 m/min, quietos 70 %, 9,8 de daño/s |
| Tiradores, nivel 10 | 97 m/min, quietos 0 %, 29,5 de daño/s | 42 m/min, quietos 72 %, 28,6 de daño/s |
| Primer nivel de campaña | capitanes, sabueso, torretas, escopeta | 5 pistolas, 4 machetes, 2 drones |
| Cuerpo a cuerpo | sin arma propia | machete, porra que aturde, mazo blindado y hacha láser, por turnos |
| Robots | 850-5.800 triángulos, piezas lisas | once modelos nuevos de unos 8.000 (arañita 4.000), con versión ligera de lejos |
| Avisos de ataque | bolita y aro planos | destello en la boca o en la punta del arma; suelo con marcas y frente que avanza |
| Súperes | símbolos de la tipografía | 22 iconos propios |
| Atrezo | 14 objetos hechos de cajas | con piezas reales, misma huella |

Fallos encontrados y arreglados:
- La separación entre enemigos se contaba a sí misma y los empujaba hasta 2,2 m/s con dos o más vivos.
- Los treinta niveles escritos a mano ignoraban su lista de enemigos y sacaban tropa al azar.
- Los que se cubrían se quedaban a medio asomar.
- Taller: «Desmontar» pisaba el texto; reloj: «Sin software» partido.

Pruebas con valores cambiados: `silueta1612` (24 → 28 humanoides), `procnetlevels` (cuatro tipos más en la lista) y `arma1612` (deja fuera a los cuerpo a cuerpo, que llevan arma propia).

Sin comprobar: nadie ha oído los sonidos nuevos y la versión de Windows no se ha probado en un Windows real.
