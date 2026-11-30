// HUD de los módulos de información (83d-B): pantallitas DOM/canvas junto al arma y la retícula.
// Solo dibuja lo que le pasa el juego (main.ts); la lógica vive en src/weapons/infomodules.ts.
// Al quitar el módulo (o el arma) todo desaparece: setModule(null). No tapan mira, munición ni vida.
import { HEART_RANGE } from "../../weapons/infomodules";
import type { AmmoLevel, FlankState, HeartBlip } from "../../weapons/infomodules";

const HEART_PX = 110; // lado de la pantallita circular en píxeles CSS

export class ModuleHud {
  readonly el = document.createElement("div");
  private heart = document.createElement("canvas");
  private heartCtx = this.heart.getContext("2d")!;
  private mark = document.createElement("div");
  private markBar: HTMLElement;
  private markFill: HTMLElement;
  private ammo = document.createElement("div");
  private ammoFig: HTMLElement;
  private flankL = document.createElement("div");
  private flankR = document.createElement("div");
  private current: string | null = null;

  constructor() {
    this.el.id = "modulehud";
    // Sensor de latidos: pantallita circular (canvas)
    this.heart.className = "mod-heart";
    this.heart.width = HEART_PX * 2; this.heart.height = HEART_PX * 2; // (doble: nítido en pantallas HiDPI)
    // Marcador de objetivo: corchetes con barra de adquisición/duración
    this.mark.className = "mod-mark";
    this.mark.innerHTML = `<i class="mk tl"></i><i class="mk tr"></i><i class="mk bl"></i><i class="mk br"></i><b class="mkbar"><i></i></b>`;
    this.markBar = this.mark.querySelector(".mkbar")!;
    this.markFill = this.markBar.firstElementChild as HTMLElement;
    // Indicador digital de munición
    this.ammo.className = "mod-ammo";
    this.ammo.innerHTML = `<b>0</b><small>/ 0</small>`;
    this.ammoFig = this.ammo.firstElementChild as HTMLElement;
    // Alertas de flanco: una flecha a cada lado, se ve la del lado del ataque
    const arrow = `<svg viewBox="0 0 26 30"><path d="M20 3 L6 15 L20 27" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    this.flankL.className = "mod-flank left"; this.flankL.innerHTML = arrow;
    this.flankR.className = "mod-flank right"; this.flankR.innerHTML = arrow;
    this.el.append(this.heart, this.mark, this.ammo, this.flankL, this.flankR);
    this.setModule(null);
  }

  /** Módulo activo: enseña solo su pantallita (null = nada, como al quitar el módulo del arma). */
  setModule(id: string | null): void {
    if (id === this.current) return;
    this.current = id;
    for (const el of [this.heart, this.mark, this.ammo, this.flankL, this.flankR]) el.style.display = "none";
    if (id === "mod-heartbeat") this.heart.style.display = "block";
    if (id === "mod-targetmark") this.mark.style.display = "block";
    if (id === "mod-ammogauge") this.ammo.style.display = "block";
    if (id === "mod-flankalert") { this.flankL.style.display = "block"; this.flankR.style.display = "block"; }
    if (!id) this.drawFlank(null);
  }

  /** Fuera de partida se esconde todo (los menús no llevan HUD de módulos). */
  setVisible(v: boolean): void { this.el.hidden = !v; }

  /** Sensor de latidos: blips congelados del último pulso + fase del anillo (0..1). */
  drawHeart(blips: HeartBlip[], phase: number): void {
    const g = this.heartCtx, S = HEART_PX * 2, c = S / 2, R = c - 8;
    g.clearRect(0, 0, S, S);
    g.save(); g.translate(c, c);
    // Fondo y borde del alcance (el borde del círculo son los 25 m)
    g.beginPath(); g.arc(0, 0, c - 2, 0, Math.PI * 2);
    g.fillStyle = "rgba(6,10,14,0.55)"; g.fill();
    g.lineWidth = 2; g.strokeStyle = "rgba(159,227,232,0.35)"; g.stroke();
    // Cono de detección (120° hacia arriba = el frente del jugador)
    const a0 = -Math.PI / 2 - Math.PI / 3, a1 = -Math.PI / 2 + Math.PI / 3;
    g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, R, a0, a1); g.closePath();
    g.fillStyle = "rgba(159,227,232,0.07)"; g.fill();
    g.beginPath(); g.moveTo(Math.cos(a0) * R, Math.sin(a0) * R); g.lineTo(0, 0); g.lineTo(Math.cos(a1) * R, Math.sin(a1) * R);
    g.lineWidth = 1.5; g.strokeStyle = "rgba(159,227,232,0.25)"; g.stroke();
    // Anillo del latido (se expande y se apaga entre pulso y pulso)
    const k = Math.max(0, Math.min(1, phase));
    g.beginPath(); g.arc(0, 0, R * (0.18 + 0.82 * k), 0, Math.PI * 2);
    g.lineWidth = 3; g.strokeStyle = `rgba(159,227,232,${(0.55 * (1 - k)).toFixed(3)})`; g.stroke();
    // Blips: ángulo 0 = arriba (frente), positivo a la derecha; el radio es la distancia
    for (const b of blips) {
      const r = (Math.min(1, b.dist / HEART_RANGE)) * R, a = (b.angle * Math.PI) / 180;
      const x = Math.sin(a) * r, y = -Math.cos(a) * r;
      g.beginPath(); g.arc(x, y, 8, 0, Math.PI * 2); g.fillStyle = "rgba(255,90,78,0.3)"; g.fill();
      g.beginPath(); g.arc(x, y, 4.5, 0, Math.PI * 2); g.fillStyle = "#ff5a4e"; g.fill();
    }
    // Punto central (el jugador)
    g.beginPath(); g.arc(0, 0, 3, 0, Math.PI * 2); g.fillStyle = "rgba(216,244,246,0.9)"; g.fill();
    g.restore();
  }

  /** Marcador: `pos` en píxeles sobre el enemigo (null = fuera de pantalla); barra con progreso o tiempo restante. */
  drawMark(pos: { x: number; y: number } | null, o: { progress: number; locked: boolean; k: number }): void {
    if (!pos) { this.mark.style.opacity = "0"; return; }
    this.mark.style.opacity = "1";
    this.mark.style.transform = `translate(${pos.x.toFixed(1)}px, ${pos.y.toFixed(1)}px)`;
    const f = Math.max(0, Math.min(1, o.locked ? o.k : o.progress));
    this.markFill.style.width = `${(f * 100).toFixed(1)}%`;
    this.mark.classList.toggle("lock", o.locked);
    this.markBar.style.visibility = o.locked && f >= 0.999 ? "hidden" : "visible";
  }

  /** Cifra de balas pegada al arma (`pos` en píxeles; null = arma guardada u oculta). */
  drawAmmo(pos: { x: number; y: number } | null, ammo: number, mag: number, level: AmmoLevel): void {
    if (!pos) { this.ammo.style.opacity = "0"; return; }
    this.ammo.style.opacity = "1";
    this.ammo.style.left = `${pos.x.toFixed(1)}px`;
    this.ammo.style.top = `${pos.y.toFixed(1)}px`;
    this.ammoFig.textContent = String(ammo);
    (this.ammo.lastElementChild as HTMLElement).textContent = `/ ${mag}`;
    this.ammo.dataset.level = level;
  }

  /** Flecha del lado del ataque (null = apagada); `st.k` la apaga suavemente al expirar. */
  drawFlank(st: FlankState | null): void {
    const left = st?.side === -1, k = st?.k ?? 0;
    this.flankL.style.opacity = st && left ? k.toFixed(2) : "0";
    this.flankR.style.opacity = st && !left ? k.toFixed(2) : "0";
  }
}
