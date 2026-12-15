// Texturas de la estética de simulación (referencias de Coded Arms): baldosas hexagonales con juntas luminosas y
// paneles holográficos con datos. Todo pixelado y dibujado por código; el brillo va en un mapa emisivo aparte.
import * as THREE from "three";

const tex = (c: HTMLCanvasElement, rep: [number, number], srgb = true) => {
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep);
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapNearestFilter; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
};
/** Hexágonos de punta arriba: ancho de baldosa W = √3·R y alto 3R (dos filas desplazadas), así se repite sin cortes. */
const HW = 64, HR = HW / Math.sqrt(3), HH = Math.round(3 * HR);
const roughCache = new Map<string, THREE.CanvasTexture>();
/**
 * Variación de rugosidad de la baldosa hexagonal (misma parrilla que el color): junta rugosa, baldosa pulida.
 * Textura pequeña de lienzo, cacheada y compartida por repetición (arena y mazmorras usan la misma).
 */
function hexRough(rep: [number, number]) {
  const key = rep.join(",");
  let t = roughCache.get(key);
  if (!t) {
    const c = document.createElement("canvas"); c.width = HW; c.height = HH;
    const g = c.getContext("2d")!;
    g.fillStyle = "#b4b4b4"; g.fillRect(0, 0, HW, HH); // baldosa: algo pulida
    for (let i = 0; i < 170; i++) { const v = 168 + Math.floor(Math.random() * 34); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(Math.floor(Math.random() * HW), Math.floor(Math.random() * HH), 1, 1); }
    g.strokeStyle = "#f2f2f2"; g.lineWidth = 3; hexGrid(g); // junta: más rugosa
    t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep);
    t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapNearestFilter;
    roughCache.set(key, t);
  }
  return t;
}
function hexGrid(g: CanvasRenderingContext2D) {
  for (let row = -1; row <= 3; row++) for (let col = -1; col <= 2; col++) {
    const cx = col * HW + (row % 2 ? HW / 2 : 0), cy = row * 1.5 * HR;
    g.beginPath();
    for (let k = 0; k < 6; k++) { const a = Math.PI / 2 + (k * Math.PI) / 3, x = cx + Math.cos(a) * HR, y = cy + Math.sin(a) * HR; if (k) g.lineTo(x, y); else g.moveTo(x, y); }
    g.closePath(); g.stroke();
  }
}
/** Suelo de baldosas hexagonales: mapa de color (con algo de ruido), mapa emisivo con las juntas y mapa de rugosidad (baldosa pulida, junta rugosa). */
export function hexFloor(base: string, joint: string, rep: [number, number]) {
  const c = document.createElement("canvas"); c.width = HW; c.height = HH;
  const g = c.getContext("2d")!; g.fillStyle = base; g.fillRect(0, 0, HW, HH);
  for (let i = 0; i < 260; i++) { const v = Math.random() > 0.5 ? 255 : 0; g.fillStyle = `rgba(${v},${v},${v},${Math.random() * 0.07})`; g.fillRect(Math.floor(Math.random() * HW), Math.floor(Math.random() * HH), 1, 1); }
  g.strokeStyle = joint; g.lineWidth = 3; hexGrid(g);
  const e = document.createElement("canvas"); e.width = HW; e.height = HH; const ge = e.getContext("2d")!;
  ge.fillStyle = "#000"; ge.fillRect(0, 0, HW, HH); ge.strokeStyle = "#fff"; ge.lineWidth = 1; hexGrid(ge);
  return { map: tex(c, rep), emissive: tex(e, rep), rough: hexRough(rep) };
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
    if (q && typeof (q as CanvasGradient).addColorStop === "function") { q.addColorStop(0, "rgba(0,0,0,0.16)"); q.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = q; g.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
    else { g.fillStyle = "rgba(0,0,0,0.08)"; g.fillRect(x - rr / 2, y - rr / 2, rr, rr); }
  }
  // Suciedad en las juntas y esquinas (manchas oscuras pegadas a los cruces)
  for (const [x, y] of [[0, 0], [160, 0], [160, 64], [0, 96], [96, 160], [160, 160], [64, 64]]) {
    for (const [ox, oy] of [[x, y], [S - x, y], [x, S - y], [S - x, S - y]]) {
      const q = g.createRadialGradient(ox, oy, 0, ox, oy, 26);
      if (q && typeof (q as CanvasGradient).addColorStop === "function") { q.addColorStop(0, "rgba(12,14,16,0.42)"); q.addColorStop(1, "rgba(12,14,16,0)"); g.fillStyle = q; }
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
  return { map: mk(c, true), emissive: mk(e, true), rough: mk(r, false) };
}
