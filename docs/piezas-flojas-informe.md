# Piezas flojas: cajas de munición, KRAIT, soportes de mira y desgaste

Rama `claude/piezas-flojas`, sobre `claude/tripo-importador`.

## Qué ha cambiado
- **Cajas de munición y cintas** (x-p4-m249, x-p5-mg4hk, x-p5-mg338, x-k-bastion-l, w-m249): cada caja, rehecha en el mismo sitio y casi a la misma medida (unos milímetros de diferencia), con tapa, cierre, bisagra, nervios y zócalo. Hay tres acabados: chapa, polímero y lona. Los 11-130 trozos de cartucho sueltos son ahora una cinta de cartuchos enteros con eslabones, de la tapa al cajón.
- **Tambor de la RPD**: sin restos rotos, con relieve en las tapas y su cinta.
- **Vainas de latón**: material propio (`cinta`), igual en todas las rarezas.
- **KRAIT** (x-k-mauler-b): empuñadura tallada de tamaño y caída normales, guardamonte a su altura y gatillo curvo.
- **Miras de hierro y ópticas altas**: a partir de 11 mm, el taco macizo pasa a ser un soporte con mordaza, tornillos y ventanas. Mide lo mismo, así que la línea de mira no se mueve.
- **Desgaste**: sin manchas en rombo o pentágono.
- **Miras tapadas**: la cinta rústica de la culata ya no se pone si llega a la línea de mira.

## Números
- Ametralladoras rehechas: de 12.921 a 15.762 triángulos de media.
- KRAIT: de 6.878 a 13.202.
- Sorteo: ametralladoras, igual en 100 semillas. El cajón de la KRAIT sale en 15 de 700 fusiles bullpup, frente a 31. Se elige las mismas veces (45), pero se descartan 30 por parecerse más de un 90 % al modelo base; antes, 16.

## Verificado
- `npx tsc --noEmit -p .`, sin errores.
- Suite completa: en marcha; el resultado se añade al terminar.
- Capturas del arma suelta, antes y después, miradas una a una.

## No visto
- Primera persona en partida: ni al apuntar ni en la recarga.
- La cinta no se mueve al disparar: es fija.
- En la MG4 y la RPD, el cajón conserva sus propios cartuchos en gris, justo encima de la cinta de latón.
