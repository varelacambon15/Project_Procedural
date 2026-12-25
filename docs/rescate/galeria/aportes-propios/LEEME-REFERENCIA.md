# Referencia de los aportes propios — cómo usarla (noche 15→16/12)

Carpeta original en el PC: `[ruta local quitada] propios`.
Copia de trabajo en el portátil: `[ruta local quitada]`.

## Qué hay
- `Animaciones y fotos de inspiracion\Animaciones armas\` — 9 vídeos mp4 (pistola ×5, revólver ×3): referencias de animación de primera persona.
- `Animaciones y fotos de inspiracion\Fotos armas\` — 22 imágenes de armas en primera persona de juegos modernos.
- `Animaciones y fotos de inspiracion\Diseños\` — 22 modelos GLB (robots, mechas, soldados, pasillos y estaciones sci-fi, cráneo). Referencia de forma y detalle; no se importan al juego.
- `Armas Kermet\` — paquete de armas con código Lua, materiales y animaciones (terceros por sus nombres). Referencia de tiempos, efectos de boca y eyección de casquillos; nada se copia al proyecto.

## Qué se lee en las fotos de primera persona (visto por el director en 3 imágenes)
- El arma ocupa, en reposo, entre un 30 % y un 45 % del ancho del encuadre y llega hasta media altura; nunca parece pequeña.
- Va abajo a la derecha, en diagonal suave hacia el centro; la mira queda cerca del centro sin taparlo y el cañón no sale del encuadre.
- La mano del guardamanos se ve entera y agarra de verdad; la de la empuñadura asoma por abajo con la manga y el guante.
- La silueta tiene masa: recámara gruesa, rieles, tornillos, chaflanes y superficies con desgaste y suciedad. Los materiales son oscuros y mates, con brillo solo en los bordes.
- El entorno tiene relieve: piedra con profundidad, vegetación, niebla suave y luz de día con sombras largas.

## Reglas de uso
1. Las fotos y vídeos son referencia de proporción, encuadre, timing y acabado. No se copian modelos, texturas, sonidos ni diseños concretos.
2. Los GLB no entran en el juego ni se usan como pieza; sirven para comparar nivel de detalle y para el ojo de pago («esto es el nivel de detalle objetivo»).
3. Las animaciones en mp4 se analizan con un modelo con vídeo (timing, anticipación, curvas, capas) y la técnica se reimplementa en el motor propio; se valida con captura propia antes/después.
4. Sin nombres de juegos ni de fabricantes en documentos que vayan a publicarse.

## Candidatos para el ojo con vídeo
- `Pistola 1..5.mp4`, `Revolver 1..3 y 4.mp4`, `Equipamiento desplegandose.mp4`: extraer timing de desenfundado, disparo, recarga y cambio de arma.
