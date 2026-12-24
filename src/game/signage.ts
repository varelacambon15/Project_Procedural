// Cartelería de la incursión: en cada sala, su número de sector pintado en la pared, una placa en cada puerta que dice a
// qué sector lleva (y si es la ruta principal), la flecha pintada en el suelo, un plano «estás aquí», avisos de seguridad
// y una pantalla con datos del tema. En español o inglés según el idioma, y se repinta al cambiarlo.
// Todo sale de un único atlas: tres materiales por mapa. Cada pieza se apoya en la pared que de verdad hay detrás (se
// mide con rayos); si no hay sitio plano y libre, no se pone.
import * as THREE from "three";
import { getLang, t } from "../i18n";
import { doorWidth, doorsOf, type DoorSide, type RaidMap, type RaidRoom } from "./raidgen";

type Two = readonly [es: string, en: string];
/** Nombre de las salas por tema (se reparten en orden; el inicio y el jefe tienen el suyo). */
export const ROOM_NAMES: Record<string, { start: Two; boss: Two; rooms: readonly Two[] }> = {
  datacore: { start: ["Control de acceso", "Access control"], boss: ["Núcleo de datos", "Data core"], rooms: [["Servidores A", "Servers A"], ["Refrigeración", "Cooling"], ["Copias", "Backups"], ["Conmutación", "Switching"], ["Servidores B", "Servers B"], ["Alimentación", "Power supply"], ["Monitorización", "Monitoring"]] },
  foundry: { start: ["Recepción", "Intake"], boss: ["Horno principal", "Main furnace"], rooms: [["Colada", "Casting"], ["Laminado", "Rolling mill"], ["Escoria", "Slag"], ["Moldes", "Moulds"], ["Chatarra", "Scrap yard"], ["Grúas", "Crane bay"], ["Templado", "Quenching"]] },
  labyrinth: { start: ["Entrada", "Entrance"], boss: ["Centro", "Centre"], rooms: [["Pasaje", "Passage"], ["Galería", "Gallery"], ["Recodo", "Bend"], ["Cámara", "Chamber"], ["Cruce", "Crossing"], ["Claustro", "Cloister"], ["Nicho", "Alcove"]] },
  arena: { start: ["Vestuarios", "Locker room"], boss: ["Gran ruedo", "Main ring"], rooms: [["Ruedo 1", "Ring 1"], ["Calentamiento", "Warm-up"], ["Ruedo 2", "Ring 2"], ["Taquillas", "Box office"], ["Ruedo 3", "Ring 3"], ["Enfermería", "Medical bay"], ["Prensa", "Press area"]] },
  biolab: { start: ["Descontaminación", "Decontamination"], boss: ["Contención", "Containment"], rooms: [["Cultivos", "Cultures"], ["Muestras", "Samples"], ["Cuarentena", "Quarantine"], ["Vivero", "Growth room"], ["Autopsias", "Autopsy"], ["Esterilización", "Sterilisation"], ["Reactivos", "Reagents"]] },
  archive: { start: ["Mostrador", "Front desk"], boss: ["Fondo reservado", "Restricted stacks"], rooms: [["Sala de lectura", "Reading room"], ["Mapoteca", "Map room"], ["Legajos A-M", "Files A-M"], ["Legajos N-Z", "Files N-Z"], ["Restauración", "Restoration"], ["Microfilm", "Microfilm"], ["Hemeroteca", "Periodicals"]] },
  reactor: { start: ["Esclusa", "Airlock"], boss: ["Vasija", "Reactor vessel"], rooms: [["Turbinas", "Turbines"], ["Bombas", "Pumps"], ["Barras", "Control rods"], ["Piscina", "Fuel pool"], ["Condensador", "Condenser"], ["Sala eléctrica", "Electrical room"], ["Residuos", "Waste"]] },
  skyline: { start: ["Helipuerto", "Helipad"], boss: ["Torre norte", "North tower"], rooms: [["Azotea 1", "Rooftop 1"], ["Climatización", "HVAC"], ["Antenas", "Antennas"], ["Azotea 2", "Rooftop 2"], ["Depósitos", "Tanks"], ["Mirador", "Lookout"], ["Azotea 3", "Rooftop 3"]] },
  nexus: { start: ["Portal", "Gateway"], boss: ["Raíz", "Root"], rooms: [["Nodo 1", "Node 1"], ["Enlace", "Link"], ["Nodo 2", "Node 2"], ["Búfer", "Buffer"], ["Nodo 3", "Node 3"], ["Espejo", "Mirror"], ["Cola", "Queue"]] },
  citadel: { start: ["Puerta sur", "South gate"], boss: ["Salón del mando", "Command hall"], rooms: [["Cuerpo de guardia", "Guardhouse"], ["Armería", "Armoury"], ["Patio", "Courtyard"], ["Barracones", "Barracks"], ["Almenas", "Battlements"], ["Polvorín", "Magazine"], ["Capilla", "Chapel"]] },
};
type Icon = "volt" | "heat" | "bio" | "rad" | "crane" | "laser" | "fall" | "noentry" | "helmet" | "extinguisher" | "silence" | "wind";
/** Avisos propios de cada tema: icono y texto. */
export const WARNINGS: Record<string, readonly (readonly [Icon, Two])[]> = {
  datacore: [["volt", ["Alta tensión", "High voltage"]], ["extinguisher", ["Gas extintor: salga si suena", "Gas flooding: leave if alarm"]], ["noentry", ["Solo técnicos", "Technicians only"]]],
  foundry: [["heat", ["Metal fundido", "Molten metal"]], ["crane", ["Cargas suspendidas", "Overhead loads"]], ["helmet", ["Casco obligatorio", "Hard hat area"]]],
  labyrinth: [["noentry", ["No retroceda", "Do not turn back"]], ["fall", ["Suelo irregular", "Uneven floor"]]],
  arena: [["noentry", ["Prohibido el público", "No spectators"]], ["fall", ["Pista resbaladiza", "Slippery floor"]]],
  biolab: [["bio", ["Riesgo biológico", "Biohazard"]], ["helmet", ["Use mascarilla", "Wear a mask"]], ["laser", ["Láser clase 4", "Class 4 laser"]]],
  archive: [["silence", ["Silencio", "Quiet please"]], ["extinguisher", ["Extintor", "Fire extinguisher"]], ["noentry", ["No tocar los fondos", "Do not touch files"]]],
  reactor: [["rad", ["Zona radiactiva", "Radiation area"]], ["volt", ["Alta tensión", "High voltage"]], ["heat", ["Vapor a presión", "Pressurised steam"]]],
  skyline: [["fall", ["Riesgo de caída", "Fall hazard"]], ["wind", ["Rachas fuertes", "Strong gusts"]]],
  nexus: [["volt", ["Enlace activo", "Live link"]], ["fall", ["Vacío", "Void"]]],
  citadel: [["noentry", ["Zona militar", "Military area"]], ["laser", ["Torretas activas", "Active turrets"]], ["helmet", ["Pase visible", "Badge required"]]],
};
/** Líneas de la pantalla de cada tema: nombre y valores (el valor se elige por sala, fijo). */
export const READOUTS: Record<string, readonly (readonly [Two, readonly string[]])[]> = {
  datacore: [[["Temp. pasillo frío", "Cold aisle temp."], ["18 °C", "19 °C", "21 °C"]], [["Carga", "Load"], ["64 %", "71 %", "88 %"]], [["Discos con fallo", "Failed disks"], ["0", "2", "5"]], [["Copia nocturna", "Nightly backup"], ["OK"]]],
  foundry: [[["Temp. del baño", "Melt temp."], ["1.480 °C", "1.512 °C", "1.535 °C"]], [["Colada", "Pour rate"], ["12 t/h", "15 t/h"]], [["Días sin accidentes", "Days without accidents"], ["3", "0", "11"]], [["Grúa 2", "Crane 2"], ["OK"]]],
  labyrinth: [[["Giros", "Turns"], ["7", "12", "19"]], [["Salidas", "Exits"], ["1"]], [["Visitantes perdidos", "Visitors lost"], ["4", "9", "13"]]],
  arena: [[["Aforo", "Attendance"], ["1.840", "2.112", "2.400"]], [["Combates hoy", "Fights today"], ["6", "9"]], [["Apuestas", "Bets"], ["3,1 : 1", "4,7 : 1"]]],
  biolab: [[["Cepa", "Strain"], ["K-7", "R-12", "V-3"]], [["Presión negativa", "Negative pressure"], ["-32 Pa", "-28 Pa"]], [["Crecimiento", "Growth"], ["+14 %", "+31 %"]], [["Filtros HEPA", "HEPA filters"], ["OK"]]],
  archive: [[["Fichas", "Records"], ["48.210", "51.977"]], [["Humedad", "Humidity"], ["45 %", "48 %"]], [["Préstamos", "On loan"], ["17", "32"]]],
  reactor: [[["Potencia", "Output"], ["82 %", "94 %", "101 %"]], [["Refrigerante", "Coolant"], ["291 °C", "304 °C"]], [["Dosis", "Dose rate"], ["12 µSv/h", "26 µSv/h"]], [["Barras", "Rods"], ["OK"]]],
  skyline: [[["Viento", "Wind"], ["38 km/h", "52 km/h"]], [["Visibilidad", "Visibility"], ["9 km", "6 km"]]],
  nexus: [[["Latencia", "Latency"], ["4 ms", "11 ms"]], [["Paquetes perdidos", "Packets lost"], ["0,2 %", "1,8 %"]]],
  citadel: [[["Alerta", "Alert level"], ["2", "3", "4"]], [["Guardia", "Watch"], ["24 h"]], [["Torretas", "Turrets"], ["OK"]]],
};

const pick = (w: Two) => (getLang() === "es" ? w[0] : w[1]);
const num2 = (i: number) => String(i + 1).padStart(2, "0");
/** Nombre de una sala (español e inglés). El botín se llama igual en todos los temas. */
export function roomName(map: Pick<RaidMap, "theme" | "rooms">, i: number): Two {
  const r = map.rooms[i], n = ROOM_NAMES[map.theme] ?? ROOM_NAMES.datacore; if (r.kind === "start") return n.start; if (r.kind === "boss") return n.boss; if (r.kind === "loot") return ["Depósito", "Storage"];
  return n.rooms[map.rooms.slice(0, i).filter((x) => x.kind === "fight").length % n.rooms.length];
}
/** Sala siguiente en el camino más corto hacia el jefe (o la última) desde cada sala; −1 en el destino. */
export function routeNext(map: Pick<RaidMap, "rooms" | "corridors">): number[] {
  const goal = map.rooms.find((r) => r.kind === "boss")?.i ?? map.rooms[map.rooms.length - 1].i, next = map.rooms.map(() => -1), q = [goal], seen = new Set(q);
  while (q.length) { const a = q.shift()!; for (const c of map.corridors) { const b = c.a === a ? c.b : c.b === a ? c.a : -1; if (b >= 0 && !seen.has(b)) { seen.add(b); next[b] = a; q.push(b); } } }
  return next;
}
/** Sala que hay al otro lado de cada puerta. */
export function doorTargets(map: RaidMap, room: RaidRoom): { side: DoorSide; to: number }[] {
  const sides = doorsOf(map, room), out: { side: DoorSide; to: number }[] = []; let k = 0;
  for (const c of map.corridors) if (c.a === room.i || c.b === room.i) out.push({ side: sides[k++], to: c.a === room.i ? c.b : c.a });
  return out;
}

// ---------- Atlas ----------
type Draw = (g: CanvasRenderingContext2D, w: number, h: number) => void;
class Atlas {
  readonly canvas = document.createElement("canvas"); readonly tex: THREE.CanvasTexture; private y = 0; private shelves: { y: number; h: number; x: number }[] = []; private cells: [number, number, number, number, Draw][] = [];
  constructor(readonly W = 2048, readonly H = 2048) { this.canvas.width = W; this.canvas.height = H; this.tex = new THREE.CanvasTexture(this.canvas); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8; }
  /** Reserva un hueco y devuelve sus UV [u0, v0, u1, v1]; null si ya no cabe. */
  add(w: number, h: number, draw: Draw): [number, number, number, number] | null {
    // Una balda por altura: las piezas iguales van seguidas y no se desperdicia
    let q = this.shelves.find((k) => h <= k.h && h > k.h * 0.8 && k.x + w + 4 <= this.W); if (!q) { if (this.y + h + 4 > this.H) return null; q = { y: this.y, h, x: 0 }; this.y += h + 4; this.shelves.push(q); }
    const x = q.x + 2, y = q.y + 2; q.x += w + 4; this.cells.push([x, y, w, h, draw]);
    return [x / this.W, 1 - (y + h) / this.H, (x + w) / this.W, 1 - y / this.H];
  }
  get used() { return this.y / this.H; }
  paint() { const g = this.canvas.getContext("2d")!; g.clearRect(0, 0, this.W, this.H); for (const [x, y, w, h, d] of this.cells) { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); d(g, w, h); g.restore(); } this.tex.needsUpdate = true; }
}
const FONT = "'Arial Narrow', 'Liberation Sans Narrow', Arial, sans-serif";
/** Escribe ajustando el cuerpo para que quepa en `max`. */
function fit(g: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, max: number, weight = "bold") { let f = size; do g.font = `${weight} ${f}px ${FONT}`; while (g.measureText(s).width > max && --f > 9); g.fillText(s, x, y); return f; }
const h01 = (a: number, b = 0) => Math.abs(Math.sin(a * 12.9898 + b * 78.233) * 43758.5453) % 1;
/** Chapa: fondo, canto claro, tornillos, roces y chorreo de óxido. */
function plate(g: CanvasRenderingContext2D, w: number, h: number, bg: string, seed: number) {
  g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = "rgba(255,255,255,0.28)"; g.lineWidth = 3; g.strokeRect(5, 5, w - 10, h - 10);
  for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(0,0,0,${0.05 + h01(seed, i) * 0.1})`; g.fillRect(h01(i, seed) * w, h01(i + 9, seed) * h, 2 + h01(i, 3) * w * 0.12, 1.4); }
  for (const [x, y] of [[13, 13], [w - 13, 13], [13, h - 13], [w - 13, h - 13]]) { g.fillStyle = "#b9bec2"; g.beginPath(); g.arc(x, y, 4.5, 0, 7); g.fill(); g.strokeStyle = "#4a4e52"; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x - 3, y - 2); g.lineTo(x + 3, y + 2); g.stroke(); g.fillStyle = "rgba(96,52,24,0.35)"; g.fillRect(x - 1, y + 4, 2, 7 + h01(x, seed) * 12); }
}
/** Pintura con plantilla: recorta motas y roces (gastada). */
function wear(g: CanvasRenderingContext2D, w: number, h: number, seed: number, k = 1) { g.save(); g.globalCompositeOperation = "destination-out"; for (let i = 0; i < 160 * k; i++) { g.globalAlpha = 0.35 + h01(i, seed) * 0.6; const s = 1 + h01(i + 5, seed) ** 3 * 9; g.fillRect(h01(i + 2, seed) * w, h01(i + 7, seed) * h, s * 1.8, s * 0.7); } g.restore(); }

function icon(g: CanvasRenderingContext2D, k: Icon, cx: number, cy: number, r: number) {
  const tri = k === "volt" || k === "heat" || k === "bio" || k === "rad" || k === "crane" || k === "laser" || k === "fall" || k === "wind", blue = k === "helmet" || k === "silence";
  g.lineJoin = "round"; g.lineCap = "round";
  if (tri) { g.fillStyle = "#f4c21a"; g.strokeStyle = "#15171a"; g.lineWidth = r * 0.13; g.beginPath(); g.moveTo(cx, cy - r); g.lineTo(cx + r, cy + r * 0.78); g.lineTo(cx - r, cy + r * 0.78); g.closePath(); g.fill(); g.stroke(); cy += r * 0.2; }
  else if (k === "extinguisher") { g.fillStyle = "#c4261d"; g.fillRect(cx - r, cy - r, r * 2, r * 2); }
  else { g.fillStyle = blue ? "#1d5fae" : "#f4f4f0"; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); }
  const ink = tri ? "#15171a" : "#fff"; g.fillStyle = g.strokeStyle = ink; const s = tri ? r * 0.5 : r * 0.62, L = (p: number[][], fill = true) => { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(cx + x * s, cy + y * s) : g.moveTo(cx + x * s, cy + y * s))); if (fill) { g.closePath(); g.fill(); } else g.stroke(); }; g.lineWidth = s * 0.2;
  if (k === "volt") L([[0.25, -1], [-0.55, 0.15], [-0.05, 0.15], [-0.25, 1], [0.55, -0.2], [0.05, -0.2]]);
  else if (k === "heat") for (const x of [-0.55, 0, 0.55]) { g.beginPath(); g.moveTo(cx + x * s, cy + 0.8 * s); g.bezierCurveTo(cx + (x - 0.45) * s, cy + 0.3 * s, cx + (x + 0.45) * s, cy - 0.2 * s, cx + x * s, cy - 0.75 * s); g.stroke(); }
  else if (k === "rad") { for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + (i * Math.PI * 2) / 3 + Math.PI / 3; g.beginPath(); g.arc(cx, cy, s * 0.95, a - 0.52, a + 0.52); g.arc(cx, cy, s * 0.32, a + 0.52, a - 0.52, true); g.closePath(); g.fill(); } g.beginPath(); g.arc(cx, cy, s * 0.19, 0, 7); g.fill(); }
  else if (k === "bio") { for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + (i * Math.PI * 2) / 3; g.beginPath(); g.arc(cx + Math.cos(a) * s * 0.52, cy + Math.sin(a) * s * 0.52, s * 0.42, a + 0.55, a - 0.55); g.stroke(); } g.beginPath(); g.arc(cx, cy, s * 0.4, 0, 7); g.lineWidth = s * 0.13; g.stroke(); }
  else if (k === "laser") { L([[-1, 0], [0.1, 0]], false); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; L([[0.35 + Math.cos(a) * 0.22, Math.sin(a) * 0.22], [0.35 + Math.cos(a) * 0.66, Math.sin(a) * 0.66]], false); } }
  else if (k === "crane") { L([[0, -1], [0, -0.35]], false); g.beginPath(); g.arc(cx, cy - 0.12 * s, 0.24 * s, -1.5, 2.6); g.stroke(); g.fillRect(cx - 0.62 * s, cy + 0.25 * s, 1.24 * s, 0.5 * s); }
  else if (k === "fall") { g.beginPath(); g.arc(cx - 0.1 * s, cy - 0.72 * s, 0.2 * s, 0, 7); g.fill(); L([[-0.05, -0.45], [0.2, 0.15], [-0.25, 0.4]], false); L([[0.2, 0.15], [0.62, 0.35]], false); L([[-0.55, -0.35], [-0.05, -0.35], [0.5, -0.5]], false); L([[-1, 0.8], [0, 0.8]], false); }
  else if (k === "wind") for (const [y, x] of [[-0.5, 0.5], [0, 0.95], [0.5, 0.35]]) L([[-0.95, y], [x, y]], false);
  else if (k === "helmet") { g.beginPath(); g.arc(cx, cy + 0.15 * s, 0.75 * s, Math.PI, 0); g.fill(); g.fillRect(cx - s, cy + 0.15 * s, 2 * s, 0.22 * s); g.fillRect(cx - 0.12 * s, cy - 0.75 * s, 0.24 * s, 0.4 * s); }
  else if (k === "silence") { g.beginPath(); g.arc(cx, cy - 0.35 * s, 0.42 * s, 0, 7); g.stroke(); L([[0, -0.2], [0, 0.95]], false); }
  else if (k === "extinguisher") { g.fillRect(cx - 0.3 * s, cy - 0.4 * s, 0.6 * s, 1.35 * s); g.fillRect(cx - 0.12 * s, cy - 0.8 * s, 0.24 * s, 0.4 * s); L([[0.1, -0.7], [0.7, -0.75], [0.8, 0]], false); }
  else if (k === "noentry") { g.strokeStyle = "#c4261d"; g.lineWidth = r * 0.2; g.beginPath(); g.arc(cx, cy, r * 0.88, 0, 7); g.stroke(); g.beginPath(); g.moveTo(cx - r * 0.6, cy - r * 0.6); g.lineTo(cx + r * 0.6, cy + r * 0.6); g.stroke(); g.fillStyle = "#15171a"; g.beginPath(); g.arc(cx, cy - r * 0.42, r * 0.17, 0, 7); g.fill(); g.fillRect(cx - r * 0.2, cy - r * 0.2, r * 0.4, r * 0.75); }
}

// ---------- Colocación ----------
export interface SignCtx { O: THREE.Vector3; group: THREE.Group; accent: number; openSky: boolean; /** Alto útil de la pared en cada sala. */ wallH(r: RaidRoom): number; doorH: number }
export interface PlacedSign { kind: "door" | "number" | "floor" | "warn" | "screen" | "plan"; room: number; to?: number; pos: THREE.Vector3; w: number; h: number; normal: THREE.Vector3 }
interface Cell { b: THREE.Box3; /** Caja de cada triángulo (6 números). */ fine: number[] }
/** Celdas de 2 × 1,2 × 2 m de una malla fundida, con la caja de cada triángulo; lo que queda por encima de los carteles no cuenta. */
function cellsOf(m: THREE.Mesh, top: number): Cell[] {
  const P = m.geometry.getAttribute("position"), ix = m.geometry.index, n = ix ? ix.count : P.count, E = m.matrixWorld.elements, cells = new Map<number, Cell>(), W = new Float32Array(P.count * 3);
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); for (let k = 0; k < 3; k++) W[i * 3 + k] = E[k] * x + E[k + 4] * y + E[k + 8] * z + E[k + 12]; }
  for (let i = 0; i + 2 < n; i += 3) {
    const a = 3 * (ix ? ix.getX(i) : i), b = 3 * (ix ? ix.getX(i + 1) : i + 1), c = 3 * (ix ? ix.getX(i + 2) : i + 2);
    const y0 = Math.min(W[a + 1], W[b + 1], W[c + 1]); if (y0 > top) continue;
    const x0 = Math.min(W[a], W[b], W[c]), z0 = Math.min(W[a + 2], W[b + 2], W[c + 2]), x1 = Math.max(W[a], W[b], W[c]), y1 = Math.max(W[a + 1], W[b + 1], W[c + 1]), z1 = Math.max(W[a + 2], W[b + 2], W[c + 2]);
    const key = (Math.floor(x0 / 2) & 4095) * 4096 * 64 + (Math.floor(z0 / 2) & 4095) * 64 + (Math.floor(y0 / 1.2) & 63);
    let q = cells.get(key); if (!q) cells.set(key, q = { b: new THREE.Box3(), fine: [] });
    q.fine.push(x0, y0, z0, x1, y1, z1); q.b.min.x = Math.min(q.b.min.x, x0); q.b.min.y = Math.min(q.b.min.y, y0); q.b.min.z = Math.min(q.b.min.z, z0); q.b.max.x = Math.max(q.b.max.x, x1); q.b.max.y = Math.max(q.b.max.y, y1); q.b.max.z = Math.max(q.b.max.z, z1);
  }
  return [...cells.values()];
}
export interface Signage { placed: PlacedSign[]; repaint(): void; /** Parte del atlas ocupada (0 a 1). */ used: number }

const NORMAL: Record<DoorSide, [number, number]> = { n: [0, -1], s: [0, 1], e: [-1, 0], w: [1, 0] };

export function buildSigns(map: RaidMap, ctx: SignCtx): Signage {
  const { O, group } = ctx, atlas = new Atlas(), placed: PlacedSign[] = [], next = routeNext(map), accent = `#${new THREE.Color(ctx.accent).getHexString()}`;
  const plateMat = new THREE.MeshStandardMaterial({ map: atlas.tex, emissive: 0xffffff, emissiveMap: atlas.tex, emissiveIntensity: 0.32, roughness: 0.55, metalness: 0.15 });
  const paintMat = new THREE.MeshStandardMaterial({ map: atlas.tex, transparent: true, depthWrite: false, roughness: 0.9, emissive: 0xffffff, emissiveMap: atlas.tex, emissiveIntensity: 0.12, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const screenMat = new THREE.MeshBasicMaterial({ map: atlas.tex }), frameMat = new THREE.MeshStandardMaterial({ color: 0x23272c, roughness: 0.5, metalness: 0.6 });
  for (const m of [plateMat, paintMat, screenMat, frameMat]) m.userData.dressed = true; // (no llevan relieve automático)
  const uvd = (g: THREE.BufferGeometry, uv: readonly number[]) => { const a = g.getAttribute("uv") as THREE.BufferAttribute; for (let i = 0; i < a.count; i++) a.setXY(i, uv[0] + a.getX(i) * (uv[2] - uv[0]), uv[1] + a.getY(i) * (uv[3] - uv[1])); return g; };
  const put = (geo: THREE.BufferGeometry, mat: THREE.Material, p: THREE.Vector3, ry: number, order = 0) => { const m = new THREE.Mesh(geo, mat); m.position.copy(p); m.rotation.y = ry; m.userData.noBlock = true; m.userData.sign = true; m.renderOrder = order; m.raycast = () => {}; group.add(m); return m; };

  // Mallas sólidas del mapa con su caja, para medir la pared
  group.updateMatrixWorld(true); const solids: { m: THREE.Mesh; b: THREE.Box3; fine?: number[] }[] = [];
  group.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh || !m.visible || Array.isArray(m.material) || (m.material as THREE.Material).transparent || m.userData.sign) return; 
    if (/^lum_/.test(m.name)) return; // (luz sin cuerpo)
    // Los lotes de luminarias son una sola malla para todo el mapa: cuenta la caja de cada pieza, no la del conjunto
    // (y lo mismo con cualquier otro lote fundido que cruce el mapa: atrezo, tuberías… se parte por celdas)
    const L = m.userData.boxes as THREE.Box3[] | undefined; if (L) { for (const b of L) solids.push({ m, b }); return; }
    const b = new THREE.Box3().setFromObject(m);
    if (Math.max(b.max.x - b.min.x, b.max.z - b.min.z) > 30) for (const c of cellsOf(m, O.y + 4.6)) solids.push({ m, ...c }); else solids.push({ m, b }); });
  /** ¿Hay algo sólido dentro de la caja? */
  const busy = (a: THREE.Box3) => solids.some((k) => { if (!k.b.intersectsBox(a)) return false; const F = k.fine; if (!F) return true;
    for (let i = 0; i < F.length; i += 6) if (F[i] <= a.max.x && F[i + 3] >= a.min.x && F[i + 1] <= a.max.y && F[i + 4] >= a.min.y && F[i + 2] <= a.max.z && F[i + 5] >= a.min.z) return true; return false; });
  const ray = new THREE.Raycaster(), out = new THREE.Vector3(), area = new THREE.Box3();
  /** Pared lisa detrás de un cartel de w × h centrado en `t` (a lo largo) e `y`: su punto, o null si no la hay. */
  const wallAt = (r: RaidRoom, side: DoorSide, t0: number, y: number, w: number, h: number): THREE.Vector3 | null => {
    const [nx, nz] = NORMAL[side], ax = nz !== 0, half = (ax ? r.d : r.w) / 2, REACH = Math.min(6, half - 1);
    const wx = O.x + r.cx - nx * half + (ax ? t0 : 0), wz = O.z + r.cz - nz * half + (ax ? 0 : t0); // (punto en la cara interior del muro)
    // Nada de coberturas delante (se taparía o quedaría pegado a una caja)
    for (const c of r.covers) { const along = Math.abs((ax ? c.x - r.cx : c.z - r.cz) - t0), off = Math.abs((ax ? c.z - r.cz : c.x - r.cx) + (ax ? nz : nx) * half) - (ax ? c.d : c.w) / 2; if (along < (ax ? c.w : c.d) / 2 + w / 2 + 0.1 && off < 2.2 && (c.y ?? 0) + c.h > y - h / 2 - 0.1 && (c.y ?? 0) < y + h / 2) return null; }
    area.min.set(wx - (ax ? w : 0.6), y - h, wz - (ax ? 0.6 : w)); area.max.set(wx + (ax ? w : 0.6), y + h, wz + (ax ? 0.6 : w)); area.expandByPoint(out.set(wx + nx * REACH, y, wz + nz * REACH));
    const near = [...new Set(solids.filter((s) => s.b.intersectsBox(area)).map((s) => s.m))]; let lo = 99, hi = 0;
    for (const [u, v] of [[0, 0], [-0.48, -0.48], [0.48, -0.48], [-0.48, 0.48], [0.48, 0.48], [0, 0.48], [0, -0.48], [-0.48, 0], [0.48, 0], [0.24, 0], [-0.24, 0]]) {
      ray.set(new THREE.Vector3(wx + nx * REACH + (ax ? u * w : 0), y + v * h, wz + nz * REACH + (ax ? 0 : u * w)), out.set(-nx, 0, -nz).clone()); ray.far = REACH + 0.3;
      const hit = ray.intersectObjects(near, false)[0]; if (!hit) return null; lo = Math.min(lo, hit.distance); hi = Math.max(hi, hit.distance);
    }
    if (hi - lo > 0.12) return null; // (relieve, viga o hueco: no asienta bien)
    const k = REACH - lo + 0.012; return new THREE.Vector3(wx + nx * k, y, wz + nz * k);
  };
  const yawOf = (side: DoorSide) => { const [nx, nz] = NORMAL[side]; return Math.atan2(nx, nz); };
  const taken: { room: number; side: DoorSide; a: number; b: number; y0: number; y1: number }[] = [];
  const onWall = (r: RaidRoom, side: DoorSide, ts: number[], ys: number[], w: number, h: number) => {
    const ax = NORMAL[side][1] !== 0, half = (ax ? r.w : r.d) / 2, dw = doorsOf(map, r).includes(side) ? doorWidth(map, r, side) / 2 + 0.35 : 0;
    for (const y of ys) for (const t0 of ts) {
      if (Math.abs(t0) + w / 2 > half - 0.4 || (dw && Math.abs(t0) - w / 2 < dw) || y + h / 2 > ctx.wallH(r) - 0.15) continue;
      if (taken.some((q) => q.room === r.i && q.side === side && t0 + w / 2 > q.a - 0.25 && t0 - w / 2 < q.b + 0.25 && y + h / 2 > q.y0 - 0.15 && y - h / 2 < q.y1 + 0.15)) continue;
      const p = wallAt(r, side, t0, y, w, h); if (!p) continue;
      taken.push({ room: r.i, side, a: t0 - w / 2, b: t0 + w / 2, y0: y - h / 2, y1: y + h / 2 }); return p;
    }
    return null;
  };
  const note = (kind: PlacedSign["kind"], r: RaidRoom, side: DoorSide | null, pos: THREE.Vector3, w: number, h: number, to?: number) => { const n = side ? NORMAL[side] : [0, 0]; placed.push({ kind, room: r.i, to, pos: pos.clone(), w, h, normal: side ? new THREE.Vector3(n[0], 0, n[1]) : new THREE.Vector3(0, 1, 0) }); };

  // ---------- Dibujos ----------
  const doorDraw = (to: number, main: boolean): Draw => (g, w, h) => {
    plate(g, w, h, main ? "#17324a" : "#33383d", to + 3); g.fillStyle = main ? accent : "#8d959c"; g.fillRect(14, 24, 62, h - 48);
    g.fillStyle = main ? "#0b1218" : "#1b1e21"; g.beginPath(); g.moveTo(45, 34); g.lineTo(68, 66); g.lineTo(54, 66); g.lineTo(54, h - 34); g.lineTo(36, h - 34); g.lineTo(36, 66); g.lineTo(22, 66); g.closePath(); g.fill();
    g.textAlign = "left"; g.textBaseline = "alphabetic"; g.fillStyle = "#f3f5f2"; g.font = `bold 22px ${FONT}`; g.fillText(t("sg.sector"), 92, 40); fit(g, num2(to), 90, 118, 92, 108);
    fit(g, pick(roomName(map, to)).toUpperCase(), 208, 74, 50, w - 226); g.fillStyle = main ? accent : "#a9b0b5"; fit(g, t(main ? "sg.main" : map.rooms[to].kind === "start" ? "sg.back" : "sg.side"), 208, 114, 28, w - 226, "normal");
  };
  const numberDraw = (r: RaidRoom): Draw => (g, w, h) => {
    g.fillStyle = "rgba(232,230,218,0.92)"; g.textAlign = "left"; g.textBaseline = "alphabetic"; fit(g, num2(r.i), 6, h - 66, 230, w * 0.62, "900"); g.font = `bold 34px ${FONT}`; g.save(); g.translate(w * 0.7, h - 70); g.rotate(-Math.PI / 2); g.fillText(t("sg.sector"), 0, 0); g.restore();
    g.fillRect(8, h - 54, w - 16, 5); fit(g, pick(roomName(map, r.i)).toUpperCase(), 8, h - 14, 36, w - 16); g.fillStyle = accent; for (let i = 0; i < 5; i++) { g.beginPath(); const y = 44 + i * 31; g.moveTo(w * 0.78, y + 18); g.lineTo(w * 0.95, y); g.lineTo(w * 0.95, y + 14); g.lineTo(w * 0.78, y + 32); g.fill(); } wear(g, w, h, r.i + 2);
  };
  const floorDraw = (to: number, main: boolean): Draw => (g, w, h) => {
    g.fillStyle = main ? "rgba(236,196,52,0.9)" : "rgba(226,228,222,0.72)"; g.beginPath(); g.moveTo(w / 2, 6); g.lineTo(w - 16, h * 0.36); g.lineTo(w - 16, h * 0.52); g.lineTo(w / 2, h * 0.24); g.lineTo(16, h * 0.52); g.lineTo(16, h * 0.36); g.closePath(); g.fill();
    g.textAlign = "center"; g.textBaseline = "alphabetic"; fit(g, num2(to), w / 2, h - 12, h * 0.5, w - 20, "900"); wear(g, w, h, to + 31, 1.5);
  };
  const warnDraw = (k: Icon, s: Two, seed: number): Draw => (g, w, h) => { plate(g, w, h, "#e9e8e0", seed); icon(g, k, w / 2, h * 0.38, w * 0.3); g.fillStyle = "#15171a"; g.textAlign = "center"; g.textBaseline = "alphabetic"; const words = pick(s).toUpperCase().split(" "), lines: string[] = [""]; for (const x of words) { const c = lines[lines.length - 1]; if (c && (c + x).length > 13) lines.push(x); else lines[lines.length - 1] = c ? `${c} ${x}` : x; } const size = lines.length > 2 ? 21 : 26; lines.forEach((l, i) => fit(g, l, w / 2, h * 0.75 + (i - (lines.length - 1) / 2) * (size + 3) + 8, size, w - 30)); };
  const scr = (g: CanvasRenderingContext2D, w: number, h: number, title: string) => { g.fillStyle = "#071016"; g.fillRect(0, 0, w, h); g.fillStyle = accent; g.fillRect(0, 0, w, 34); g.fillStyle = "#061014"; g.textAlign = "left"; g.textBaseline = "alphabetic"; fit(g, title, 12, 26, 24, w - 24); };
  const dataDraw = (r: RaidRoom): Draw => (g, w, h) => {
    scr(g, w, h, `${num2(r.i)} · ${pick(roomName(map, r.i)).toUpperCase()}`); const rows = READOUTS[map.theme] ?? READOUTS.datacore;
    rows.slice(0, 4).forEach(([k, v], i) => { const y = 64 + i * 33; g.textAlign = "left"; g.fillStyle = "#9fb4bb"; fit(g, pick(k), 14, y, 20, w * 0.6, "normal"); const s = v[Math.floor(h01(r.i + 1, i) * v.length)]; g.textAlign = "right"; g.fillStyle = s === "OK" ? "#7dffa0" : "#f0f6f4"; fit(g, getLang() === "es" ? s : s.replace(/(\d)\.(\d{3})/g, "$1,$2").replace(/(\d),(\d)(?!\d\d)/g, "$1.$2"), w - 14, y, 24, w * 0.36); g.fillStyle = "rgba(160,200,210,0.16)"; g.fillRect(12, y + 8, w - 24, 1); });
    g.strokeStyle = accent; g.lineWidth = 2.5; g.beginPath(); for (let x = 0; x <= w - 28; x += 7) { const y = h - 10 - (0.5 + 0.5 * Math.sin(x * 0.05 + r.i)) * 22 - h01(x, r.i) * 9; if (x) g.lineTo(14 + x, y); else g.moveTo(14, y); } g.stroke();
  };
  const planDraw = (r: RaidRoom): Draw => (g, w, h) => {
    scr(g, w, h, t("sg.plan")); const xs = map.rooms.map((q) => q.cell[0]), zs = map.rooms.map((q) => q.cell[1]), mx = (Math.min(...xs) + Math.max(...xs)) / 2, mz = (Math.min(...zs) + Math.max(...zs)) / 2, nx = Math.max(...xs) - Math.min(...xs) + 1, nz = Math.max(...zs) - Math.min(...zs) + 1;
    // Por casillas (no a escala: así los números se leen) y orientado según se mira la pantalla: arriba es delante
    const k0 = plans.get(r.i) ?? "n", rot = { n: 0, e: 1, s: 2, w: 3 }[k0], cols = rot % 2 ? nz : nx, rows = rot % 2 ? nx : nz, cw = Math.min((w - 20) / cols, 84), ch = Math.min((h - 66) / rows, 56);
    const P = (q: RaidRoom): [number, number] => { const a = q.cell[0] - mx, b = q.cell[1] - mz, [u, v] = rot === 0 ? [-a, -b] : rot === 1 ? [b, -a] : rot === 2 ? [a, b] : [-b, a]; return [w / 2 + u * cw, 36 + (h - 62) / 2 + v * ch]; };
    g.strokeStyle = "#6b8792"; g.lineWidth = 6; for (const c of map.corridors) { const [a, b] = P(map.rooms[c.a]), [d, e] = P(map.rooms[c.b]); g.beginPath(); g.moveTo(a, b); if (Math.abs(a - d) > 1 && Math.abs(b - e) > 1) { const first = c.sides?.[0] ?? "n", alongX = first === "e" || first === "w"; if (alongX !== (rot % 2 === 1)) g.lineTo(d, b); else g.lineTo(a, e); } g.lineTo(d, e); g.stroke(); }
    for (const q of map.rooms) { const [cx, cy] = P(q), W = cw * 0.7, H = ch * 0.72, X = cx - W / 2, Y = cy - H / 2, here = q.i === r.i; g.fillStyle = here ? accent : q.kind === "boss" ? "#7a2a2e" : "#1b2d36"; g.fillRect(X, Y, W, H); g.strokeStyle = here ? "#fff" : "#7f9ca6"; g.lineWidth = here ? 4 : 2; g.strokeRect(X, Y, W, H); g.fillStyle = here ? "#061014" : "#f0f5f6"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = `bold ${Math.round(H * 0.72)}px ${FONT}`; g.fillText(num2(q.i), cx, cy + 1); }
    g.textAlign = "left"; g.textBaseline = "alphabetic"; g.fillStyle = accent; g.fillRect(14, h - 22, 12, 12); g.fillStyle = "#dbe7ea"; g.font = `18px ${FONT}`; g.fillText(t("sg.here"), 32, h - 11); g.fillStyle = "#7a2a2e"; g.fillRect(w * 0.52, h - 22, 12, 12); g.fillStyle = "#dbe7ea"; g.fillText(t("sg.goal"), w * 0.52 + 18, h - 11);
  };
  const plans = new Map<number, DoorSide>();

  // ---------- Reparto ----------
  const doorUv = new Map<string, number[] | null>(), floorUv = new Map<string, number[] | null>(), warnUv = new Map<number, number[] | null>(), warns = WARNINGS[map.theme] ?? WARNINGS.datacore;
  const blank = atlas.add(8, 8, (g, w, h) => { g.fillStyle = "#2b2f34"; g.fillRect(0, 0, w, h); })!;
  const board = (w: number, h: number, d: number, uv: readonly number[]) => { const g = new THREE.BoxGeometry(w, h, d).translate(0, 0, d / 2), a = g.getAttribute("uv") as THREE.BufferAttribute; for (let i = 0; i < a.count; i++) { const f = i >= 16 && i < 20 ? uv : blank; a.setXY(i, f[0] + a.getX(i) * (f[2] - f[0]), f[1] + a.getY(i) * (f[3] - f[1])); } return g; };
  const screen = (p: THREE.Vector3, side: DoorSide, w: number, h: number, uv: readonly number[]) => { const ry = yawOf(side); put(new THREE.BoxGeometry(w + 0.1, h + 0.1, 0.07).translate(0, 0, 0.035), frameMat, p, ry); put(new THREE.BoxGeometry(w * 0.5, 0.05, 0.05).translate(0, h / 2 + 0.07, 0.05), frameMat, p, ry); put(uvd(new THREE.PlaneGeometry(w, h).translate(0, 0, 0.074), uv), screenMat, p, ry); };
  for (const r of map.rooms) {
    const targets = doorTargets(map, r), sides: DoorSide[] = ["n", "s", "e", "w"], free = sides.filter((s) => !targets.some((q) => q.side === s));
    for (const { side, to } of targets) {
      const main = next[r.i] === to, key = `${to}|${main}`, dw = doorWidth(map, r, side) / 2, [nx, nz] = NORMAL[side], ax = nz !== 0; let W = 2.6, H = 0.743;
      if (!doorUv.has(key)) doorUv.set(key, atlas.add(504, 144, doorDraw(to, main)));
      const uv = doorUv.get(key); if (uv) {
        // Grande si cabe (se lee desde el otro lado de la sala); si no, la de 2,1 m
        const spot = () => { const c = dw + 0.45 + W / 2; return onWall(r, side, [c, -c, c + 0.5, -c - 0.5, c + 1.1, -c - 1.1, c + 1.8, -c - 1.8], [2.15, 2.6, 3.1, 1.75], W, H); };
        let p = spot(); if (!p) { W = 2.1; H = 0.6; p = spot(); }
        if (p) { put(board(W, H, 0.035, uv), plateMat, p, yawOf(side)); note("door", r, side, p, W, H, to); }
        else { // sin pared plana (azoteas, nexo…): un poste junto a la boca, fuera del paso
          // Se prueba cada vez más adentro: en la Arena las gradas ocupan los primeros cinco metros
          const y = 2.35, ry = yawOf(side); let best: { q: THREE.Vector3; c: THREE.Vector3 } | null = null;
          for (const inset of [0.55, 1.6, 2.8, 4.0, 5.1, 6.2]) { for (const [sg, far] of [[1, 0], [-1, 0], [1, 0.9], [-1, 0.9], [1, 1.9], [-1, 1.9]]) {
            const off = (ax ? r.d : r.w) / 2 - inset, t0 = sg * (dw + 0.42 + far), q = new THREE.Vector3(O.x + r.cx - nx * off + (ax ? t0 : 0), 0, O.z + r.cz - nz * off + (ax ? 0 : t0)), c = q.clone().add(new THREE.Vector3((ax ? sg * (W / 2 - 0.12) : 0) + nx * 0.04, y, (ax ? 0 : sg * (W / 2 - 0.12)) + nz * 0.04));
            if (r.covers.some((k) => Math.abs(O.x + k.x - q.x) < k.w / 2 + 0.5 && Math.abs(O.z + k.z - q.z) < k.d / 2 + 0.5)) continue;
            // Placa y poste libres, y nada delante hasta metro y medio
            area.min.set(c.x - (ax ? W / 2 : 0.05) - Math.max(0, -nx) * 1.5, y - H / 2, c.z - (ax ? 0.05 : W / 2) - Math.max(0, -nz) * 1.5); area.max.set(c.x + (ax ? W / 2 : 0.05) + Math.max(0, nx) * 1.5, y + H / 2, c.z + (ax ? 0.05 : W / 2) + Math.max(0, nz) * 1.5); if (busy(area)) continue;
            area.min.set(q.x - 0.05, 0.3, q.z - 0.05); area.max.set(q.x + 0.05, y, q.z + 0.05); if (busy(area)) continue; best = { q, c }; break;
          } if (best) break; }
          if (best) { put(new THREE.CylinderGeometry(0.035, 0.045, y + H / 2, 8).translate(0, (y + H / 2) / 2, 0), frameMat, best.q, ry); put(new THREE.CylinderGeometry(0.14, 0.16, 0.05, 10).translate(0, 0.025, 0), frameMat, best.q, ry); put(board(W, H, 0.035, uv), plateMat, best.c, ry); note("door", r, side, best.c, W, H, to); }
        }
      }
      // Flecha del suelo, a 2,6 m de la puerta, leída al ir hacia ella
      if (!floorUv.has(key)) floorUv.set(key, atlas.add(150, 200, floorDraw(to, main)));
      const fu = floorUv.get(key), off = (ax ? r.d : r.w) / 2 - 2.6, fx = r.cx - nx * off, fz = r.cz - nz * off;
      if (fu && !r.covers.some((k) => Math.abs(k.x - fx) < k.w / 2 + 0.8 && Math.abs(k.z - fz) < k.d / 2 + 0.8 && (k.y ?? 0) < 0.6)) { const p = new THREE.Vector3(O.x + fx, 0.018, O.z + fz); put(uvd(new THREE.PlaneGeometry(1.2, 1.6).rotateX(-Math.PI / 2), fu), paintMat, p, yawOf(side), 2); note("floor", r, null, p, 1.2, 1.6, to); }
    }
    if (ctx.openSky) continue;
    const span = (s: DoorSide, step: number) => { const half = (s === "n" || s === "s" ? r.w : r.d) / 2, a: number[] = []; for (let k = 0; k < half; k += step) { a.push(k); if (k) a.push(-k); } return a; };
    // Plano «estás aquí» junto a la puerta por la que se entra (en la pared de enfrente si no cabe)
    if (r.kind !== "boss") for (const s of [...targets.map((q) => q.side), ...free]) { const p = onWall(r, s, span(s, 1.1), [1.7, 2.1], 1.3, 0.95); if (!p) continue; plans.set(r.i, s); const uv = atlas.add(312, 228, planDraw(r)); if (uv) { screen(p, s, 1.3, 0.95, uv); note("plan", r, s, p, 1.3, 0.95); } break; }
    // Número de sector, grande, en la pared sin puerta más ancha
    for (const s of [...free, ...targets.map((q) => q.side)]) { const p = onWall(r, s, span(s, 1.6), [2.7, 3.4, 2.2], 2.4, 1.7); if (!p) continue; const uv = atlas.add(384, 272, numberDraw(r)); if (uv) { put(uvd(new THREE.PlaneGeometry(2.4, 1.7), uv), paintMat, p, yawOf(s), 1); note("number", r, s, p, 2.4, 1.7); } break; }
    // Pantalla del tema y dos avisos
    if (r.kind !== "start") for (const s of [...free, ...targets.map((q) => q.side)].reverse()) { const p = onWall(r, s, span(s, 1.3).reverse(), [1.75, 2.2], 1.2, 0.9); if (!p) continue; const uv = atlas.add(320, 240, dataDraw(r)); if (uv) { screen(p, s, 1.2, 0.9, uv); note("screen", r, s, p, 1.2, 0.9); } break; }
    let k = 0; for (const s of [sides[r.i % 4], sides[(r.i + 2) % 4], sides[(r.i + 1) % 4]]) { if (k >= 2) break; const i = (r.i + k) % warns.length, p = onWall(r, s, span(s, 1.7).reverse(), [1.75, 2.2], 0.62, 0.78); if (!p) continue; if (!warnUv.has(i)) warnUv.set(i, atlas.add(176, 222, warnDraw(warns[i][0], warns[i][1], i))); const uv = warnUv.get(i); if (uv) { put(board(0.62, 0.78, 0.02, uv), plateMat, p, yawOf(s)); note("warn", r, s, p, 0.62, 0.78); k++; } }
  }
  atlas.paint();
  return { placed, repaint: () => atlas.paint(), used: atlas.used };
}
