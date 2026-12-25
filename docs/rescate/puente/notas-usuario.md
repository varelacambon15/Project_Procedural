# Notas del usuario en juego (F9) — seguimiento

Fuente: `[ruta local quitada]<fecha>\eventos.jsonl` (+ capturas `cap-*-nota.jpg`).
Estados: HECHO (commit) · EN CURSO (encargo) · COLA (asignado a alguien, sin empezar) · SIN ASIGNAR.

## Primera persona (lleva Claude, rama `sonnet/fpreg-claude-17-12`)
| Nota | Estado |
|---|---|
| Mano izquierda sube en inspección/recarga/bombeo | HECHO `43b036a2` (sin ver en juego) |
| Escopeta de cargador recarga como doble cañón | HECHO `35b262e0` |
| Armas pequeñas y lejanas (H5 Hound enana, etc.) | HECHO `8ebef276` (largas ×0,85 de distancia; sin ver en juego) |
| Agarre mal: PX-57, A7 Ironjaw, Thresher 33, 50ZR, MCF-151A, THLP-95-C, EJR-155 (mano del revés), 7037R (mano izquierda), dedos Behemoth | COLA Claude |
| WWT62 cámara dentro del arma al apuntar | COLA Claude |
| Puños deformes (pulgares, muñecas) | EN CURSO subagente Claude `sonnet/fp-punos` |
| Retroceso al apuntar: sube la mira de hierro pero no el arma; casi no hay retroceso real | EN CURSO subagente Claude `sonnet/fp-retroceso` |
| 48V: dedos de abajo desaparecen al disparar | COLA Claude |
| Animación al correr horrible | PRIORIDAD BAJA (19/12: el usuario dice que en general está bastante bien; pulir algún día) |
| Miras desalineadas: láser y óptica W748, LZ8; mira de hierro que tapa (ELL6537) | EN CURSO subagente Claude `sonnet/fp-miras` |
| «Optic vacío» aunque se ve una mira (W748, 7037R); PX-57 O sin mira de hierro y con óptica; quiere: o mira de hierro o miras desmontables | EN CURSO subagente Claude `sonnet/fp-miras` |
| Lanzagranadas bajo cañón: animación de uso/recarga (mano izq. en su gatillo) | COLA Claude |
| Granadas: animación fea, siempre la misma granada → solo mano lanzando | COLA Claude |
| Throwaway: al recargar se lanza, explota y se rematerializa en la mano | COLA Claude |
| Linterna demasiado intensa (Behemoth) | EN CURSO `sonnet/fp-retroceso` |

## Modelos de armas
| Nota | Estado |
|---|---|
| Rotas: AT-762, TSF-6845N (+mira), Finch 57-A, EJR-155, 48V, PC-10C («qué es eso de arriba», «gritos raros»), A7 Ironjaw («un palo») | EN CURSO E01 (diagnóstico) |
| Revólveres: cilindro y empuñadura pobres (Throwaway, Z-3000L, Behemoth base) → Blender | SIN ASIGNAR (tras E01) |
| Quitar asa rara de escopetas/ametralladoras (Boar 410) | SIN ASIGNAR |
| AK866: integrar mejor las piezas | SIN ASIGNAR |
| Hojas numeradas enviadas al usuario para que marque más | ESPERA usuario |

## Combate, enemigos, HUD (opencode)
| Nota | Estado |
|---|---|
| Barras de vida lejanas al aparecer | EN CURSO E02 |
| Enemigo de ProcNet llamado «dummy» | EN CURSO E02 |
| Número de escudo en HUD | EN CURSO E02 |
| Explosiones propias dañan al jugador | EN CURSO E02 |
| Inventario sube y baja solo | EN CURSO E03 |
| Gravity Well sin daño (atrae/ralentiza) · incendiaria con charco de fuego · Shock Harpoon más grueso · torreta de supresión menos daño | EN CURSO E04 (pausado por RAM; se moverá a este equipo) |
| Efecto explosivo baja cadencia en automáticas | HECHO `38444565` |
| Habilidad: revólveres púrpura+ disparan como escopeta | EN CURSO E05 |
| Feedback de impacto en cuerpos (retroceso/sonido sutil) | HECHO `sonnet/e09` (`d3c7dac2`); pendiente de integrar, no visto en juego |
| Cibersoldados con armas de balas (rifle, pistola, escopeta) en vez de rayos amarillos | EN CURSO E06 |
| Muerto en time stop queda suspendido con su pose (verificar: el código ya lo intenta) | HECHO `sonnet/e09` (`b0107814`): la física de los ragdolls se paraba con el tiempo; pendiente de integrar, no visto en juego |
| Torreta Warden se mueve, escapa y atraviesa paredes | HECHO `sonnet/e09` (`4cfd23f7`, aspecto en `8735f520`); pendiente de integrar, no visto en juego |
| Daño escopetas y revólveres pesados; alcance escopetas | EN CURSO E05 |
| Munición de reserva del lanzagranadas bajo cañón se regenera lento | EN CURSO E10 |
| Supers estilo Xenoverse/Sparking Zero/Jump Force; Seeker Swarm; Core Detonation en oleadas | SIN ASIGNAR (L) |
| Icono de granadas como Half-Life | EN CURSO E10 |
| Animación al abrir cápsulas (armaduras, granadas) | EN CURSO E10 |
| Icono de armadura cutre → el holográfico | RESCATADO `cca5c6f0` en `sonnet/holo` (falta integrar) |
| Heartbeat sensor montado en el arma; quitar icono de la izquierda; quitar minimapa y poner mapa de zona | EN CURSO E08 |
| Barra de vida: seguir puliendo | EN CURSO E08 |
| ProcNet: sin marcador de destino ni enemigos en minimapa | HECHO E07 (`450ff925`, `fe9acb52` en `sonnet/e07`; falta integrar y ver en juego el usuario) |
| Volver al lobby en vez de al SHAFT | HECHO E07 (`32e0895c` en `sonnet/e07`; falta integrar y ver en juego el usuario) |
| Sonido del time stop | HECHO `sonnet/e09` (`b0107814`, reloj que se para); pendiente de integrar, no oído en juego |
| Texturas «de juguete»; HUD con icono de arma duplicado; mira no transparente; «¿qué es esta sala?» | SIN ASIGNAR (notas de la mañana) |
| Le gusta: efecto visual del time stop, desmembramientos, disparar y lanzar granada a la vez | MANTENER |
| — | Pulir menú principal y pantalla de carga (19/12) | EN CURSO: encargo E11 |
| — | Separar el maniquí (solo campo de tiro) del resto de enemigos + plantilla: cibersoldado (pistola/smg), CQC (escopeta), asalto (ráfagas+granadas), cibergranadero (ballesta virotes explosivos lentos), élite (rifle+granadas), cibercapitán (pistola, habilidades, mini torretas, dirige escuadras); el Tirador se fusiona (19/12) | TERMINADO E12 (pendiente de revisión, 20/12) |

## Lista completa de pendientes (20/12, noche) — cruce de notas F9, LISTA_PENDIENTES.md y estado-proyecto
| Pendiente | Estado |
|---|---|
| Agarres y dedos envolviendo empuñadura y guardamanos (todas las clases); dedos de la 48V | EN CURSO: subagente Claude `sonnet/fp-dedos` |
| Encuadre de armas largas v2; agarres de cortas | ESPERA OK del usuario (`fp-largas`, `fp-cortas`) |
| Menú y pantalla de carga | EN CURSO E11 |
| Maniquí solo en el campo de tiro + 6 cibersoldados | TERMINADO E12 (pendiente de revisión) |
| Granadas: Gravity Well, charco de fuego, arpón, torreta | EN CURSO E04 |
| Animaciones: lanzagranadas bajo cañón y lanzar granada | EN CURSO E13 |
| Throwaway: lanzar, explotar, rematerializar | EN CURSO E14 |
| Armas rotas (ópticas en machine pistols, PC-10C SD, silenciador que grita, escopetas sin empuñadura, asa del Boar 410) | EN CURSO E15 |
| Revisión cruzada de E02-E10 y orden de integración | EN CURSO E16 |
| Conectar los 70 sonidos | EN CURSO E17 |
| VFX de combate (fogonazo, casquillos, trazadoras, impactos por material) | EN CURSO E18 |
| Miras metidas en la malla, mira no transparente, recarga del doble cañón | EN CURSO E19 |
| Equipamiento → granadas, 4.º slot y animación de activar | COLA E20 |
| Enemigos grandes caen hacia atrás; cortar ragdolls | COLA E21 |
| IA fases 2-3 y cuerpo a cuerpo en altura | COLA E22 |
| Supers espectaculares (Seeker Swarm, Core Detonation en oleadas) | COLA E23 |
| Texturas «de juguete» | COLA E24 |
| ProcNet etapas 4-10 (evaluar la rama procnet-e8) | COLA E25 |
| AK866 y piezas mal integradas | COLA E26 |
| Combo de puños de 3 golpes | COLA (tras aceptar los puños) |
| Revólveres: cilindro y empuñadura en Blender (Throwaway, Z-3000L, Behemoth) | COLA Blender (PC) |
| Equipamiento con modelos de Blender (dron, torreta, pilón, escudo, cúpula, mina, gancho) | COLA Blender (PC) |
| Armaduras de Blender por categoría y rareza (solo existe el piloto de la mediana) | COLA Blender (PC) |
| Personajes con esqueleto (mechas, soldado azul) y pasillos sci-fi | COLA Blender (PC) |
| Mano con volumen y suavizado reales | COLA (primera persona, Claude) |
| Diseño de armas: SPAS-12 sin variación, GB3, 3KB, Basilisk, K79-RB | COLA |
| Montura de raíl instalable; donantes M4A1, AK15, AR-15 Hera y LAM del MK23 | COLA |
| 4 legendarias de mecánica nueva; efectos A/B (~21 de ~38) | COLA |
| Fichas de súper cada 5 niveles y Spirit Nova (umbrales: DECIDE el usuario) | ESPERA usuario |
| Mobiliario del hall: radio, música local, TV con vídeo | COLA |
| Rendimiento en móvil con ~50 enemigos; prueba manual de salas pobladas | COLA |
| Probar el registro de sesión F10 | COLA |
| Icono holográfico de armaduras (`sonnet/holo`) y ~55 ramas terminadas sin integrar | ESPERA OK del usuario |
- (20/12) Al lanzar granadas/equipamiento el arma debe seguir viéndose, estilo Infinite Warfare (inclinada y algo baja, la mano izquierda lanza). NO ocultar el arma.
- (20/12) Texturas: en la medida de lo posible, mucho más detalladas y realistas en todo el juego (también salas de simulación).
- (22/12) Torreta de supresión: OK como está (3 objetivos). Fichas de súper: OK como está (una cada 5 niveles, súper al azar). Ramas del PC: integrar las buenas cuando vuelva el PC.
