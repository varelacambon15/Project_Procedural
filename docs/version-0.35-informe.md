# Versión 0.35

## Interfaz y armas
- HUD más pequeño y discreto: la vida pasa a una barra segmentada fina, la munición y el arma ocupan menos y los bloques se atenúan cuando no hacen falta.
- Pintura de las armas por materiales: acero, polímero y madera con su propio tono. El arma del título es la LINCE-7 y se ha quitado el texto de debajo.
- Montar un arma por primera vez cuesta menos: preparar el sombreado baja de 49 a 10 ms y crearla de 108 a 70 ms. Las 28 armas de control salen idénticas byte a byte. Medido en PC con perfil; falta medirlo en la consola.
- Animaciones de Astra: caída del arma según la altura e inspecciones nuevas. Fuera por aspecto: la carrera con puños (casi quieta) y el lanzamiento de granada (mano vacía).

## Aparatos
- Torretas y drones duran 30 s como máximo. Torreta remota: pulsar suelta o retoma el control; mantener la rompe.

## SHAFT//
- Cofres con llave, santuarios, seis condiciones de planta y enemigos con afijos.
- Cinco tiendas: proxy, armero, botica, cerrajero y mercado negro.
- Diez eventos mientras exploras: bonanza, rebajas, gravedad baja, objetivo marcado…
- Tres salas especiales: tragaperras, doble o nada y cofres cebo.
- Llegada del Purgador: silencio, apagón, se abre sola la cabina por la que viniste y sale andando; la música del estrato suena un 26 % más lenta y grave mientras está. Desde el apagón, la cabina de bajada sale en el plano.

- Armas inestables (desde el estrato 2: uno de sus efectos cambia al bajar) y corruptas (con la Codicia alta: +25 % de daño y cada cargador vacío sube la corrupción un punto). El truco se les quita al salir del pozo.

## ProcNet
- Los diez niveles de la etapa 1 se terminan con el robot de pruebas (221-336 s) sin atascos. El 1-10 es el que más aprieta: seis bajones de vida en una pasada.
- 1-10: la base del núcleo, con un jefe que se alimenta de tres circuitos.
- Cámaras que se rompen (1-2, 1-5 y 1-7), una cabina de curación con tres usos por nivel y tropa más variada del 1-2 al 1-9.
- Facciones: cada etapa y cada tema del Descenso tiene su gente.

## Verificado y sin verificar
- En el juego (navegador, sin tarjeta gráfica): tiendas, eventos, salas, condiciones, cofres y un santuario.
- Sin probar en ProcNet: rutas alternativas del 1-1 y del 1-5 al 1-10, y una segunda semilla con los enemigos nuevos.
- Sin ver: el acabado propio de las armas inestables (de momento solo se distinguen por su ficha), los tratos Peso y Ofrenda, el déjà vu con salas libres, el HUD táctil, y nada en la consola ni con mando físico. Los sonidos no se han escuchado.
- Tests con valores cambiados: `equipment` (legendaria ×1,55 en vez de ×2,1, por durar menos los aparatos), `i18n` (una clave retirada) y `vmvariants` (el subfusil ya alterna inspección).
