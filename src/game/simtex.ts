// Texturas de la estética de simulación (referencias de Coded Arms): baldosas hexagonales con juntas luminosas y
// paneles holográficos con datos. Dibujado por código; el brillo va en un mapa emisivo aparte. (E30) Solo las pantallas
// y hologramas (dataPanel) siguen pixelados: suelos con filtro lineal y mipmaps.
import * as THREE from "three";
import { adoptPainted } from "./paintedtex";
import { settings } from "./settings";

/** Hexágonos de punta arriba: ancho de baldosa W = √3·R y alto 3R (dos filas desplazadas), así se repite sin cortes. */
const HW = 64, HR = HW / Math.sqrt(3), HH = Math.round(3 * HR);
/** Generador determinista (mismo dibujo en cada arranque: capturas comparables). */
function seeded(seed: number) { let a = seed | 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/** Recorre los hexágonos que tocan un lienzo de `px` periodos horizontales (y uno vertical, dos filas). */
function forHex(px: number, f: (cx: number, cy: number, id: number) => void) {
  for (let row = -1; row <= 3; row++) for (let col = -1; col <= px + 1; col++) {
    const odd = ((row % 2) + 2) % 2, cx = col * HW + (odd ? HW / 2 : 0), cy = row * 1.5 * HR;
    f(cx, cy, odd * 16 + (((col % px) + px) % px)); // misma celda a ambos lados de la costura: repite sin corte
  }
}
function hexPath(g: CanvasRenderingContext2D, cx: number, cy: number, rad = HR) {
  g.beginPath();
  for (let k = 0; k < 6; k++) { const a = Math.PI / 2 + (k * Math.PI) / 3, x = cx + Math.cos(a) * rad, y = cy + Math.sin(a) * rad; if (k) g.lineTo(x, y); else g.moveTo(x, y); }
  g.closePath();
}
function hexGrid(g: CanvasRenderingContext2D, px = 1) { forHex(px, (cx, cy) => { hexPath(g, cx, cy); g.stroke(); }); }
/** Grano por píxel (±am) sobre lo ya dibujado; sin lectura de píxeles (lienzo de pruebas) no hace nada. */
function grain(g: CanvasRenderingContext2D, w: number, h: number, am: number, r: () => number) {
  try {
    const img = g.getImageData(0, 0, w, h), d = img.data;
    for (let i = 0; i < d.length; i += 4) { const v = (r() - 0.5) * am; d[i] += v; d[i + 1] += v; d[i + 2] += v; }
    g.putImageData(img, 0, 0);
  } catch { /* lienzo sin getImageData */ }
}
/** Mapa de normales (Sobel envolvente) desde un lienzo de alturas en gris. */
function normalFrom(hc: HTMLCanvasElement, strength: number): HTMLCanvasElement {
  const w = hc.width, h = hc.height, out = document.createElement("canvas"); out.width = w; out.height = h;
  try {
    const src = hc.getContext("2d")!.getImageData(0, 0, w, h).data, go = out.getContext("2d")!, img = go.createImageData(w, h), d = img.data;
    const at = (x: number, y: number) => src[((((y % h) + h) % h) * w + (((x % w) + w) % w)) * 4] / 255;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength, dy = (at(x, y + 1) - at(x, y - 1)) * strength, l = Math.hypot(dx, dy, 1), j = (y * w + x) * 4;
      d[j] = (-dx / l * 0.5 + 0.5) * 255; d[j + 1] = (dy / l * 0.5 + 0.5) * 255; d[j + 2] = (1 / l * 0.5 + 0.5) * 255; d[j + 3] = 255;
    }
    go.putImageData(img, 0, 0);
  } catch { const go = out.getContext("2d"); if (go) { go.fillStyle = "rgb(128,128,255)"; go.fillRect(0, 0, w, h); } }
  return out;
}
const hexCache = new Map<string, { map: THREE.CanvasTexture; emissive: THREE.CanvasTexture; rough: THREE.CanvasTexture; normal: THREE.CanvasTexture | null }>();
/**
 * Suelo de baldosas hexagonales: color, emisivo (juntas), rugosidad (baldosa pulida, junta rugosa) y, salvo en Baja,
 * normales con bisel en el canto de cada baldosa. (E30) Antes: 64 px con filtro nearest y ruido aleatorio (se veían
 * los píxeles de cerca). Ahora: lienzo ×4 con dos periodos (4 baldosas distintas: cada una con su tono, manchas
 * suaves, grano a resolución plena y arañazos), filtro lineal + mipmaps. Baja: la versión ligera (64 px, 1 periodo).
 */
export function hexFloor(base: string, joint: string, rep: [number, number]) {
  const key = `${base}|${joint}|${rep.join(",")}`;
  const hit = hexCache.get(key); if (hit) return hit;
  const light = settings.quality === "low", S = light ? 1 : 4, PX = light ? 1 : 2;
  const W = HW * PX * S, H = HH * S, r = seeded(0x5eed + base.length * 31);
  const canvas = () => { const c = document.createElement("canvas"); c.width = W; c.height = H; return c; };
  // ---- color ----
  const c = canvas(), g = c.getContext("2d")!;
  g.save(); g.scale(S, S);
  g.fillStyle = base; g.fillRect(0, 0, HW * PX, HH);
  const tone = new Map<number, number>();
  forHex(PX, (cx, cy, id) => {
    let t = tone.get(id); if (t === undefined) { t = (r() - 0.5) * 0.14; tone.set(id, t); }
    g.fillStyle = t > 0 ? `rgba(255,255,255,${t})` : `rgba(0,0,0,${-t})`; hexPath(g, cx, cy); g.fill();
  });
  // manchas suaves (repetidas en la costura) y desgaste claro en el centro de paso
  const blots = Array.from({ length: light ? 4 : 10 }, () => ({ x: r() * HW * PX, y: r() * HH, rad: 6 + r() * 16, a: 0.05 + r() * 0.08, dark: r() > 0.3 }));
  for (const b of blots) for (const ox of [-HW * PX, 0, HW * PX]) for (const oy of [-HH, 0, HH]) {
    const x = b.x + ox, y = b.y + oy, q = g.createRadialGradient?.(x, y, 0, x, y, b.rad);
    const col = b.dark ? "20,22,26" : "230,232,236";
    if (q && typeof (q as CanvasGradient).addColorStop === "function") { q.addColorStop(0, `rgba(${col},${b.a})`); q.addColorStop(1, `rgba(${col},0)`); g.fillStyle = q; }
    else g.fillStyle = `rgba(${col},${b.a * 0.5})`;
    g.fillRect(x - b.rad, y - b.rad, b.rad * 2, b.rad * 2);
  }
  // junta: hueco oscuro y filo claro de bisel
  g.strokeStyle = joint; g.lineWidth = 3; hexGrid(g, PX);
  if (!light) { g.strokeStyle = "rgba(255,255,255,0.07)"; g.lineWidth = 0.6; forHex(PX, (cx, cy) => { hexPath(g, cx, cy, HR - 2.2); g.stroke(); }); }
  g.restore();
  if (!light) {
    grain(g, W, H, 14, r);
    for (let i = 0; i < 70; i++) { // arañazos finos de botas y carros (1 px a resolución plena)
      const x = r() * W, y = r() * H, l = 8 + r() * 60, a = r() * Math.PI;
      g.strokeStyle = r() > 0.5 ? `rgba(255,255,255,${0.04 + r() * 0.07})` : `rgba(0,0,0,${0.06 + r() * 0.1})`;
      g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    }
  }
  // ---- emisivo (solo las juntas) ----
  const e = canvas(), ge = e.getContext("2d")!;
  ge.fillStyle = "#000"; ge.fillRect(0, 0, W, H); ge.save(); ge.scale(S, S); ge.strokeStyle = "#fff"; ge.lineWidth = 1; hexGrid(ge, PX); ge.restore();
  // ---- rugosidad: baldosa algo pulida con zonas de paso más lisas; junta rugosa ----
  const rc = canvas(), gr = rc.getContext("2d")!;
  gr.save(); gr.scale(S, S);
  gr.fillStyle = "#b4b4b4"; gr.fillRect(0, 0, HW * PX, HH);
  forHex(PX, (cx, cy, id) => { const t = tone.get(id) ?? 0; gr.fillStyle = `rgba(${t > 0 ? 255 : 0},${t > 0 ? 255 : 0},${t > 0 ? 255 : 0},${Math.abs(t) * 0.8})`; hexPath(gr, cx, cy); gr.fill(); });
  for (const b of blots) { gr.fillStyle = b.dark ? "rgba(235,235,235,0.10)" : "rgba(90,90,90,0.12)"; gr.fillRect(b.x - b.rad / 2, b.y - b.rad / 2, b.rad, b.rad); }
  gr.strokeStyle = "#f2f2f2"; gr.lineWidth = 3; hexGrid(gr, PX);
  gr.restore();
  if (!light) grain(gr, W, H, 18, r);
  // ---- normales: bisel en el canto (alturas por anillos) + micrograno ----
  let normal: THREE.CanvasTexture | null = null;
  if (!light) {
    const hc = canvas(), gh = hc.getContext("2d")!;
    gh.fillStyle = "#fff"; gh.fillRect(0, 0, W, H); gh.save(); gh.scale(S, S);
    // bisel en rampa: 14 anillos de ancho decreciente (el escalón de 0,5 px base se suaviza con el desenfoque)
    for (let i = 13; i >= 0; i--) { const v = Math.round(55 + (i / 13) * 200); gh.strokeStyle = `rgb(${v},${v},${v})`; gh.lineWidth = 3 + i * 0.5; hexGrid(gh, PX); }
    gh.restore();
    // desenfoque envolvente (se dibuja el lienzo en 3×3 para que la costura no corte el bisel)
    const hb = canvas(), gb = hb.getContext("2d")!;
    if (typeof (gb as { filter?: string }).filter === "string") { gb.filter = `blur(${S * 0.6}px)`; for (const ox of [-W, 0, W]) for (const oy of [-H, 0, H]) gb.drawImage(hc, ox, oy); gb.filter = "none"; }
    else gb.drawImage(hc, 0, 0);
    grain(gb, W, H, 5, r);
    normal = finish(normalFrom(hb, 2.6), false);
  }
  function finish(cv: HTMLCanvasElement, srgb: boolean) {
    const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0] / PX, rep[1]);
    t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  const out = { map: finish(c, true), emissive: finish(e, true), rough: finish(rc, false), normal };
  hexCache.set(key, out);
  return out;
}
/** Panel holográfico con columnas de números y una cabecera (se usa como mapa emisivo, sobre un plano oscuro). */
export function dataPanel(color = "#5fe0ff", seed = 1) {
  const c = document.createElement("canvas"); c.width = 128; c.height = 96; const g = c.getContext("2d")!;
  let s = seed; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  g.fillStyle = "#000"; g.fillRect(0, 0, 128, 96); g.fillStyle = color; g.fillRect(0, 0, 128, 3); g.font = "8px monospace";
  for (let y = 12; y < 92; y += 9) for (let x = 3; x < 124; x += 15) { g.globalAlpha = 0.35 + r() * 0.65; g.fillText(String(Math.floor(r() * 9000 + 1000)), x, y); }
  g.globalAlpha = 1; g.strokeStyle = color; g.strokeRect(1, 1, 126, 94);
  const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace; return t;
}

/**
 * Suelo rico (encargo «suelo, cajas y aspecto plano»): en vez de una sola baldosa repetida, una textura procedural
 * a 256 px con chapas de distinto tamaño, rejillas, canales, marcas de uso, remaches y suciedad en las juntas.
 * Se repite sin cortes; el mapa emisivo solo lleva una línea de canal y unos pilotos tenues (nada de rejilla brillante).
 */
export function richFloor(base: string, joint: string, accent: string, rep: [number, number]) {
  const S = 256, c = document.createElement("canvas"); c.width = c.height = S; const g = c.getContext("2d")!;
  const e = document.createElement("canvas"); e.width = e.height = S; const ge = e.getContext("2d")!;
  const r = document.createElement("canvas"); r.width = r.height = S; const gr = r.getContext("2d")!;
  let s = 1234567; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  g.fillStyle = base; g.fillRect(0, 0, S, S);
  ge.fillStyle = "#000"; ge.fillRect(0, 0, S, S);
  gr.fillStyle = "#9c9c9c"; gr.fillRect(0, 0, S, S);
  // Variacion de tono entre chapas (zonas rectangulares de tamanos distintos, sin cortes en el borde)
  const sheets: [number, number, number, number][] = [
    [0, 0, 160, 96], [160, 0, 96, 64], [160, 64, 96, 96], [0, 96, 96, 160],
    [96, 96, 64, 64], [96, 160, 64, 96], [160, 160, 96, 96], [64, 64, 32, 32],
  ];
  for (const [x, y, w, h] of sheets) {
    const d = (rnd() - 0.5) * 0.16;
    g.fillStyle = d > 0 ? `rgba(255,255,255,${d})` : `rgba(0,0,0,${-d})`;
    g.fillRect(x, y, w, h);
    gr.fillStyle = `rgba(${d > 0 ? 255 : 0},${d > 0 ? 255 : 0},${d > 0 ? 255 : 0},${Math.abs(d) * 0.6})`;
    gr.fillRect(x, y, w, h);
  }
  // Ruido fino de material
  for (let i = 0; i < 4200; i++) {
    const v = rnd() > 0.5 ? 255 : 0;
    g.fillStyle = `rgba(${v},${v},${v},${rnd() * 0.06})`;
    g.fillRect(Math.floor(rnd() * S), Math.floor(rnd() * S), 1 + Math.floor(rnd() * 3), 1);
    gr.fillStyle = `rgba(${v},${v},${v},${rnd() * 0.05})`;
    gr.fillRect(Math.floor(rnd() * S), Math.floor(rnd() * S), 2, 1);
  }
  // Juntas: doble linea (hueco oscuro + filo claro) en los bordes de cada chapa
  const seam = (x0: number, y0: number, x1: number, y1: number) => {
    g.strokeStyle = joint; g.lineWidth = 2; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    g.strokeStyle = "rgba(255,255,255,0.10)"; g.lineWidth = 1; g.beginPath(); g.moveTo(x0 + 1, y0 + 1); g.lineTo(x1 + 1, y1 + 1); g.stroke();
    gr.strokeStyle = "#e0e0e0"; gr.lineWidth = 3; gr.beginPath(); gr.moveTo(x0, y0); gr.lineTo(x1, y1); gr.stroke();
  };
  seam(0, 0, S, 0); seam(0, 0, 0, S);
  for (const [x, y, w, h] of sheets) { seam(x, y, x + w, y); seam(x, y, x, y + h); }
  // Remaches en las esquinas de las chapas grandes
  for (const [x, y, w, h] of sheets) if (w >= 96 && h >= 96) for (const [dx, dy] of [[7, 7], [w - 7, 7], [7, h - 7], [w - 7, h - 7]]) {
    g.fillStyle = "rgba(0,0,0,0.45)"; g.fillRect(x + dx, y + dy, 4, 4);
    g.fillStyle = "rgba(255,255,255,0.18)"; g.fillRect(x + dx, y + dy, 2, 2);
    gr.fillStyle = "#d8d8d8"; gr.fillRect(x + dx, y + dy, 4, 4);
  }
  // Rejillas de ventilacion: lamas oscuras con filo claro
  const grate = (x: number, y: number, w: number, h: number) => {
    g.fillStyle = "#161a1e"; g.fillRect(x - 2, y - 2, w + 4, h + 4);
    for (let yy = y; yy < y + h; yy += 5) { g.fillStyle = "#05070a"; g.fillRect(x, yy, w, 3); g.fillStyle = "rgba(255,255,255,0.10)"; g.fillRect(x, yy + 3, w, 1); }
    gr.fillStyle = "#f4f4f4"; gr.fillRect(x - 2, y - 2, w + 4, h + 4);
  };
  grate(16, 118, 62, 30);
  grate(176, 20, 52, 26);
  // Canales empotrados: franja oscura con linea de acento tenue
  for (const yy of [42, 170]) {
    g.fillStyle = "#15191d"; g.fillRect(0, yy, S, 10);
    g.fillStyle = "rgba(255,255,255,0.10)"; g.fillRect(0, yy, S, 1); g.fillStyle = "rgba(0,0,0,0.5)"; g.fillRect(0, yy + 9, S, 2);
    gr.fillStyle = "#f0f0f0"; gr.fillRect(0, yy, S, 12);
    g.fillStyle = accent; ge.fillStyle = accent;
    for (let x = 8; x < S; x += 32) {
      g.globalAlpha = 0.55; ge.globalAlpha = 0.85;
      g.fillRect(x, yy + 4, 14, 2); ge.fillRect(x, yy + 4, 14, 2);
      g.globalAlpha = 1; ge.globalAlpha = 1;
    }
  }
  // Franja de seguridad gastada en el borde de una chapa
  for (let x = 100; x < 156; x += 8) {
    g.fillStyle = (x / 8) % 2 ? "rgba(210,160,40,0.55)" : "rgba(20,20,20,0.55)";
    g.fillRect(x, 228, 6, 10);
  }
  // Marcas de uso: aranazos y rozaduras claras/oscuras
  for (let i = 0; i < 46; i++) {
    const x = rnd() * S, y = rnd() * S, l = 6 + rnd() * 34, a = rnd() * 0.5 - 0.2;
    g.strokeStyle = rnd() > 0.5 ? `rgba(255,255,255,${0.05 + rnd() * 0.1})` : `rgba(0,0,0,${0.08 + rnd() * 0.14})`;
    g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    const q = rnd() > 0.5 ? 255 : 0;
    gr.strokeStyle = `rgba(${q},${q},${q},0.18)`; gr.beginPath(); gr.moveTo(x, y); gr.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); gr.stroke();
  }
  for (let i = 0; i < 18; i++) {
    const x = rnd() * S, y = rnd() * S, rr = 4 + rnd() * 16;
    const q = g.createRadialGradient(x, y, 0, x, y, rr);
    if (q && typeof (q as CanvasGradient).addColorStop === "function") { q.addColorStop(0, "rgba(0,0,0,0.10)"); q.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = q; g.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
    else { g.fillStyle = "rgba(0,0,0,0.08)"; g.fillRect(x - rr / 2, y - rr / 2, rr, rr); }
  }
  // Suciedad en las juntas y esquinas (manchas oscuras pegadas a los cruces)
  for (const [x, y] of [[0, 0], [160, 0], [160, 64], [0, 96], [96, 160], [160, 160], [64, 64]]) {
    for (const [ox, oy] of [[x, y], [S - x, y], [x, S - y], [S - x, S - y]]) {
      const q = g.createRadialGradient(ox, oy, 0, ox, oy, 26);
      if (q && typeof (q as CanvasGradient).addColorStop === "function") { q.addColorStop(0, "rgba(12,14,16,0.24)"); q.addColorStop(1, "rgba(12,14,16,0)"); g.fillStyle = q; }
      else g.fillStyle = "rgba(12,14,16,0.22)";
      g.fillRect(ox - 26, oy - 26, 52, 52);
    }
  }
  // Pilotos tenues junto a la rejilla (emisivo)
  ge.fillStyle = accent;
  ge.globalAlpha = 0.8; ge.fillRect(136, 120, 3, 3); ge.fillRect(142, 120, 3, 3); ge.globalAlpha = 1;
  const mk = (cv: HTMLCanvasElement, srgb: boolean) => {
    const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep);
    t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
  };
  const map = mk(c, true); adoptPainted(map, c, 2); // (E24) relieve de sus propias juntas y rejillas
  return { map, emissive: mk(e, true), rough: mk(r, false) };
}
