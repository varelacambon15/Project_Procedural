// Dibujo de las pantallitas físicas de los módulos de información (83d-C): el sensor de latidos, el contador
// digital de munición y el chip marcador llevan su propia pantalla en el arma (textura de canvas en gun.ts).
// Lógica de dibujo pura (solo CanvasRenderingContext2D): testeable con un contexto falso, sin THREE ni DOM.
import { HEART_RANGE, type AmmoLevel, type HeartBlip } from "../weapons/infomodules";

const ENEMY = "#ff5a4e";
const CYAN = "#9fe3e8";

/** Sensor de latidos (estilo Modern Warfare 2): radar circular con los enemigos cercanos y el pulso barriendo. */
export function paintHeartScreen(g: CanvasRenderingContext2D, w: number, h: number, blips: HeartBlip[], phase: number): void {
  const c = Math.min(w, h) / 2, cx = w / 2, cy = h / 2, R = c - 4;
  // Panel: fondo casi negro con un velo verde-azulado y marco interior
  g.clearRect(0, 0, w, h);
  g.fillStyle = "#04090b"; g.fillRect(0, 0, w, h);
  g.save(); g.translate(cx, cy);
  g.beginPath(); g.arc(0, 0, R, 0, Math.PI * 2); g.fillStyle = "rgba(10,26,24,0.85)"; g.fill();
  g.lineWidth = 2; g.strokeStyle = "rgba(159,227,232,0.45)"; g.stroke();
  // Rejilla de alcance: dos anillos a 1/3 y 2/3 del radio (el borde son los 25 m)
  g.lineWidth = 1; g.strokeStyle = "rgba(159,227,232,0.16)";
  for (const k of [1 / 3, 2 / 3]) { g.beginPath(); g.arc(0, 0, R * k, 0, Math.PI * 2); g.stroke(); }
  // Barrido del pulso: un anillo que se abre y se apaga entre latido y latido
  const p = Math.max(0, Math.min(1, phase));
  g.beginPath(); g.arc(0, 0, R * (0.15 + 0.85 * p), 0, Math.PI * 2);
  g.lineWidth = 2.5; g.strokeStyle = `rgba(159,227,232,${(0.6 * (1 - p)).toFixed(3)})`; g.stroke();
  // Enemigos: ángulo 0 = arriba (frente), positivo a la derecha; el radio es la distancia
  for (const b of blips) {
    const r = Math.min(1, b.dist / HEART_RANGE) * R, a = (b.angle * Math.PI) / 180;
    const x = Math.sin(a) * r, y = -Math.cos(a) * r;
    g.beginPath(); g.arc(x, y, Math.max(3, R * 0.11), 0, Math.PI * 2); g.fillStyle = "rgba(255,90,78,0.28)"; g.fill();
    g.beginPath(); g.arc(x, y, Math.max(1.6, R * 0.055), 0, Math.PI * 2); g.fillStyle = ENEMY; g.fill();
  }
  // Jugador en el centro
  g.beginPath(); g.arc(0, 0, Math.max(1.5, R * 0.05), 0, Math.PI * 2); g.fillStyle = CYAN; g.fill();
  g.restore();
}

/** Contador digital de munición: cifra grande (color según el nivel), cargador y barra de carga. */
export function paintAmmoScreen(g: CanvasRenderingContext2D, w: number, h: number, ammo: number, mag: number, level: AmmoLevel): void {
  const col = level === "red" ? ENEMY : level === "amber" ? "#ffb43a" : "#7dffd0";
  g.clearRect(0, 0, w, h);
  // Fondo de pantalla holográfica: verde-azul muy oscuro con líneas de barrido
  g.fillStyle = "#03100c"; g.fillRect(0, 0, w, h);
  g.fillStyle = "rgba(125,255,208,0.055)";
  for (let y = 0; y < h; y += 4) g.fillRect(0, y, w, 1);
  g.strokeStyle = "rgba(125,255,208,0.35)"; g.lineWidth = 2; g.strokeRect(1, 1, w - 2, h - 2);
  // Cifra grande, con un fantasma tenue detrás (efecto de fósforo)
  const digits = String(Math.max(0, Math.round(ammo)));
  const big = Math.round(h * 0.56);
  g.textAlign = "left"; g.textBaseline = "middle";
  g.font = `bold ${big}px monospace`;
  g.fillStyle = "rgba(125,255,208,0.12)"; g.fillText("88", 6, h * 0.52);
  g.fillStyle = col; g.fillText(digits, 6, h * 0.52);
  // Cargador a la derecha, pequeño
  g.font = `bold ${Math.round(h * 0.28)}px monospace`; g.textAlign = "right";
  g.fillStyle = "rgba(216,244,246,0.75)"; g.fillText(`/${Math.max(0, Math.round(mag))}`, w - 5, h * 0.28);
  // Barra de carga restante (0..1 del cargador)
  const f = mag > 0 ? Math.max(0, Math.min(1, ammo / mag)) : 0;
  g.fillStyle = "rgba(125,255,208,0.18)"; g.fillRect(6, h - 7, w - 12, 3);
  g.fillStyle = col; g.fillRect(6, h - 7, (w - 12) * f, 3);
}

/** Chip marcador de objetivo: carcasa con una micro-pantalla, la etiqueta TM y un LED de estado. */
export function paintMarkChip(g: CanvasRenderingContext2D, w: number, h: number, progress: number, locked: boolean): void {
  g.clearRect(0, 0, w, h);
  g.fillStyle = "#06100e"; g.fillRect(0, 0, w, h);
  // Texto grabado
  g.font = `bold ${Math.round(h * 0.42)}px monospace`; g.textAlign = "left"; g.textBaseline = "middle";
  g.fillStyle = "rgba(159,227,232,0.8)"; g.fillText("TM", 3, h * 0.5);
  // LED de estado: apagado (cian tenue), adquiriendo (ámbar) o marcado (verde)
  const led = locked ? "#5cff9a" : progress > 0 ? "#ffb43a" : "#1d6b62";
  g.beginPath(); g.arc(w - 6, h * 0.5, Math.max(2, h * 0.2), 0, Math.PI * 2); g.fillStyle = led; g.fill();
  // Barra fina de adquisición en el borde inferior
  if (progress > 0 && !locked) { g.fillStyle = "#ffb43a"; g.fillRect(0, h - 2, w * Math.max(0, Math.min(1, progress)), 2); }
}


/** Acumulador de experiencia: nivel del arma, tanto por ciento y la barra en diez tramos. */
export function paintXpScreen(g: CanvasRenderingContext2D, w: number, h: number, frac: number, level: number): void {
  const f = Math.max(0, Math.min(1, frac)), n = 10, x0 = 7, y0 = h * 0.37, bh = h * 0.55, paso = (w - x0 * 2) / n;
  g.fillStyle = "#04090f"; g.fillRect(0, 0, w, h);
  g.font = `bold ${Math.round(h * 0.29)}px monospace`; g.textBaseline = "middle";
  g.textAlign = "left"; g.fillStyle = "#e8f6ff"; g.fillText(String(level), x0, h * 0.2);
  g.textAlign = "right"; g.fillStyle = "#58c8ff"; g.fillText(f >= 1 ? "MAX" : `${Math.floor(f * 100)}%`, w - x0, h * 0.2);
  for (let i = 0; i < n; i++) {
    const x = x0 + i * paso, k = Math.max(0, Math.min(1, f * n - i)), an = paso - 3;
    g.fillStyle = "rgba(88,200,255,0.12)"; g.fillRect(x, y0, an, bh);
    if (k > 0) { g.fillStyle = "#58c8ff"; g.fillRect(x, y0, an * k, bh); }
  }
}

/** Lo que dura en la pantalla del acumulador el aviso de que el arma ha subido de nivel (s). */
export const XP_SUBE = 1.5;
/**
 * Aviso de subida (k = 0..1): la barra se llena de un barrido, un reflejo la recorre, el nivel nuevo entra de abajo arriba con su
 * flecha y todo se funde con la barra que toca. Solo en la pantallita; con `suave` (reducir destellos) no hay reflejo ni blanco.
 */
export function paintXpUp(g: CanvasRenderingContext2D, w: number, h: number, k: number, frac: number, level: number, suave = false): void {
  const s = (a: number, b: number) => { const x = Math.max(0, Math.min(1, (k - a) / (b - a))); return x * x * (3 - 2 * x); }, fuera = s(0.82, 1);
  paintXpScreen(g, w, h, frac, level); g.save(); g.globalAlpha = 1 - fuera;
  g.fillStyle = "#04090f"; g.fillRect(0, 0, w, h);
  const lleno = s(0, 0.2), n = 10, x0 = 7, paso = (w - x0 * 2) / n, bh = h * 0.55 * (1 - 0.72 * s(0.2, 0.36)), y0 = h * 0.92 - bh; // (la barra se llena y se encoge abajo para dejar sitio a la cifra)
  for (let i = 0; i < n; i++) { const a = Math.max(0, Math.min(1, lleno * n - i)); g.fillStyle = "rgba(88,200,255,0.12)"; g.fillRect(x0 + i * paso, y0, paso - 3, bh); if (a > 0) { g.fillStyle = "#58c8ff"; g.fillRect(x0 + i * paso, y0, (paso - 3) * a, bh); } }
  const e = s(0.24, 0.42); if (e > 0) {
    g.globalAlpha = (1 - fuera) * e; const y = h * (0.62 - 0.22 * e), c = w / 2, t = h * 0.15;
    g.font = `bold ${Math.round(h * 0.56)}px monospace`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#e8f6ff"; g.fillText(String(level), c + h * 0.16, y);
    const fx = c + h * 0.16 - g.measureText(String(level)).width / 2 - h * 0.3; g.fillStyle = "#ffc45a"; // flecha hacia arriba, doble
    for (const d of [0, 1]) { const fy = y + (d - 0.75) * t * 1.35; g.beginPath(); g.moveTo(fx - t, fy + t); g.lineTo(fx, fy); g.lineTo(fx + t, fy + t); g.lineTo(fx + t, fy + t * 1.55); g.lineTo(fx, fy + t * 0.55); g.lineTo(fx - t, fy + t * 1.55); g.closePath(); g.fill(); }
  }
  if (!suave && k > 0.14 && k < 0.62) { const x = w * (-0.25 + 1.5 * s(0.14, 0.62)), r = w * 0.16, q = g.createLinearGradient(x - r, 0, x + r, 0); q.addColorStop(0, "rgba(200,240,255,0)"); q.addColorStop(0.5, "rgba(200,240,255,0.55)"); q.addColorStop(1, "rgba(200,240,255,0)"); g.globalAlpha = 1; g.fillStyle = q; g.fillRect(x - r, 0, r * 2, h); }
  g.restore();
}
