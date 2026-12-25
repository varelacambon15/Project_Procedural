# Versión 0.33

## Sonidos
Petición: «Siguen presentes en muchos sitios los sonidos propios de IA». Ningún sonido se calcula ya con tonos.

| | Antes | Ahora |
|---|---|---|
| Origen de menús, botín, avisos de ataque, voces de robots, puertas y sucesos | osciladores y golpes calculados | 113 sonidos, 305 tomas mezcladas de grabaciones |
| Energía en tonos puros (0 = golpe, 1 = pitido) | unos 40 entre 0,30 y 1,05 | máximo 0,124; mediana 0,001 |
| Osciladores creados en menús y en combate | sí | 0 |

- `tools/mezcla-sonidos.py` rehace las mezclas; los datos están en `src/data/mezclas.json`.
- La radio del hall pone pistas grabadas en vez de música de consola antigua.
- Se quedan calculados: la parada del tiempo (petición expresa), dos golpes graves sin nota y los ruidos de motor y aire.
- Verificado: medidas, espectros y lista de lo que suena en el juego. **Sin escuchar.**

Pruebas cambiadas a propósito: `audio-enemigos`, `audio-ambiente`, `avisos-sonido` y `puertas` comprobaban las recetas calculadas; `mezclas` sustituye a `materia`.

## Etapa 1 (centro de datos)
1-8: laberinto de servidores a oscuras, con un perseguidor que oye, armarios donde esconderse y dos señuelos ruidosos. Robot de pruebas: 257 s, 0 atascos. El sigilo está probado a mano, no por el robot. Por hacer: 1-9 y 1-10.

## Zonas en el suelo
Los avisos de zona se marcan en el suelo real, también en rampas y escalones.

## 0.33.1: puertas tapadas
Petición: «En el 1-2 no pude avanzar porque una escalera tapaba la puerta».
- 1-2: la escalera de servicio dejaba 0,40 m tras la puerta del pasillo; ahora va centrada, con 1,65 m a cada lado. Un armario cerraba la puerta de la galería (0 m) y unas taquillas estrechaban la entrada de vigilancia: movidos.
- 1-5: un palé dejaba 0,80 m tras la puerta de la jaula; movido.
- `tests/niveles-pasos.test.ts` comprueba en todos los niveles a mano que cada puerta tenga 1,1 m libres por los dos lados y cada escalera 0,9 m al pie y arriba. Excepción: los tornos del 1-1 (0,85 m).
