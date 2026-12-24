// Aturdimiento de la porra eléctrica (24/12): te frena y te quita el esprint un segundo, con arcos en los bordes de la
// pantalla. Puedes seguir disparando, y tras un golpe hay unos segundos en los que otra porra no puede volver a aturdirte.
import { STUN_INMUNE, stunK } from "./cqc";

export class StunState {
  private t = 99; private dur = 0; private inmune = 0;
  /** Intenta aturdir; false si todavía está protegido. */
  hit(dur: number): boolean { if (this.inmune > 0 || dur <= 0) return false; this.t = 0; this.dur = dur; this.inmune = STUN_INMUNE; return true; }
  tick(dt: number) { this.t += dt; this.inmune = Math.max(0, this.inmune - dt); }
  get k() { return stunK(this.t, this.dur); }
  /** Multiplicador de velocidad: hasta un 65 % más lento. */
  get speed() { return 1 - 0.65 * this.k; }
  reset() { this.t = 99; this.dur = 0; this.inmune = 0; }
}
/** Arcos de los bordes: un lienzo pequeño que se redibuja unas 14 veces por segundo (sin destello de pantalla completa). */
export class StunOverlay {
  private cv: HTMLCanvasElement | null = null; private w = 0;
  update(dt: number, k: number, suave: boolean) {
    if (k <= 0) { if (this.cv) this.cv.style.display = "none"; return; }
    if (!this.cv) { this.cv = document.createElement("canvas"); this.cv.id = "stunfx"; this.cv.width = 480; this.cv.height = 270; document.body.appendChild(this.cv); }
    this.cv.style.display = "block"; this.cv.style.opacity = String(k * (suave ? 0.55 : 0.9));
    if ((this.w -= dt) > 0) return; this.w = suave ? 0.14 : 0.07;
    const g = this.cv.getContext("2d"); if (!g) return; const W = 480, H = 270; g.clearRect(0, 0, W, H);
    const v = g.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, W * 0.58); v.addColorStop(0, "rgba(60,150,255,0)"); v.addColorStop(1, "rgba(60,150,255,0.34)"); g.fillStyle = v; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = "lighter"; g.lineJoin = "round";
    for (let i = 0; i < 7; i++) {
      const lado = i % 4, p = Math.random(); let x = lado === 0 ? 0 : lado === 1 ? W : p * W, y = lado === 2 ? 0 : lado === 3 ? H : p * H, a = Math.atan2(H / 2 - y, W / 2 - x) + (Math.random() - 0.5) * 1.6; const pts: [number, number][] = [[x, y]];
      for (let s = 0; s < 8; s++) { a += (Math.random() - 0.5) * 1.3; const l = 5 + Math.random() * 9; x += Math.cos(a) * l; y += Math.sin(a) * l; pts.push([x, y]); }
      for (const [lw, c] of [[5, "rgba(70,160,255,0.22)"], [1.3, "rgba(205,238,255,0.95)"]] as const) { g.lineWidth = lw; g.strokeStyle = c; g.beginPath(); pts.forEach(([X, Y], j) => (j ? g.lineTo(X, Y) : g.moveTo(X, Y))); g.stroke(); }
    }
    g.globalCompositeOperation = "source-over";
  }
}
