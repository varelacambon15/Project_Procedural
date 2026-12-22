# Contenido jugable nuevo (aprobado el 03/12/2026)

El usuario aprobó 1, 3, 4, 5, 6 y 7 de la propuesta. El asalto a jefes (2) queda fuera por ahora. Orden de trabajo: de lo más corto a lo más grande, para que haya algo jugable pronto.

## 7. ✅ Galería de tiro con puntuación (S–M), commit 8b06665
- Hecha: puesto en el campo, 12 blancos abatibles (placa, rápida, blindada, rehén), cabeza doble, reacción, racha hasta ×3, récord en la partida y premio de créditos al batirlo. Récord único (no por arma): más simple; se puede ampliar.
- En el campo de tiro: un puesto que lanza una ronda de 60 s con blancos que aparecen y se esconden (rápidos, con blindaje, rehenes que no hay que tocar).
- Puntos por acierto, por cabeza y por tiempo de reacción, y multiplicador por racha. Récord por arma y premio pequeño de créditos al batirlo.
- Reutiliza los blancos y el campo actuales; sin enemigos nuevos.

## 1. Retos diario y semanal con semilla (M)
- ✅ **Hecho (03/12):** en el tablero de contratos.
  - **Reto diario:** Supervivencia con la arena del día, un arma rara prestada (tipo y semilla salen de la fecha) y un modificador fijo desde la oleada 2. Puntuación = oleada × 100 + bajas. El primer intento del día paga 80 + 30 por oleada (tope 700); los demás solo mejoran el récord. Al acabar te devuelve tus armas. Se eligió Supervivencia y no incursión/SHAFT//: es lo más corto y comparable entre intentos.
  - **Cadena semanal:** oleada 8 en Supervivencia → planta 10 en SHAFT// → ganar una incursión, en orden. Premio: arma épica y 500 CR. Se reinicia el lunes.
  - Lógica en `src/game/challenges.ts` (tests en `tests/challenges.test.ts`).
- **Diario:** una incursión o una tanda de SHAFT// con semilla fija del día y modificadores sorteados con esa semilla («solo pistolas», «sin curarte», «enemigos rápidos»). Un intento con premio y los demás para mejorar el récord.
- **Semanal:** una cadena de 3 contratos con un premio mayor al completar la serie (arma rara o épica).
- Fecha local del dispositivo, sin servidor. El récord se guarda en la partida (partidas desechables: sin migraciones).
- Se lanzan desde el tablero de contratos.

## 5. ✅ Forja digital (L)
- ✅ **Hecho (03/12):** puesto con modelo de Blender (`assets/hall/forja.glb`, 2.824 triángulos) en la pared del fondo, bajo la entreplanta (x −14).
  - Moneda nueva, **datos (DT)**, guardada en la partida: el 20 % de lo extraído en el hack y 12 × etapa por nivel de campaña superado (doble la primera vez).
  - **Reforjar** un efecto A o B (la firma L no): 120 CR + 8 DT, ×1,5 por cada reforja de esa arma.
  - **Subir de rareza** una vez por arma, como mucho a épica: poco común 250/15, rara 700/45, épica 1.800/110. Conserva piezas, acabado y retoques.
  - **Fabricar** accesorios y módulos del catálogo (sin piezas legendarias): de 90 CR + 6 DT a 220 CR + 18 DT; van al banco de accesorios.
  - Lógica en `src/game/forge.ts` (tests en `tests/forge.test.ts`).
- Gasta **datos** de la ProcNet y créditos.
- **Reforjar:** volver a tirar un efecto del arma (eliges cuál; el coste sube con cada intento).
- **Subir de rareza** un arma (una vez por arma, caro).
- **Fabricar accesorios sueltos** de los que ya existen.
- Es el gran sumidero de recursos que falta. Puesto nuevo en la armería, bajo la entreplanta.

## 4. ✅ Gancho para quedar colgado (M–L)
- ✅ **Hecho (03/12):** si mantienes el botón del equipamiento (X / LB) tras lanzar el gancho, quedas atado con una cuerda que se recoge hasta 2 m.
  - Colgado te balanceas con el movimiento y disparas con ×1,5 de dispersión.
  - Al soltar el botón te sueltas con la inercia y +2,5 m/s hacia arriba; saltando, +5,5 m/s y un empujón hacia delante.
  - Pulsar sin mantener funciona como antes. Engancharse por encima de un borde te sube a él (sirve para trepar a la entreplanta).
  - Puntos altos del hall: las vigas del techo (cajas invisibles de impacto que también paran las balas).
  - Lógica en `src/game/grapple.ts` (tests en `tests/grapple.test.ts`); en `player.ts` solo se añade la cuerda: sin ella el movimiento es el de siempre.
  - **Rehecho al estilo Just Cause 2/3 (03/12, petición del usuario: «que te puedas enganchar en cualquier lado»):**
    - se engancha a cualquier malla visible y opaca a menos de 60 m (paredes, techo, suelo, cajas, adornos), en cualquier nivel, sin puntos de enganche;
    - no gasta cargas; te arrastra en línea recta hasta el punto (sin gravedad, hasta 26 m/s);
    - en pared o techo te quedas colgado: balanceo, disparo con ×1,5 de dispersión, mantener el botón recoge la cuerda, saltar te suelta con impulso y agacharte te deja caer;
    - si el punto está en el suelo, aterrizas allí; saltar durante el arrastre te lanza con la inercia (tirachinas);
    - si le das a un enemigo, lo atraes hacia ti;
    - la cuerda sale de la muñeca izquierda y el gancho clavado se queda mientras dura la cuerda;
    - el rayo contra toda la escena cuesta de 2,5 a 8 ms por enganche en el PC (1.369 mallas del hall); falta medirlo en el móvil.
- Hoy el equipamiento «gancho» te lleva hasta donde apuntas.
- **Nuevo:** si mantienes el botón al llegar, quedas colgado del punto: puedes disparar con penalización de precisión, balancearte y soltarte con impulso.
- Salas de la ProcNet y plantas de SHAFT// con puntos de enganche altos.
- La entreplanta del hall sirve para probarlo.

## 6. Efectos de arma y legendarias (L, por tandas)
- Unos 38 efectos de la lista larga (punto 20), en tandas de 8–10 con tests.
- Primero, la legendaria pedida: dispara esferas de energía de mucho daño y se sobrecalienta.
- ✅ **Hecha (03/12): «Sun Core / Núcleo Solar»**, firma L para pistola, revólver, subfusil, fusil y ametralladora (no escopeta ni francotirador).
  - Dispara esferas de energía (núcleo claro, halo magenta) a 34 m/s que estallan al impactar: ×2,4 del daño base al que toca (cabeza = crítico) y un estallido de 2,6 m con ×1,0 que cae hacia el borde. Rozar a un enemigo cuenta como impacto directo.
  - No gasta balas; cada esfera suma 15 % de calor (como mucho una cada 0,3 s). Al 100 % queda bloqueada 3 s. Se enfría al soltar el gatillo.
  - HUD: el porcentaje de calor sustituye a la munición y hay una barra de calor (también para las armas con la contrapartida «se sobrecalienta»), roja y parpadeando cuando está bloqueada.
  - Lógica en `src/weapons/effects.ts` (`SUNCORE`, tests en `tests/effects.test.ts`); vuelo e impacto en `gun.ts` (`spawnOrb`, `updateOrbs`).
- ✅ **Tanda 1 (03/12), 11 efectos** de las ideas aprobadas el 29/11 (habilidades de arma del punto 16 y legendarias del punto 20):
  - **A:** Calibre alto (+12 % daño, +15 % retroceso), Ejecutor (+30 % por debajo del 30 % de vida), Recarga táctica (−25 % de tiempo con balas en el cargador), Recuperación (+6 de vida por baja), Munición disruptora (+25 % contra máquinas).
  - **B:** Munición fragmentaria (los críticos sueltan 3 esquirlas del 30 %), Rastreador (marca 4 s: +15 % contra el marcado), Golpe pesado (+8 % y empuja).
  - **L:** Throwaway / Usar y tirar (al recargar lanzas el arma, que explota con más fuerza cuantas más balas le quedan; recarga un 40 % más rápida), Overcharge / Sobrecarga (2,5 s sin disparar: siguiente disparo ×3, eléctrico y atraviesa 3), Hoarder / Acaparador (cada baja suma una bala por encima del cargador, hasta +50 %).
  - Las otras dos legendarias de usar y tirar (lanzables ×3) quedan para otra tanda; reconocimiento y botín extra también.
- ✅ **Tanda 2 (04/12), 8 efectos:**
  - **A:** Culatazo rápido (+60 % cuerpo a cuerpo), Escáner (apuntar 0,5 s revela lo que tienes delante a 30 m durante 3 s, a través de las paredes), Botín extra (15 % de tirada de botín extra por baja).
  - **B:** Reconocimiento (las bajas revelan a los enemigos a 20 m durante 5 s), Doble gatillo (pistola, revólver, fusil y francotirador: dos disparos por pulsación al 60 %), Cañón al rojo (+2,5 % por disparo seguido, hasta +25 %).
  - **L:** Bloodhound / Sabueso (el arma lanzada al recargar rueda hasta el enemigo más cercano y explota) y Scatterbrain / Racimo (explota y suelta 4 cargas alrededor). Con «Usar y tirar» completan las tres de usar y tirar.
  - Los enemigos revelados llevan un rombo naranja sobre la cabeza que se ve a través de las paredes.
  - Descartados por ahora: subsónica y supresor de firma (el juego no tiene sistema de sigilo ni oído de enemigos).
- ✅ **Tanda 3 (04/12), 9 efectos** (de `.delegaciones/IDEAS_EFECTOS.md`):
  - **A:** Recarga de oportunidad (−20 % de tiempo con el cargador vacío), Residuo (las bajas cargan la súper un 1,5 %; un 4 % a la cabeza), Reflejos (al recibir daño, +15 % de cadencia 2 s), Parapeto (agachado: +10 % de daño y −20 % de retroceso).
  - **B:** Cabeza fría (las bajas a la cabeza rellenan medio cargador), Mina de bala (cada 8.º impacto planta una mina que detona a los 1,5 s), Ruptura (+6 % de daño recibido por pila, hasta 3, durante 4 s).
  - **L:** Quarry / Marca de presa (el primer enemigo que dañas queda marcado; abatirlo llena el cargador y da +30 % de daño 8 s) y Parting Shot / Recarga detonante (idea 45, pedida por el usuario: al recargar, el arma flota delante y dispara sola al enemigo visible más cercano 5 s y luego explota).
  - Cazador-asesino y Resonancia ya existían como legendarias de receta (`recipes.json`): no se duplican.
- Llevamos 28 de unos 38 efectos. **Aparcado el 04/12 por decisión del usuario** (se pasa a la cacería). Propuesta para cuando se retome:
  - Tanda 4: Cierre rápido, Pulso de salto, Cazador de élites, Doblete (A); Rebote de cargador, Cargador creciente, Modo por apuntado (B); Bumerán (L).
  - Tanda 5: Lluvia ácida, Modo de ruptura (B); una o dos de Cañón fantasma, Patas u Órbita (L).
  - Fuera por ahora: Escarcha y Quiebre del tiempo (estados de control pendientes), Pantalla de humo (la IA no tiene puntería por zonas), Prueba de talla y Tirada del destino (chocan con el nombre fijo y el guardado).

## 3. ✅ Cacería con clon (L–XL): distrito procedural (elegido el 03/12; hecho el 04/12)
- Un clon con tu arma, tu equipamiento y tu súper que te caza mientras tú lo cazas a él.
- **Idea del usuario (03/12):** una ciudad digital de mundo abierto. Opciones:
  - **A. Distrito de ciudad procedural (ELEGIDA):** unos 200 × 200 m de calles y edificios bajos con tejados accesibles (gancho), niebla digital que limita la vista a unos 80 m y terminales que revelan la posición del clon por pulsos. Gana quien abata al otro; hay extracción si vas perdiendo. Es asumible en el móvil.
    - **Ambientación (pedida el 03/12): a lo Blade Runner**, con diseño propio:
      - noche perpetua con lluvia y charcos que reflejan neones;
      - rascacielos que se pierden en la niebla y carteles holográficos gigantes con anuncios inventados;
      - vapor saliendo de rejillas, puestos callejeros con toldos y cables colgando;
      - todo «digital»: glitches en los hologramas y la lluvia como partículas de datos;
      - paleta: naranja de neón, cian y magenta sobre azul petróleo;
      - sin luces reales nuevas: emisivos, niebla y reflejos falsos.
    - **Hecho (04/12):** entrada «CITY//» en el menú de incursiones.
      - `src/game/districtgen.ts` (puro, con tests) genera el distrito: calles y avenidas, manzanas partidas en 1–3 edificios con callejones, anillo de torres, grafo de navegación con enlaces de gancho a los tejados, 5 terminales, extracción a más de 70 m y decorado.
      - `src/game/cloneai.ts` (puro, con tests) es el cerebro del clon: caza, combate, búsqueda, retirada y patrulla. Te localiza si te ve, si te oye disparar a menos de 55 m, con un pulso cada 24 s y cada vez que usas un terminal. Se retira por debajo del 35 % de vida, se regenera y usa la sobremarcha.
      - El clon lleva tu arma, con un daño por segundo igualado a unos 30, y una vida equivalente a unos 5 s de tu propio daño (entre 900 y 4.000). La puntería empeora con la distancia y si corres o saltas.
      - `src/game/clonehunt.ts` monta la escena y el bucle: lluvia, asfalto mojado, charcos, escaparates, rótulos de neón con reflejo, hologramas con glitch, vapor, puestos, cables, farolas, tejados con máquinas y antenas, y terminales y extracción con haces de luz.
      - Las luces globales y las de la cámara se atenúan durante la caza y vuelven al salir. Sin luces nuevas.
      - Recompensas: ganar da 400 + 10 × nivel créditos, 30 de datos y 600 de PE; extraer da 60 créditos. Si no tienes gancho, se te presta uno raro durante la caza.
      - Sondas a 960×470 y 1280×720: combate (te ve y dispara), terminal (revela 8 s), victoria, extracción y vuelta al menú, sin errores.
      - Rendimiento (04/12): de unas 860 a unas 190 llamadas de dibujo (materiales compartidos por parámetros, fusión también de los efectos estáticos y vapor en una malla instanciada); el paso simulado baja de 13,8 a 6,8 ms.
      - Pendiente: probar la muerte en partida real y medir en el móvil.
  - **B. Mundo abierto completo:** varios distritos con carga por zonas y tráfico de enemigos. Meses de trabajo y riesgo de rendimiento en el móvil.
  - **C. Dentro de las incursiones actuales:** el clon aparece en un mapa de la ProcNet. Es lo más barato, pero se pierde la idea de ciudad.
