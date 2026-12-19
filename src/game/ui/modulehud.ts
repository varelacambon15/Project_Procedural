// HUD de los módulos de información (83d-B): pantallitas DOM junto al arma y la retícula.
// Solo dibuja lo que le pasa el juego (main.ts); la lógica vive en src/weapons/infomodules.ts.
// El sensor de latidos no tiene capa aquí: se pinta solo en la pantallita lateral del arma (gun.drawInfoHeart).
// Al quitar el módulo (o el arma) todo desaparece: setModule(null). No tapan mira, munición ni vida.
import type { AmmoLevel, FlankState } from "../../weapons/infomodules";

export type ModHudLayer = "mark" | "ammo" | "flank" | null;
/** Capa del HUD de pantalla que usa cada módulo (el sensor de latidos va solo en el arma: null). */
export function infoModHudLayer(id: string | null): ModHudLayer {
  if (id === "mod-targetmark") return "mark";
  if (id === "mod-ammogauge") return "ammo";
  if (id === "mod-flankalert") return "flank";
  return null;
}

export class ModuleHud {
  readonly el = document.createElement("div");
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
    this.el.append(this.mark, this.ammo, this.flankL, this.flankR);
    this.setModule(null);
  }

  /** Módulo activo: enseña solo su pantallita (null = nada, como al quitar el módulo del arma). */
  setModule(id: string | null): void {
    if (id === this.current) return;
    this.current = id;
    for (const el of [this.mark, this.ammo, this.flankL, this.flankR]) el.style.display = "none";
    const layer = infoModHudLayer(id);
    if (layer === "mark") this.mark.style.display = "block";
    if (layer === "ammo") this.ammo.style.display = "block";
    if (layer === "flank") { this.flankL.style.display = "block"; this.flankR.style.display = "block"; }
    if (!id) this.drawFlank(null);
  }

  /** Fuera de partida se esconde todo (los menús no llevan HUD de módulos). */
  setVisible(v: boolean): void { this.el.hidden = !v; }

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
