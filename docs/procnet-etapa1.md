# Into the ProcNet · Etapa 1: Nodo Cero

**Tema.** La ProcNet no inventa sitios: recuerda los que existieron. La etapa 1 es el recuerdo de un centro de datos real, el Nodo Cero, tal como quedó la noche en que la jefa de turno, Inés Quiroga, bajó a mano el interruptor general para callar a la IA que lo cuidaba. Tú entras once años después y, para avanzar, haces justo lo que ella dejó escrito que no se hiciera: subirlo.

**Quién habla.** El Celador, la IA del edificio: cortés, puntilloso y cada vez menos dueño de sí. No amenaza, corrige. Es el jefe del 1-10. Las personas hablan solo por escrito: Inés, Tomás Rey (mantenimiento, el que sobrevivió escondido), Nil Ferrer (seguridad), Berta Lasa (enfermería) y Sofía Lund, la arquitecta.

**Reglas de los diez niveles.** Un lugar con función, no una fila de salas. Se ve la meta antes de poder llegar. Una idea nueva por nivel. Al menos un bucle que se cierra abriendo un atajo desde dentro. Una sala de calma con algo que leer. Un secreto con pista escrita. Combate principal siempre con dos alturas o dos entradas.

| Nivel | Lugar | Idea nueva | Objetivo | Encuentro final |
|---|---|---|---|---|
| 1-1 Arranque en frío | Planta de acceso: vestíbulo, garita, máquinas y núcleo | Llave y puerta; volver a dar la luz cambia el nivel entero | Subir el interruptor y copiar la memoria del Celador | Baja el ascensor con refuerzos, y tú estás arriba |
| 1-2 Ruido blanco | Oficinas y sala de vigilancia, con cámaras vivas | Torretas de techo que se apagan (o se ponen de tu lado) desde vigilancia | Cegar al tirador que cubre el patio interior | Tirador en la pasarela del patio, dos caminos cubiertos |
| 1-3 Anillo de datos | Corredor circular de armarios en torno a un pozo | Se ve el otro lado del anillo: eliges sentido y te cruzas con lo que dejas vivo | Parar tres alimentadores en cualquier orden | El anillo gira la iluminación: te vienen por los dos lados |
| 1-4 Desbordamiento | Planta de climatización, tuberías y balsas | El suelo se inunda por fases y obliga a subir | Aguantar en el puente de válvulas y vaciar la balsa | Oleada desde los tres brazos con el puente a ras de agua |
| 1-5 Cadena de custodia | Archivo físico: jaulas, montacargas, cintas | Dos llaves encadenadas y un montacargas que sube el botín… o a ellos | Restablecer la energía en el orden de los albaranes | Emboscada en el montacargas, a media altura |
| 1-6 Bóveda fría | Cámara acorazada bajo cero | El frío no deja regenerar salvo junto a las estufas | Abrir la bóveda y defender la antena a la vuelta | Defensa con la bóveda abierta a la espalda |
| 1-7 Paquete perdido | Túnel de cables de 200 m con vagoneta | Persecución en recta con cobertura que se mueve | Cortar al mensajero y reventar tres repetidores | Repetidores con precisión mientras la vagoneta arde |
| 1-8 Mano a mano | Residencia del personal y capilla | Un solo enemigo que te estudia por todo el nivel | Liberar al rehén antes de que él te encuentre | Duelo con el élite, a oscuras |
| 1-9 Mecha corta | Subestación eléctrica | Lo que destruyes cambia el camino de vuelta | Tres cargas y salir con la escolta | Vuelta por el 1-1 en ruinas, con el vestíbulo ardiendo |
| 1-10 El Celador | Sala de escucha, bajo el núcleo | La IA usa contra ti todo lo que has encendido | Apagarlo a mano, como hizo Inés | El Celador en su sala circular |

**Cómo se conectan.**

```
 1-1 acceso ──ascensor──> 1-2 oficinas ──> 1-3 anillo ──> 1-4 clima
     ^                                        │              │
     │ (1-9 vuelve al vestíbulo)              pozo           v
 1-9 subestación <── 1-8 residencia <── 1-7 túnel      1-5 archivo ──> 1-6 bóveda
     │                                        ^                          │
     └──> 1-10 sala de escucha                └────────vagoneta──────────┘
```

El núcleo del 1-1 baja por el pozo del 1-3 y termina en el techo del 1-10: la columna azul es la misma en los tres.

**Etapa 2, la fundición.** El recuerdo de una acería que nunca paró: calor, colada y turnos que el metal sigue cumpliendo solo; lo nuevo es el terreno que se mueve (grúas, moldes, vagonetas). Jefe: la forja andante.

**Etapa 3, el laboratorio.** Un invernadero de investigación que recuerda mal a propósito: las salas crecen entre visita y visita; lo nuevo es el entorno vivo (esporas, puertas que cicatrizan, muestras que te siguen). Jefe: la masa.

## Cómo se hace un nivel a mano

Los datos van en `src/data/niveles/` (formato comentado en `tipos.ts`; ejemplo completo, `e1n1.ts`) y se apuntan en `index.ts` con el mismo id que la campaña (`e1-l1`). Un nivel que esté ahí sustituye al del generador; los demás siguen igual. La planta se dibuja con letras, una por metro. `src/game/lugar/` lo levanta, cuece su luz (dos estados: emergencia y con corriente), lo viste y lo pone en marcha. `npx vitest run tests/niveles-mano.test.ts` comprueba que nada esté metido en un muro, que los enemigos nazcan de pie, que no queden rincones cerrados y que un robot lo termine con las llaves en su orden.
