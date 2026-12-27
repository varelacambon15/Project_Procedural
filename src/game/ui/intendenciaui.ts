import { t } from "../../i18n";
import { WATCH, WH, WW, type WatchDef } from "../watch";
import { FURNITURE, type FurnCat } from "../hallprops";

export interface IntendenciaVista { tab: "buy" | "store" | "watch"; reloj: readonly string[]; cat: FurnCat | "all"; mios: ReadonlySet<string>; almacen: string[]; cr: number; nivel: number }
const CATS: (FurnCat | "all")[] = ["all", "zone", "fun", "util", "life", "decor"];

/** Intendencia: catálogo con foto de cada mueble por categorías, y el almacén con lo que falta por colocar. */
export function intendenciaHTML(v: IntendenciaVista): string {
  const carta = (id: string, pie: string, extra = "") => `<article class="fs-carta${extra}"><span class="fs-ico"><img data-furnicon="${id}" alt=""></span><b>${t(`fs.n.${id}`)}</b><small>${t(`fs.d.${id}`)}</small>${pie}</article>`;
  const deCat = (c: FurnCat | "all") => FURNITURE.filter((f) => c === "all" || f.cat === c);
  if (v.tab === "store") return v.almacen.length
    ? `<div class="fs-hoja uno"><section><p class="note">${t("fs.storeNote", { n: v.almacen.length })}</p><div class="fs-cartas">${v.almacen.map((id) => carta(id, `<button type="button" class="btn sm" data-placefurn="${id}">${t("fs.place")}</button>`)).join("")}</div></section></div>`
    : `<p class="note">${t("fs.storeEmpty")}</p>`;
  if (v.tab === "watch") { // programas del reloj: los útiles primero y los salvapantallas después, con su pantalla en marcha
    const hoja = (l: readonly WatchDef[]) => l.map((w) => { const mio = v.reloj.includes(w.id), cerrado = v.nivel < w.nivel; return `<article class="fs-carta fs-reloj${mio ? " own" : cerrado ? " locked" : ""}"><span class="fs-ico"><canvas width="${WW}" height="${WH}" data-watch="${w.id}"></canvas></span><b>${t(`wt.${w.id}`)}</b><small>${t(`wt.d.${w.id}`)}</small>${mio ? `<span class="fs-own">✓ ${t("wt.own")}</span>` : cerrado ? `<span class="fs-lock">${t("fs.level", { n: w.nivel })}</span>` : `<button type="button" class="btn sm" data-buywatch="${w.id}" ${v.cr < w.precio ? "disabled" : ""}>${t("shop.buy", { c: w.precio })}</button>`}</article>`; }).join("");
    return `<div class="fs-hoja uno"><section><p class="note">${t("fs.watchNote")}</p><h2 class="fs-sec">${t("fs.watchUtil")}</h2><div class="fs-cartas">${hoja(WATCH.filter((w) => w.tipo !== "anim"))}</div><h2 class="fs-sec">${t("fs.watchAnim")}</h2><div class="fs-cartas">${hoja(WATCH.filter((w) => w.tipo === "anim"))}</div></section></div>`;
  }
  const cartas = deCat(v.cat).map((f) => {
    const mio = v.mios.has(f.id), cerrado = v.nivel < f.level;
    const pie = mio ? `<span class="fs-own">✓ ${t("fs.owned")}</span>` : cerrado ? `<span class="fs-lock">${t("fs.level", { n: f.level })}</span>`
      : `<button type="button" class="btn sm" data-buyfurn="${f.id}" ${v.cr < f.price ? "disabled" : ""}>${t("shop.buy", { c: f.price })}</button>`;
    return carta(f.id, pie, mio ? " own" : cerrado ? " locked" : "");
  }).join("");
  return `<div class="fs-hoja"><nav class="fs-cats">${CATS.map((c) => { const l = deCat(c); return `<button type="button" class="fs-tipo${c === v.cat ? " on" : ""}" data-fcat="${c}" data-nav><span>${t(`fs.cat.${c}`)}</span><small>${l.filter((f) => v.mios.has(f.id)).length}/${l.length}</small></button>`; }).join("")}</nav>
    <section><div class="fs-cartas">${cartas}</div></section></div>`;
}
