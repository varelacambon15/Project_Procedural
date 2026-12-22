# Gráficos (E24): que no se vea plano

Rama `claude/e24-graficos`. Recupera lo útil de `sonnet/e24`, revisado: su último commit no compilaba.

**Qué cambia**
1. Reflejos de un interior de hangar propio en vez del estudio blanco.
2. El PBR aporta relieve y detalle, sin cambiar el color.
3. Texturas procedurales de 64 a 256 px (128 en Baja), con relieve propio, en los 10 temas.
4. Texturas a escala real en suelos y paredes del complejo.
5. Contraste 0,55 → 0,30: los oscuros se leen.

**Medido** (960×470, por CPU: sirve para comparar, no como FPS reales)

| | Antes | Después |
|---|---|---|
| Zona casi negra, sala de mando | 10,4 % | 0,5 % |
| Zona quemada, campo de tiro | 2,2 % | 1,0 % |
| Memoria de texturas, incursión, Medio | 67 MB | 78–80 MB |
| Memoria de texturas, ciudadela, Baja | 46,5 MB | 42,5 MB |
| Fotograma, ciudadela, Medio | 521–561 ms | 660–831 ms |
| Fotograma, ciudadela, Baja | 428 ms | 329 ms |

**Android** arranca en Baja, que no empeora ni en memoria ni en tiempo. **En Medio cada fotograma cuesta alrededor de un 38 % más por CPU.** Con tarjeta gráfica, sin medir. 

**Verificado:** `tsc` limpio y tests del encargo en verde. Capturas miradas a 960×470 y 1280×720: hay relieve y se lee mejor. Los muebles oscuros del centro de datos, el archivo y el nexo siguen oscuros.

**PBR real:** los 12 materiales ya están en el repo (36 KTX2, 5,1 MB) y entran en `dist/`, de donde salen el APK y el `.exe`. Al probarlos salió un fallo que las texturas inventadas tapaban: el relieve se leía de canales equivocados (ruido y un bloque negro en la sala de mando). Corregido y con test.

**Valores de test cambiados:** `pbrmaterials.test.ts` esperaba que la foto PBR sustituyera al color (`mat.map` = albedo). Ahora entra como detalle y esas expectativas son otras.

**No visto en el juego**
- FPS en un PC con gráfica y en un móvil.
- Cambiar la calidad en caliente no rehace las texturas (reiniciar).

**Pendiente en `src/weapons/textures.ts`** (no tocado): añadir 256 a `PIXEL_LEVELS` y ponerlo por defecto; filtro lineal con mipmaps desde 128; grabado dibujado sobre rejilla de 64; clave nueva `pp.pixel2`, porque la vieja guardaba siempre 64. `claude/detalle-armas` ya pasó a 128 lineal (a0f617bb): puede bastar.
