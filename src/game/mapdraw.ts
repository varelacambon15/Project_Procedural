// Dibujo del mapa 2D (minimapa y mapa grande) en un lienzo, a partir de la planta pura de floorplan.ts (tarea 23).
// Cada cosa se distingue por forma además de por color: jefe = calavera, objetivo = diana, salida = flecha en un aro,
// puerta cerrada = barra con aspa, cofre = caja, botín = rombo con el color de su rareza, terminal = pantalla.
import { colorMode, tone } from "./colorblind";
import { edgeMark, planView, type FloorPlan, type PlanExit, type PlanExitKind } from "./floorplan";

export interface MapFoe { x: number; z: number; boss: boolean; /** Dron de escolta. */ ally?: boolean; alpha: number }
export interface MapOptions {
  /** Ancho y alto del lienzo (cuadrado). */ size: number;
  /** Tamaño de iconos y trazos: 1 = minimapa. */ k: number; pad: number;
  /** Por debajo de estos px por metro se centra en el jugador (0 = siempre entero). */ minScale: number;
  /** Rótulo de cada sala (mapa grande). */ label?: (r: { n?: number; role?: string }) => string; font?: string;
  /** Nombre de cada zona del hall (mapa grande). */ zoneName?: (clave: string) => string;
  /** Segundos, para el latido del objetivo (0 = quieto). */ t: number;
}
export const MAP_COLORS: Record<PlanExitKind | "player" | "foe" | "boss", string> = {
  door: "#7fe6ec", locked: "#ff6a5a", terminal: "#59b8ff", extract: "#7affc8", goal: "#ffcf6a", objective: "#ffb02e", chest: "#ffe08a", loot: "#e8f4f6", player: "#eafcff", foe: "#ff4a5a", boss: "#f2a541",
};
/** Color de cada marca: el de siempre o, con un modo de daltonismo, el de su significado (las formas ya eran distintas). */
const TONES: Partial<Record<keyof typeof MAP_COLORS, Parameters<typeof tone>[0]>> = { door: "door", locked: "danger", terminal: "terminal", extract: "ally", goal: "goal", objective: "goal", foe: "foe", boss: "boss" };
export const mapColor = (k: keyof typeof MAP_COLORS) => { const m = colorMode() === "off" ? undefined : TONES[k]; return m ? tone(m) : MAP_COLORS[k]; };
type G = CanvasRenderingContext2D;
const poly = (g: G, p: number[]) => { g.beginPath(); for (let i = 0; i < p.length; i += 2) if (i) g.lineTo(p[i], p[i + 1]); else g.moveTo(p[i], p[i + 1]); g.closePath(); };

/** Icono centrado en (0,0) para un tamaño `r` (medio lado). También lo usa la leyenda. */
export function mapIcon(g: G, kind: PlanExitKind, r: number, color = mapColor(kind), beat = 0) {
  g.save(); g.fillStyle = color; g.strokeStyle = color; g.lineWidth = Math.max(1.5, r * 0.3); g.lineCap = "round"; g.lineJoin = "round";
  // Reborde oscuro: que se lea sobre cualquier sala
  g.shadowColor = "rgba(0,0,0,.9)"; g.shadowBlur = r * 0.5;
  if (kind === "door") g.fillRect(-r * 0.7, -r * 0.7, r * 1.4, r * 1.4);
  else if (kind === "locked") { g.fillRect(-r, -r, r * 2, r * 2); g.shadowBlur = 0; g.strokeStyle = "#1a0b0a"; g.beginPath(); g.moveTo(-r * 0.5, -r * 0.5); g.lineTo(r * 0.5, r * 0.5); g.moveTo(r * 0.5, -r * 0.5); g.lineTo(-r * 0.5, r * 0.5); g.stroke(); }
  else if (kind === "terminal") { g.strokeRect(-r * 0.9, -r * 0.8, r * 1.8, r * 1.25); g.fillRect(-r * 0.5, r * 0.7, r, r * 0.25); }
  else if (kind === "chest") { g.fillRect(-r, -r * 0.7, r * 2, r * 1.5); g.shadowBlur = 0; g.fillStyle = "#1c1608"; g.fillRect(-r, -r * 0.15, r * 2, r * 0.22); g.fillRect(-r * 0.22, -r * 0.3, r * 0.44, r * 0.6); }
  else if (kind === "loot") { poly(g, [0, -r, r * 0.8, 0, 0, r, -r * 0.8, 0]); g.fill(); g.shadowBlur = 0; g.strokeStyle = "#0a1418"; g.lineWidth = Math.max(1, r * 0.2); g.stroke(); }
  else if (kind === "goal") { // calavera
    g.beginPath(); g.arc(0, -r * 0.2, r * 0.95, Math.PI * 0.85, Math.PI * 2.15); g.lineTo(r * 0.5, r * 0.55); g.lineTo(r * 0.5, r); g.lineTo(-r * 0.5, r); g.lineTo(-r * 0.5, r * 0.55); g.closePath(); g.fill();
    g.shadowBlur = 0; g.fillStyle = "#14100a"; g.beginPath(); g.arc(-r * 0.38, -r * 0.1, r * 0.27, 0, 7); g.arc(r * 0.38, -r * 0.1, r * 0.27, 0, 7); g.fill();
  } else if (kind === "objective") { g.beginPath(); g.arc(0, 0, r * (1 + 0.28 * beat), 0, 7); g.stroke(); g.beginPath(); g.arc(0, 0, r * 0.42, 0, 7); g.fill(); }
  else { g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); poly(g, [0, -r * 0.6, r * 0.55, r * 0.1, r * 0.2, r * 0.1, r * 0.2, r * 0.6, -r * 0.2, r * 0.6, -r * 0.2, r * 0.1, -r * 0.55, r * 0.1]); g.fill(); }
  g.restore();
}

const SIZE: Record<PlanExitKind, number> = { door: 5, locked: 6, terminal: 6, extract: 10, goal: 10, objective: 9, chest: 6.5, loot: 6 };
/** Lo que se sigue viendo en el borde cuando queda fuera de la ventana. */
const EDGE = new Set<PlanExitKind>(["goal", "objective", "extract"]);

export function drawPlan(g: G, plan: FloorPlan, foes: readonly MapFoe[], o: MapOptions) {
  const S = o.size, k = o.k, v = planView(plan.bounds, plan.player, S, o.pad, o.minScale), X = (x: number) => S / 2 + (x - v.cx) * v.sc, Z = (z: number) => S / 2 + (z - v.cz) * v.sc;
  g.clearRect(0, 0, S, S); g.save(); g.lineCap = "round"; g.lineJoin = "round";
  for (const p of plan.paths) {
    g.strokeStyle = "rgba(127,230,236,.17)"; g.lineWidth = Math.max(4 * k, p.w * v.sc);
    g.beginPath(); g.moveTo(X(p.x0), Z(p.z0)); if (p.bend) g.lineTo(X(p.bend[0]), Z(p.bend[1])); g.lineTo(X(p.x1), Z(p.z1)); g.stroke();
  }
  for (const r of plan.rects) {
    const x = X(r.x - r.w / 2), z = Z(r.z - r.d / 2), w = Math.max(2, r.w * v.sc), d = Math.max(2, r.d * v.sc);
    if (r.kind === "building") { g.fillStyle = "rgba(127,230,236,.10)"; g.fillRect(x, z, w, d); g.strokeStyle = "rgba(127,230,236,.22)"; g.lineWidth = 2 * k; g.strokeRect(x, z, w, d); continue; }
    // Sin visitar: solo el contorno a trazos. Visitada: con fondo. Despejada: fondo lleno y visto. Actual: borde brillante.
    g.fillStyle = r.current ? "rgba(127,230,236,.24)" : r.state === "clear" ? "rgba(70,150,150,.42)" : r.state === "seen" ? "rgba(127,230,236,.13)" : "rgba(8,16,20,.72)"; g.fillRect(x, z, w, d);
    g.strokeStyle = r.current ? "#7fe6ec" : r.state === "unseen" ? "rgba(150,190,196,.55)" : "rgba(127,230,236,.5)"; g.lineWidth = (r.current ? 3 : 2) * k;
    if (r.state === "unseen" && !r.current) g.setLineDash([5 * k, 5 * k]); g.strokeRect(x, z, w, d); g.setLineDash([]);
    if (r.state === "clear" && !r.current && (!o.label || Math.min(w, d) > 34 * k)) { const c = Math.min(w, d) * 0.16, a = o.label ? z + d - c * 1.7 : z + d / 2, bx = o.label ? x + w - c * 1.8 : x + w / 2; g.strokeStyle = "rgba(160,255,214,.85)"; g.lineWidth = 2.4 * k; g.beginPath(); g.moveTo(bx - c, a); g.lineTo(bx - c * 0.25, a + c * 0.75); g.lineTo(bx + c, a - c * 0.8); g.stroke(); }
    if (o.label) {
      const s = o.label(r); if (!s) continue; const fs = Math.min(17 * k, Math.max(9 * k, w * 0.16)); g.font = `${fs}px ${o.font ?? "monospace"}`; g.textAlign = "left"; g.textBaseline = "top"; g.fillStyle = r.current ? "#eafcff" : r.state === "unseen" ? "rgba(190,214,218,.8)" : "rgba(214,244,246,.95)";
      s.split("\n").forEach((l, i) => { if (!i || g.measureText(l).width < w - 10 * k) g.fillText(l, x + 6 * k, z + 6 * k + i * fs * 1.15); }); // (lo que no cabe no se aprieta: ya está el icono)
    }
  }
  for (const q of plan.zones ?? []) {
    const x = X(q.x - q.w / 2), z = Z(q.z - q.d / 2), w = q.w * v.sc, d = q.d * v.sc, m = 2.5 * k;
    g.fillStyle = q.color; g.globalAlpha = 0.16; g.fillRect(x + m, z + m, w - m * 2, d - m * 2); g.globalAlpha = 0.6; g.fillRect(x + m, z + m, w - m * 2, 1.5 * k); g.globalAlpha = 1;
    if (!o.zoneName) continue; let fs = 14 * k; const s = o.zoneName(q.name); g.textAlign = "left"; g.textBaseline = "top"; do g.font = `${fs}px ${o.font ?? "monospace"}`; while (g.measureText(s).width > w - 12 * k && (fs -= 0.5 * k) > 7 * k); g.fillText(s, x + 7 * k, z + 8 * k);
  }
  const beat = o.t ? 0.5 + 0.5 * Math.sin(o.t * 4) : 0, order = [...plan.exits].sort((a, b) => SIZE[a.kind] - SIZE[b.kind]);
  const at = (e: PlanExit, x: number, z: number, s = 1) => { g.save(); g.translate(x, z); mapIcon(g, e.kind, SIZE[e.kind] * k * s, e.color ?? mapColor(e.kind), beat); g.restore(); };
  for (const e of order) { const x = X(e.x), z = Z(e.z); if (!edgeMark(x, z, S, 4 * k)) at(e, x, z); }
  // Enemigos (E07): los mismos que en el radar, con su brillo según la distancia
  for (const f of foes) { g.globalAlpha = f.alpha; const c = f.ally ? tone("ally") : mapColor(f.boss ? "boss" : "foe"), x = X(f.x), z = Z(f.z); g.fillStyle = c;
    if (colorMode() !== "off" && !f.ally) { const r = (f.boss ? 10 : 7) * k; poly(g, [x, z - r, x + r * 0.95, z + r * 0.8, x - r * 0.95, z + r * 0.8]); if (f.boss) g.arc(x, z + 1.5 * k, 2.8 * k, 0, Math.PI * 2, true); g.fill("evenodd"); continue; } // (daltonismo: enemigo, triángulo; jefe, más grande y hueco)
    g.beginPath(); g.arc(x, z, (f.boss ? 5.5 : 4.5) * k, 0, 7); g.fill(); }
  g.globalAlpha = 1;
  // Fuera de la ventana: icono pegado al borde y punta hacia donde queda
  if (!v.whole) for (const e of order) {
    if (!EDGE.has(e.kind)) continue; const m = edgeMark(X(e.x), Z(e.z), S, 24 * k); if (!m || !edgeMark(X(e.x), Z(e.z), S, 4 * k)) continue;
    at(e, m.x, m.z, 0.85); g.save(); g.translate(m.x, m.z); g.rotate(m.a); g.fillStyle = mapColor(e.kind); poly(g, [0, -21 * k, 6 * k, -13 * k, -6 * k, -13 * k]); g.fill(); g.restore();
  }
  // Jugador: punta en el sentido de la vista (yaw 0 mira a -Z)
  const px = Math.max(10 * k, Math.min(S - 10 * k, X(plan.player.x))), pz = Math.max(10 * k, Math.min(S - 10 * k, Z(plan.player.z)));
  g.translate(px, pz); g.rotate(-plan.player.yaw); g.scale(k, k); g.fillStyle = MAP_COLORS.player; g.strokeStyle = "#06242a"; g.lineWidth = 2; poly(g, [0, -13, 9, 10, 0, 5, -9, 10]); g.stroke(); g.fill();
  g.restore();
}
