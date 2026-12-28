// Formato de los niveles hechos a mano de «Into the ProcNet» (datos, sin three). Un nivel es un LUGAR: se dibuja en planos de
// letras (1 carácter = 1 m) y cada letra es un sector con su suelo, su techo y su zona. Todo lo demás (escaleras, puertas, luces,
// muebles, enemigos y lo que pasa) son listas con coordenadas en metros sobre ese plano: x hacia el este, z hacia el
// sur (la columna y la fila del plano) e y hacia arriba. Lo monta `src/game/lugar/`.
import type { PropKind } from "../../game/props/catalog";

export interface Txt { es: string; en: string }
/** Lado hacia el que mira algo: n = −z, s = +z, e = +x, o = −x. */
export type Lado = "n" | "s" | "e" | "o";
export type V2 = readonly [number, number];
export type V3 = readonly [number, number, number];

/** Aspecto de una zona (muros, suelo y techo). Los conocen texturas.ts y vestido.ts. */
export type Muro = "panel" | "hormigon" | "azulejo" | "tecnico" | "nucleo" | "chapa" | "madera" | "yeso" | "alicatado";
export type Piso = "terrazo" | "tecnico" | "epoxi" | "vinilo" | "chapa" | "moqueta" | "pizarra";
export type Cielo = "placas" | "losa" | "vigas" | "nave" | "vidriera" | /** Al aire libre: no se pinta techo. */ "abierto";

/** Un sector del plano: todo lo que lleva la misma letra. */
export interface Sector { zona: string; suelo: number; techo: number; muro?: Muro; piso?: Piso; cielo?: Cielo; /** Borde del mundo: se pisa y se choca, pero lo que hay detrás no se pinta (es el cielo). */ borde?: boolean }
export interface Zona { nombre: Txt; muro: Muro; piso: Piso; cielo: Cielo; /** Luz de relleno [emergencia, con corriente]. */ ambiente: readonly [V3, V3]; /** Pilares cada tantos metros (0 = sin). */ pilar?: number; /** Colores propios: muro [bajo, alto], suelo y techo. */ tintes?: { muro?: readonly [number, number]; piso?: number; cielo?: number } }

export interface Escalera { /** Centro del primer peldaño, a ras del suelo de abajo. */ x: number; z: number; y0: number; y1: number; ancho: number; /** Hacia dónde sube. */ sube: Lado; zona: string; maciza?: boolean; /** Peldaños enmoquetados y pasamanos de madera. */ madera?: boolean }
/** Pasarela de rejilla: rectángulo a la altura `y`, con barandilla en los lados que se digan. */
export interface Pasarela { x0: number; z0: number; x1: number; z1: number; y: number; zona: string; baranda?: string; patas?: boolean }
export interface Baranda { x0: number; z0: number; x1: number; z1: number; y: number; zona: string; cristal?: boolean; madera?: boolean }
export interface Ventana { /** Plano del cristal: x fija (eje "x") o z fija ("z"). */ eje: "x" | "z"; en: number; a: number; b: number; y0: number; y1: number; zona: string; /** Malla de alambre en vez de cristal: se ve y se dispara a través. */ malla?: boolean; /** Se rompe de un tiro (y a través se ve y se oye). */ rompe?: boolean }

export type Cierre = "llave" | "corriente" | "otroLado" | "codigo" | "guion" | "hielo";
export interface Puerta {
  id: string; x: number; z: number; y: number; ancho: number; alto: number; /** Eje a lo largo del que corre la hoja. */ eje: "x" | "z"; zona: string;
  tipo?: "doble" | "cristal" | "carga" | "ascensor" | "panel" | /** Compuerta gruesa con cristal: tarda en abrirse y se ve a través. */ "estanca"; /** Las de tipo panel: con qué se disimula. */ aspecto?: "cuadro" | "libreria" | "armario" | "sumergido" | "vitrina" | "hielo" | "cuarto" | /** Muro que revienta al abrirse. */ "muro" | /** Derrumbe que cae cuando se cumple `sin`. */ "escombros"; /** Está abierta hasta que se cumple esta marca. */ sin?: string; /** Con `con` y `sin`: se abre con lo primero, se cierra con lo segundo y con esta otra marca vuelve a abrirse. */ vuelve?: string; /** Con `sin`: sigue abierta mientras estés en esta zona (para no quedarte fuera, sin otra ruta, si la cruzas mientras se cierra). */ salvo?: { x0: number; z0: number; x1: number; z1: number }; /** El que te sigue no la abre. */ refugio?: boolean; /** Muro flojo: se echa abajo a tiros, a golpes o con una carga. */ rompe?: boolean; /** Está abierta mientras se cumpla alguna de estas marcas (cierre `hielo`: se vuelve a cerrar). */ con?: string[]; /** Lo que la cierra; sin nada, se abre sola al acercarse. */ cierre?: Cierre; llave?: string; /** Lado desde el que se puede abrir una `otroLado`. */ desde?: Lado; rotulo?: Txt;
}
export interface Lampara {
  tipo: "louver" | "tubes" | "cage" | "bell" | "slab" | "bar" | "pendant" | "laylight" | "flood" | "bulkhead" | "sconce" | "beacon";
  x: number; y: number; z: number; zona: string; giro?: number; largo?: number; cuelga?: number; color: number; /** Fuerza de la luz (1 = una regleta de 3 m). */ k: number;
  /** Cuándo luce: con corriente (lo normal), en emergencia, o siempre. */ de?: "corriente" | "emergencia" | "siempre"; estado?: "flick" | "dead"; /** Solo ilumina (sin luminaria a la vista). */ oculta?: boolean; alcance?: number;
}
export interface Mueble { id: PropKind | PiezaId; x: number; z: number; y?: number; giro?: number; variante?: 0 | 1; zona: string; /** Luce siempre (`true`) o hasta que se da la corriente (`"antes"`: en los niveles que se quedan a oscuras). */ bateria?: boolean | "antes"; /** Sin colisión. */ blando?: boolean; accent?: number; /** Solo está cuando se cumple esta marca (adorno: sin colisión). */ con?: string; /** Solo se ve hasta que se cumple esta marca (su choque se queda: ahí queda lo que lo sustituye). */ hasta?: string }
/** Piezas propias de estos niveles (piezas.ts). */
export type PiezaId = "rack" | "capsula" | "mostrador" | "torno" | "columna" | "cuadro" | "caldera" | "bancos" | "cama" | "botiquin" | "ventilador" | "cofreMural" | "cajas" | "mesaMando" | "archivador" | "maleta" | "bandeja" | "conducto" | "tubos" | "arco" | "vallado" | "sangre" | "cascotes" | "manta"
  | "puesto" | "silla" | "sofa" | "mesaJuntas" | "jardinera" | "arbol" | "barra" | "mesaComer" | "libreria" | "camara" | "copiadora" | "bomba" | "tanque" | "estanteria" | "pale" | "boca" | "guias" | "transpaleta" | "estufa" | "nodo" | "nodoLuz" | "ramal" | "marcoEstanco" | "cubierta" | "compresor" | "criobancada" | "armarioFrio" | "armario" | "sumergido" | "vitrina" | "baterias" | "bateriasRotas" | "transformador" | "carga" | "cascote" | "derrumbe" | "panelNucleo" | "pilarNucleo" | "rejilla" | "carro" | "dovela" | "topera" | "ropero" | "cadena" | "mesaEmpalme" | "bobina" | /** Fundición: */ "chatarra" | "pacas" | "cuba" | "chasis" | "vagonBajo" | "cizalla" | "coches" | "mastil" | "ventanal" | "calderoFrio" | "horno" | "cuchara" | "cestaGrafito" | "canal" | "artesa" | "mirador" | "tensor" | "cucharaColgada" | "caballete" | "tornoTaller" | "taladro" | "campana" | "rodillo" | "barras" | "cajaGrua" | "fogones" | "mesaAcero" | "nevera" | "lavadora" | "ducha" | "bobinaAcero" | "botonera" | "hornoAlto" | "viaducto" | "calderoVia" | "lobo" | "escombro" | "agujas" | "tolva" | "filtroMangas" | "chimeneaMetal" | /** Cabina de curación, de espaldas a la pared (el sitio es el de la pared). */ "cabina" | /** Archivo (piezasarchivo.ts): */ "unidadCinta" | "maniqui" | "proyectorSala" | "mesaTaller" | "planero" | "sacas" | "mesaReparto" | "bocaCorreo" | "consolaCorreo" | "casillero" | "pieVolante" | "cajonera" | "gaveta" | "compacto" | "railes" | "mesaLectura" | "estanteSala" | "librero" | "fichero" | "mostradorSello" | "relojSala" | "bovedaPuerta" | "medidorRuido" | /** Armario de la reserva: hueco para un cofre, con persiana (vigilancia.ts). */ "reserva";
export interface Tramo { id: "bandeja" | "conducto" | "tubos" | "via" | "fibra" | /** Barras de cobre desnudas con sus aisladores. */ "barras"; x0: number; z0: number; x1: number; z1: number; y: number; zona: string; r?: number; n?: number; /** Lo que luce: `true` = solo hasta que se da `corriente`; `false` = solo con corriente (en `seApaga`, hasta que se corta); sin poner = siempre. */ antes?: boolean }
/** Vestido fino sin choque (adornos.ts): fachada, tapias, paredes y techos. `x`, `y`, `z` es el punto de la pared, del techo o del suelo del que sale. */
export type AdornoId = "recerco" | "visera" | "aire" | "bajante" | "cornisa" | "coronacion" | "pilastra" | "marquesina" | "acometida" | "rejillaMuro" | "parabolica" | "antena" | "columnata" | "contrafuerte" | "albardilla" | "farola" | "registro" | "corcho" | "pizarra" | "cuadro" | "reloj" | "radiador" | "hidrante" | "pasamanos" | "estante" | "canaleta" | "mando" | "extintorMural" | "percha" | "estor" | "detector" | "aspersor" | "difusor" | "salida" | "alfombra" | "papeles" | "tuberiaTecho";
export interface Adorno { id: AdornoId; x: number; y: number; z: number; giro?: number; w?: number; h?: number; v?: number; zona: string }
/** Cuerpo alto que sigue por encima de lo que se pisa (remate.ts): planta, altura a la que empieza y cuántas plantas más tiene. */
export interface Remate { x0: number; z0: number; x1: number; z1: number; y: number; plantas: number; alto: number; tinte: number; semilla: number; luz: V3 }
/** Agua que sube y baja en un rectángulo: `y` es su altura al empezar y `fondo` el suelo que tapa. */
export interface Balsa { id: string; zona: string; x0: number; z0: number; x1: number; z1: number; y: number; fondo: number; color?: number; /** Hasta dónde bailan sus reflejos fuera del borde (m). */ halo?: number }
/** Cinta transportadora a ras de `y`: lleva a quien la pise y, si `bultos`, carga que tapa y se mueve. Anda cuando se cumple `con`. */
export interface Cinta { id: string; zona: string; x0: number; z0: number; x1: number; z1: number; y: number; hacia: Lado; v: number; con?: string; bultos?: boolean }
/** Brazo robot que cuelga de un raíl (a lo largo de z, a la altura `y`) y va de estante en estante cambiando cartuchos. Adorno: no choca. */
export interface Brazo { zona: string; x: number; y: number; z0: number; z1: number; techo: number; /** Dónde se para: z, altura de la pinza y hacia qué lado. */ paradas: readonly (readonly [number, number, "e" | "o"])[]; /** Hasta dónde llega la pinza desde el centro (m). */ alcance: number; con?: string }
/** Vagoneta que rueda hacia el este por su vía y lleva a quien se suba. */
export interface Vagoneta {
  id: string; zona: string; /** Centro al empezar. */ x0: number; z: number; largo: number; ancho: number; /** Altura del suelo. */ alto: number; v: number;
  /** Hasta dónde puede rodar según las marcas (vale lo más lejos que se cumpla). */ topes: { con?: string; hasta: number }[]; /** Solo anda con quien juega encima… */ monta?: boolean; /** …salvo con esta marca. */ sola?: string;
  /** No pasa de `d` metros por delante de esa otra vagoneta (o de quien juega, si va más adelantado). */ tras?: { id: string; d: number; con?: string }; /** Con esta marca va a esta otra velocidad. */ lenta?: [string, number];
  /** Lo que lleva encima: x y z desde su centro, y desde su suelo. */ carga: Mueble[]; variante?: 0 | 1; /** Faro delantero. */ faro?: boolean; /** Sucesos al pasar su centro por una x. */ al?: { x: number; al: Efecto[] }[];
  /** Quien va subido se baja al pararse en `en`; a los `busca` segundos va a por quien juega y a los `suelta` pasa `al` aunque siga vivo. */ huye?: { en: number; busca: number; suelta: number; al: Efecto[] };
}
/** Lo que mueve una grúa: `piezas` con x y z desde su centro y altura desde su base. Va al último de sus `sitios` cuya marca se cumpla (el primero, donde empieza). */
export interface Carga { id: string; piezas: Mueble[]; w: number; h: number; d: number; sitios: { con?: string; /** Centro y altura de la base. */ en: V3; /** Se queda colgada ahí (no se suelta). */ cuelga?: boolean; /** La primera vez que llega. */ al?: Efecto[] }[]; /** Va llena de caldo: lo que chorrea mientras viaja arde en estos metros a la redonda. */ caldo?: number; /** Colgada y con la marca `con`, se vuelca hacia ese lado en `s` segundos; al caer el caldo pasa `al`. */ vuelca?: { con: string; hacia: Lado; s: number; al: Efecto[] }; /** Se anda por encima (un puente). */ pisa?: boolean }
/** Puente grúa: rueda entre dos carriles a lo largo de z (en x0 y x1, a la altura `y`) y lleva sus cargas adonde digan las marcas, de una en una y avisando. */
export interface Grua { id: string; zona: string; x0: number; x1: number; z0: number; z1: number; y: number; /** Sin esta marca no se mueve. */ con?: string; /** Con esta acaba lo que tiene entre manos y se para. */ para?: string; /** Metros por segundo. */ v?: number; /** Lo mismo al izar y al bajar (4,2 si no se dice). */ iza?: number; cargas: Carga[] }
/** Mesa de rodillos (a lo largo de x) por la que pasa una plancha al rojo (laminador.ts). `cajas`: x de cada caja de laminación, que tapa la mesa. */
export interface Laminador { id: string; zona: string; x0: number; x1: number; z0: number; z1: number; y: number; hacia: "e" | "o"; v: number; largo: number; /** Segundos de calma entre plancha y plancha (y 1,9 de aviso). */ cada: number; cajas: number[]; con?: string; /** Con esta marca deja de entrar plancha. */ para?: string; /** Con esta marca pasan más seguidas. */ prisa?: { con: string; cada: number } }
/** Escoria que se vuelca cuando se cumple `con` (escoria.ts): llena la caja de `fondo` a `y`, quema, hace costra y queda firme. */
export interface Escoria { id: string; zona: string; x0: number; z0: number; x1: number; z1: number; fondo: number; y: number; con: string; /** De dónde cae: la boca de la tolva o, con `caldero`, el centro de su vagón a ras de carril. */ boca: V3; /** Hacia dónde vuelca el caldero (la vía va a lo largo de x). */ caldero?: "n" | "s"; /** El vagón no está hasta que se cumple esta marca. */ llega?: string; /** Cae en llano y queda de parapeto: no es paso. */ parapeto?: boolean; /** No se enfría nunca: suelo que se pierde. */ eterna?: boolean }
/** Corriente de aire que llena una caja (aire.ts): sube hasta `y1` o empuja hacia un lado, seguida o a rachas (que avisan). */
export interface Corriente { id: string; zona: string; x0: number; z0: number; x1: number; z1: number; y0: number; y1: number; hacia: Lado | "arriba"; /** Metros por segundo. */ v: number; con?: string; sin?: string; /** Segundos de calma, de aviso y de viento. */ rachas?: { calma: number; aviso: number; dura: number }; /** Radio del ventilador del que sale (0 = sin él: al aire libre). */ boca?: number; /** Mangas de viento: enseñan la racha. */ manga?: V3[]; /** Las que suben: de dónde se entra y dónde se sale (para los caminos de las pruebas). */ sale?: [V3, V3] }
/** Humo que llena una caja y tapa la vista a los dos bandos. */
export interface Humo { zona: string; x0: number; z0: number; x1: number; z1: number; y0: number; y1: number; color?: number; con?: string; sin?: string }
/** Torno que labra lo que se le lleva (torno.ts): `trabajos`, la marca con la que llega cada material; segundos de cada pieza y de la última; `al[i]`, lo que pasa al empezar la i-ésima, y `fin` al acabarlas. */
export interface Torno { id: string; zona: string; x: number; y: number; z: number; giro: number; trabajos: string[]; colores: number[]; dura: number; ultima: number; al: Efecto[][]; fin: Efecto[] }
/** Horno eléctrico: la pieza `horno` va en `muebles`; aquí, sus electrodos, su resplandor y la marca que lo para. */
export interface Horno { id: string; zona: string; x: number; y: number; z: number; para: string }
/** Cadena de moldes a ras de `y` que lleva a quien la pise y vuelve por debajo (cadena.ts). `patron`, molde a molde: `C` con caldo (quema hasta que se enfría), `f` vacío, `l` con lingotes que tapan. */
export interface Cadena { id: string; zona: string; x0: number; z0: number; x1: number; z1: number; y: number; hacia: Lado; v: number; patron: string; /** Está parada hasta que se cumple… */ con?: string; /** …y mientras tanto lleva esto otro, que se enfría al arrancar. */ antes?: string }
/** Hornos que funden por turnos (hornos.ts). Mientras uno funde se cumple `funde:<id>`, ciega a quien lo mira y tapa el ruido. */
export interface Hornos { lista: Horno[]; /** Segundos de aviso, de fusión y de calma. */ ritmo: readonly [number, number, number]; /** Hasta dónde llega su luz (la nave, sin los cuartos). */ caja?: { x0: number; z0: number; x1: number; z1: number } }
/** Mueble que corre por su raíl (corredera.ts): va al último de sus `sitios` (centro y base) cuya marca se cumpla. `piezas`, desde su centro y su base. */
export interface Corredizo { id: string; zona: string; piezas: Mueble[]; w: number; h: number; d: number; sitios: { con?: string; en: V3 }[]; /** Metros por segundo. */ v?: number; /** Avisa antes de moverse y acaba con quien se quede entre él y lo de al lado. */ aplasta?: boolean; /** Volantes que giran al correr: x, y, z desde su base y giro. */ volantes?: [number, number, number, number][] }
/** El sitio cuenta el ruido de quien juega (silencio.ts). Lleno: marca `persianas` y sale la siguiente guardia; al caer esta (o a los 28 s) se abre. */
export interface Silencio { /** Marca con la que empieza a contar. */ desde?: string; /** Marca con la que deja de contar. */ hasta: string; /** Encuentros, por orden: gastados todos, el ruido ya no cuenta. */ guardias: string[]; /** Reloj de pared: con la marca `con` da cuatro campanadas, lo llena él solo y sale `guardia`. */ reloj: { con: string; guardia: string; x: number; z: number }; /** Pilotos de cada pieza `medidorRuido`. */ medidores: { x: number; y: number; z: number; giro: number; zona: string }[] }
/** Cápsula que viaja por un tubo (correo.ts). Sale al cumplirse `con` (la marca se gasta) y al llegar hace `al`; una bomba revienta a `r` metros. */
export interface Envio { id: string; con: string; via: V3[]; carga: "bomba" | "tarjeta"; /** Metros por segundo. */ v?: number; r?: number; /** Dónde revienta, si no es en la boca. */ golpe?: V3; al?: Efecto[]; /** Segundos que aguanta en la bandeja (con la marca `en:<id>`) antes de reventar… */ espera?: number; /** …si no se la devuelve con esta marca: entonces revienta en la salida y hace `al`. */ devuelve?: string }
/** Correo neumático: tubos a la vista, lo que viaja por ellos y quien manda bombas mientras le quede alguien junto a la salida. */
export interface Correo { tubos: { zona: string; via: V3[]; /** Altura del techo del que cuelga. */ techo?: number }[]; envios: Envio[]; ataques?: { con: string; sin?: string; cada: number; primero?: number; envios: string[] }[] }
/** Lo que enseña un proyector mientras se cumple `con` (proyeccion.ts): suelos y muebles que se pisan y paran balas. `foco` es la lente y `hacia`, adonde alumbra. */
export interface Proyeccion { id: string; zona: string; con: string; suelos: { x0: number; z0: number; x1: number; z1: number; y: number }[]; muebles?: Mueble[]; foco: V3; hacia: V3 }
/** Brazo que lee lo que hay en un pasillo (lector.ts), de punta a punta de `eje`. Si te lee: marca `leido:<id>` unos segundos, todos se enteran y sale el siguiente encuentro de `acude`. */
export interface Lector { id: string; zona: string; eje: "x" | "z"; x0: number; z0: number; x1: number; z1: number; y: number; /** Altura del raíl y del techo. */ alto: number; techo: number; v?: number; /** Parte del recorrido en la que empieza. */ desde?: number; /** Marca que lo apaga. */ sin?: string; acude?: string[]; /** Cuerpo de pega que lo entretiene. */ cebo?: { con: string; desde: V3; en: V3 } }
/** El que te sigue por todo el nivel (caza.ts). */
export interface Cazador { /** Encuentro (de uno) que lo trae. */ encuentro: string; /** Marca con la que empieza a buscarte. */ desde: string; /** Sitios por los que ronda. */ puntos: V3[]; /** Adónde se va malherido. */ refugios: V3[]; /** Metros por segundo: de ronda, si ha oído algo, si te ve. */ vel: readonly [number, number, number]; /** Segundos que tarda en volver. */ cura: number; /** Parte de la vida que aguanta antes de irse. */ aguanta: number }
/** Cosa que suena y lo atrae. */
export interface Reclamo { id: string; tipo: "monitor" | "maquina"; x: number; y: number; z: number; mira: Lado; zona: string; /** Metros a los que se oye. */ r: number; /** Segundos encendida. */ dura: number }
/** Fuego en un rectángulo, chorro de vapor de una rejilla o arco eléctrico entre dos puntos: hace daño mientras se cumpla `con` y no `sin`. */
export interface Peligro { tipo: "fuego" | "arco" | "vapor"; zona: string; x0: number; z0: number; x1: number; z1: number; y: number; /** El otro borne del arco. */ y1?: number; /** Suelo desde el que alcanza el arco. */ suelo?: number; con?: string; sin?: string; /** El arco salta cada tantos segundos… */ cada?: number; /** …y dura estos. */ dura?: number }
/** Quien te sigue de tu parte: dispara a lo que ve y nadie puede matarla. Con los dos en `hasta` se cumple `marca`. */
export interface Acompana { tipo: string; x: number; y: number; z: number; mira: Lado; zona: string; hasta: V3; marca: string }
/** El jefe y lo que lo alimenta. No sale del círculo de radio `r`. */
export interface JefeSala { encuentro: string; x: number; z: number; r: number; /** Por cuánto se multiplica su vida. */ vida?: number; /** En orden: tira de uno (`vivo`) y pide el siguiente al bajar a esa parte de vida (`hasta`). Cortarlo (`corte`) lo aturde y le hace el doble de daño unos segundos; no hace falta para matarlo. */ circuitos: { vivo: string; corte: string; /** Borne de donde le llega. */ en: V3; hasta: number; al?: Efecto[] }[]; /** Sin circuitos: lo que cambia al bajar a esa parte de vida (la primera, `hasta: 1`), y con qué ataca desde entonces además de con sus armas. */ fases?: { hasta: number; ataques: ("onda" | "embiste" | "brasas")[]; al?: Efecto[] }[] }
/** Persona a la que se libera: espera de rodillas y, con la marca, se va por su pie. */
export interface Rehen { tipo: string; x: number; y: number; z: number; mira: Lado; zona: string; libre: string; hasta: V3 }
/** Calor: dentro de `radio` se recupera vida y se funde la escarcha. */
export interface Estufa { x: number; y: number; z: number; zona: string; radio: number; /** Encendida mientras se cumpla alguna de estas marcas (sin nada, siempre). */ con?: string[]; /** Se turna con otras: mientras dura la marca, la `i` de `n`, `cada` tantos segundos. */ turno?: { con: string; cada: number; n: number; i: number }; /** Calienta la sala entera (sin aparato a la vista). */ sala?: boolean }
/** Montacargas abierto: suelo que sube y baja por su pozo. */
export interface Plataforma {
  id: string; zona: string; x0: number; z0: number; x1: number; z1: number; /** Altura al empezar. */ y: number; /** La de abajo (algo más que el suelo del pozo). */ suelo: number; /** Alturas en las que se para, además de abajo. */ paradas: number[]; baranda?: string; /** Lo que lleva encima (con `y` 0 = su suelo). */ carga?: Mueble[];
  /** Hasta dónde sube solo a quien se monta, según las marcas (vale la última que se cumpla). */ auto?: { con: string; a: number }[];
}
export interface Letrero { texto: Txt; sub?: Txt; x: number; y: number; z: number; mira: Lado; ancho: number; alto: number; zona: string; estilo: "placa" | "letras" | "aviso" | "suelo" | "nota"; color?: string; /** Lo que pone en grande es un número o una sigla. */ fuerte?: boolean }
/** Raya de guía pintada en el suelo, como las de un hospital: del color del sitio al que lleva. */
export interface Raya { puntos: V2[]; y?: number; color: number; ancho?: number; zona: string }

export type Efecto =
  | { hacer: "abrir" | "cerrar"; puerta: string } | { hacer: "llave"; id: string } | { hacer: "corriente" }
  | { hacer: "encuentro"; id: string } | { hacer: "paso"; id: string } | { hacer: "cumple"; tipo: "chase" | "precision" | "clear" | "defend" | "survive" | "hack" | "retrieve" | "eliminate" | "destroy" | "power" | "rescue" | "sabotage" | "escort" | "boss" }
  | { hacer: "tras"; /** Segundos que se espera. */ s: number; al: Efecto[] } | { hacer: "revienta"; en: V3; r: number; dano?: number }
  | { hacer: "agua"; id: string; /** [altura, segundos] una tras otra. */ fases: readonly (readonly [number, number])[] }
  | { hacer: "plataforma"; id: string; a: number; /** Segundos que tarda. */ s: number; /** Al llegar. */ al?: Efecto[] }
  | /** Pone una marca y quita las que la contradicen. */ { hacer: "elige"; marca: string; quita: string[] } | { hacer: "arde"; id: string } | /** Golpe que se oye a `r` metros. */ { hacer: "ruido"; en: V3; r: number } | /** Enciende (o apaga) un reclamo. */ { hacer: "reclamo"; id: string } | /** El que te sigue ya no se retira. */ { hacer: "duelo" } | { hacer: "vida"; n: number } | { hacer: "marca"; id: string } | { hacer: "ganar" } | { hacer: "quita"; ids: string[] } /** Pone la siguiente de estas marcas y quita las demás. */ | { hacer: "turna"; marcas: string[] }
  /** Torretas de un encuentro: dejan de disparar, o pasan a dispararles a ellos. */ | { hacer: "torretas"; id: string; modo: "apagadas" | "aliadas" } | { hacer: "sonido"; id: "golpe" | "cerrojo" | "alarma" | "chapa" };
/** Cosa que se usa con la tecla de acción. */
export interface Aparato {
  id: string; x: number; y: number; z: number; mira: Lado; zona: string; /** Texto del aviso en pantalla. */ usar: Txt; /** Lo que se ve cuando aún no se puede. */ falta?: Txt;
  /** Condiciones: llaves o marcas que hacen falta. */ necesita?: string[]; al?: Efecto[]; /** Se puede usar cuantas veces se quiera (una palanca queda abajo mientras se cumple esta marca). */ repite?: string; /** Se puede usar estas veces, y se ve cuántas quedan. */ usos?: number; /** Va montado en un montacargas (y se usa cuando está a esa altura). */ en?: string; forma?: "terminal" | "pared" | "palanca" | "tarjeta" | "tarjetaV" | "botiquin" | "panel" | "valvula" | "volante" | "bateria" | "llave" | "cizalla" | "cadena" | "detonador" | "nada"; radio?: number;
}
export interface Enemigo { tipo: string; x: number; z: number; y?: number; mira?: Lado; /** Ronda hasta este punto mientras no sabe que estás. */ ronda?: V2; /** Segundos de retraso desde que empieza el encuentro. */ tras?: number; /** Va subido en esta vagoneta (en el sitio que ocupa al nacer) hasta que llega al final de su vía. */ en?: string; /** No se mueve de su sitio (tirador apostado) y ve de lejos: metros. */ fijo?: number; /** Apostado en una ventana: ve hasta estos metros, rompe el cristal al descubrirte y deja el sitio si te metes dentro o lo hieres. */ asoma?: number }
export interface Encuentro { id: string; zona: string; /** Ya están ahí al empezar el nivel, sin saber que has llegado. */ puesto?: boolean; tropa: Enemigo[]; al?: Efecto[] }
/** Cámaras que mandan sobre una zona: si una te ve, llega `refuerzo` (una vez); rotas todas, se cumple la marca `id` y se abre la reserva. */
export interface Vigilancia { id: string; camaras: { /** Sitio en la pared. */ x: number; y: number; z: number; mira: Lado; /** Centro de lo que barre. */ hacia: V3; /** Altura del suelo que alumbra. */ suelo?: number; /** Cuánto gira a cada lado (rad). */ barre?: number; zona: string; /** Monitor que daba su imagen. */ monitor?: number }[]; refuerzo: string; /** Sitio en la pared de su armario (pieza `reserva`, con un cofre `con: id`). */ reserva?: { x: number; z: number; y?: number; mira: Lado; zona: string } }
/** Pantalla con lo que ve una cámara del nivel, en directo. */
export interface Pantalla { x: number; y: number; z: number; mira: Lado; ancho: number; alto: number; zona: string; camara: { x: number; y: number; z: number; hacia: V3; /** Zona donde está la cámara. */ zona: string; fov?: number } }
/** Suceso al pisar un rectángulo por primera vez (si se cumplen las condiciones). */
export interface Disparador { id: string; x0: number; z0: number; x1: number; z1: number; y0?: number; y1?: number; necesita?: string[]; al: Efecto[] }
/** Lo que hay que hacer ahora (panel y marcador). */
export interface Paso { id: string; texto: Txt; /** Punto que señala el mapa. */ en: V3; salida?: boolean; /** Se cuenta en pantalla cuántas de estas marcas hay («1/3»). */ cuenta?: string[]; /** Metas en cualquier orden: se señala la primera cuya marca falte (si lleva una tercera, solo cuando esa se cumpla; antes, `en` y el texto `espera`). */ metas?: [string, V3, string?][]; espera?: Txt; /** Hay que buscarlo: el mapa no dice dónde está. */ busca?: boolean }

export interface Nivel {
  id: string; ancho: number; fondo: number;
  /** Alturas de suelo de cada planta, para el mapa (sin ellas: 0, 2 y 5,9). */ alturas?: readonly number[]; /** Muebles, cristales y puertas se rompen. */ rompible?: boolean; /** Solo se rompen los enseres (mesas, cajas, taquillas…) y los cristales flojos: la obra y las puertas aguantan. */ enseres?: boolean; /** Sol o luna: hacia dónde está, color y fuerza (con sombra). */ sol?: { hacia: V3; color: number; k: number }; /** Cielo (sky.ts) en vez de un fondo liso. */ cielo?: string; /** Cómo se llama el sitio y qué hay que hacer (sale al llegar). */ nombre?: Txt;
  /** Plantas dibujadas (la primera, la baja). Espacio y punto = macizo o vacío en esa planta. */ plantas: string[][];
  leyenda: Record<string, Sector>; zonas: Record<string, Zona>;
  inicio: { x: number; y?: number; z: number; mira: Lado }; niebla: { color: number; cerca: number; lejos: number };
  escaleras: Escalera[]; pasarelas: Pasarela[]; barandas: Baranda[]; ventanas: Ventana[]; puertas: Puerta[]; lamparas: Lampara[]; muebles: Mueble[]; tramos: Tramo[]; letreros: Letrero[]; rayas?: Raya[]; adornos?: Adorno[]; remate?: Remate;
  /** Suciedad pintada en el suelo: mancha, grieta, charco seco o quemado. */ manchas: { tipo: "stain" | "crack" | "puddle" | "scorch"; x: number; z: number; y?: number; w: number; d: number; giro?: number; zona: string }[];
  /** Lo que pasa, una sola vez, en cuanto se cumplen todas sus condiciones (cosas que se hacen en cualquier orden). */ juntos?: { necesita: string[]; al: Efecto[] }[];
  /** La luz va al revés: se empieza con corriente y `corriente` la corta. */ seApaga?: boolean;
  /** Bajo cero: lejos de una estufa no se recupera vida y todo tiene escarcha. */ estufas?: Estufa[]; /** Niebla helada a ras de suelo. */ bruma?: { zona: string; x0: number; z0: number; x1: number; z1: number; y: number }[];
  caza?: Cazador; reclamos?: Reclamo[]; rehen?: Rehen; peligros?: Peligro[]; acompana?: Acompana; jefe?: JefeSala;
  aguas?: Balsa[]; vagonetas?: Vagoneta[]; /** Sitios a los que solo se llega de un salto: [desde, hasta] (para el mapa de caminos de las pruebas). */ saltos?: [V3, V3][]; cintas?: Cinta[]; brazos?: Brazo[]; plataformas?: Plataforma[]; gruas?: Grua[]; hornos?: Hornos; silencio?: Silencio; corredizos?: Corredizo[]; correo?: Correo; lectores?: Lector[]; proyecciones?: Proyeccion[]; cadenas?: Cadena[]; /** Trenes de laminación. */ laminadores?: Laminador[]; escorias?: Escoria[]; corrientes?: Corriente[]; humos?: Humo[]; tornos?: Torno[]; /** Lo que se ve más allá del borde (horizonte.ts). */ horizonte?: "fundicion";
  aparatos: Aparato[]; encuentros: Encuentro[]; disparadores: Disparador[]; pasos: Paso[];
  /** Terminal que hay que mantener: se cuenta dentro de `radio`. */ mantener?: { x: number; y: number; z: number; radio: number; /** Segundos (si no los pone el objetivo). */ dura?: number; /** Objetivo mientras se está fuera del montacargas. */ fuera?: Txt; /** Al acabar (si no, lo del 1-1). */ al?: Efecto[]; /** Balsa que se vacía mientras se aguanta: [id, altura final]. */ vacia?: readonly [string, number]; /** Refuerzos: segundos aguantados → encuentro. */ olas: [number, string][] };
  /** Otro rato que aguantar, después del primero (marcas `copia2` → `copiado2`). */ mantener2?: Nivel["mantener"];
  cofres: { id: string; x: number; z: number; y?: number; giro?: number; zona: string; /** Cerrado hasta que se cumpla esta marca. */ con?: string }[]; vigilancia?: Vigilancia[]; /** Dónde nace la onda al volver la corriente. */ foco: V2;
  /** Monitores en directo. */ pantallas?: Pantalla[]; /** Cómo se llama cada llave (sale al cogerla y en la puerta que abre). */ llaves?: Record<string, Txt>;
  /** Segundos del desafío «termina en menos de…», si toca: el del generador está pensado para salas en fila. */ contrarreloj?: number;
}
