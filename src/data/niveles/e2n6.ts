// Etapa 2 · Nivel 6. Taller mecánico, vestuarios y comedor. Nivel tranquilo y vertical: el puente grúa está averiado y hay un caldero de
// treinta toneladas delante de la salida. El torno puede hacer las tres piezas que faltan si se le lleva material, y el material está
// repartido por tres plantas (una barra bajo llave, la campana de bronce del comedor y un rodillo que baja en el montacargas). Se carga
// en cualquier orden y se sigue buscando mientras labra; con el último, el ruido los trae a todos.
import { Lienzo, T } from "../../game/autor/lienzo";
import type { Lampara, Mueble, Nivel } from "./tipos";

const PI = Math.PI, E = PI / 2, O = -PI / 2, N = PI, S = "siempre" as const;
const FOCO = 0xe6eef4, SODIO = 0xffb068, ROJA = 0xff5238, VERDE = 0x7fe0a0, PAPEL = 0xf4f3ee, CALIDA = 0xffd9a8, TECHO = 15;
/** Vestuarios (y galería de la nave) y comedor. */
const P1 = 4.2, P2 = 8.4;

const z = new Lienzo(60, 68, 3, "e2-l6", {
  inicio: { x: 20, z: 63, mira: "n" }, niebla: { color: 0x201c18, cerca: 32, lejos: 110 }, foco: [20, 34], alturas: [0, P1, P2], contrarreloj: 540, nombre: T("Taller mecánico", "Machine shop"),
});
const n = z.n, r = (x0: number, z0: number, x1: number, z1: number) => ({ x0, z0, x1, z1 }), s = (zona: string, suelo: number, techo: number) => ({ zona, suelo, techo });
n.zonas = {
  taller: { nombre: T("Taller mecánico", "Machine shop"), muro: "chapa", piso: "epoxi", cielo: "nave", tintes: { muro: [0x3f5450, 0x86897e], piso: 0x6b675f, cielo: 0x3c3b38 }, ambiente: [[0.12, 0.112, 0.1], [0.22, 0.215, 0.205]] },
  acceso: { nombre: T("Paso desde laminación", "Way from the rolling mill"), muro: "hormigon", piso: "chapa", cielo: "losa", tintes: { muro: [0x5a4a40, 0x7c7266], piso: 0x55524d }, ambiente: [[0.1, 0.08, 0.065], [0.18, 0.16, 0.14]] },
  almacen: { nombre: T("Almacén de material", "Stock room"), muro: "hormigon", piso: "epoxi", cielo: "losa", tintes: { muro: [0x66767e, 0xa8acaa], piso: 0x767774 }, ambiente: [[0.1, 0.1, 0.1], [0.2, 0.2, 0.2]] },
  compresores: { nombre: T("Sala de compresores", "Compressor room"), muro: "hormigon", piso: "epoxi", cielo: "losa", tintes: { muro: [0x8a7048, 0xb0a898], piso: 0x7a746c }, ambiente: [[0.1, 0.09, 0.075], [0.2, 0.185, 0.165]] },
  escalera: { nombre: T("Escalera", "Stairwell"), muro: "hormigon", piso: "epoxi", cielo: "losa", tintes: { muro: [0x3f5a52, 0x9a978c], piso: 0x6a6862 }, ambiente: [[0.1, 0.1, 0.095], [0.21, 0.21, 0.2]] },
  vestuario: { nombre: T("Vestuarios", "Locker room"), muro: "azulejo", piso: "vinilo", cielo: "placas", tintes: { muro: [0x4f7a78, 0xb4b8ae], piso: 0x7a7c78 }, ambiente: [[0.11, 0.115, 0.11], [0.23, 0.24, 0.235]] },
  duchas: { nombre: T("Duchas y lavandería", "Showers and laundry"), muro: "alicatado", piso: "terrazo", cielo: "placas", tintes: { muro: [0x8fa8a4, 0xc0c4bb], piso: 0x868983 }, ambiente: [[0.11, 0.12, 0.12], [0.24, 0.255, 0.255]] },
  comedor: { nombre: T("Comedor", "Canteen"), muro: "yeso", piso: "terrazo", cielo: "placas", tintes: { muro: [0xa8763c, 0xc6bda8], piso: 0x8b8476 }, ambiente: [[0.13, 0.11, 0.085], [0.26, 0.235, 0.195]] },
  cocina: { nombre: T("Cocina", "Kitchen"), muro: "alicatado", piso: "terrazo", cielo: "placas", tintes: { muro: [0xb0b0a6, 0xd0cec2], piso: 0x7d7a72 }, ambiente: [[0.12, 0.115, 0.105], [0.25, 0.245, 0.23]] },
  salida: { nombre: T("Paso a la planta de humos", "Way to the fume plant"), muro: "hormigon", piso: "chapa", cielo: "losa", tintes: { muro: [0x5a4a40, 0x7c7266], piso: 0x55524d }, ambiente: [[0.1, 0.09, 0.08], [0.18, 0.165, 0.15]] },
};

// ---------- La planta ----------
z.pinta(0, r(4, 8, 38, 56), s("taller", 0, TECHO)); z.pinta(0, r(15, 57, 25, 66), s("acceso", 0, 4)); z.pinta(0, r(18, 56, 22, 57), s("acceso", 0, 3.2)); z.pinta(0, r(13, 1, 27, 7), s("salida", 0, 4.4)); z.pinta(0, r(18, 7, 22, 8), s("salida", 0, 3.8));
z.pinta(0, r(39, 28, 56, 36), s("almacen", 0, 3.8)); z.pinta(0, r(39, 37, 56, 43), s("almacen", 0, 3.8)); z.pinta(0, r(42, 36, 44, 37), s("almacen", 0, 2.4)); z.pinta(0, r(46, 36, 55, 37), s("almacen", 0.9, 2.6)); z.pinta(0, r(38, 34, 39, 36), s("almacen", 0, 2.4));
z.pinta(0, r(39, 12, 56, 27), s("compresores", 0, 3.8)); z.pinta(0, r(38, 19, 39, 21), s("compresores", 0, 2.4)); z.pinta(0, r(38, 22, 39, 26), s("compresores", 0.95, 2.5));
z.pinta(0, r(39, 44, 48, 58), s("escalera", 0, P2 + 3.6)); z.pinta(0, r(38, 52, 39, 54), s("escalera", 0, 2.4));
z.pinta(1, r(39, 27, 56, 43), s("vestuario", P1, P1 + 3.2)); z.pinta(1, r(46, 43, 48, 44), s("vestuario", P1, P1 + 2.4)); z.pinta(1, r(38, 30, 39, 40), s("vestuario", P1 + 0.95, P1 + 2.6)); z.pinta(1, r(46, 26, 48, 27), s("vestuario", P1, P1 + 2.4));
z.pinta(1, r(39, 12, 56, 26), s("duchas", P1, P1 + 3.2)); z.pinta(1, r(38, 13, 39, 15), s("duchas", P1, P1 + 2.4));
z.pinta(2, r(39, 24, 56, 43), s("comedor", P2, P2 + 3.4)); z.pinta(2, r(46, 43, 48, 44), s("comedor", P2, P2 + 2.4)); z.pinta(2, r(38, 27, 39, 40), s("comedor", P2 + 0.95, P2 + 2.8)); z.pinta(2, r(50, 23, 52, 24), s("comedor", P2, P2 + 2.4));
z.pinta(2, r(39, 12, 56, 23), s("cocina", P2, P2 + 3.4)); z.pinta(2, r(38, 13, 39, 15), s("cocina", P2, P2 + 2.4));

const TA = "taller", ES = "escalera";
n.escaleras = [{ x: 6.9, z: 36.3, y0: 0, y1: P1, ancho: 2.4, sube: "n", zona: TA }, { x: 43.4, z: 55, y0: 0, y1: P1, ancho: 2.4, sube: "n", zona: ES }, { x: 40.5, z: 48.7, y0: P1, y1: P2, ancho: 2.4, sube: "s", zona: ES }];
n.pasarelas = [{ x0: 4, z0: 16, x1: 8.4, z1: 30, y: P1, zona: TA, patas: true }, { x0: 39, z0: 44, x1: 48, z1: 48.7, y: P1, zona: ES }, { x0: 39, z0: 55, x1: 48, z1: 58, y: P2, zona: ES }, { x0: 45.4, z0: 44, x1: 48, z1: 55, y: P2, zona: ES }];
const b = (x0: number, z0: number, x1: number, z1: number, y: number, zona: string) => ({ x0, z0, x1, z1, y, zona });
n.barandas = [b(8.4, 16, 8.4, 30, P1, TA), b(4, 16, 8.4, 16, P1, TA), b(4, 30, 5.7, 30, P1, TA), b(41.7, 48.7, 42.2, 48.7, P1, ES), b(44.6, 48.7, 48, 48.7, P1, ES), b(41.7, 55, 45.4, 55, P2, ES), b(45.4, 44, 45.4, 55, P2, ES)];
n.ventanas.push(
  { eje: "z", en: 36.5, a: 46, b: 55, y0: 0.9, y1: 2.6, zona: "almacen", malla: true }, { eje: "x", en: 38.5, a: 22, b: 26, y0: 0.95, y1: 2.5, zona: "compresores", rompe: true },
  { eje: "x", en: 38.5, a: 30, b: 40, y0: P1 + 0.95, y1: P1 + 2.6, zona: "vestuario", rompe: true }, { eje: "x", en: 38.5, a: 27, b: 40, y0: P2 + 0.95, y1: P2 + 2.8, zona: "comedor", rompe: true },
);
n.puertas = [
  { id: "acceso", x: 20, z: 56.5, y: 0, ancho: 4, alto: 3.2, eje: "x", zona: "acceso", tipo: "carga" }, { id: "almacen", x: 38.5, z: 35, y: 0, ancho: 2, alto: 2.4, eje: "z", zona: "almacen", rotulo: T("ALMACÉN", "STOCK ROOM") }, { id: "jaula", x: 43, z: 36.5, y: 0, ancho: 2, alto: 2.4, eje: "x", zona: "almacen", cierre: "llave", llave: "llaveJaula", rotulo: T("JAULA DE METALES", "METALS CAGE") },
  { id: "compresores", x: 38.5, z: 20, y: 0, ancho: 2, alto: 2.4, eje: "z", zona: "compresores", rotulo: T("COMPRESORES", "COMPRESSORS") }, { id: "escalera", x: 38.5, z: 53, y: 0, ancho: 2, alto: 2.4, eje: "z", zona: ES, rotulo: T("VESTUARIOS · COMEDOR", "LOCKERS · CANTEEN") },
  { id: "vestuario", x: 47, z: 43.5, y: P1, ancho: 2, alto: 2.4, eje: "x", zona: "vestuario", rotulo: T("VESTUARIOS", "LOCKERS") }, { id: "duchas", x: 47, z: 26.5, y: P1, ancho: 2, alto: 2.4, eje: "x", zona: "duchas" },
  { id: "comedor", x: 47, z: 43.5, y: P2, ancho: 2, alto: 2.4, eje: "x", zona: "comedor", rotulo: T("COMEDOR", "CANTEEN") }, { id: "cocina", x: 51, z: 23.5, y: P2, ancho: 2, alto: 2.4, eje: "x", zona: "cocina", rotulo: T("COCINA", "KITCHEN") },
  { id: "monta1", x: 38.5, z: 14, y: P1, ancho: 2, alto: 2.4, eje: "z", zona: "duchas", cierre: "guion", con: ["rodilloAbajo"] }, { id: "monta2", x: 38.5, z: 14, y: P2, ancho: 2, alto: 2.4, eje: "z", zona: "cocina", sin: "rodilloAbajo" },
  { id: "salida", x: 20, z: 7.5, y: 0, ancho: 4, alto: 3.8, eje: "x", zona: "salida", tipo: "carga", cierre: "guion" },
];
n.llaves = { llaveJaula: T("Llave de la jaula de metales", "Metals cage key") };

// ---------- Máquinas ----------
n.plataformas = [{ id: "monta", zona: TA, x0: 34, z0: 12, x1: 38, z1: 16, y: P2, suelo: 0.12, paradas: [P2], baranda: "", carga: [{ id: "rodillo", x: 35.4, z: 14, giro: E, zona: TA, blando: true, hasta: "rodillo" }] }];
n.tornos = [{ id: "torno", zona: TA, x: 18, y: 0, z: 35, giro: 0, trabajos: ["metido1", "metido2", "metido3"], colores: [0xa4a7a8, 0xc08a3e, 0x7e8286], dura: 14, ultima: 40, al: [[{ hacer: "sonido", id: "cerrojo" }], [{ hacer: "encuentro", id: "ruido" }], [{ hacer: "paso", id: "aguanta" }, { hacer: "encuentro", id: "asalto" }]], fin: [{ hacer: "marca", id: "torneado" }, { hacer: "paso", id: "montar" }, { hacer: "cumple", tipo: "defend" }] }];
n.gruas = [{ id: "puente", zona: TA, x0: 5.2, x1: 36.8, z0: 9, z1: 54, y: 12.6, v: 4.5, cargas: [{ id: "caldero", piezas: [{ id: "calderoFrio", x: 0, z: 0, zona: TA }], w: 2.8, h: 2.8, d: 2.9, sitios: [{ en: [20, 0, 9.9] }, { con: "mueve", en: [28.6, 0, 13], al: [{ hacer: "abrir", puerta: "salida" }, { hacer: "marca", id: "libre" }, { hacer: "paso", id: "salir" }] }] }] }];

// ---------- Muebles ----------
const m = (id: Mueble["id"], x: number, zz: number, y = 0, giro = 0, q: Partial<Mueble> = {}) => z.mueble({ id, x, z: zz, y, giro, zona: TA, ...q }), e = (id: Mueble["id"], x: number, zz: number, giro: number, zona: string, y = 0, q: Partial<Mueble> = {}) => m(id, x, zz, y, giro, { zona, ...q });
m("tornoTaller", 18, 35); m("cajaGrua", 4.05, 21, P1, E, { bateria: true });
// Nave: las máquinas en dos filas con su calle, bancos de trabajo contra los muros
m("taladro", 12.4, 41, 0, 0); m("taladro", 13.8, 41, 0, 0); m("mesaEmpalme", 25.6, 42, 0, 0.02); m("mesaEmpalme", 11.6, 47.4, 0, E); m("mesaEmpalme", 11.6, 50.6, 0, E); m("compresor", 27.4, 48.4, 0, 0.05); m("tornoTaller", 27.6, 27.4, 0, N); m("cizalla", 17, 25.6, 0, 0); m("bobina", 24.8, 20.6, 0, 0.3); m("bobina", 26.6, 20.4, 0, 1.2); m("pallet", 31, 33.6, 0, 0.2); m("pallet", 31.4, 36, 0, 0.5); m("rodillo", 32, 42, 0, E); m("rodillo", 33.4, 42, 0, E); m("chatarra", 32.4, 21, 0, 0.3); m("cuba", 12, 12, 0, 0.05); m("barricade", 13, 30.6, 0, 0.15); m("barricade", 24.6, 31.2, 0, -0.1); m("barricade", 20.4, 45.4, 0, 0.1); m("barricade", 29.8, 45, 0, 1.4); m("barricade", 16.4, 17, 0, 0.1); m("barricade", 25, 16.2, 0, 1.5);
m("barrel", 34.8, 50, 0, 0); m("barrel", 35.6, 50.4, 0, 1); m("barrel", 5, 40, 0, 2); m("estanteria", 4.6, 44, 0, E); m("estanteria", 4.6, 48, 0, E, { variante: 1 }); m("armario", 4.5, 52.6, 0, E); m("extinguisher", 14, 55.7, 0, N, { blando: true }); m("bancos", 30.6, 55.4, 0, N); m("locker", 9, 55.5, 0, N); m("locker", 10, 55.5, 0, N); m("generator", 36.8, 30, 0, O); m("pacas", 5.8, 9.6, 0, 0); m("floodlight", 32.4, 9.4, 0, -0.5); m("transpaleta", 29, 38.4, 0, 0.7);
m("locker", 4.6, 28.4, P1, E); m("mesaEmpalme", 4.6, 17.8, P1, E);
e("pallet", 23.6, 64, 0.1, "acceso"); e("barrel", 16, 64.8, 0, "acceso"); e("barrel", 16.7, 65.2, 1, "acceso"); e("bancos", 24.5, 60.6, O, "acceso");
// Almacén: estantes delante y la jaula detrás de la malla
e("estanteria", 41, 28.6, 0, "almacen"); e("estanteria", 44.4, 28.6, 0, "almacen", 0, { variante: 1 }); e("estanteria", 47.8, 28.6, 0, "almacen"); e("pale", 53, 30, 0.1, "almacen"); e("pale", 54.8, 32, 0, "almacen", 0, { variante: 1 }); e("transpaleta", 51, 33.6, 1.1, "almacen"); e("mesaEmpalme", 41, 33, 0.05, "almacen"); e("bobina", 48.6, 34.8, 0.1, "almacen");
e("barras", 48, 42.5, N, "almacen"); e("barras", 52.4, 42.5, N, "almacen"); e("pale", 40.2, 41.6, 0, "almacen"); e("rodillo", 54.6, 39.4, E, "almacen"); e("cajas", 40.4, 38.4, E, "almacen");
// Compresores
e("compresor", 43.4, 14.4, 0, "compresores"); e("compresor", 48.4, 14.4, 0, "compresores", 0, { variante: 1 }); e("tanque", 54.4, 14, 0, "compresores"); e("cuadro", 55.5, 19, O, "compresores"); e("cabina", 55.98, 23.6, O, "compresores"); e("mesaEmpalme", 43, 26.3, N, "compresores"); e("armario", 47.4, 26.5, N, "compresores"); e("bin", 39.6, 17.4, 0, "compresores"); e("bomba", 53.6, 17.4, 0, "compresores");
// Vestuarios: calles de taquillas y bancos
const A1 = "vestuario"; for (const zz of [31, 36]) for (let i = 0; i < 7; i++) { e("locker", 42.4 + i, zz, 0, A1, P1); e("locker", 42.4 + i, zz - 0.62, N, A1, P1); } for (const zz of [33, 38]) { e("bancos", 44, zz, 0, A1, P1); e("bancos", 47.2, zz, 0, A1, P1); } for (let i = 0; i < 5; i++) e("locker", 55.5, 31 + i * 1.02, O, A1, P1); e("vending", 41, 42.4, N, A1, P1, { bateria: true }); e("bin", 42.2, 42.4, 0, A1, P1); e("mesaComer", 53, 40.4, 0.2, A1, P1); e("silla", 54, 40.4, O, A1, P1); e("cajas", 40.2, 28, 0, A1, P1);
// Duchas y lavandería
const DU = "duchas"; for (let i = 0; i < 7; i++) e("ducha", 42.6 + i * 1.16, 12.66, 0, DU, P1); for (let i = 0; i < 4; i++) e("lavadora", 50.6 + i * 1.12, 25.4, N, DU, P1); e("tanque", 54.6, 13.6, 0, DU, P1); e("bancos", 42, 25.4, N, DU, P1); e("bancos", 44.6, 17.6, 0, DU, P1); e("bancos", 47.8, 17.6, 0, DU, P1); for (let i = 0; i < 5; i++) e("locker", 55.5, 17 + i * 1.02, O, DU, P1); e("mesaAcero", 53, 22.6, 0, DU, P1, { variante: 1 }); e("bin", 49.4, 25.4, 0, DU, P1);
// Comedor
const C2 = "comedor"; for (const [x, zz] of [[42, 30], [42, 34], [42, 38], [46, 30], [46, 34], [50, 30], [50, 34], [50, 38]]) { e("mesaComer", x, zz, 0, C2, P2); } e("barra", 44, 25.4, 0, C2, P2); e("vending", 54, 42.4, N, C2, P2, { bateria: true }); e("vending", 55, 42.4, N, C2, P2, { bateria: true, variante: 1 }); e("campana", 54.8, 29.4, O, C2, P2, { hasta: "campana" }); e("sofa", 54.9, 35, O, C2, P2); e("jardinera", 40.2, 42.3, 0, C2, P2); e("bin", 49, 25, 0, C2, P2);
// Cocina
const CO = "cocina"; for (const x of [44, 47.4]) e("fogones", x, 12.6, 0, CO, P2); e("mesaAcero", 43.4, 17.4, 0, CO, P2); e("mesaAcero", 46.4, 17.4, 0, CO, P2, { variante: 1 }); e("mesaAcero", 45, 22.4, N, CO, P2, { variante: 1 }); e("mesaAcero", 47.4, 22.4, N, CO, P2); e("nevera", 55.4, 16, O, CO, P2); e("nevera", 55.4, 17.6, O, CO, P2); e("nevera", 55.4, 19.2, O, CO, P2); e("bin", 53.6, 22.4, 0, CO, P2); e("cajas", 51.6, 12.7, 0, CO, P2);
e("barrel", 14.4, 2.4, 0, "salida"); e("pallet", 25.4, 2.8, 0.2, "salida"); e("bobina", 25, 5.4, 0, "salida");

// ---------- Letreros, rayas y suciedad ----------
const l = (es: string, en: string, x: number, y: number, zz: number, mira: "n" | "s" | "e" | "o", ancho: number, alto: number, zona = TA, estilo: "placa" | "letras" | "aviso" | "suelo" | "nota" = "placa", color?: string) => z.letrero({ texto: T(es, en), x, y, z: zz, mira, ancho, alto, zona, estilo, color });
l("TALLER MECÁNICO", "MACHINE SHOP", 21, 10.6, 55.96, "n", 13, 1.5, TA, "letras"); l("PLANTA DE HUMOS", "FUME PLANT", 20, 5.6, 8.04, "s", 8, 1, TA, "letras"); l("PUENTE FUERA DE SERVICIO", "CRANE OUT OF ORDER", 4.04, P1 + 2.7, 21, "e", 3.4, 0.6, TA, "aviso"); l("MATERIAL EN BRUTO", "RAW STOCK", 18, 2.75, 34.42, "s", 2.4, 0.4);
l("ALMACÉN", "STOCK ROOM", 37.96, 3, 35, "o", 2.2, 0.42); l("COMPRESORES", "COMPRESSORS", 37.96, 3, 20, "o", 2.4, 0.42); l("VESTUARIOS · COMEDOR", "LOCKERS · CANTEEN", 37.96, 3, 53, "o", 3, 0.42); l("MONTACARGAS", "GOODS LIFT", 37.96, 3.2, 14, "o", 2.6, 0.5); l("COMEDOR", "CANTEEN", 37.96, P2 + 3.5, 33.5, "o", 6, 0.9, TA, "letras"); l("VESTUARIOS", "LOCKERS", 37.96, P1 + 3.3, 35, "o", 6, 0.8, TA, "letras");
l("LLAVE DE LA JAULA: TAQUILLA 7, VESTUARIOS", "CAGE KEY: LOCKER 7, LOCKER ROOM", 43, 2.75, 35.96, "n", 3, 0.5, "almacen", "aviso"); l("COMIDA: TOCA LA CAMPANA", "MEALS: RING THE BELL", 55.96, P2 + 2.4, 29.4, "o", 2.2, 0.5, C2, "aviso"); l("RODILLOS USADOS: BAJAR AL TORNO", "WORN ROLLS: SEND TO THE LATHE", 39.04, P2 + 2.2, 17.2, "e", 2.6, 0.55, CO, "aviso"); l("PLANTA 1", "FLOOR 1", 40.4, P1 + 2.4, 44.04, "s", 1.8, 0.5, ES); l("PLANTA 2", "FLOOR 2", 41.4, P2 + 2.4, 57.96, "n", 1.8, 0.5, ES);
n.rayas = [{ puntos: [[20, 55.6], [20, 47], [9.6, 47], [9.6, 38], [6.9, 38]], y: 0, color: 0xc9a23a, ancho: 0.13, zona: TA }, { puntos: [[20, 47], [36, 47], [36, 53], [37.6, 53]], y: 0, color: 0x3f8f6a, ancho: 0.13, zona: TA }, { puntos: [[36, 47], [36, 35], [37.6, 35]], y: 0, color: 0x4f7fa8, ancho: 0.13, zona: TA }, { puntos: [[17.4, 7.6], [17.4, 12.4], [22.6, 12.4], [22.6, 7.6]], y: 0, color: 0xe0901c, ancho: 0.18, zona: TA }, { puntos: [[26.4, 11], [30.8, 11], [30.8, 15], [26.4, 15], [26.4, 11]], y: 0, color: 0xe0901c, ancho: 0.18, zona: TA }, { puntos: [[33.7, 11.7], [33.7, 16.3], [37.8, 16.3]], y: 0, color: 0xe0901c, ancho: 0.16, zona: TA }];
n.manchas = [[18, 37, 5, 3], [27.4, 29.4, 5, 3], [13, 42.6, 3, 2], [27, 46, 4, 2.4], [17, 22, 6, 3], [33, 26, 3, 2], [20, 14, 4, 3], [10, 33, 3, 2], [35.8, 18.4, 2.6, 2], [24, 52, 3, 2]].map(([x, zz, w, d], i) => ({ tipo: (["stain", "stain", "crack", "scorch"] as const)[i % 4], x, z: zz, w, d, y: 0, giro: i * 0.8, zona: TA })); n.manchas.push({ tipo: "puddle", x: 44, z: 14.6, y: P1, w: 5, d: 2.6, giro: 0.2, zona: DU }, { tipo: "stain", x: 44.6, z: 19.6, y: P2, w: 3, d: 2, giro: 0.4, zona: CO });
const ad = (id: "reloj" | "corcho" | "radiador" | "salida" | "canaleta" | "extintorMural" | "percha" | "papeles" | "detector", x: number, y: number, zz: number, giro: number, zona: string, w?: number) => (n.adornos ??= []).push({ id, x, y, z: zz, giro, zona, w });
ad("reloj", 47, P2 + 2.95, 24.02, 0, C2); ad("corcho", 51.5, P1 + 1.7, 42.98, N, A1, 2); ad("corcho", 52, P2 + 1.8, 42.98, N, C2, 1.8); ad("percha", 40.6, P1 + 1.8, 12.02, 0, DU, 1.6); ad("radiador", 55.98, P2 + 0.2, 39.4, O, C2, 1.6); ad("extintorMural", 45.6, P2 + 1.3, 43.98 - 1, N, C2); ad("reloj", 39.02, 2.9, 31, E, "almacen"); ad("papeles", 44, P1 + 0.01, 40.6, 0.4, A1);

// ---------- Luz ----------
const L = (q: Lampara) => z.lampara(q), farol = (x: number, y: number, zz: number, giro: number, color: number, k: number, zona = TA) => L({ tipo: "bulkhead", x, y, z: zz, giro, zona, color, k, de: S });
for (const zz of [14, 25, 36, 47]) for (const x of [12.5, 28.5]) L({ tipo: "bell", x, y: TECHO, z: zz, cuelga: 2.6, zona: TA, color: zz === 25 ? SODIO : FOCO, k: 44, de: S, alcance: 28 });
L({ tipo: "flood", x: 18, y: 4.2, z: 37.4, zona: TA, color: CALIDA, k: 7, de: S, oculta: true, alcance: 14 }); L({ tipo: "flood", x: 6.4, y: P1 + 3, z: 22, zona: TA, color: SODIO, k: 4, de: S, oculta: true, alcance: 12 }); L({ tipo: "flood", x: 6.4, y: 3.2, z: 23, zona: TA, color: SODIO, k: 2.4, de: S, oculta: true, alcance: 12 });
farol(4.05, P1 + 2.6, 18.6, E, SODIO, 1.6); farol(4.05, P1 + 2.6, 24, E, SODIO, 1.6); farol(16.6, 3.2, 8.05, 0, ROJA, 1.7); farol(23.4, 3.2, 8.05, 0, ROJA, 1.7); farol(37.95, 2.9, 32.8, O, VERDE, 1.4); farol(37.95, 2.9, 17.6, O, VERDE, 1.3); farol(37.95, 2.9, 50.4, O, VERDE, 1.4); farol(37.95, 3, 43, O, SODIO, 1.4); for (const zz of [38.4, 46, 50.6]) farol(4.05, 3.2, zz, E, SODIO, 1.4); for (const x of [8, 32]) farol(x, 3.2, 55.95, N, SODIO, 1.5);
const cuarto = (zona: string, y: number, color: number, k: number, ...p: [number, number][]) => { for (const [x, zz] of p) L({ tipo: "louver", x, y, z: zz, zona, color, k, de: S }); };
cuarto("almacen", 3.8, PAPEL, 2.6, [43, 31.6], [50, 31.6], [43, 40], [51, 40]); cuarto("compresores", 3.8, PAPEL, 2.6, [43, 20], [51, 20]); cuarto(A1, P1 + 3.2, PAPEL, 0.85, [43.6, 33.4], [50.6, 33.4], [43.6, 39.8], [51.6, 39.8], [47, 28.6]); cuarto(DU, P1 + 3.2, FOCO, 0.85, [43, 16], [51, 16], [43, 22.6], [51, 22.6]); cuarto(C2, P2 + 3.4, CALIDA, 1.35, [43, 31], [49, 31], [43, 38], [51.6, 38], [47, 26]); cuarto(CO, P2 + 3.4, PAPEL, 0.9, [43.4, 17], [51, 17]);
for (const zz of [47, 53]) L({ tipo: "tubes", x: 43.5, y: P2 + 3.6, z: zz, zona: ES, color: PAPEL, k: 1.5, de: S }); farol(39.05, 2.8, 50, E, CALIDA, 1.3, ES); farol(47.95, P1 + 2.6, 51, O, CALIDA, 1.3, ES);
L({ tipo: "tubes", x: 20, y: 4, z: 62, zona: "acceso", color: PAPEL, k: 0.9, de: S }); for (const x of [16.4, 23.6]) L({ tipo: "bell", x, y: 4.4, z: 4, cuelga: 0.5, zona: "salida", color: SODIO, k: 1.3, de: S });

// ---------- Lo que se hace ----------
const mete = (i: number, x: number, trae: string, es: string, en: string) => ({ id: `mete${i}`, x, y: 1.15, z: 35.5, mira: "s" as const, zona: TA, usar: T(`Cargar en el torno: ${es}`, `Load the lathe: ${en}`), falta: T(`El torno puede labrar: ${es}`, `The lathe can work: ${en}`), necesita: [trae], al: [{ hacer: "marca" as const, id: `metido${i}` }, { hacer: "sonido" as const, id: "golpe" as const }], forma: "nada" as const, radio: 1.5 });
n.aparatos = [
  mete(1, 16.6, "barra", "barra de acero", "steel bar"), mete(2, 18, "campana", "campana de bronce", "bronze bell"), mete(3, 19.4, "rodillo", "rodillo usado", "worn roll"),
  { id: "llaveJaula", x: 48.4, y: P1 + 1.3, z: 36.3, mira: "s", zona: A1, usar: T("Abrir la taquilla 7: llave de la jaula", "Open locker 7: cage key"), al: [{ hacer: "llave", id: "llaveJaula" }], forma: "llave", radio: 1.7 },
  { id: "barra", x: 48, y: 1.1, z: 42.05, mira: "n", zona: "almacen", usar: T("Coger una barra de acero", "Take a steel bar"), al: [{ hacer: "marca", id: "barra" }, { hacer: "sonido", id: "chapa" }], forma: "nada", radio: 1.8 },
  { id: "campana", x: 54.4, y: P2 + 1.3, z: 29.4, mira: "o", zona: C2, usar: T("Descolgar la campana de bronce", "Take down the bronze bell"), al: [{ hacer: "marca", id: "campana" }, { hacer: "sonido", id: "golpe" }], forma: "nada", radio: 1.8 },
  { id: "montacargas", x: 39.02, y: P2 + 1.3, z: 16.6, mira: "e", zona: CO, usar: T("Bajar el rodillo en el montacargas", "Send the roll down in the goods lift"), al: [{ hacer: "sonido", id: "cerrojo" }, { hacer: "plataforma", id: "monta", a: 0.12, s: 7 }, { hacer: "marca", id: "rodilloAbajo" }], forma: "palanca", radio: 1.7 },
  { id: "rodillo", x: 34.45, y: 1, z: 14, mira: "o", zona: TA, usar: T("Recoger el rodillo", "Pick up the roll"), falta: T("El rodillo viene de arriba, de la cocina", "The roll comes down from the kitchen"), necesita: ["rodilloAbajo"], al: [{ hacer: "marca", id: "rodillo" }, { hacer: "sonido", id: "chapa" }], forma: "nada", radio: 1.9 },
  { id: "piezas", x: 20.2, y: 1.1, z: 35.5, mira: "s", zona: TA, usar: T("Recoger las tres piezas", "Take the three parts"), necesita: ["torneado"], al: [{ hacer: "marca", id: "piezas" }, { hacer: "sonido", id: "chapa" }], forma: "nada", radio: 2 },
  { id: "montado", x: 4.86, y: P1 + 1.1, z: 21, mira: "e", zona: TA, usar: T("Montar las piezas en la caja del puente", "Fit the parts in the crane gearbox"), falta: T("Faltan tres piezas: hay que hacerlas en el torno", "Three parts missing: make them on the lathe"), necesita: ["piezas"], al: [{ hacer: "marca", id: "montado" }, { hacer: "sonido", id: "golpe" }, { hacer: "paso", id: "mover" }], forma: "nada", radio: 1.8 },
  { id: "mueve", x: 4.02, y: P1 + 0.52, z: 23.6, mira: "e", zona: TA, usar: T("Apartar el caldero de la salida", "Move the ladle off the exit"), falta: T("El puente no responde", "The crane does not respond"), necesita: ["montado"], al: [{ hacer: "marca", id: "mueve" }, { hacer: "sonido", id: "cerrojo" }, { hacer: "encuentro", id: "ultimos" }], forma: "palanca", radio: 1.7 },
  { id: "cabina", x: 55.4, y: 1.35, z: 23.6, mira: "o", zona: "compresores", usar: T("Usar la cabina de curación", "Use the med booth"), al: [{ hacer: "vida", n: 40 }], usos: 3, forma: "nada", radio: 1.7 },
  { id: "botiquin", x: 40.6, y: P2 + 1.5, z: 24.02, mira: "s", zona: C2, usar: T("Usar el botiquín", "Use the medkit"), al: [{ hacer: "vida", n: 60 }], forma: "botiquin" }, { id: "botiquin2", x: 4.02, y: 1.5, z: 33, mira: "e", zona: TA, usar: T("Usar el botiquín", "Use the medkit"), al: [{ hacer: "vida", n: 60 }], forma: "botiquin" },
];
n.cofres = [{ id: "jaula", x: 54.8, z: 42, giro: N, zona: "almacen" }, { id: "duchas", x: 40.2, z: 22, y: P1, giro: E, zona: DU }, { id: "cocina", x: 54.6, z: 13, y: P2, giro: O, zona: CO }];
const TORNO: [number, number, number] = [18, 1.4, 36.4];
n.pasos = [
  { id: "material", texto: T("El puente grúa no anda: lleva al torno barra, bronce y rodillo", "The crane is dead: bring the lathe a bar, bronze and a roll"), en: TORNO, cuenta: ["metido1", "metido2", "metido3"], metas: [["llaveJaula", [48.4, P1 + 1.4, 37.4]], ["barra", [48, 1.4, 41]], ["metido1", [16.6, 1.4, 36.4]], ["campana", [53.4, P2 + 1.4, 29.4]], ["rodilloAbajo", [40, P2 + 1.4, 16.6]], ["rodillo", [33.4, 1.4, 14]], ["metido2", TORNO], ["metido3", [19.4, 1.4, 36.4]]] },
  { id: "aguanta", texto: T("Aguanta mientras el torno acaba la última pieza", "Hold out while the lathe finishes the last part"), en: TORNO },
  { id: "montar", texto: T("Recoge las piezas y móntalas en la caja del puente", "Take the parts and fit them in the crane gearbox"), en: [6, P1 + 1.4, 21], metas: [["piezas", [20.2, 1.4, 36.4]], ["montado", [6, P1 + 1.4, 21]]] },
  { id: "mover", texto: T("Aparta el caldero de la salida con el puente", "Use the crane to move the ladle off the exit"), en: [5.4, P1 + 1.4, 23.6] }, { id: "salir", texto: T("Sal hacia la planta de humos", "Leave for the fume plant"), en: [20, 1.4, 4], salida: true },
];
n.encuentros = [
  { id: "taller", zona: TA, puesto: true, tropa: [{ tipo: "cyberpistol", x: 30, z: 24.6, mira: "n" }, { tipo: "cyberrifle", x: 22, z: 19, mira: "s", ronda: [22, 14.4] }] },
  { id: "almacen", zona: "almacen", puesto: true, tropa: [{ tipo: "cybershotgun", x: 46.6, z: 32, mira: "o" }] },
  { id: "vestuario", zona: A1, puesto: true, tropa: [{ tipo: "cyberpistol", x: 45.6, z: 33.8, y: P1, mira: "e" }, { tipo: "cybershock", x: 53, z: 38, y: P1, mira: "n" }] },
  { id: "duchas", zona: DU, puesto: true, tropa: [{ tipo: "cyberblade", x: 48, z: 16, y: P1, mira: "s" }] },
  { id: "comedor", zona: C2, puesto: true, tropa: [{ tipo: "cyberpistol", x: 44, z: 30, y: P2, mira: "e" }, { tipo: "cyberrifle", x: 48, z: 36, y: P2, mira: "s" }, { tipo: "cyberlight", x: 52.4, z: 32, y: P2, mira: "o" }] },
  { id: "cocina", zona: CO, puesto: true, tropa: [{ tipo: "cyberaxe", x: 50.4, z: 19.6, y: P2, mira: "s" }] },
  { id: "ruido", zona: TA, tropa: [{ tipo: "cyberpistol", x: 24, z: 52.4, tras: 2 }, { tipo: "cyberblade", x: 33.6, z: 18, tras: 4 }] },
  { id: "asalto", zona: TA, tropa: [{ tipo: "cyberpistol", x: 21.4, z: 53, tras: 4 }, { tipo: "cyberrifle", x: 18.6, z: 53.4, tras: 5 }, { tipo: "drone", x: 30, z: 18, tras: 9 }, { tipo: "cybershotgun", x: 36, z: 22.6, tras: 13 }, { tipo: "cyberblade", x: 35.6, z: 37.6, tras: 15 }, { tipo: "hound", x: 20, z: 53, tras: 21 }, { tipo: "hound", x: 22, z: 53, tras: 22 }, { tipo: "cyberbreacher", x: 34.8, z: 53, tras: 27 }, { tipo: "cyberrifle", x: 24, z: 13.6, tras: 30 }, { tipo: "drone", x: 10, z: 24, tras: 32 }] },
  { id: "ultimos", zona: TA, tropa: [{ tipo: "cybercaptain", x: 24.4, z: 24, tras: 2 }, { tipo: "cyberpistol", x: 33, z: 28.6, tras: 3 }] },
];
n.disparadores = [{ id: "inicio", x0: 15, z0: 56, x1: 25, z1: 66, al: [{ hacer: "paso", id: "material" }] }, { id: "salida", x0: 13, z0: 1, x1: 27, z1: 5.6, necesita: ["libre"], al: [{ hacer: "ganar" }] }];
export const E2N6: Nivel = z.acaba();
