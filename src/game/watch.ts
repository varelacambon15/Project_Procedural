// Reloj inteligente de la muñeca izquierda. De serie va APAGADO (cristal negro); se enciende al ponerle un software en la
// ranura «Reloj» del inventario (pestaña Armadura). La malla y el cristal salen de tools/brazos-fp.mjs (material «pantalla»).
import * as THREE from "three";

export type WatchSoft = "luz" | "constantes" | "brujula" | "botin" | "amenaza" | "crono" | "hora" | "cubo" | "estrellas" | "ondas" | "vida" | "lluvia" | "rebote";
export interface WatchDef { id: WatchSoft; /** hora y util: sirven para algo; anim: salvapantallas. */ tipo: "hora" | "util" | "anim"; color: string; /** Dibujos por segundo. */ fps: number; /** Créditos en Intendencia (0: de serie). */ precio: number; /** Nivel de jugador que pide. */ nivel: number }
/** Para añadir un software: una entrada aquí, su dibujo en `DIBUJO` y sus textos `wt.<id>` y `wt.d.<id>`. */
export const WATCH: readonly WatchDef[] = [
  { id: "hora", tipo: "hora", color: "#ff9a4a", fps: 2, precio: 0, nivel: 1 },
  { id: "luz", tipo: "util", color: "#f4f7ff", fps: 4, precio: 600, nivel: 1 },
  { id: "constantes", tipo: "util", color: "#ff5a48", fps: 20, precio: 500, nivel: 2 },
  { id: "crono", tipo: "util", color: "#ffc24a", fps: 10, precio: 400, nivel: 2 },
  { id: "brujula", tipo: "util", color: "#7ad8ff", fps: 20, precio: 900, nivel: 4 },
  { id: "amenaza", tipo: "util", color: "#ff7d3a", fps: 20, precio: 1400, nivel: 6 },
  { id: "botin", tipo: "util", color: "#ffd34a", fps: 12, precio: 1800, nivel: 8 },
  { id: "cubo", tipo: "anim", color: "#ff8a3c", fps: 15, precio: 250, nivel: 1 },
  { id: "estrellas", tipo: "anim", color: "#f4ead8", fps: 15, precio: 250, nivel: 1 },
  { id: "ondas", tipo: "anim", color: "#ff6a3a", fps: 15, precio: 250, nivel: 1 },
  { id: "vida", tipo: "anim", color: "#ffc24a", fps: 6, precio: 250, nivel: 1 },
  { id: "lluvia", tipo: "anim", color: "#ffb060", fps: 12, precio: 250, nivel: 1 },
  { id: "rebote", tipo: "anim", color: "#ff5a48", fps: 15, precio: 250, nivel: 1 },
];
export const watchDef = (id: string | null | undefined): WatchDef | null => WATCH.find((w) => w.id === id) ?? null;
/** Lo guardado, saneado: un software que ya no existe deja el reloj apagado. */
export const fixWatch = (x: unknown): WatchSoft | null => (typeof x === "string" ? watchDef(x)?.id ?? null : null);

/** Programas que se tienen: la hora viene de serie y nunca falta la que esté puesta. */
export const fixWatchOwned = (raw: unknown, puesto: string | null = null): WatchSoft[] => WATCH.filter((w) => !w.precio || w.id === puesto || (Array.isArray(raw) && raw.includes(w.id))).map((w) => w.id);
/** Lo que miden los programas útiles; lo rellena el juego cada fotograma. Los ángulos son respecto a donde miras (0 = delante, + a la derecha). */
export const reloj = { vida: 100, vidaMax: 100, escudo: 0, rumbo: 0, meta: null as { ang: number; dist: number } | null, botin: null as { ang: number; dist: number } | null, golpe: null as { ang: number; hace: number } | null, tiempo: 0, bajas: 0, luz: true };

/** Lienzo del reloj (proporción del cristal, 0,92). */
export const WW = 176, WH = 192;
const MONO = "600 1px 'Chakra Petch', 'Segoe UI', system-ui, sans-serif", letra = (px: number, peso = 600) => MONO.replace("600", String(peso)).replace("1px", px + "px");
/** Azar repetible 0..1 por índice (los dibujos no guardan estado: el mismo segundo da el mismo cuadro). */
const azar = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
type G2 = CanvasRenderingContext2D;

const VC = 22, VF = 24;
/** Juego de la vida: siembra fija por vuelta de 90 pasos, calculada una sola vez por paso. */
let vida: { vuelta: number; paso: number; c: Uint8Array } | null = null;
function pasoVida(k: number): Uint8Array {
  const vuelta = Math.floor(k / 90), paso = k % 90;
  if (!vida || vida.vuelta !== vuelta || vida.paso > paso) vida = { vuelta, paso: 0, c: Uint8Array.from({ length: VC * VF }, (_, i) => (azar(i + vuelta * 977) < 0.3 ? 1 : 0)) };
  while (vida.paso < paso) {
    const a = vida.c, b = new Uint8Array(a.length);
    for (let y = 0; y < VF; y++) for (let x = 0; x < VC; x++) { let n = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) if (i || j) n += a[((y + j + VF) % VF) * VC + ((x + i + VC) % VC)]; b[y * VC + x] = n === 3 || (n === 2 && a[y * VC + x]) ? 1 : 0; }
    vida.c = b; vida.paso++;
  }
  return vida.c;
}

/** Hora del dispositivo, en el formato del idioma del juego. */
export function horaTexto(d: Date, lang: string) {
  const h = d.getHours(), m = String(d.getMinutes()).padStart(2, "0");
  return lang === "en" ? { h: String(h % 12 || 12), m, sufijo: h < 12 ? "AM" : "PM" } : { h: String(h).padStart(2, "0"), m, sufijo: "" };
}

const texto = (g: G2, v: string, x: number, y: number, px: number, c: string, al: CanvasTextAlign = "center") => { g.textAlign = al; g.textBaseline = "alphabetic"; g.font = letra(px, 700); g.fillStyle = c; g.fillText(v, x, y); };
/** Flecha hacia un ángulo, alrededor del centro de la esfera. */
const flecha = (g: G2, ang: number, r: number, t: number, c: string) => { const x = WW / 2 + Math.sin(ang) * r, y = 84 - Math.cos(ang) * r, p = (a: number, k: number): [number, number] => [x + Math.sin(ang + a) * t * k, y - Math.cos(ang + a) * t * k]; g.fillStyle = c; g.beginPath(); g.moveTo(...p(0, 1)); g.lineTo(...p(2.5, 0.9)); g.lineTo(...p(Math.PI, 0.35)); g.lineTo(...p(-2.5, 0.9)); g.closePath(); g.fill(); };
const esfera = (g: G2, r = 66) => { g.lineWidth = 3; g.strokeStyle = "#3a332c"; g.beginPath(); g.arc(WW / 2, 84, r, 0, 6.3); g.stroke(); };
const DIBUJO: Record<WatchSoft, (g: G2, s: number, color: string, lang: string) => void> = {
  luz(g, _s, color) {
    if (reloj.luz) { g.fillStyle = "#ffffff"; g.fillRect(0, 0, WW, WH); return; }
    g.strokeStyle = color; g.lineWidth = 6; g.globalAlpha = 0.45; g.beginPath(); g.arc(WW / 2, WH / 2, 30, 0, 6.3); g.stroke(); for (let i = 0; i < 8; i++) { const a = i * 0.7854; g.beginPath(); g.moveTo(WW / 2 + Math.cos(a) * 44, WH / 2 + Math.sin(a) * 44); g.lineTo(WW / 2 + Math.cos(a) * 60, WH / 2 + Math.sin(a) * 60); g.stroke(); } g.globalAlpha = 1;
  },
  constantes(g, s, color) {
    const k = reloj.vida / Math.max(1, reloj.vidaMax), mal = k < 0.35, c = mal ? "#ff3a2a" : k < 0.65 ? "#ffb347" : "#6fe08a", v = mal ? 2.3 : k < 0.65 ? 1.6 : 1.1;
    // electro: late más deprisa cuanto peor estás
    g.strokeStyle = c; g.lineWidth = 4; g.lineJoin = "round"; g.beginPath(); const onda = (q: number) => { const f = ((q % 1) + 1) % 1; return f < 0.08 ? -8 * Math.sin((f / 0.08) * 3.14) : f < 0.14 ? 0 : f < 0.17 ? 10 : f < 0.22 ? -44 + (f - 0.17) * 200 : f < 0.27 ? 22 : f < 0.42 ? -12 * Math.sin(((f - 0.27) / 0.15) * 3.14) : 0; }; for (let x = 0; x <= WW; x += 3) { const y = 54 + onda((x / WW) * 1.6 + s * v); if (x) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke();
    texto(g, String(Math.max(0, Math.round(reloj.vida))), WW / 2, 142, 62, mal && s % 0.6 < 0.3 ? "#7a1a12" : "#f6efe4"); const w = WW - 32; g.fillStyle = "#2a2420"; g.fillRect(16, 156, w, 9); g.fillRect(16, 171, w, 7); g.fillStyle = c; g.fillRect(16, 156, w * Math.min(1, Math.max(0, k)), 9); g.fillStyle = "#7ad8ff"; g.fillRect(16, 171, w * Math.min(1, reloj.escudo / Math.max(1, reloj.vidaMax)), 7); void color;
  },
  crono(g, _s, color, lang) {
    const t = Math.max(0, reloj.tiempo), m = Math.floor(t / 60), x = Math.floor(t % 60); texto(g, `${m}:${String(x).padStart(2, "0")}`, WW / 2, 78, 58, "#f6efe4"); texto(g, `.${Math.floor((t * 10) % 10)}`, WW - 14, 102, 24, color, "right"); g.fillStyle = "#2a2420"; g.fillRect(14, 110, WW - 28, 3);
    texto(g, String(reloj.bajas), 18, 168, 46, color, "left"); texto(g, lang === "en" ? "KILLS" : "BAJAS", WW - 14, 166, 22, "#cfc3b1", "right");
  },
  brujula(g, _s, color, lang) {
    esfera(g); const n = lang === "en" ? ["N", "E", "S", "W"] : ["N", "E", "S", "O"]; for (let i = 0; i < 24; i++) { const a = (i * Math.PI) / 12 - reloj.rumbo, q = i % 6 === 0; if (q) { g.textBaseline = "middle"; g.textAlign = "center"; g.font = letra(26, 700); g.fillStyle = i ? "#cfc3b1" : "#ff6a4a"; g.fillText(n[i / 6], WW / 2 + Math.sin(a) * 50, 85 - Math.cos(a) * 50); } else { g.strokeStyle = "#8a7f72"; g.lineWidth = 2; g.beginPath(); g.moveTo(WW / 2 + Math.sin(a) * 58, 84 - Math.cos(a) * 58); g.lineTo(WW / 2 + Math.sin(a) * 65, 84 - Math.cos(a) * 65); g.stroke(); } }
    g.fillStyle = "#f6efe4"; g.beginPath(); g.moveTo(WW / 2, 4); g.lineTo(WW / 2 - 8, 18); g.lineTo(WW / 2 + 8, 18); g.fill(); if (reloj.meta) { flecha(g, reloj.meta.ang, 14, 22, color); texto(g, `${Math.round(reloj.meta.dist)} m`, WW / 2, 182, 32, color); } else { g.fillStyle = "#5d564e"; g.beginPath(); g.arc(WW / 2, 84, 6, 0, 6.3); g.fill(); texto(g, "—", WW / 2, 180, 30, "#5d564e"); }
  },
  amenaza(g, s, color) {
    esfera(g); g.strokeStyle = "#2a2420"; for (const r of [22, 44]) { g.beginPath(); g.arc(WW / 2, 84, r, 0, 6.3); g.stroke(); } g.fillStyle = "#f6efe4"; g.beginPath(); g.moveTo(WW / 2, 74); g.lineTo(WW / 2 - 7, 92); g.lineTo(WW / 2 + 7, 92); g.fill();
    const h = reloj.golpe; if (h && h.hace < 6) { const k = 1 - h.hace / 6, a = h.ang - Math.PI / 2; g.globalAlpha = 0.25 + 0.75 * k * (h.hace < 1 ? 0.7 + 0.3 * Math.sin(s * 30) : 1); g.strokeStyle = color; g.lineWidth = 20; g.beginPath(); g.arc(WW / 2, 84, 54, a - 0.42, a + 0.42); g.stroke(); flecha(g, h.ang, 26, 13, color); g.globalAlpha = 1; texto(g, `${h.hace.toFixed(0)} s`, WW / 2, 182, 30, color); } else texto(g, "OK", WW / 2, 182, 30, "#6fe08a");
  },
  botin(g, s, color) {
    const b = reloj.botin; esfera(g); if (!b) { const a = s * 1.6; g.strokeStyle = "#8a6f2a"; g.lineWidth = 5; g.beginPath(); g.moveTo(WW / 2, 84); g.lineTo(WW / 2 + Math.sin(a) * 62, 84 - Math.cos(a) * 62); g.stroke(); texto(g, "—", WW / 2, 180, 30, "#5d564e"); return; }
    const k = Math.max(0, 1 - b.dist / 40), r = 62 * Math.min(1, b.dist / 40); g.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(s * (1.5 + k * 7))); g.fillStyle = color; g.beginPath(); g.arc(WW / 2 + Math.sin(b.ang) * r, 84 - Math.cos(b.ang) * r, 9 + k * 6, 0, 6.3); g.fill(); g.globalAlpha = 1; g.fillStyle = "#f6efe4"; g.fillRect(WW / 2 - 3, 81, 6, 6); texto(g, `${Math.round(b.dist)} m`, WW / 2, 182, 32, color);
  },
  hora(g, s, color, lang) {
    const d = new Date(), q = horaTexto(d, lang), seg = d.getSeconds();
    g.textAlign = "center"; g.textBaseline = "alphabetic";
    g.fillStyle = "#f6efe4"; g.font = letra(78, 700); g.fillText(q.h, WW / 2, 78); g.fillStyle = color; g.fillText(q.m, WW / 2, 143);
    g.font = letra(24); g.fillStyle = "#cfc3b1"; g.fillText((q.sufijo ? q.sufijo + " · " : "") + d.toLocaleDateString(lang === "en" ? "en-GB" : "es-ES", { weekday: "short", day: "numeric" }).toUpperCase(), WW / 2, 173);
    // segundero: el marco se va llenando
    const w = WW - 14, h = WH - 14, L = 2 * (w + h); g.lineWidth = 4; g.strokeStyle = "#2a2420"; g.strokeRect(7, 7, w, h); g.strokeStyle = color; g.setLineDash([(L * (seg + 1)) / 60, L]); g.strokeRect(7, 7, w, h); g.setLineDash([]);
    void s;
  },
  cubo(g, s, color) {
    const a = s * 0.7, b = s * 0.45, V: [number, number, number][] = [];
    for (let i = 0; i < 8; i++) { const x = i & 1 ? 1 : -1, y = i & 2 ? 1 : -1, z = i & 4 ? 1 : -1, x1 = x * Math.cos(a) - z * Math.sin(a), z1 = x * Math.sin(a) + z * Math.cos(a), y1 = y * Math.cos(b) - z1 * Math.sin(b), z2 = y * Math.sin(b) + z1 * Math.cos(b), k = 122 / (z2 + 3.4); V.push([WW / 2 + x1 * k, WH / 2 + y1 * k, z2]); }
    g.lineCap = "round";
    for (let i = 0; i < 8; i++) for (const m of [1, 2, 4]) if (!(i & m)) { const p = V[i], q = V[i | m], c = (p[2] + q[2]) / 2; g.globalAlpha = 0.95 - (c + 1.7) * 0.2; g.lineWidth = 6.5 - (c + 1.7) * 1.1; g.strokeStyle = color; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke(); }
    g.globalAlpha = 1; g.fillStyle = "#fff4e4"; for (const [x, y, z] of V) { const r = 5 - z; g.fillRect(x - r / 2, y - r / 2, r, r); }
  },
  estrellas(g, s, color) {
    for (let i = 0; i < 70; i++) { const f = (s * 0.28 + azar(i)) % 1, a = azar(i + 100) * 6.283, r0 = 0.1 + azar(i + 200) * 0.9, k = 26 / (1.12 - f), k0 = 26 / (1.17 - f), x = Math.cos(a) * r0, y = Math.sin(a) * r0; g.globalAlpha = Math.min(1, f * 1.6); g.strokeStyle = i % 5 ? color : "#ff9a4a"; g.lineWidth = 1 + f * 4; g.beginPath(); g.moveTo(WW / 2 + x * k0, WH / 2 + y * k0); g.lineTo(WW / 2 + x * k, WH / 2 + y * k); g.stroke(); }
    g.globalAlpha = 1;
  },
  ondas(g, s, color) {
    g.lineWidth = 5; g.lineJoin = "round";
    for (let c = 0; c < 5; c++) { g.globalAlpha = 1 - c * 0.18; g.strokeStyle = c === 0 ? "#ffe2c4" : color; g.beginPath(); for (let x = 0; x <= WW; x += 6) { const e = Math.sin((x / WW) * Math.PI), y = WH / 2 + e * (Math.sin(x * 0.045 + s * 2.2 + c * 0.55) * 40 + Math.sin(x * 0.09 - s * 1.4 + c * 0.8) * 16); if (x) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke(); }
    g.globalAlpha = 1;
  },
  vida(g, s, color) { const c = pasoVida(Math.floor(s * 6)), t = WW / VC; g.fillStyle = color; for (let i = 0; i < c.length; i++) if (c[i]) g.fillRect((i % VC) * t + 0.8, Math.floor(i / VC) * (WH / VF) + 0.8, t - 1.6, WH / VF - 1.6); },
  lluvia(g, s, color) {
    g.font = letra(30, 700); g.textAlign = "center"; g.textBaseline = "middle"; const T = "0123456789ABCDEF<>/+=";
    for (let c = 0; c < 7; c++) { const v = 2.5 + azar(c) * 3.5, y0 = (s * v + azar(c + 50) * 14) % 14; for (let k = 0; k < 6; k++) { const f = Math.floor(y0) - k; if (f < 0 || f > 7) continue; g.globalAlpha = 1 - k / 6.5; g.fillStyle = k ? color : "#fff6ea"; g.fillText(T[Math.floor(azar(c * 31 + f * 7 + Math.floor(s * 1.5 + c)) * T.length)], 13 + c * 25, 14 + f * 24); } }
    g.globalAlpha = 1;
  },
  rebote(g, s, color) {
    const w = 74, h = 44, tri = (v: number, m: number) => { const q = ((v % (2 * m)) + 2 * m) % (2 * m); return q < m ? q : 2 * m - q; }, X = s * 34, Y = s * 27, x = tri(X, WW - w), y = tri(Y, WH - h), n = Math.floor(X / (WW - w)) + Math.floor(Y / (WH - h)), col = [color, "#ffb347", "#f4ead8", "#ff7d9c"][n % 4];
    g.fillStyle = col; g.fillRect(x, y, w, h); g.fillStyle = "#0a0908"; g.font = letra(34, 700); g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("PG", x + w / 2, y + h / 2 + 2);
  },
};

/** Pinta un software en `g` en el segundo `s`; `luz` 0..1 es el encendido (la imagen se abre desde una línea). */
export function drawWatch(g: G2, id: WatchSoft | null, s: number, lang: string, luz = 1) {
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.fillStyle = "#050505"; g.fillRect(0, 0, WW, WH);
  const d = watchDef(id); if (!d || luz <= 0) return;
  const a = Math.min(1, luz * 2), b = Math.max(0.02, Math.min(1, luz * 2 - 1)); g.setTransform(a, 0, 0, b, (WW * (1 - a)) / 2, (WH * (1 - b)) / 2);
  if (luz < 0.6) { g.fillStyle = d.color; g.fillRect(0, 0, WW, WH); } else DIBUJO[d.id](g, s, d.color, lang);
  g.setTransform(1, 0, 0, 1, 0, 0);
}

/** Cristal del reloj: uno para todos los brazos. Apagado no gasta nada: ni dibuja ni sube textura. */
export const screenMat = new THREE.MeshStandardMaterial({ name: "pantalla", color: 0x050506, roughness: 0.09, metalness: 0, emissive: 0x000000, envMapIntensity: 1.1 });
let lienzo: HTMLCanvasElement | null = null, tex: THREE.CanvasTexture | null = null, soft: WatchSoft | null = null, viejo: WatchSoft | null = null, luz = 0, seg = 0, cuadro = -1;
export function setWatch(id: WatchSoft | null) { if (id === soft) return; if (id === null) viejo = soft; else { viejo = id; luz = 0; } soft = id; cuadro = -1; }
export const watchOn = () => luz > 0;
/** Cada fotograma: enciende o apaga en 0,5 s y redibuja solo a los fps del software. */
export function tickWatch(dt: number, lang: string) {
  const d = watchDef(soft ?? viejo); if (!d || (soft === null && luz <= 0)) return;
  const antes = luz; seg += dt; luz = soft ? Math.min(1, luz + dt / 0.5) : Math.max(0, luz - dt / 0.35);
  if (typeof document === "undefined") return;
  if (!lienzo) { lienzo = document.createElement("canvas"); lienzo.width = WW; lienzo.height = WH; tex = new THREE.CanvasTexture(lienzo); tex.colorSpace = THREE.SRGBColorSpace; tex.flipY = false; tex.anisotropy = 4; screenMat.emissiveMap = tex; screenMat.needsUpdate = true; }
  const k = Math.floor(seg * d.fps); if (k === cuadro && antes === luz) return; cuadro = k;
  drawWatch(lienzo.getContext("2d")!, d.id, seg, lang, luz); tex!.needsUpdate = true; screenMat.emissive.setScalar(luz > 0 ? 0.95 : 0);
}
