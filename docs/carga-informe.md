# Carga: arranque y niveles (tarea 31)

Rama `claude/carga`, sobre `claude/mapa`. Medido con el juego construido, sin caché, en una máquina sin tarjeta gráfica: valen las proporciones, no los segundos.

## Qué pesa más

1. **Preparar los materiales para la gráfica**: 9 de cada 10 segundos del arranque. Hasta que no acababa, la página seguía en negro.
2. **Ficheros**: 19,6 MB en el arranque. Equipamiento 3,9 MB, sonidos 2,8, música 2,0, granadas 2,0, enemigos 1,3 y programa 1,0 (comprimido).
3. **Montar el nivel**: 0,1-0,8 s.

El motor de físicas (1,6 MB) solo se descarga si se activa.

## Cambios

- **El menú sale primero**; el hall se prepara detrás, con un tope de 6 s.
- **Cada material se prepara una vez.** Antes se hacía en dos versiones, una para la pantalla y otra para un destino aparte, y solo se usaba una.
- **Los sonidos comunes y los modelos de enemigos esperan** a que se vea el menú. Si entras antes a un nivel, se piden en ese momento.
- **Los enemigos se preparan una vez** por combinación de luces y calidad, no en cada carga.
- El precalentado de armas usa la misma cámara y destino que el juego.

## Antes → después

| Medida | Antes | Después |
|---|---|---|
| Hasta poder usar el menú | 8,5-11,4 s | 3,6-4,4 s |
| Fase de materiales, incursión (misma semilla) | 1,12 s | 0,37 s |
| Lo mismo, supervivencia | 0,61 s | 0,37 s |
| Lo mismo, defensa | 0,53 s | 0,36 s |
| Entrada completa a la incursión | 3,3 s | 3,2 s |
| Primera entrada al hall | 9,7 s | 10,2 s |

**Entrar a un nivel tarda casi lo mismo.** La pantalla de carga dura al menos 1,5 s y el resto es dibujo. La primera entrada al hall no mejora: ahí se preparan los enemigos.

En cambio hay más materiales preparados de antemano (72 → 91 en Baja, 84 → 93 en Media), porque el precalentado de armas ahora sirve.

## Verificado

- Con el mismo nivel, ningún material nuevo en los primeros fotogramas de juego, en Baja y en Media.
- `tsc` limpio; 5 pruebas nuevas.

## No visto en juego

- Una tarjeta gráfica real ni una conexión lenta.
- El primer disparo justo al entrar.

## Lo que queda

- Los cinco sonidos de la granada de tiempo (1,65 MB en MP3) y los modelos de equipamiento son del chat de armas: en OGG y a petición ahorrarían unos 4 MB.
