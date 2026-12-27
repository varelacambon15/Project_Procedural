# Auditoría: jefes y su sonido (27/12)

`node tools/relevo/jefes.mjs <url> <salida> <nivel>` juega el combate entero dando vueltas al jefe y saca una captura por fase.

| Jefe | Cómo estaba | Qué se ha hecho |
|---|---|---|
| Carrion Bloom (5-10) | Tres fases, avisos y muerte correctos, pero la «masa orgánica» era un soldado pintado de verde y sus nódulos, bolas de robot flotando | Criatura del laboratorio de casi 4 m (el cuerpo del Brote): se encara, echa los látigos atrás al avisar y la bilis vuela en arco. Nódulos: vainas con raíces plantadas en el suelo |
| Verdugo, sobrecarga y polimorfo (etapas 4, 7 y 9) | Etapas cerradas | Solo el sonido |
| Warden (1-10) | Bien: blindado con escopeta de tambor, sala con el núcleo, avisos de ataque legibles y el arco que lo alimenta a la vista. Unos 8.300 triángulos sin el arma. No le entra daño mientras tenga un circuito conectado (tres veces en el combate) | Nada; lo de los circuitos, a decidir por el usuario |
| Mech (2-10) | El robot vale; la sala está oscura y vacía | Se rehace con el 2-10 (`procnet-etapa2.md`): se le mata disparándole |

Sonido: los cinco ataques de jefe (bilis, zarpazo, salto, franjas y embestida) soltaban el mismo golpe seco. Ahora cada uno
tiene el suyo, siempre con mezclas de grabaciones (`bossfx.ts`, `GOLPE`), y las tomas se piden al empezar el aviso.
