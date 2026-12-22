# Variedad de niveles

Rama `claude/niveles-variedad`, desde `sonnet/integra-20-12`. Medido con 200 semillas de incursión como las que da el juego (`tools/variedad-niveles.ts`).

| | Antes | Después |
|---|---|---|
| **Incursiones que se recorren enteras** | **136 / 201** | **200 / 200** |
| Puertas tapadas en el tema arena | 102 / 102 | 0 |
| Formas de pasillo | 2 | 9 |
| Dos pasillos seguidos iguales | 62,6 % | 0,5 % |
| Formas distintas dentro de un nivel | 40,6 % | 86,3 % |
| Trazados distintos | 72 | 106 |
| Parecido entre dos arenas del mismo tema | 95–99 % | 7 % |

## Qué ha cambiado
- **Puertas.** Las gradas, hornos y zócalos de algunos temas cruzaban el hueco con colisión. En arena no se salía de la primera sala ni saltando; en fundición y archivo había que saltar. Ahora se recorta lo que cae en la boca.
- **Pasillos.** A recto y zigzag se suman umbral, esclusa, tarima, columnas, isla, nichos y control. Cada tema tiene sus preferidas y no se repite la del pasillo de al lado.
- **Trazados.** Nuevos zigzag y caracol (el jefe espera en el centro); el patio y la nave ya no salen siempre idénticos.
- **Arenas de oleadas.** Cinco repartos de coberturas y pieza central que cambia de sitio.

## Verificado
- El recorrido usa los colisionadores reales, andando, con 1,8 m de alto y escalón de 0,42.
- Arenas: 210 generadas y tres mutaciones de cada una, con acceso a toda la planta.
- `tsc` limpio. Tests nuevos: `puertas-libres`, `corridorplan` y `arenavariedad`. Los once ficheros de test de incursión que toca, en verde sin cambiar valores esperados.
- Capturas miradas: 30 pasillos de seis temas a 960×470, cuatro a 1280×720 y los cinco repartos de arena a 1280×720. Se distinguen de un vistazo. Ahí vi y corregí luces solapadas con la pared y dinteles flotando en las azoteas.

## No visto en el juego
- No lo he jugado: ni ritmo de combate ni si alguna forma cansa.
- FPS de los pasillos nuevos, sin medir (pocas cajas más por tramo).
- Los temas oscuros (centro de datos, nexo) siguen oscuros: esta rama no toca la luz.
- Las semillas de antes dan ahora otros niveles.
- El recorrido no incluye la campaña hecha a mano.
