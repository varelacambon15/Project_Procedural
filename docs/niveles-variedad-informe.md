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
- **Puertas.** Las gradas, hornos y zócalos de algunos temas cruzaban el hueco con colisión. Ahora se recorta.
- **Pasillos.** A recto y zigzag se suman umbral, esclusa, tarima, columnas, isla, nichos y control. Cada tema tiene sus preferidas y no se repite la del pasillo de al lado.
- **Trazados.** Nuevos zigzag y caracol (el jefe espera en el centro); el patio y la nave ya no salen siempre idénticos.
- **Arenas de oleadas.** Cinco repartos de coberturas y pieza central que cambia de sitio.
- **Detalle realista** (`corridorgear.ts`): zócalos, cantoneras, costillas, rejillas, cajas de registro, bandeja de cables y tarimas antideslizantes. Columnas y jambas, antes casi negras, en chapa pintada. Sin colisión. Por mapa: 3–4 mallas más, 11–15 % más triángulos y 0,1–0,2 s más de montaje.

## Verificado
- El recorrido usa los colisionadores reales, andando, con 1,8 m de alto y escalón de 0,42.
- 210 arenas y tres mutaciones de cada una, con acceso a toda la planta.
- `tsc` limpio. Tests nuevos: `puertas-libres`, `corridorplan`, `corridorgear` y `arenavariedad`. 31 ficheros de incursión en verde sin cambiar valores esperados.
- Capturas miradas: 30 pasillos de seis temas a 960×470, cuatro a 1280×720 y los cinco repartos de arena a 1280×720. Con el detalle nuevo, otras 8 de fundición, laboratorio y centro de datos.

## No visto en el juego
- No lo he jugado: ni ritmo de combate ni si alguna forma cansa.
- FPS de los pasillos nuevos, sin medir.
- Los temas oscuros (centro de datos, nexo) siguen oscuros: esta rama no toca la luz.
- Las semillas de antes dan ahora otros niveles.
- La campaña, fuera del recorrido.
