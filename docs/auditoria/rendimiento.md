# Auditoría: rendimiento (27/12)

Recuento por punto de vista, calidad alta. No son fotogramas por segundo: eso hay que verlo en tu móvil y en tu PC.
`node tools/relevo/coste-niveles.mjs <url> [niveles] [calidad] [etapa]` recorre cada nivel cada 6 m mirando a cuatro lados.

| Sitio | Llamadas, media / peor | Triángulos, media / peor |
|---|---|---|
| 1-1 | 51 / 185 | 64k / 186k |
| 1-2 | 133 / 318 | 126k / 262k |
| 1-3 | 95 / 268 | 71k / 193k |
| 1-4 | 97 / 249 | 96k / 205k |
| 1-5 | 120 / 284 | 134k / 234k |
| 1-6 | 102 / 224 | 103k / 180k |
| 1-7 | 119 / 361 | 119k / 299k |
| 1-8 | 128 / 307 | 127k / 222k |
| 1-9 | 107 / 264 | 106k / 225k |
| 1-10 | 83 / 205 | 78k / 177k |
| SHAFT//, planta 5 | 236 / 470 | 188k / 242k |
| Oleadas, antes | 223 / 459 | 394k / 631k |
| **Oleadas, ahora** | **160 / 306** | **140k / 189k** |
| Hall | 359 / 656 | 496k / 555k |

- **Arreglado:** el decorado del hall (364.000 triángulos) seguía dibujándose durante las oleadas, detrás de una pared, y en las misiones quedaba encendido lejos.
- **Probado y descartado:** trocear el hall en cuatro partes: 19 % menos de triángulos, pero 10 % más de llamadas.
- **Arreglado (calidad baja):** vigas, paneles y suelo del hall sin los biseles que no se aprecian: 504k → 381k triángulos de media, con el mismo aspecto.
- **Queda:** las llamadas de dibujo del hall (359 de media), que son sobre todo objetos sueltos.
