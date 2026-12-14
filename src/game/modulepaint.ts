// Dibujo de las pantallitas físicas de los módulos de información (83d-C): el sensor de latidos, el contador
// digital de munición y el chip marcador llevan su propia pantalla en el arma (textura de canvas en gun.ts).
// Lógica de dibujo pura (solo CanvasRenderingContext2D): testeable con un contexto falso, sin THREE ni DOM.
import { HEART_RANGE, type HeartBlip } from "../weapons/infomodules";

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

