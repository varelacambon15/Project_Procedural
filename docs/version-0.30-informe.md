# Versión 0.30.0 (24/12)

Rama `claude/version-0.30`: `claude/destruibles` + 24 ramas de código del otro chat.

| Tema | Antes | Ahora |
|---|---|---|
| Coberturas y columnas | indestructibles | se rompen por trozos (un fusil quita 3 de 72; una granada deja 29) |
| Equipamiento | 9 aparatos fijos | y tres que se manejan: mini torreta, dron de reconocimiento y coche explosivo |
| Inventario | reloj como ranura principal | tres ranuras «Misc» y el reloj aparte |
| Muerte de enemigos | sin sonido | voz de soldado o avería de robot según el tipo |
| Mech | solo pasos | voz amenazante al buscar, ver, atacar y caer |
| Súperes | 22 | 30: 25 normales y 5 supremas (cargan al 60 %) |
| Fichas de súper | 20 por campaña | 29 (una más en los niveles 4, 7 y 10) |
| Coleccionables del hall | cubos y cilindros lisos | 12 modelos con textura |
| Medallas de jefe | discos lisos | relieve por etapa |

Fallos arreglados:
- La pantalla de carga podía quedarse clavada al 50 %.
- Lo desplegado no se limpiaba al cambiar de zona.
- Las muertes simultáneas se anulaban entre sí.
- Los dos paneles del hall estaban atravesados por columnas y luces, y no cambiaban de idioma.
- En móvil, los botones de mapa y lupa tapaban el objetivo.
- Del otro chat, entre otros: puertas invadidas (100,5 → 0 de cada 1.000), aparición a menos de 6 m en el ascensor (119,9 → 0) y jefes que se saltaban fases (1.000 → 0).

Pruebas con valores cambiados: `supers` (22 → 30 y 21 → 29), `silueta1612` (28 → 29), `clone-ficha` (42 → 46), `clonehunt-sano` (dos casos invertidos, como pedía el propio fichero), `granadero1712`, `procnetlevels` y `save-migration` (21 → 24).

Sin comprobar: nadie ha oído los sonidos nuevos, la versión de Windows no se ha probado en un Windows real y las súperes supremas solo se han visto en sala de pruebas.
