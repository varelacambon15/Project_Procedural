// Pantalla del aparato que se maneja a distancia: marco de cámara, batería, señal, retícula propia y teclas.
import { t } from "../i18n";
import type { RemoteKind } from "./gadgets";
export interface RemoteReadout { left: number; total: number; signal: number; dist: number; speed: number; heat: number; vent: boolean; marked: number; pulse: number; ready: boolean; body: number }
const RET: Record<RemoteKind, string> = {
  rturret: `<circle cx="50" cy="50" r="17"/><path d="M50 22v14M50 64v14M22 50h14M64 50h14"/><circle class="dot" cx="50" cy="50" r="1.4"/><path class="heat" pathLength="100" d="M50 24a26 26 0 0 1 0 52"/>`,
  recon: `<path d="M20 34V20h14M66 20h14v14M80 66v14H66M34 80H20V66"/><path d="M46 50h8M50 46v8"/><path class="heat" pathLength="100" d="M30 88h40"/>`,
  rccar: `<path d="M26 62l10-8M74 62l-10-8M32 78l10-9M68 78l-10-9"/><path class="near" d="M50 30l7 12H43z"/>`,
};
/** Teclas de cada uno: [acción de `Input.binds` o texto, clave de idioma]. Las pone main.ts según el dispositivo. */
export const REMOTE_KEYS: Record<RemoteKind, readonly (readonly [string, string])[]> = { rturret: [["fire", "rem.fire"], ["gadget", "rem.leave"], ["gadget", "rem.break"]], recon: [["fire", "rem.pulse"], ["jump", "rem.up"], ["crouch", "rem.down"], ["gadget", "rem.back"]], rccar: [["fire", "rem.boom"], ["jump", "rem.hop"], ["gadget", "rem.back"]] };
export class RemoteHud {
  /** Nombre de la tecla o botón de una acción (lo pone main.ts). */ static key: (a: string) => string = (a) => a;
  private el: HTMLElement | null = null; private txt = "";
  private make() { if (this.el || typeof document === "undefined") return this.el; const e = document.createElement("div"); e.id = "remotehud"; e.hidden = true; document.body.appendChild(e); return (this.el = e); }
  show(k: RemoteKind, low: boolean) {
    const e = this.make(); if (!e) return; this.txt = "";
    e.innerHTML = `<i class="rc-lines"></i><i class="rc-noise"></i><svg class="rc-ret" viewBox="0 0 100 100" aria-hidden="true">${RET[k]}</svg><div class="rc-top"><b>${t(`gd.${k}`)}</b><span class="rc-rec">REC</span></div><div class="rc-bat"><span>${t("rem.battery")}</span><i><b></b></i><em></em></div><div class="rc-read"></div><div class="rc-warn" hidden>${t("rem.hurt")}</div><div class="rc-keys">${REMOTE_KEYS[k].map(([a, s]) => `<span><kbd>${RemoteHud.key(a)}</kbd>${t(s)}</span>`).join("")}</div>`;
    e.className = `rc-${k}${low ? " rc-calm" : ""} rc-in`; e.hidden = false; document.body.classList.add("remote");
  }
  tick(r: RemoteReadout) {
    const e = this.el; if (!e || e.hidden) return; const k = Math.max(0, r.left / r.total), $ = <T extends Element = HTMLElement>(q: string) => e.querySelector(q) as unknown as T;
    $(".rc-bat i b").style.width = `${k * 100}%`; e.classList.toggle("rc-out", r.left < 4); e.classList.toggle("rc-near", r.ready); e.classList.toggle("rc-vent", r.vent); $(".rc-noise").style.opacity = String(Math.max(r.signal < 1 ? 0.75 * (1 - r.signal) : 0, 0)); const h = $<SVGPathElement>(".heat"); if (h) h.style.strokeDasharray = `${(e.classList.contains("rc-recon") ? r.pulse : r.heat) * 100} 200`;
    const x = [`${Math.ceil(r.left)} s`, [r.speed ? `${Math.round(r.speed)} km/h` : "", `${t("rem.dist")} ${Math.round(r.dist)} m`, e.classList.contains("rc-recon") ? `${t("rem.marked")} ${r.marked}` : ""].filter(Boolean).join("  ·  ")]; if (x.join() !== this.txt) { this.txt = x.join(); $(".rc-bat em").textContent = x[0]; $(".rc-read").textContent = x[1]; }
  }
  /** Mantener para romper: se llena la tecla. */ hold(k: number) { this.el?.style.setProperty("--hold", String(k)); }
  /** Le están dando al cuerpo. */
  hurt() { const w = this.el?.querySelector<HTMLElement>(".rc-warn"); if (!w) return; w.hidden = false; w.classList.remove("go"); void w.offsetWidth; w.classList.add("go"); }
  off(cut: boolean) { const e = this.el; if (!e) return; e.classList.remove("rc-in"); e.classList.add(cut ? "rc-cut" : "rc-bye"); document.body.classList.remove("remote"); }
  hide() { const e = this.el; if (!e || e.hidden) return; e.hidden = true; e.className = ""; document.body.classList.remove("remote"); }
}
