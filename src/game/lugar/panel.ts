// Lo que se lee en un nivel a mano: registros (ficha a la derecha, sin parar el juego) y la voz del Celador (línea abajo).
import type { Registro, Txt, Voz } from "../../data/niveles/tipos";
import { getLang } from "../../i18n";

export const tx = (s: Txt) => (getLang() === "en" ? s.en : s.es);
const CSS = `
#lgreg{position:fixed;right:max(18px,env(safe-area-inset-right,0px));top:50%;transform:translateY(-50%);z-index:14;width:min(380px,42vw);box-sizing:border-box;padding:14px 18px 16px;background:rgba(9,13,17,.93);border:1px solid rgba(160,190,200,.28);border-left:3px solid #d99a3c;color:#dfe6e6;font-family:ui-monospace,Consolas,monospace;font-size:calc(13.5px*var(--tx,1));line-height:1.5;pointer-events:none;opacity:0;transition:opacity .14s}
#lgreg.on{opacity:1}#lgreg small{display:flex;justify-content:space-between;gap:12px;color:#9db0b6;font-size:.82em}#lgreg h3{margin:3px 0 8px;font-family:var(--display);font-weight:600;font-size:1.3em;color:#f0c987}
#lgvoz{position:fixed;left:50%;bottom:calc(17% + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:13;max-width:min(480px,52vw);padding:7px 16px 8px;background:rgba(7,10,13,.8);color:#e9eeee;font-size:calc(15px*var(--tx,1));line-height:1.35;text-align:center;text-wrap:balance;pointer-events:none;opacity:0;transition:opacity .2s}
#lgvoz.on{opacity:1}#lgvoz b{display:block;font-family:ui-monospace,Consolas,monospace;font-size:.72em;font-weight:600;letter-spacing:.08em;color:#e2694f}
@media (max-height:520px){#lgreg{font-size:calc(12px*var(--tx,1));padding:10px 14px}#lgvoz{font-size:calc(13px*var(--tx,1));bottom:21%}}
body.in-menu #lgreg,body.in-menu #lgvoz{visibility:hidden}`;
export class PanelLugar {
  private readonly reg = document.createElement("div"); private readonly voz = document.createElement("div"); private readonly css = document.createElement("style");
  private cola: Voz[] = []; private t = 0; private hablando: Voz | null = null; leyendo: string | null = null; private ficha: Registro | null = null;
  constructor() { this.css.textContent = CSS; this.reg.id = "lgreg"; this.voz.id = "lgvoz"; this.voz.setAttribute("role", "status"); document.head.append(this.css); document.body.append(this.reg, this.voz); }
  lee(id: string, r: Registro) { this.leyendo = id; this.ficha = r; this.pinta(); this.reg.classList.add("on"); }
  cierra() { this.leyendo = null; this.reg.classList.remove("on"); }
  habla(v: Voz) { this.cola.push(v); }
  /** Avanza la voz; devuelve true cuando empieza una línea (para el sonido). */
  tick(dt: number): boolean {
    this.t -= dt; if (this.t > 0) return false;
    if (this.hablando) { this.hablando = null; this.voz.classList.remove("on"); this.t = 0.35; return false; }
    const v = this.cola.shift(); if (!v) return false; this.hablando = v; this.t = v.dura ?? 5; this.pinta(); this.voz.classList.add("on"); return true;
  }
  private linea(t: string, s: string) { const e = document.createElement(t); e.textContent = s; return e; }
  pinta() {
    const r = this.ficha; if (r) { const p = document.createElement("small"); p.append(this.linea("span", tx(r.de)), this.linea("span", getLang() === "en" ? r.cuando.replace("Día", "Day") : r.cuando)); this.reg.replaceChildren(p, this.linea("h3", tx(r.titulo)), this.linea("div", tx(r.texto))); }
    if (this.hablando) this.voz.replaceChildren(this.linea("b", getLang() === "en" ? "THE WARDEN" : "EL CELADOR"), document.createTextNode(tx(this.hablando.texto)));
  }
  quita() { this.reg.remove(); this.voz.remove(); this.css.remove(); }
}
