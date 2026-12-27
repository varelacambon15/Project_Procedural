import { accName, className, damageText, effectDesc, effectName, rarityName, typeName } from "../../weapons/labels";
import { RARITIES } from "../../weapons/generator";
import type { AccKind } from "../../weapons/accbank";
import type { WeaponSpec } from "../../weapons/types";
import { t } from "../../i18n";
import { CRAFTABLE, canPay, canReforge, craftCost, levelCap, levelUpCost, levelUpTarget, reforgeCost, upgradeCost, upgradeTarget, type Cost } from "../forge";
import { hasAccIcon } from "../accicon";
import type { Item } from "../inventory";
import { XP_MODULE } from "../../weapons/modules";
import { nameOf } from "./common";

export type FiltroForja = "all" | AccKind | "module";
export const FILTROS_FORJA: FiltroForja[] = ["all", "optic", "muzzle", "device", "light", "module"];
export interface ForjaVista { tab: "weapon" | "craft"; filtro: FiltroForja; armas: Item[]; sel: number | null; cr: number; dt: number; nivel: number; /** Unidades de una pieza en el banco. */ tengo?: (id: string) => number }

/** Precio en créditos y datos; en rojo lo que no alcanza. */
const precio = (v: ForjaVista, c: Cost) => `<span class="fg-precio"><i class="${v.cr < c.cr ? "no" : ""}">${c.cr} CR</i><i class="dt${v.dt < c.dt ? " no" : ""}">${c.dt} DT</i></span>`;
/** Una operación de la forja: qué hace, qué cambia y cuánto cuesta. Sin precio, es solo el motivo por el que no se puede. */
function operacion(v: ForjaVista, attr: string, titulo: string, cambio: string, nota: string, c: Cost | null): string {
  const dentro = `${titulo ? `<span class="fg-que">${titulo}</span>` : ""}<b>${cambio}</b>${nota ? `<small>${nota}</small>` : ""}`;
  return c ? `<button type="button" class="fg-op" ${attr} ${canPay({ credits: v.cr, data: v.dt }, c) ? "" : "disabled"} data-nav>${dentro}${precio(v, c)}</button>` : `<div class="fg-op fija">${dentro}</div>`;
}

function arma(v: ForjaVista, w: WeaponSpec): string {
  const a = upgradeTarget(w), up = a ? upgradeCost(w) : null, lv = levelUpTarget(w, v.nivel), yo = RARITIES.findIndex((r) => r.id === w.rarity.id);
  const rar = (id: string) => `<em style="color:${RARITIES.find((r) => r.id === id)!.color}">${t(`rarity.${id}`)}</em>`;
  const fx = w.effects.map((e, i) => { const firme = e.tier === "L", ok = !firme && canReforge(w, i); return operacion(v, `data-fgfx="${i}"`, ok ? t("fg.reforge") : t(firme ? "fg.signature" : "fg.noPool"), `<em style="color:${e.color}">${effectName(e)}</em>`, effectDesc(e), ok ? reforgeCost(w) : null); }).join("") || `<p class="note">${t("fg.noFx")}</p>`;
  return `<section class="fg-arma"><div class="sh-foto" style="--c:${w.rarity.color}"><img data-fgfoto alt=""><p><b>${nameOf(w)}</b><span>${rarityName(w)} · ${className(w)} · ${damageText(w)} ${t("label.damage").toLowerCase()} · ${t("fg.reforges", { n: w.forge?.reforges ?? 0 })}</span></p></div>
      <ol class="fg-escala" aria-hidden="true">${RARITIES.map((r, i) => `<li class="${i <= yo ? "ya" : ""}${i === yo ? " es" : ""}${r.id === a ? " va" : ""}" style="--c:${r.color}">${t(`rarity.${r.id}`)}</li>`).join("")}</ol></section>
    <section class="fg-ops"><h3>${t("fg.level")}</h3>${operacion(v, 'data-fglvl="1"', lv ? t("fg.levelUp") : "", lv ? `${w.level} → ${lv}` : `${w.level}`, lv ? "" : t("fg.levelCap", { n: w.level, cap: levelCap(v.nivel) }), lv ? levelUpCost(w) : null)}
      <h3>${t("fg.rarity")}</h3>${operacion(v, 'data-fgup="1"', a ? t("fg.upgrade", { r: t(`rarity.${a}`) }) : "", a ? `${rar(w.rarity.id)} → ${rar(a)}` : rar(w.rarity.id), a ? "" : t(w.forge?.upgraded ? "fg.upDone" : "fg.upMax"), up)}
      <h3>${t("fg.effects")}</h3>${fx}</section>`;
}

export function forjaHTML(v: ForjaVista): string {
  if (v.tab === "weapon") {
    const w = v.armas.find((x) => x.uid === v.sel)?.spec;
    if (!w) return `<p class="note">${t("fg.noWeapon")}</p>`;
    return `<div class="fg-banco"><section class="fg-lista">${v.armas.map(({ uid, spec: s }) => `<button type="button" class="fg-pieza${uid === v.sel ? " sel" : ""}" style="--c:${s.rarity.color}" data-fgsel="${uid}" data-nav><img data-thumb="${uid}" alt=""><b>${nameOf(s)}</b><span>${className(s)} · ${t("label.lv")} ${s.level}</span></button>`).join("")}</section>${arma(v, w)}</div>`;
  }
  const cartas = CRAFTABLE.map((c, i) => ({ c, i })).filter(({ c }) => v.filtro === "all" || c.cls === v.filtro).map(({ c, i }) => {
    const k = craftCost(c), n = v.tengo?.(c.id) ?? 0, nota = [c.id === XP_MODULE ? t(`acc.${c.id}.d`) : "", c.for ? [...new Set(c.for.map((x) => typeName(x)))].join(", ") : "", n ? t("fg.own", { n }) : ""].filter(Boolean).join(" · ");
    return `<button type="button" class="fg-carta" data-fgcraft="${i}" ${canPay({ credits: v.cr, data: v.dt }, k) ? "" : "disabled"} title="${t("fg.craft")}" data-nav><span class="img">${hasAccIcon(c.id) ? `<img data-accicon="${c.id}" alt="">` : ""}</span><span class="fg-que">${t(c.cls === "module" ? "fg.cls.module" : `fg.cls.${c.kind}`)}</span><b>${accName(c.id)}</b>${nota ? `<small>${nota}</small>` : ""}${precio(v, k)}</button>`;
  }).join("");
  return `<div class="fg-taller"><div class="chips">${FILTROS_FORJA.map((f) => `<button type="button" class="chip${v.filtro === f ? " on" : ""}" data-fgcls="${f}" data-nav>${f === "all" ? t("ui.all") : t(`fg.cls.${f}`)}</button>`).join("")}<span class="note">${t("fg.craftNote")}</span></div><div class="fg-cartas">${cartas}</div></div>`;
}
