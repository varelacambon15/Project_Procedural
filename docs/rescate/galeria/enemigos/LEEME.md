# Hojas de concepto: 3 enemigos nuevos

Fecha: 15/12/2026. Generadas con el flujo de imagen del Token Plan (modelo de imagen Qwen), tamaño apaisado 1664x928, una por llamada. Reglas aplicadas: enemigos de **una sola capa de vida** (sin escudos ni halos), silueta legible, particularidad en el cuerpo (pose, pieza propia, luz de estado pequeña), estética sci-fi realista, acentos cian/ámbar sobrios, y construcción por **piezas rígidas simples** (cabeza, torso, brazos, piernas) con costuras y anillos de articulación visibles: nada de esqueletos ni telas fluidas.

Para comparar, cada enemigo tiene:

- `*_hoja.png`: vistas frontal, lateral y trasera a la misma escala (para modelar por piezas).
- `*_poses.png`: 3 poses (reposo, preparando la particularidad, ejecutándola) con la luz de estado pequeña.

## 1. Rastreador

Silueta: delgado, cabeza grande con antena. Particularidad: va al último sitio donde disparaste, no a donde estás. La antena y el giro brusco de cabeza y torso son la telegrafía.

### `enemigo_rastreador_hoja.png`

```text
character concept sheet, front, side and back orthographic views, neutral grey background, realistic sci-fi enemy soldier design for a first-person shooter, tall and thin humanoid, clearly oversized rounded head casing in proportion to a narrow body, one short straight antenna rod on top of the head, long thin neck, narrow rectangular torso, thin arms and thin legs, made of simple rigid hard-surface pieces with visible seams and joint rings (separate head, torso, upper arms, forearms, thighs, shins), matte worn industrial composite panels in desaturated grey-green, dark rubber joint sleeves, scuffed edges, dust and small scratches, a tiny cyan status light diode at the base of the antenna only, no energy shields, no glowing halos, no outlines, no magic effects, no text, no logos, no brands, plain neutral studio lighting, full body visible head to feet, three views aligned at the same scale
```

### `enemigo_rastreador_poses.png`

```text
character concept sheet with three poses of the same realistic sci-fi enemy soldier, front view of each pose side by side, neutral grey background, first-person shooter enemy telegraphy sheet, tall thin humanoid with oversized rounded head casing and one short straight antenna rod on top, narrow rectangular torso, thin limbs, simple rigid hard-surface pieces with visible seams and joint rings, matte desaturated grey-green industrial panels, dark rubber joints, small scratches and dust, pose 1 at rest: standing straight, arms hanging, head level, tiny status light dim cyan; pose 2 preparing: head tilted down and to the side, torso half turned away, antenna rod tilted forward, body stiff like listening, tiny status light blinking amber; pose 3 executing: head and torso snapped sharply toward one side, both arms hanging still, antenna pointed at the same target direction, tiny status light steady cyan, no weapon raised, no energy shields, no glowing halos, no outlines, no magic effects, no text, no logos, plain neutral studio lighting, full bodies head to feet, three poses aligned at the same scale
```

## 2. Valentón

Silueta: mediano con hombreras, grita. Particularidad: con compañeros cerca es agresivo; solo, se rinde y retrocede sin atacar. El giro de cabeza hacia los aliados y el grito son la telegrafía.

### `enemigo_valenton_hoja.png`

```text
character concept sheet, front, side and back orthographic views, neutral grey background, realistic sci-fi enemy soldier design for a first-person shooter, medium build stocky humanoid, broad layered shoulder pauldrons made of two stacked plates, squared armoured chest, short compact rifle held low, thick forearms, sturdy legs, simple rigid hard-surface pieces with visible seams and joint rings (separate head, torso, upper arms, forearms, thighs, shins), matte painted metal in desaturated olive grey, worn edges, dust, small scratches, a small warm amber status light on the left pauldron only, no energy shields, no glowing halos, no outlines, no magic effects, no text, no logos, no brands, plain neutral studio lighting, full body visible head to feet, three views aligned at the same scale
```

### `enemigo_valenton_poses.png`

```text
character concept sheet with three poses of the same realistic sci-fi enemy soldier, front view of each pose side by side, neutral grey background, first-person shooter enemy telegraphy sheet, stocky medium build humanoid with broad stacked shoulder pauldrons, squared armoured chest, short compact rifle, thick forearms, simple rigid hard-surface pieces with visible seams and joint rings, matte desaturated olive grey painted metal, worn edges and dust, small warm amber status light on the left pauldron, pose 1 at rest: standing upright, rifle held low across the body, shoulders relaxed, amber light dim; pose 2 preparing: head turned to look at comrades off to the side, chest thrown forward, chin lifted and jaw wide open as if shouting, both arms flexed outward, rifle raised slightly, amber light bright and steady; pose 3 executing: leaning forward aggressively mid stride, rifle shouldered and firing, shoulders hunched, mouth still open, amber light steady, no energy shields, no glowing halos, no outlines, no magic effects, no text, no logos, plain neutral studio lighting, full bodies head to feet, three poses aligned at the same scale
```

## 3. Oteador

Silueta: delgado, quieto, visera larga. Particularidad: solo dispara si te quedas quieto; posa un punto fino sobre ti y tarda en fijarlo. La visera horizontal y el zumbido que sube son la telegrafía.

### `enemigo_oteador_hoja.png`

```text
character concept sheet, front, side and back orthographic views, neutral grey background, realistic sci-fi enemy marksman design for a first-person shooter, very tall and slender humanoid, narrow head with one long horizontal visor band that wraps around the front of the head, no eyes visible, thin long neck, flat narrow torso, long thin arms, lean legs, simple rigid hard-surface pieces with visible seams and joint rings (separate head, torso, upper arms, forearms, thighs, shins), long thin precision rifle made of simple tubes and boxes with a slim scope, matte desaturated blue grey industrial panels, dark rubber joint sleeves, worn edges, dust, a single tiny cyan status light at the right end of the visor band only, no energy shields, no glowing halos, no outlines, no magic effects, no text, no logos, no brands, plain neutral studio lighting, full body visible head to feet, three views aligned at the same scale
```

### `enemigo_oteador_poses.png`

```text
character concept sheet with three poses of the same realistic sci-fi enemy marksman, front view of each pose side by side, neutral grey background, first-person shooter enemy telegraphy sheet, very tall slender humanoid, narrow head with a long horizontal visor band, long thin precision rifle, simple rigid hard-surface pieces with visible seams and joint rings, matte desaturated blue grey panels, dark rubber joints, worn edges and dust, single tiny cyan status light at the right end of the visor, pose 1 at rest: standing perfectly still and upright, rifle held low at the side, visor dark, status light dim; pose 2 preparing: rifle lifted and half shouldered, head tilted, visor band aimed forward, body stiff and motionless as if acquiring a target, status light blinking amber; pose 3 executing: rifle fully shouldered, rigid square stance, visor locked straight ahead, thin faint straight sighting line from the scope to the front, status light steady cyan, no energy shields, no glowing halos, no outlines, no magic effects, no text, no logos, plain neutral studio lighting, full bodies head to feet, three poses aligned at the same scale
```

## Notas de producción

- Cada enemigo se separa en 6-8 piezas rígidas (cabeza, torso, 2 brazos, 2 piernas, pieza propia). Las poses de aviso se hacen rotando esas piezas, sin esqueleto.
- La única emisión es un diodo pequeño (antena, hombrera o visera). Sirve como señal de estado, no como iluminación de escena.
- Las dos piezas propias que conviene modelar aparte: la antena del Rastreador y la visera del Oteador; las hombreras del Valentón son dos placas apiladas por lado.
- Si una hoja sale con detalles inventados (halos, brillos o accesorios de fantasía), se descarta y se cambia el prompt: aquí manda la silueta, no el adorno.