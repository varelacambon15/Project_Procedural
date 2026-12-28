# SOL-1

Base de partida `d21cfd6b`, integrada con `6529d477` en `3a48154b`.

## 1 · Arma en primera persona

100 armas, semillas 97i+13, Chromium con SwiftShader y sin oclusión de contacto en la medición. La media pasa de 20,72 a 16,54 llamadas al agrupar mallas de material idéntico. Son un 20,2 % menos. El primer intento solo agrupaba piezas fijas y daba 18,05 llamadas. Con el segundo también se agrupan cargador y culata en reposo, con retorno a las mallas individuales durante la recarga, la inspección y al ocultar la culata. La media de triángulos sigue en 21.608. El equipamiento ha subido de 241 a 285 ms en estas tandas. Queda por debajo del objetivo del 30 % y falta medir en KONKR.

En las tres muestras, las siluetas y las miras se conservan. Se ven pequeñas diferencias de pose de las manos entre tomas y la iluminación aislada apenas muestra el acabado. Las capturas son de la misma implementación anterior a la integración de cambios de niveles y enemigos. [Antes 960](sol1/20A960.webp) · [Después 960](sol1/20B960.webp) · [Antes 1280](sol1/20A1280.webp) · [Después 1280](sol1/20B1280.webp).
