# Revisión de textos (tarea 27)

Rama `claude/textos`, sobre `claude/menus-pulido`. Leídos los 2.445 textos de cada idioma con todas las ramas juntas.

## Lo que está bien
Ningún texto sin traducir, ninguna clave de menos, y las cifras coinciden entre idiomas. Las de los 78 efectos de arma cuadran con sus datos.

## Corregido (40 textos, 49 contando los dos idiomas)

| Qué | Antes | Ahora |
|---|---|---|
| Ayuda del mando | LB = súper | LB = equipo, LB+RB = súper |
| Consejo de carga | la cabeza y los críticos cargan antes la súper | cada baja carga; los jefes, mucho más |
| Munición incendiaria | «las trazadoras te delatan» | quitado: el juego no lo hace |
| Desguace | da piezas | da créditos y devuelve los accesorios |
| Dos efectos con el mismo nombre | «Pulso firme» ×2 | «Respiración firme» y «Pulso firme» |
| Género | el/la súper, el/la terminal | la súper, el terminal |
| Tratamiento | «no disparen», «no pregunten» | tuteo |
| Calidad gráfica | Bajo, Medio, Alto | Baja, Media, Alta |
| Faltas | «un solo arma», «a cuerpo a cuerpo», «lanza arpones» | corregidas |
| Pantalla del terminal del hall | siempre en inglés | en tu idioma |

También he corregido textos en `claude/logros` (el ascensor baja, no sube), `claude/tutorial` y `claude/eventos`.

## Se contradicen y lo decides tú
1. **Gancho doble**: promete «dos cargas», pero el gancho normal no gasta cargas y recarga en 1,2 s. El doble es peor. Propongo quitarle también las cargas y darle más alcance.
2. **Hackear o piratear**: la campaña dice «hackear» y los objetivos nuevos de incursión, «piratear». Propongo «hackear» en todo.
3. **Asistente del hall**: habla siempre en masculino («bienvenido», «campeón») e insulta si le disparas. No lo he tocado.
4. **«LOCK»** en la botonera del pozo sigue en inglés: son cuatro letras y «FUERA» no cabe.

## A saber
- 62 textos ya no los usa ninguna pantalla. No los he borrado.
- `raidmissions.ts` (misiones y rasgos de incursión) no está conectado al juego.

## Verificado
8 pruebas nuevas que vigilan todo lo anterior, para que no vuelva. `tsc` limpio. La ayuda del mando cabe a 960×470 y 1280×720.

## No visto en juego
El resto de los cambios, en su pantalla. Son de longitud parecida, así que no espero cortes.
