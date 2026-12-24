# Animaciones en primera persona

Base `claude/agarre-astra` en `d414ac1e67b6483e6129ec1b4b261df5ac63ecb1`. Diagnóstico sobre `ecf4aabdb72192f24f4a0e6c9473fa7ccc7a1bed`, mismo código. Sin cambios jugables.

## Observaciones, de mayor a menor impacto

1. [Francotirador](animaciones/antes/sniper.webp). El cajón oculta la entrada de la mano en el 409. Entre disparos el [Harrier 373](animaciones/antes/cerrojo.webp) enseña la palma abierta sobre la manilla. Véase AST-015. Los 60 mm de la pieza frente a los 75 del objetivo de la derecha son una pista. La causa queda por verificar.
2. [Pistola](animaciones/antes/pistol.webp). En la V7309-RCGP el guante izquierdo cubre la corredera al entrar y salir de inspección. La segunda vista queda casi de canto. El cierre termina al 71 % y el sonido está programado al 81,2 %, unos 154 ms después. [Campo de tiro](animaciones/antes/campo.webp).
3. [Bullpup](animaciones/antes/bullpup.webp) y [ametralladora](animaciones/antes/lmg.webp). El antebrazo cruza el cajón y cuesta distinguir el encaje en las semillas 10 y 1 respectivamente.
4. [Revólver](animaciones/antes/revolver.webp). La palma tapa el tambor al cerrar. Durante la inspección permanece cerrado.
5. [Escopeta](animaciones/antes/shotgun.webp). La EX-20 Mk II (13) abre los cañones y retira la mano. No confirmo que quede encima de forma sostenida.
6. [Fusil](animaciones/antes/rifle.webp) y [subfusil](animaciones/antes/smg.webp). Suben y giran con un patrón muy parecido. El apoyo apenas cambia durante la inspección.

## Método

Por arma y resolución, cuatro filas de 16 muestras a 60 Hz de simulación. Sacar, táctica, vacía e inspección. Hojas de 1280×720 recortadas aquí. Ambos tamaños, incluido 960×470, completos en la entrega privada. Visor aislado con Gun, modelos reales, brazos V2 y renderizado por software. Excluyo piezas expulsadas que parecen suspendidas por la altura del suelo del visor. Contrasté pistol:1 en vmcap. Su temporizador de 2,6 s omite el inicio de la inspección de 3,8 s que sí recoge el visor.

38 armas en 9 clases, 298 secuencias. Distancia de la empuñadura entre último paso activo y primero en reposo, con respiración. Máximo de 1,26 mm en las ocho clases habituales. [Lanzaarpones](animaciones/antes/harpoon.webp) fuera del sorteo, 4,08–9,43 mm al sacar. Tres monotiros sin táctica, filas vacías. Lanzador y lanzallamas sin modelos generables.

## Pistola · segunda tarea

[Antes](animaciones/antes/pistol.webp) · [Después](animaciones/final/pistol.webp) · [Campo](animaciones/final/campo.webp). Base de trabajo `5ec5a16db0d96d40198809b6507b94726eff53d9`. Semillas 1, 5, 10 y 94. La izquierda se retira bajo el guardamonte. Veo mejor ambos costados y el golpe de la palma. No certifico el contacto de cada falange.

V7309-RCGP, mismo tiempo de táctica y vacía (1,348 y 1,510 s). Pico al sacar de 8,30 a 10,66 rad/s. El cargador encaja al 71 % y la corredera recorre 28 mm hasta el 81,2 % en vacío. Diferencia con la fase de cierre de 154 a 0 ms según las pistas. No medí la latencia del dispositivo. Salto máximo de las cuatro pistolas de 0,82 a 1,26 mm. 63 pruebas verdes y TypeScript limpio. Los demás tipos conservan sus pistas.

## 3 · Revólver

[Antes](animaciones/antes/revolver.webp) · [Después](animaciones/03/revolver.webp). Sobre `38f37da3ab99b2bd8922c1a0d0ce7b7496e53bef`. En el Gunsmoke 59 se ven las recámaras a 8,15 s. Cierre del 84 al 82,4 % en recarga. Mayor salto de 0,71 a 0,54 mm. La portilla conserva su tratamiento procedural.

## 4 · Fusil y subfusil

Sobre `1387622e74ba4aa647a89a0ee1e2fbd5d386ae82`. [Fusil](animaciones/04/rifle.webp) y [subfusil](animaciones/04/smg.webp). La subida termina al 64 y 48,5 % respectivamente, antes al 60 %. Veo bajar el guante al cargador durante la inspección. Parte de los dedos queda oculta. Salto máximo conjunto de 0,96 a 0,99 mm.

[Amartillado de acción simple y conexión para A](animaciones/martillo/nota.md).
