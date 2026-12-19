# Estándar de enemigos humanoides en Blender (18/12)

Piloto: **humanoide_granadero**. Script: `tools/blender/enemigos/humanoide_granadero.py`; utilidades: `tools/blender/enemigos/_enemigo.py`; test: `tests/enemigo_proto.test.ts`.

```
blender -b --factory-startup -P tools/blender/enemigos/humanoide_granadero.py
blender -b --factory-startup -P tools/blender/enemigos/foto_enemigo.py -- raw/enemigos_v2/humanoide_granadero.glb docs/img/granadero_proto atacar 0.3
```

El GLB sale a `raw/enemigos_v2/`. **Aún no está integrado en el juego**: para integrarlo, se copia sobre `assets/enemigos/<id>.glb` cuando el director lo apruebe. El cargador no necesita cambios.

## 1. Contrato con el juego (no negociable)

El contrato lo fijan `enemymodels.ts` y `dummies.ts`. El test lo comprueba leyendo el GLB.

| Qué | Regla |
|---|---|
| Ejes | Metros. **+X delante**, +Z arriba en Blender (+Y en el GLB). Izquierda del personaje = +Y en Blender. Origen entre los pies, `min.y = 0`. |
| Segmentos | 11 nodos rígidos: `pelvis`, `mov_torso`, `mov_cabeza`, `mov_brazo_{der,izq}`, `mov_antebrazo_{der,izq}`, `mov_muslo_{der,izq}`, `mov_espinilla_{der,izq}`. |
| Pivote | El origen de cada nodo está en su articulación (hombro, codo, cadera, rodilla, cuello). La **rotación de reposo es identidad**, porque el juego gira cada nodo sobre su eje Z local (frente +X). |
| Jerarquía | Es la que deja `wrap()`: brazo bajo torso, antebrazo bajo brazo y espinilla bajo muslo. Pelvis, torso, cabeza y muslos son raíces. |
| Malla | La malla va en el propio nodo del segmento. Las piezas especiales se llaman `pieza_<id>_<parte>` y son hijas del segmento que las mueve. |
| Materiales | Principled, con estos nombres exactos: `mat_traje`, `mat_oscuro`, `mat_chaleco`, `mat_acento` y `mat_visor` (este, emisivo). `dummies.ts` funde los cuatro primeros por segmento y tiñe por nombre. |
| Prohibido | Texturas, luces, cámaras, skin y morphs. |
| Clips | `idle` y `andar` (en bucle), `atacar`, `recibir_dano` y `caer`. Son animación de nodos y cada clip anima los 11 segmentos. |

**Por qué segmentos y no un esqueleto con piel.** El ragdoll (`ragdollParts`) y los cortes (cabeza, juntas, quemado) mueven y ocultan **nodos** `mov_*`. Una malla con piel no se puede partir así. Además, hoy el juego anima por código y no usa `AnimationMixer`: los clips son la referencia y quedan listos para un mixer futuro.

## 2. Receta visual: volumen continuo, no amalgama de piezas

1. **Cada segmento entra en el siguiente**:
   - el cuello entra en la gola;
   - la cintura del torso queda bajo el chaleco y sobre la pelvis;
   - el hombro queda dentro del deltoide o la hombrera;
   - el codo y la rodilla son una bola que pertenece al padre o al hijo y tapa la junta en todo el recorrido;
   - los faldones de la pelvis tapan la cadera.

   El test lo mide: en todos los fotogramas de los 5 clips, el pivote de cada hijo queda a ≤2 cm del volumen de su padre.
2. **Formas de base con `E.loft`**: secciones superelípticas apiladas. La potencia 2 da algo orgánico (cuello, muslo) y la 3–4 da placas y botas. El blindaje se modela como una *segunda piel* un poco mayor (chaleco sobre traje), no como cajas pegadas.
3. **Placas con `E.placa`**: un solo segmento de bisel, que da luz en el canto con pocos triángulos.
4. **Silueta con tres masas asimétricas legibles de lejos.** En el granadero: hombrera pesada a la izquierda, lanzagranadas de tambor en el antebrazo derecho y tambor de munición a la espalda.
5. **Paleta**: traje gris, chaleco oliva y oscuro casi negro, con **un solo acento** (naranja) en 3–5 puntos. El visor emisivo es el único brillo fuerte.
6. **Triángulos donde se ve la silueta.** Las tapas que quedan ocultas dentro de otro volumen se quitan (`tapas=False`).

## 3. Presupuesto

- **≤4.000 triángulos** por enemigo montado.
- Cada script fija un tope **por segmento** (`POR_SEGMENTO`) y aborta la exportación si se supera.
- El test recuenta los triángulos en el GLB.

Granadero: **3.860** (torso 680 con el tambor, cabeza 424, antebrazo derecho 492 con el lanzagranadas). Pesa 281 KB.

## 4. Nomenclatura

- Archivo `<familia>_<id>.glb`, por ejemplo `humanoide_granadero` o `soldado_pesado`. Script con el mismo nombre en `tools/blender/enemigos/`.
- Partes internas en español (`biceps_der`, `bota_izq`). Se unen por segmento con `E.unir`.
- Piezas quitables: `pieza_<id>_<parte>`, sin `mov_` (no se animan por su cuenta).

## 5. Checklist para rehacer otro enemigo

1. Copia `humanoide_granadero.py`. Cambia `NOMBRE`, `ALTO`, los colores de `E.materiales` y `PIV`. Los pivotes deben quedar donde los espera el juego: hombros a ~78 % del alto y rodillas a ~30 %.
2. Modela con `loft`, `capsula`, `placa` y `cilindro`. Une cada segmento con `E.unir("<segmento>", [...])` y las piezas con `E.unir("pieza_<id>_<parte>", [...])`.
3. Llama a `E.montar(PIV, {pieza: segmento})`, define `POSES` (reutiliza `idle`, `andar` y `tramos`; ajusta solo las poses clave) y luego `E.clips(POSES)` y `E.exportar(NOMBRE, 4000, POR_SEGMENTO)`.
4. Duplica `tests/enemigo_proto.test.ts` con la ruta y las piezas nuevas. Debe dar verde en contrato, triángulos, clips, continuidad, pies y apuntado.
5. Saca la hoja de fotos con `foto_enemigo.py` y pásala al director. El script no aprueba nada: lo aprueba el director.
6. Integración (otra tarea): copiar el GLB a `assets/enemigos/`, actualizar `HUMANOID_HEIGHT` si cambia el alto y probarlo en juego (ragdoll, cortes, tinte por material).

## 6. Riesgos conocidos

- **Animación sin verificar en juego.** El juego anima por código con sus propias amplitudes sobre estos pivotes. Los clips del GLB no se usan todavía.
- **Pivotes distintos del GLB actual.** Los pivotes son los del GLB actual salvo el hombro, que pasa de ±0,249 a ±0,262 m (hombros más anchos), y la rodilla, que pasa de 0,569 a 0,565 m.
- **Paso de clips a fotogramas.** Blender exporta a 30 fps; `recibir_dano` dura 0,467 s (14 fotogramas).
