# Gráficos (E24): que no se vea plano

Rama `claude/e24-graficos`. Recupera lo útil de `sonnet/e24`, revisado: su último commit no compilaba.

**Qué cambia**
1. Reflejos de un interior de hangar propio en vez del estudio blanco.
2. El PBR aporta relieve y detalle, sin cambiar el color.
3. Texturas procedurales de 64 a 256 px (128 en Baja), con relieve propio, en los 10 temas.
4. Texturas a escala real en suelos y paredes del complejo.
5. Contraste 0,55 → 0,30: los oscuros se leen.

**Medido** (960×470, por CPU, sin tarjeta gráfica: sirve para comparar, no como FPS reales)

| | Antes | Después |
|---|---|---|
| Zona casi negra, sala de mando | 10,4 % | 0,5 % |
| Zona quemada, campo de tiro | 2,2 % | 1,0 % |
| Memoria de texturas, incursión, Medio | 67 MB | 78–80 MB |
| Memoria de texturas, ciudadela, Baja | 46,5 MB | 42,5 MB |
| Fotograma, ciudadela, Medio | 521–561 ms | 660–831 ms |
| Fotograma, ciudadela, Baja | 428 ms | 329 ms |

**Android** arranca en Baja, que no empeora ni en memoria ni en tiempo. **En Medio cada fotograma cuesta alrededor de un 38 % más por CPU.** Con tarjeta gráfica, sin medir. Si pesa, bajaría primero el filtrado anisotrópico.

**Verificado:** `tsc` limpio y tests del encargo en verde. Capturas miradas a 960×470 y 1280×720: hay relieve y se lee mejor. Los muebles oscuros del centro de datos, el archivo y el nexo siguen oscuros.

**Valores de test cambiados:** `pbrmaterials.test.ts` esperaba que la foto PBR sustituyera al color (`mat.map` = albedo). Ahora entra como detalle y esas expectativas son otras.

**No visto en el juego**
- **El PBR real.** Los KTX2 (`public/materials/`) no están en el repo; solo lo probé con texturas inventadas. `release.yml` compila desde el repo, así que el APK y el `.exe` saldrían sin PBR. Subirlos son unos 6 MB: decisión tuya. Mira entonces la pasarela de la sala de mando: con las inventadas quedaba casi negra.
- FPS en un PC con gráfica y en un móvil.
- Cambiar la calidad en caliente no rehace las texturas: hay que reiniciar.

**Pendiente en `src/weapons/textures.ts`** (no tocado): añadir 256 a `PIXEL_LEVELS` y ponerlo por defecto; filtro lineal con mipmaps desde 128; grabado dibujado sobre rejilla de 64; clave nueva `pp.pixel2`, porque la vieja guardaba siempre 64. `claude/detalle-armas` ya pasó a 128 lineal (a0f617bb): puede bastar.
