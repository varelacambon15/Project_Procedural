// Tienda (terminal de la simulación), prompt 05-D: escaparate de 5 armas (imagen fija de cada una, ficha completa
// con comparación al elegirla, se renueva cada cierto tiempo de juego con contador; cada arma se vende una vez) y dos
// cajas (común y avanzada) con probabilidades a la vista, garantía de la avanzada, confirmación suave, revelación
// corta y saltable con señal por rareza, e historial. Compra con un clic (sin confirmación). Sin armas, los puños y los muñecos de práctica dan créditos.
import { RARITIES, type WeaponGenerator } from "../../weapons/generator";
import type { BullpupClase, WeaponSpec, WeaponType, RarityId } from "../../weapons/types";
import { mulberry32 } from "../../weapons/rng";
import { t } from "../../i18n";
import { displayName } from "../../weapons/naming";
import { GRENADE_RARITY, canCarryGrenade, makeGrenade, type GrenadeKind, type GrenadeRarity, type GrenadeSpec } from "../grenades";
import { grenadeThumb } from "../grenademodel";
import { armorCard, gadgetCard, grenadeCard } from "./common";
import { GADGET_RARITY, makeGadget, type GadgetRarity, type GadgetSpec } from "../gadgets";
import { ACCESSORIES, accessory } from "../../weapons/accessories";
import { MODULES } from "../../weapons/modules";
import { newAcc, type AccKind } from "../../weapons/accbank";
import { accName, className } from "../../weapons/labels";
import { fillArmorThumbs } from "../armormodel";
import { fillGadgetThumbs } from "../gadgetthumb";
import { ARMOR_RARITY, makeArmor, type ArmorRarity, type ArmorSpec } from "../armor";
import { CRATES, CRATE_IDS, SHOP, SHOWCASE, isFree, isWeaponCrate, rollGearKind, rollParts, buyShowcase, crateOdds, ensureShowcase, openCrate, pityLeft, record, showcasePrice, showcaseRarities, showcaseSeed, type CrateId, type ShopState } from "../shop";
import type { Inventory, Item } from "../inventory";
import { SELL_KINDS, inGroup, sell, sellables, summarize, type SellKind, type SellUndo, type Sellable } from "../sellbulk";
import { RARITY_ORDER, compareBy, cycle } from "../weaponlist";
import { focusKey, keepScroll } from "./keepview";
import { capsulaSvg } from "./capsula";
import { $, esc, keyHint, weaponCard, type Thumbnails } from "./common";

/** Las losetas se eligen también con el mando y el teclado. */
const NAV = `data-nav tabindex="0" role="button"`;
/** Venta en lote abierta: qué hay marcado, qué se enseña y si ya está preguntando. */
interface Bulk { marks: Set<string>; kind: SellKind | "all"; sort: "cheap" | "dear" | "rarity"; ask: boolean }
const BULK_SORTS = ["cheap", "dear", "rarity"] as const;

/** Las tres hojas de la tienda: escaparate, cápsulas y vender (RB / Q pasa de una a otra). */
const HOJAS = ["venta", "capsulas", "vender"] as const;
type Hoja = (typeof HOJAS)[number];
/** Un artículo del escaparate, sea arma, granada, equipamiento o armadura: todos se enseñan igual. */
interface Articulo { col: string; img: string; nombre: string; meta: string; precio: number; compra: string }

const color = (r: RarityId) => RARITIES.find((x) => x.id === r)!.color;
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
/** Clave de caché (uid negativo, solo de sesión: no se guarda) de la miniatura de una ranura del escaparate.
 *  La base de 1e9 la deja por debajo de [-1e9,-1], el espacio del uid de revelado de `drawReveal` (abajo): sin ella,
 *  con seed%1e6 ≤ 62 el valor caía en ese espacio y la miniatura salía con la silueta de otra arma. */
export function showcaseUid(seed: number, round: number, slot: number): number {
  return -(1_000_000_000 + (seed % 1_000_000) * 16_000_000 + (round % 1_000_000) * 16 + slot + 1);
}

/** Lo que revela una cápsula: arma, armadura, granada o equipamiento (misma animación de apertura para todo). */
export type RevealItem =
  | { kind: "weapon"; spec: WeaponSpec }
  | { kind: "armor"; spec: ArmorSpec }
  | { kind: "grenade"; spec: GrenadeSpec }
  | { kind: "gadget"; spec: GadgetSpec };

/** Rareza (id y color) de lo revelado: color de la cápsula y nivel del sonido al abrirla. */
export function revealRarity(it: RevealItem): { id: RarityId; color: string } {
  if (it.kind === "weapon") return { id: it.spec.rarity.id, color: it.spec.rarity.color };
  if (it.kind === "armor") return { id: it.spec.rarity, color: ARMOR_RARITY[it.spec.rarity].color };
  if (it.kind === "grenade") return { id: it.spec.rarity, color: GRENADE_RARITY[it.spec.rarity].color };
  return { id: it.spec.rarity, color: GADGET_RARITY[it.spec.rarity].color };
}

/** Atributo de la foto (`data-*-thumb`) que corresponde a lo que ha salido. La foto va en la ficha (`.revealimg`), nunca en la cápsula (E08). */
export function revealThumbAttr(it: RevealItem): string {
  if (it.kind === "armor") return `data-armorthumb="${it.spec.slot}:${it.spec.variant}:${it.spec.rarity}"`;
  if (it.kind === "grenade") return `data-nadethumb="${it.spec.kind}:${it.spec.rarity}"`;
  if (it.kind === "gadget") return `data-gadgetthumb="${it.spec.kind}:${it.spec.rarity}"`;
  return "data-reveal-thumb";
}

export interface ShopHooks {
  close(): void; toast(m: string): void;
  /** Genera el arma de una caja (con la rareza que ha salido) y la entrega (mochila o bandeja). Devuelve dónde fue. */
  deliver(rarity: RarityId): { spec: WeaponSpec; where: "pack" | "equip" | "tray" };
  /** Entrega un arma ya hecha (escaparate, arma básica). */
  deliverSpec(spec: WeaponSpec): { spec: WeaponSpec; where: "pack" | "equip" | "tray" };
  chime(level: number): void;
  /** Se ha vendido un arma (para soltarla de la mano si estaba equipada). */
  sold(it: Item): void;
  equipNow(spec: WeaponSpec): void;
  /** Reloj del escaparate: tiempo de juego (se pausa con el juego y se guarda). */
  gameTime(): number;
  /** Se ha puesto o quitado armadura (recalcular protección y ventajas). */ armorChanged?(): void;
  /** Nivel de un arma del escaparate (por su semilla, ajustado al nivel del jugador) y nivel del jugador. */
  weaponLevel?(seed: number): number; playerLevel?(): number;
  /** Tipo de arma de una ranura según la progresión (progreso.ts), sin repetir los de `sin`; sin él, uno cualquiera. */ tipoArma?(r: () => number, sin: ReadonlySet<string>): { type: WeaponType; clase?: BullpupClase; tipo: string };
}

export class ShopScreen {
  private el = $("shop");
  isOpen = false;
  private reveal: { t: number; item: RevealItem; where: string; done: boolean } | null = null;
  private sel = 0;
  private hoja: Hoja = "venta";
  private stock: { key: string; specs: WeaponSpec[] } | null = null;
  private timerAcc = 0;

  constructor(private inv: Inventory, private state: () => ShopState, private hooks: ShopHooks, private gen: WeaponGenerator, private thumbs: Thumbnails) {
    this.el.addEventListener("click", (e) => this.click(e));
    // Con la cruceta o el tabulador, la ficha sigue al foco (antes solo se veía al hacer clic en la loseta)
    this.el.addEventListener("focusin", (e) => {
      const tile = (e.target as HTMLElement).closest<HTMLElement>("[data-slot]"); if (!tile || this.sel === Number(tile.dataset.slot)) return;
      this.elige(Number(tile.dataset.slot));
    });
  }
  /** Pasa la ficha grande a otro artículo sin rehacer la tira (con cruceta, tabulador o ratón). */
  private elige(i: number) { this.sel = i; this.el.querySelectorAll<HTMLElement>("[data-slot]").forEach((x) => x.classList.toggle("sel", Number(x.dataset.slot) === i)); this.renderDetail(); }
  open() { this.isOpen = true; this.el.hidden = false; this.reveal = null; this.bulk = null; this.hoja = "venta"; this.sel = 0; this.undos = []; this.render(); }
  close() { this.bulk = null; this.undos = []; if (this.reveal && !this.reveal.done) this.skip(); this.isOpen = false; this.el.hidden = true; this.hooks.close(); }
  back() {
    if (this.bulk) { if (this.bulk.ask) { this.bulk.ask = false; this.drawBulk("[data-bk-review]"); } else this.closeBulk(); return; }
    if (this.reveal) { if (!this.reveal.done) this.skip(); else this.closeReveal(); return; } this.close();
  }

  /** Armas del escaparate de la ronda actual (deterministas: misma semilla y ronda, mismas armas). */
  private showcase() {
    const sc = ensureShowcase(this.state(), this.hooks.gameTime());
    const key = `${sc.seed}:${sc.round}:${this.hooks.playerLevel?.() ?? 0}`;
    if (this.stock?.key !== key) {
      // (nota del usuario «me salen siempre las mismas armas feas»: el escaparate enseñaba a veces varios modelos del
      //  mismo tipo; ahora cada ranura evita repetir el tipo de las anteriores)
      const used = new Set<string>();
      this.stock = { key, specs: showcaseRarities(sc).map((r, i) => {
        const seed0 = showcaseSeed(sc, i);
        const s = this.hooks.tipoArma?.(mulberry32(seed0 ^ 0x5f3759df), used); // (con la semilla de la ranura: recargar no lo cambia)
        if (s) used.add(s.tipo);
        let seed = seed0, w = s ? this.gen.generate(seed, s.type as "pistol", r, s.clase) : this.gen.generate(seed, undefined, r);
        for (let k = 1; !s && k < 6 && used.has(w.type); k++) { seed = (seed0 + k * 7919) % 2 ** 31; w = this.gen.generate(seed, undefined, r); }
        if (!s) used.add(w.type);
        if (this.hooks.weaponLevel) { w.level = this.hooks.weaponLevel(seed); this.gen.refresh(w); }
        return w;
      }) };
      this.sel = 0;
    }
    return { sc, specs: this.stock.specs };
  }

  /** Redibuja sin mover la lista ni perder el foco (el del mando se perdía cada segundo, con el reloj del escaparate). */
  render() {
    const f = document.activeElement as HTMLElement | null, key = f && this.el.contains(f) ? focusKey(f) : null;
    const row = f?.closest(".sell-row"), at = row ? Array.from(this.el.querySelectorAll(".sell-row")).indexOf(row) : -1, slot = this.slotDe(f);
    keepScroll(() => this.el.querySelectorAll<HTMLElement>("#shop-tiers, .sh-lado"), () => this.draw());
    if (!key || this.reveal || this.bulk || document.activeElement === f) return;
    const rows = this.el.querySelectorAll<HTMLElement>(".sell-row"), again = this.el.querySelector<HTMLElement>(key);
    // Lo que tenía el foco ya no está: la fila que ocupa el hueco de la vendida, o la loseta de lo comprado
    const to = again && !(again as HTMLButtonElement).disabled ? again : at >= 0 && rows.length ? rows[Math.min(at, rows.length - 1)].querySelector<HTMLElement>("button:not(:disabled)")
      : slot != null ? this.el.querySelector<HTMLElement>(`[data-slot="${slot}"]`) : null;
    (to ?? this.el.querySelector<HTMLElement>(".sc-head [data-hoja].on"))?.focus({ preventScroll: true });
  }
  private draw() {
    const st = this.state(), cr = this.inv.credits;
    const { sc, specs } = this.showcase();
    $("shop-credits").textContent = `${cr} ${t("unit.cr")}`;
    $("shop-level").textContent = "";
    const pestana = (h: Hoja, txt: string, n?: number) => `<button type="button" class="sh-tab${this.hoja === h ? " on" : ""}" data-hoja="${h}" data-nav aria-pressed="${this.hoja === h}">${txt}${n != null ? ` <small>${n}</small>` : ""}</button>`;
    const quedan = this.hueco.filter((i) => !sc.sold[i]).length;
    this.el.dataset.hoja = this.hoja;
    $("shop-head").innerHTML = `${pestana("venta", t("shop.showcase"), quedan)}${pestana("capsulas", t("shop.crates"))}${pestana("vender", t("shop.sell"), sellables(this.inv).filter((x) => !x.fav).length)}<span class="timer">${t("shop.refreshIn", { t: mmss(Math.max(0, sc.refreshAt - this.hooks.gameTime())) })}</span>`;
    $("shop-tiers").innerHTML = this.hoja === "venta" ? `<div class="sc-row">${this.hueco.map((i) => this.tileHTML(i, !!sc.sold[i])).join("")}</div>`
      : this.hoja === "capsulas" ? `<div class="crates">${CRATE_IDS.map((id) => this.crateHTML(id)).join("")}</div>` : this.sellHTML();
    this.renderDetail();
    fillNadeThumbs(this.el); fillArmorThumbs(this.el); fillGadgetThumbs(this.el);
    // Imagen fija de cada arma del escaparate (miniatura; se cachea por semilla, ronda y ranura)
    if (this.hoja === "venta") specs.forEach((s, i) => {
      const it = { uid: showcaseUid(sc.seed, sc.round, i), spec: s } as unknown as Item;
      void this.thumbs.get(it).then((url) => { const img = this.el.querySelector<HTMLImageElement>(`img[data-thumb="${i}"]`); if (img && this.stock?.specs[i] === s) img.src = url; }).catch(() => undefined);
    });
    if (this.hoja === "vender") this.el.querySelectorAll<HTMLImageElement>("img[data-sellthumb]").forEach((img) => {
      const it = this.inv.byUid(Number(img.dataset.sellthumb)); if (it) void this.thumbs.get(it).then((url) => { img.src = url; }).catch(() => undefined);
    });
    $("shop-history").innerHTML = st.history.length ? st.history.map((h) => `<li class="r-${h.rarity}" style="--c:${color(h.rarity)}"><b>${esc(h.name)}</b><span>${t(`rarity.${h.rarity}`)} · ${this.source(h.tier)}</span><span>${h.price < 0 ? `+${-h.price}` : `−${h.price}`} ${t("unit.cr")}</span></li>`).join("") : `<li class="none">${t("shop.noHistory")}</li>`;
    $("shop-reveal").hidden = !this.reveal;
    $("shop-bulk").hidden = !this.bulk;
    // (con la ventana delante, lo de detrás no recibe ni el tabulador ni el lector de pantalla)
    for (const x of this.el.querySelectorAll(".termbar, .sc-head, .shopgrid")) x.toggleAttribute("inert", !!this.bulk || !!this.reveal);
    $("shop-foot").innerHTML = this.bulk ? this.bulkFoot() : keyHint("Enter", "Ⓐ", t(this.hoja === "vender" ? "shop.sell" : "shop.buyKey")) + keyHint("Q", "RB", t("shop.nextTab")) + keyHint("V", "Start", t("bulk.open")) + (this.undos.length ? keyHint("Z", "LB", t("ui.undo")) : "") + keyHint("Esc", "Ⓑ", this.reveal ? t("shop.skip") : t("ui.back"));
  }
  /** Ranura de escaparate a la que pertenece el foco: su loseta o la ficha grande (que siempre enseña la elegida). */
  private slotDe(f: HTMLElement | null) { return f?.closest<HTMLElement>("[data-slot]")?.dataset.slot ?? (f?.closest("#shop-detail") ? String(this.sel) : undefined); }
  /** Las ranuras del escaparate: las de armas y las dos de equipo. */
  private get hueco() { return Array.from({ length: SHOWCASE.slots.length + 2 }, (_, i) => i); }
  private articulo(i: number): Articulo {
    const g = this.nadeAt(i), gd = g ? null : this.gadgetAt(i), a = g || gd ? null : this.armorAt(i);
    if (g) return { col: GRENADE_RARITY[g.rarity].color, img: `data-nadethumb="${g.kind}:${g.rarity}"`, nombre: t(`gr.${g.kind}`), meta: `${t(`rarity.${g.rarity}`)} · ${t("gr.title1")} · ${g.damage} ${t("label.damage").toLowerCase()}`, precio: GRENADE_RARITY[g.rarity].price, compra: `data-buynade="${i}"` };
    if (gd) return { col: GADGET_RARITY[gd.rarity].color, img: `data-gadgetthumb="${gd.kind}:${gd.rarity}"`, nombre: t(`gd.${gd.kind}`), meta: `${t(`rarity.${gd.rarity}`)} · ${t("gd.title1")} · ${gd.charges}× · ${gd.recharge} s`, precio: GADGET_RARITY[gd.rarity].price, compra: `data-buygadget="${i}"` };
    if (a) return { col: ARMOR_RARITY[a.rarity].color, img: `data-armorthumb="${a.slot}:${a.variant}:${a.rarity}"`, nombre: t(`ar.name.${a.slot}.${a.variant}`), meta: `${t(`rarity.${a.rarity}`)} · ${t(`ar.slot.${a.slot}`)} · ${Math.round(a.reduction * 1000) / 10} % ${t("ar.short")}`, precio: ARMOR_RARITY[a.rarity].price, compra: `data-buyarmor="${i}"` };
    const s = this.showcase().specs[i];
    return { col: s.rarity.color, img: `data-thumb="${i}"`, nombre: esc(s.name), meta: `${t(`rarity.${s.rarity.id}`)} · ${className(s)} · ${t("label.level")} ${s.level}`, precio: showcasePrice(s.rarity.id, s.level), compra: `data-buyslot="${i}"` };
  }
  /** Loseta de la tira: foto, nombre y precio. Comprar se compra en la ficha grande. */
  private tileHTML(i: number, sold: boolean) {
    const a = this.articulo(i), caro = !sold && this.inv.credits < a.precio;
    return `<div class="sc-tile${sold ? " sold" : ""}${this.sel === i ? " sel" : ""}" data-slot="${i}" ${NAV} ${i ? "" : "data-navfirst"} style="--c:${a.col}">
      <div class="img"><img ${a.img} alt=""></div><b class="nm">${a.nombre}</b><span class="pr${caro ? " no" : ""}">${sold ? t("shop.soldOut") : `${a.precio} ${t("unit.cr")}`}</span></div>`;
  }
  private crateHTML(id: CrateId) {
    const st = this.state(), cr = this.inv.credits, c = CRATES[id], o = crateOdds(id);
    const bars = RARITIES.filter((r) => o[r.id] > 0).map((r) => `<div class="odd"><span style="color:${r.color}">${t(`rarity.${r.id}`)}</span><i style="--w:${(o[r.id] * 100).toFixed(1)}%;--c:${r.color}"></i><b>${(o[r.id] * 100).toFixed(o[r.id] < 0.1 ? 1 : 0)}%</b></div>`).join("");
    const btn = isFree(st, id) ? `<button type="button" class="btn" data-crate="${id}">${t("shop.openFree")}</button>`
      : cr < c.price ? `<button type="button" class="btn ghost" disabled>${t("shop.short", { c: c.price - cr })}</button>`
      : `<button type="button" class="btn" data-crate="${id}">${t("shop.open", { c: c.price })}</button>`;
    const top: RarityId = id === "common" || id === "gear" ? "poco" : id === "elite" ? "epica" : id === "parts" ? "comun" : "rara";
    // (equipo y piezas: una línea que dice qué traen; piezas sin rareza ni barras)
    const desc = id === "gear" || id === "parts" ? `<div class="cdesc">${t(`shop.crate.${id}.desc`, { n: c.count ?? 3 })}</div>` : "";
    const floor = id === "parts" ? "" : `<div class="floor">${t("shop.floor")} <b style="color:${color(top)}">${t(`rarity.${top}`)}</b>${id === "advanced" || id === "elite" ? `<br>${t("shop.pity", { n: pityLeft(st, id) })}` : ""}</div>`;
    return `<div class="crate" style="--c:${color(top)}">${capsulaSvg(id)}<b class="tname">${t(`shop.crate.${id}`)}</b>${desc}${floor}<div class="odds">${bars}</div>${btn}</div>`;
  }
  /** Ficha grande de lo elegido en el escaparate: foto, comparación con lo que llevas y comprar. */
  private renderDetail() {
    if (this.hoja !== "venta") { $("shop-detail").innerHTML = ""; return; }
    const { sc, specs } = this.showcase(), i = this.sel, a = this.articulo(i), cr = this.inv.credits, sold = !!sc.sold[i];
    const ng = this.nadeAt(i), gg = ng ? null : this.gadgetAt(i), na = ng || gg ? null : this.armorAt(i);
    const card = gg ? gadgetCard(gg, this.inv.gadget ? t("gd.compared") : "", this.inv.gadget) : na ? armorCard(na, this.inv.wornOf(na.slot) ? t("gd.compared") : "", this.inv.wornOf(na.slot)) : ng ? grenadeCard(ng, this.inv.grenade ? t("gd.compared") : "", this.inv.grenade) : weaponCard(specs[i], this.inv.current?.spec ?? null, this.inv.current ? t("ui.compared") : "");
    const btn = sold ? `<span class="soldtag">${t("shop.soldOut")}</span>` : cr < a.precio ? `<button type="button" class="btn ghost" disabled>${t("shop.short", { c: a.precio - cr })}</button>`
      : `<button type="button" class="btn" ${a.compra} data-nav>${t("shop.buy", { c: a.precio })}</button>`;
    const arma = !ng && !gg && !na;
    $("shop-detail").innerHTML = `<div class="sh-foto nadebig" style="--c:${a.col}"><img ${arma ? "data-photo" : a.img} alt=""><p><b>${a.nombre}</b><span>${a.meta}</span></p></div><div class="sh-lado"><div class="sh-ficha">${card}</div><div class="sh-compra">${btn}</div></div>`;
    const photo = this.el.querySelector<HTMLImageElement>("img[data-photo]");
    if (arma && photo) void this.thumbs.photo({ uid: showcaseUid(sc.seed, sc.round, i), spec: specs[i] } as unknown as Item).then((url) => { photo.src = url; }).catch(() => undefined);
    fillNadeThumbs($("shop-detail")); fillArmorThumbs($("shop-detail")); fillGadgetThumbs($("shop-detail"));
  }
  /** Huecos del escaparate que esta ronda ofrecen una granada en lugar de un arma (≈ 1 de cada 6, deterministas). */
  private extraKind(i: number) {
    const k = i - SHOWCASE.slots.length; if (k !== 0 && k !== 1) return -1;
    // (dos huecos extra de tipos distintos: 0 granada · 1 equipamiento · 2 armadura)
    const { sc } = this.showcase(); return ((Math.imul((sc.seed * 7 + sc.round * 131) | 0, 2654435761) >>> 0) + k) % 3;
  }
  private nadeCache = new Map<string, ReturnType<typeof makeGrenade>>();
  private nadeAt(i: number) {
    if (this.extraKind(i) !== 0) return null;
    const { sc } = this.showcase(), key = `${sc.seed}:${sc.round}:${i}`; let g = this.nadeCache.get(key);
    if (!g) { g = makeGrenade(sc.seed * 7 + sc.round * 131 + i * 17 + 5); this.nadeCache.set(key, g); }
    return g;
  }
  private gadgetCache = new Map<string, ReturnType<typeof makeGadget>>();
  private gadgetAt(i: number) {
    if (this.extraKind(i) !== 1) return null;
    const { sc } = this.showcase(), key = `${sc.seed}:${sc.round}:${i}`; let g = this.gadgetCache.get(key);
    if (!g) { g = makeGadget(sc.seed * 11 + sc.round * 173 + 9); this.gadgetCache.set(key, g); }
    return g;
  }
  /** Huecos que ofrecen una pieza de armadura (≈ 1 de cada 6, sin coincidir con las granadas; la misma pieza toda la ronda). */
  private armorCache = new Map<string, ArmorSpec>();
  private armorAt(i: number) {
    const { sc } = this.showcase(), h = Math.imul((sc.seed * 7 + sc.round * 131 + i * 17) | 0, 2654435761) >>> 0;
    if (this.extraKind(i) !== 2) return null; void h;
    const key = `${sc.seed}:${sc.round}:${i}`; let a = this.armorCache.get(key);
    if (!a) { a = makeArmor(sc.seed * 13 + sc.round * 97 + i * 31 + 7); this.armorCache.set(key, a); }
    return a;
  }
  // ---------- Vender: suelto (un clic), en lote (marcar, revisar y confirmar) y deshacer ----------
  private bulk: Bulk | null = null;
  /** Ventas que se pueden deshacer, y cómo estaba la mochila al hacer la última: si cambia, dejan de valer. */
  private undos: SellUndo[] = []; private undoSig = "";
  private sig() { return `${this.inv.credits}|${sellables(this.inv).map((x) => x.key).join()}`; }
  private count = (n: number) => (n === 1 ? t("bulk.n1") : t("bulk.n", { n }));
  private nameOf(x: Sellable): string {
    if (x.kind === "weapon") return displayName(this.inv.byUid(x.uid)!.spec);
    if (x.kind === "grenade") return t(`gr.${this.inv.grenades.find((g) => g.uid === x.uid)!.kind}`);
    if (x.kind === "gadget") return t(`gd.${this.inv.gadgets.find((g) => g.uid === x.uid)!.kind}`);
    const a = this.inv.armors.find((p) => p.uid === x.uid)!; return t(`ar.name.${a.slot}.${a.variant}`);
  }
  /** Atributo de la foto de algo que vendes. */
  private fotoDe(x: Sellable): string {
    if (x.kind === "weapon") return `data-sellthumb="${x.uid}"`;
    if (x.kind === "grenade") { const g = this.inv.grenades.find((q) => q.uid === x.uid)!; return `data-nadethumb="${g.kind}:${g.rarity}"`; }
    if (x.kind === "gadget") { const g = this.inv.gadgets.find((q) => q.uid === x.uid)!; return `data-gadgetthumb="${g.kind}:${g.rarity}"`; }
    const a = this.inv.armors.find((q) => q.uid === x.uid)!; return `data-armorthumb="${a.slot}:${a.variant}:${a.rarity}"`;
  }
  /** Rareza, tipo y si lo llevas puesto. */
  private metaOf(x: Sellable): string {
    const w = x.kind === "weapon" ? this.inv.byUid(x.uid)!.spec : null, slot = this.inv.equip.findIndex((it) => it?.uid === x.uid);
    const what = w ? `${className(w)} · ${t("label.lv")} ${w.level}` : x.kind === "armor" ? t(`ar.slot.${this.inv.armors.find((a) => a.uid === x.uid)!.slot}`) : t(x.kind === "grenade" ? "gr.title1" : "gd.title1");
    return `${t(`rarity.${x.rarity}`)} · ${what}${x.equipped ? ` · ${t("ui.equipped")}${w ? ` ${slot + 1}` : ""}` : ""}`;
  }
  /** Lo vendible por grupos: primero las armas (por rareza, como en el inventario), luego lo demás. */
  private forSale() {
    const spec = (x: Sellable) => this.inv.byUid(x.uid)!.spec;
    return sellables(this.inv).sort((a, b) => SELL_KINDS.indexOf(a.kind) - SELL_KINDS.indexOf(b.kind) || (a.kind === "weapon" ? compareBy("rarity", spec(a), spec(b)) : RARITY_ORDER.indexOf(b.rarity) - RARITY_ORDER.indexOf(a.rarity)));
  }
  private sellHTML() {
    if (this.undos.length && this.undoSig !== this.sig()) this.undos = [];
    const rows = this.forSale().map((x) => `<div class="sell-row" style="--c:${color(x.rarity)}"><span class="img"><img ${this.fotoDe(x)} alt=""></span><span class="nm">${esc(this.nameOf(x))}</span><span class="meta">${this.metaOf(x)}</span>
        <button type="button" class="btn sm" data-sell="${x.key}" ${x.fav ? "disabled" : ""}>${x.fav ? `★ ${t("ui.fav")}` : t("shop.sellFor", { c: x.price })}</button></div>`).join("");
    const last = this.undos[this.undos.length - 1];
    return `<div class="sell" id="shop-sell"><div class="sellhead"><p class="note">${t("shop.sellNote")}</p>${last ? `<button type="button" class="btn ghost sm" data-undosell="1">${t("bulk.undo", { c: last.total })}</button>` : ""}<button type="button" class="btn ghost sm" data-bulk="top" ${rows ? "" : "disabled"}>${t("bulk.open")}</button></div><div class="sell-rows">${rows || `<p class="hint-sel">${t("shop.nothingToSell")}</p>`}</div></div>`;
  }
  /** Vende lo indicado (las favoritas se saltan siempre) y guarda cómo deshacerlo. */
  private doSell(keys: Iterable<string>) {
    if (this.undoSig !== this.sig()) this.undos = [];
    const r = sell(this.inv, this.state(), keys, (x) => this.nameOf(x)); if (!r) return;
    this.undos.push(r.undo); this.undoSig = this.sig();
    for (const it of r.items) this.hooks.sold(it);
    if (r.sold.some((x) => x.kind === "armor")) this.hooks.armorChanged?.();
    this.hooks.toast(r.sold.length === 1 ? t("shop.soldMsg", { c: r.total }) : t("bulk.done", { n: this.count(r.sold.length), c: r.total }));
    this.render();
  }
  private undoSell() {
    if (this.undoSig !== this.sig()) this.undos = [];
    const u = this.undos.pop(); if (!u) return;
    u.back(); this.undoSig = this.sig(); this.hooks.armorChanged?.();
    this.hooks.toast(t("bulk.undone", { n: this.count(u.n) })); this.render();
  }

  openBulk() { if (this.reveal) return; this.hoja = "vender"; this.bulk = { marks: new Set(), kind: "weapon", sort: "cheap", ask: false }; if (!this.listed().some(inGroup) && sellables(this.inv).some(inGroup)) this.bulk.kind = "all"; this.render(); this.drawBulk("[data-mark]"); }
  private closeBulk() { this.bulk = null; this.render(); this.el.querySelector<HTMLElement>('[data-bulk="top"]')?.focus({ preventScroll: true }); }
  /** Lo que enseña la ventana: lo marcable primero, lo puesto detrás y las favoritas (bloqueadas) al final. */
  private listed() {
    const b = this.bulk!, w = (x: Sellable) => (x.fav ? 2 : x.equipped ? 1 : 0), rar = (x: Sellable) => RARITY_ORDER.indexOf(x.rarity);
    return this.forSale().filter((x) => b.kind === "all" || x.kind === b.kind)
      .sort((x, y) => w(x) - w(y) || (b.sort === "cheap" ? x.price - y.price : b.sort === "dear" ? y.price - x.price : rar(y) - rar(x)));
  }
  private marked() { return sellables(this.inv).filter((x) => this.bulk!.marks.has(x.key) && !x.fav); }
  /** Marca todo lo de la lista de una rareza (o todo); si ya lo estaba, lo desmarca. Lo puesto y las favoritas, no. */
  markAll(rarity?: string) {
    const b = this.bulk!, group = this.listed().filter((x) => inGroup(x) && (!rarity || x.rarity === rarity)), all = group.every((x) => b.marks.has(x.key));
    for (const x of group) if (all) b.marks.delete(x.key); else b.marks.add(x.key);
    this.drawBulk();
  }
  /** Segundo paso: qué se vende, de qué rarezas y por cuánto, con «Volver» por delante. */
  askBulk() { if (!this.marked().length) return; this.bulk!.ask = true; this.drawBulk("[data-bk-back]"); }
  private bulkFoot() { return this.bulk!.ask ? keyHint("Enter", "Ⓐ", t("ui.select")) + keyHint("Esc", "Ⓑ", t("ui.back")) : keyHint("Enter", "Ⓐ", t("bulk.mark")) + keyHint("X", "Ⓧ", t("bulk.kind.all")) + keyHint("V", "Start", t("bulk.review0")) + keyHint("Esc", "Ⓑ", t("ui.back")); }
  private drawBulk(focus?: string) {
    const b = this.bulk!, el = $("shop-bulk"), sum = summarize(this.marked()), total = sum.total.toLocaleString();
    const pills = sum.byRarity.map((r) => `<span class="pill" style="--c:${color(r.id)}"><b>${r.n}</b> ${t(`rarity.${r.id}`)}</span>`).join("");
    const f = document.activeElement as HTMLElement | null, key = focus ?? (f && el.contains(f) ? focusKey(f) : null);
    keepScroll(() => el.querySelectorAll<HTMLElement>(".bulklist"), () => {
      if (b.ask) {
        el.innerHTML = `<div class="panel bulkbox ask" role="alertdialog" aria-modal="true" aria-labelledby="bk-t"><h2 id="bk-t">${t("bulk.ask", { n: this.count(sum.n) })}</h2>
          <div class="pills">${pills}</div><p class="bulktotal"><span>${t("bulk.total")}</span> <strong>+${total}</strong> ${t("unit.cr")}</p>
          <p class="names">${this.marked().map((x) => `<span class="r-${x.rarity}" style="color:${color(x.rarity)}">${esc(this.nameOf(x))}</span>`).join(" · ")}</p>
          ${sum.equipped ? `<p class="note warn">⚠ ${t("bulk.warnEquipped", { n: sum.equipped })}</p>` : ""}${sum.acc ? `<p class="note warn">⚠ ${t("bulk.warnAcc", { n: sum.acc })}</p>` : ""}<p class="note">${t("bulk.undoNote")}</p>
          <div class="actions"><button type="button" class="btn ghost" data-bk-back="1" data-navfirst>${t("ui.back")}</button><button type="button" class="btn" data-bk-yes="1">${t("bulk.yes", { c: total })}</button></div></div>`;
        return;
      }
      const list = this.listed(), group = list.filter(inGroup);
      const chips = RARITIES.map((r) => ({ r, g: group.filter((x) => x.rarity === r.id) })).filter((x) => x.g.length).map(({ r, g }) => { const on = g.every((x) => b.marks.has(x.key)); return `<button type="button" class="chip r-${r.id} ${on ? "on" : ""}" style="--c:${r.color}" data-bk-rar="${r.id}" aria-pressed="${on}">${on ? "☑" : "☐"} ${t(`rarity.${r.id}`)} ${g.length}</button>`; }).join("");
      el.innerHTML = `<div class="panel bulkbox" role="dialog" aria-modal="true" aria-labelledby="bk-t"><div class="bulkhead"><h2 id="bk-t">${t("bulk.title")}</h2><button type="button" class="btn ghost sm" data-bk-close="1">${t("ui.back")}</button></div>
        <div class="bulktools"><div class="chips"><span class="lab">${t("bulk.markBy")}</span>${chips || "—"}</div>
          <div class="cycles"><button type="button" class="cyc" data-bk-kind="1"><span>${t("bulk.show")}</span><b>${t(`bulk.kind.${b.kind}`)}</b></button><button type="button" class="cyc" data-bk-sort="1"><span>${t("ui.sortBy")}</span><b>${t(`bulk.sort.${b.sort}`)}</b></button><button type="button" class="chip" data-bk-none="1" ${sum.n ? "" : "disabled"}>${t("bulk.none")}</button></div></div>
        <div class="bulklist">${list.map((x) => { const on = b.marks.has(x.key); return `<button type="button" class="bulkrow r-${x.rarity} ${on ? "on" : ""}" style="--c:${color(x.rarity)}" data-mark="${x.key}" aria-pressed="${on}" ${x.fav ? "disabled" : ""}><span class="box">${x.fav ? "★" : on ? "☑" : "☐"}</span><span class="nm">${esc(this.nameOf(x))}</span><span class="meta">${this.metaOf(x)}${x.fav ? ` · ${t("ui.fav")}` : ""}</span><span class="pr">${x.fav ? "" : `${x.price} ${t("unit.cr")}`}</span></button>`; }).join("") || `<p class="note">${t("bulk.empty")}</p>`}</div>
        <div class="bulksum"><div class="pills">${sum.n ? `<b>${this.count(sum.n)}:</b> ${pills}` : `<span class="note">${t("bulk.nothing")}</span>`}</div><button type="button" class="btn" data-bk-review="1" ${sum.n ? "" : "disabled"}>${sum.n ? t("bulk.review", { n: sum.n, c: total }) : t("bulk.review0")}</button></div></div>`;
    });
    $("shop-foot").innerHTML = this.bulkFoot();
    if (!key) return;
    // Lo mismo que estaba enfocado; si ya no está o se ha desactivado, la primera fila y, si no hay filas, el botón de volver
    const again = [key, "[data-mark]", "[data-bk-close]", "[data-bk-back]"].map((q) => [...el.querySelectorAll<HTMLElement>(q)].find((x) => !(x as HTMLButtonElement).disabled)).find(Boolean);
    again?.focus({ preventScroll: true }); again?.scrollIntoView?.({ block: "nearest" });
  }
  private clickBulk(target: HTMLElement) {
    const b = this.bulk!, hit = (a: string) => target.closest<HTMLElement>(`[data-${a}]`);
    if (hit("bk-close")) return this.closeBulk();
    if (hit("bk-back")) return this.back();
    if (hit("bk-review")) return this.askBulk();
    if (hit("bk-yes") && b.ask) { const keys = [...b.marks]; this.bulk = null; this.doSell(keys); return this.el.querySelector<HTMLElement>("[data-undosell]")?.focus(); }
    const row = hit("mark"), rar = hit("bk-rar");
    if (row) { const k = row.dataset.mark!; if (b.marks.has(k)) b.marks.delete(k); else if (sellables(this.inv).some((x) => x.key === k && !x.fav)) b.marks.add(k); return this.drawBulk(); }
    if (rar) return this.markAll(rar.dataset.bkRar);
    if (hit("bk-sort")) { b.sort = cycle(BULK_SORTS, b.sort); return this.drawBulk(); }
    if (hit("bk-none")) { b.marks.clear(); return this.drawBulk(); }
    // (al cambiar de grupo solo queda marcado lo que se ve: nada se vende sin tenerlo delante)
    if (hit("bk-kind")) { b.kind = cycle(["all", ...SELL_KINDS] as Bulk["kind"][], b.kind); const seen = new Set(this.listed().map((x) => x.key)); for (const k of [...b.marks]) if (!seen.has(k)) b.marks.delete(k); this.drawBulk(); }
  }
  /** ¿Se está abriendo una cápsula? (el primer botón solo salta la animación: no compra ni equipa de paso) */
  get revealing() { return !!this.reveal && !this.reveal.done; }
  key(code: string): boolean {
    if (this.revealing) { this.skip(); return true; } // (la primera pulsación solo salta la revelación: no compra de paso)
    const f = document.activeElement as HTMLElement | null;
    if ((code === "Enter" || code === "Space") && f?.matches("[data-slot]")) { f.click(); return true; }
    const pad = ({ KeyV: 9, KeyX: 2, KeyQ: 5, KeyZ: 4 } as Record<string, number>)[code]; return pad != null && this.pad(pad);
  }
  /** Start: venta en lote (y dentro, revisar) · Ⓧ: marcar todo · LB: deshacer la última venta · RB: hoja siguiente. */
  pad(b: number): boolean {
    if (this.reveal) return false;
    if (this.bulk) { if (b === 9 && !this.bulk.ask) this.askBulk(); else if (b === 2 && !this.bulk.ask) this.markAll(); else return false; return true; }
    if (b === 9) { this.openBulk(); return true; }
    if (b === 4) { this.undoSell(); return true; }
    if (b === 5) {
      this.pasa(cycle(HOJAS, this.hoja)); return true;
    }
    return false;
  }
  /** Cambia de hoja y deja el foco en lo primero que se puede usar de ella. */
  private pasa(h: Hoja) {
    this.hoja = h; this.render(); const q = (x: string) => this.el.querySelector<HTMLElement>(x);
    (q("#shop-tiers [data-slot], #shop-tiers button:not(:disabled)") ?? q(".sc-head [data-hoja].on"))?.focus({ preventScroll: true });
  }
  /** Desplaza la ficha o la lista con el stick derecho. */
  scroll(px: number) { const d = this.el.querySelector(this.hoja === "venta" ? ".sh-ficha" : "#shop-tiers"); if (d) d.scrollTop += px; }
  private source(tier: string) {
    if (tier === "sell") return t("shop.sold");
    if (tier.startsWith("crate:")) return t(`shop.crate.${tier.slice(6)}`);
    if (tier.startsWith("shop:")) return t("shop.showcase");
    if (tier.startsWith("furniture:")) return t("fs.title");
    if (tier.startsWith("forge:")) return t("fg.title");
    if (tier.startsWith("stall:")) return t("ev.mark.merchant");
    if (tier.startsWith("hall:")) return t(`fs.n.${tier.slice(5)}`);
    return t("shop.tier", { n: SHOP.tiers.findIndex((x) => x.id === tier) + 1 });
  }
  private click(e: Event) {
    const target = e.target as HTMLElement;
    if (this.reveal) {
      if (!this.reveal.done) { this.skip(); return; }
      const a = target.closest<HTMLElement>("[data-act]")?.dataset.act;
      if (a === "equip" && this.reveal.item.kind === "weapon") { this.hooks.equipNow(this.reveal.item.spec); this.closeReveal(); }
      else if (a === "ok") this.closeReveal();
      return;
    }
    if (target.closest("[data-close]")) return this.back(); // (el botón Volver hace lo mismo que Esc/Ⓑ: paso a paso)
    if (this.bulk) return this.clickBulk(target);
    const hoja = target.closest<HTMLElement>(".sh-tab[data-hoja]"); if (hoja) { this.hoja = hoja.dataset.hoja as Hoja; return this.render(); }
    if (target.closest("[data-bulk]")) return this.openBulk();
    if (target.closest("[data-undosell]")) return this.undoSell();
    const one = target.closest<HTMLElement>("[data-sell]"); if (one) return this.doSell([one.dataset.sell!]);
    const armorBtn = target.closest<HTMLElement>("[data-buyarmor]");
    if (armorBtn) {
      const i = Number(armorBtn.dataset.buyarmor), { sc } = this.showcase(), a = this.armorAt(i); if (!a) return;
      const price = ARMOR_RARITY[a.rarity].price;
      if (sc.sold[i] || this.inv.credits < price) return;
      if (this.inv.armors.length >= 12) { this.hooks.toast(t("ar.full")); return; }
      this.inv.credits -= price; sc.sold[i] = true; this.inv.armors.push(a);
      if (this.inv.worn[a.slot] == null) { this.inv.worn[a.slot] = a.uid; this.hooks.armorChanged?.(); }
      const st = this.state(); st.spent += price; record(st, { tier: "shop:armor", rarity: a.rarity, name: t(`ar.name.${a.slot}.${a.variant}`), price, at: Date.now() });
      this.hooks.toast(t("ar.bought", { n: t(`ar.name.${a.slot}.${a.variant}`) })); this.render(); return;
    }
    const gdBtn = target.closest<HTMLElement>("[data-buygadget]");
    if (gdBtn) {
      const i = Number(gdBtn.dataset.buygadget), { sc } = this.showcase(), g = this.gadgetAt(i); if (!g) return;
      const price = GADGET_RARITY[g.rarity].price;
      if (sc.sold[i] || this.inv.credits < price) return;
      if (this.inv.gadgets.length >= 8) { this.hooks.toast(t("gd.full")); return; }
      this.inv.credits -= price; sc.sold[i] = true; this.inv.gadgets.push(g);
      if (this.inv.gadgetActive < 0) this.inv.gadgetActive = this.inv.gadgets.length - 1;
      const st = this.state(); st.spent += price;
      record(st, { tier: "shop:gadget", rarity: g.rarity, name: t(`gd.${g.kind}`), price, at: Date.now() });
      this.hooks.toast(t("gd.bought", { n: t(`gd.${g.kind}`) })); this.render(); return;
    }
    const nadeBtn = target.closest<HTMLElement>("[data-buynade]");
    if (nadeBtn) {
      const i = Number(nadeBtn.dataset.buynade), { sc } = this.showcase(), g = this.nadeAt(i); if (!g) return;
      const price = GRENADE_RARITY[g.rarity].price;
      if (sc.sold[i] || this.inv.credits < price) return;
      if (!canCarryGrenade(this.inv.grenades.length)) { this.hooks.toast(t("gr.full")); return; }
      this.inv.credits -= price; sc.sold[i] = true; this.inv.grenades.push(g);
      if (this.inv.grenadeActive < 0) this.inv.grenadeActive = this.inv.grenades.length - 1;
      const st = this.state(); st.spent += price; record(st, { tier: "shop:grenade", rarity: g.rarity, name: t(`gr.${g.kind}`), price, at: Date.now() });
      this.hooks.toast(t("gr.bought", { n: t(`gr.${g.kind}`) })); this.render(); return;
    }
    const slotBtn = target.closest<HTMLElement>("[data-buyslot]");
    if (slotBtn) {
      const i = Number(slotBtn.dataset.buyslot), { sc, specs } = this.showcase(), spec = specs[i];
      if (this.inv.full) { this.hooks.toast(t("ui.packFull")); return; } // (sin hueco no se cobra ni se marca vendida)
      const r = buyShowcase(sc, this.inv.credits, i, showcasePrice(spec.rarity.id, spec.level));
      if (!r.ok) { this.hooks.toast(t(`shop.err.${r.reason}`)); return; }
      this.inv.credits -= r.price; this.state().spent += r.price;
      const got = this.hooks.deliverSpec(structuredClone(spec));
      record(this.state(), { tier: `shop:${i}`, rarity: spec.rarity.id, name: spec.name, price: r.price, at: Date.now() });
      this.show({ kind: "weapon", spec: got.spec }, got.where, true); return;
    }
    const crateBtn = target.closest<HTMLElement>("[data-crate]");
    if (crateBtn) {
      const id = crateBtn.dataset.crate as CrateId;
      if (!isWeaponCrate(id)) { this.openItemCrate(id); return; }
      if (this.inv.full) { this.hooks.toast(t("ui.packFull")); return; } // (sin hueco no se cobra ni se gasta cápsula/garantía)
      const r = openCrate(this.state(), this.inv.credits, id, Math.random);
      if (!r.ok) { this.hooks.toast(t(`shop.err.${r.reason}`)); return; }
      this.inv.credits -= r.price; this.state().spent += r.price;
      const got = this.hooks.deliver(r.rarity);
      record(this.state(), { tier: `crate:${id}`, rarity: r.rarity, name: got.spec.customName || got.spec.name, price: r.price, at: Date.now() });
      this.show({ kind: "weapon", spec: got.spec }, got.where, false); return;
    }
    const tile = target.closest<HTMLElement>("[data-slot]");
    if (!tile) return;
    this.sel = Number(tile.dataset.slot); this.render();
    if (!(e as MouseEvent).detail) this.el.querySelector<HTMLElement>("#shop-detail .sh-compra button:not(:disabled)")?.focus({ preventScroll: true }); // (sin ratón: Ⓐ o Intro en la loseta pasa a comprar en la ficha grande)
  }
  /**
   * Cápsulas de equipo y de piezas (04/12): se comprueba antes de cobrar que haya sitio (granadas 16, equipamiento 8,
   * armaduras 12) o piezas nuevas; lo que sale va directo al inventario o al banco y se avisa con un aviso.
   */
  private openItemCrate(id: CrateId) {
    const c = CRATES[id], st = this.state();
    if (this.inv.credits < c.price) { this.hooks.toast(t("shop.err.credits")); return; }
    if (id === "gear") {
      const kind = rollGearKind({ grenade: canCarryGrenade(this.inv.grenades.length), gadget: this.inv.gadgets.length < 8, armor: this.inv.armors.length < 12 }, Math.random);
      if (!kind) { this.hooks.toast(t("shop.err.gearFull")); return; }
      const r = openCrate(st, this.inv.credits, id, Math.random); if (!r.ok) { this.hooks.toast(t(`shop.err.${r.reason}`)); return; }
      const seed = Math.floor(Math.random() * 2 ** 31);
      let name = "", item: RevealItem;
      if (kind === "grenade") { const g = makeGrenade(seed, undefined, r.rarity as GrenadeRarity); this.inv.grenades.push(g); if (this.inv.grenadeActive < 0) this.inv.grenadeActive = this.inv.grenades.length - 1; name = t(`gr.${g.kind}`); item = { kind: "grenade", spec: g }; }
      else if (kind === "gadget") { const g = makeGadget(seed, undefined, r.rarity as GadgetRarity); this.inv.gadgets.push(g); if (this.inv.gadgetActive < 0) this.inv.gadgetActive = this.inv.gadgets.length - 1; name = t(`gd.${g.kind}`); item = { kind: "gadget", spec: g }; }
      else { const a = makeArmor(seed, undefined, r.rarity as ArmorRarity); this.inv.armors.push(a); if (this.inv.worn[a.slot] == null) { this.inv.worn[a.slot] = a.uid; this.hooks.armorChanged?.(); } name = t(`ar.name.${a.slot}.${a.variant}`); item = { kind: "armor", spec: a }; }
      this.inv.credits -= r.price; st.spent += r.price;
      record(st, { tier: `crate:${id}`, rarity: r.rarity, name, price: r.price, at: Date.now() });
      // (nota del usuario: las otras cápsulas —armaduras, granadas y equipamiento— también abren con animación)
      this.show(item, "pack", false); return;
    }
    // Piezas: el catálogo que se puede montar (ópticas, bocachas, bajo el cañón y módulos), sin legendarias ni miras de hierro
    const owned = new Set(this.inv.bank.map((b) => b.id));
    const got = rollParts(this.partsPool(), owned, Math.random);
    if (!got.length) { this.hooks.toast(t("shop.err.allParts")); return; }
    this.inv.credits -= c.price; st.spent += c.price;
    for (const p of got) this.inv.bank.push(newAcc(p.kind, p.id));
    const names = got.map((p) => accName(p.id)).join(", ");
    record(st, { tier: `crate:${id}`, rarity: "comun", name: names, price: c.price, at: Date.now() });
    this.hooks.chime(0); this.hooks.toast(t("shop.gotParts", { n: names })); this.render();
  }
  private poolCache: { id: string; kind: AccKind }[] | null = null;
  private partsPool() {
    if (this.poolCache) return this.poolCache;
    const gen = this.gen, found = new Map<string, AccKind>();
    for (const type of gen.types) for (let sd = 1; sd <= 30; sd++) {
      try { const w = gen.generate(sd * 17 + 3, type); for (const id of gen.opticOptions(w)) found.set(id, "optic"); for (const id of gen.muzzleOptions(w)) found.set(id, "muzzle"); } catch { /* arma sin opciones */ }
    }
    const lights = new Set(gen.lightPool().map((x) => x.id));
    for (const id of lights) found.set(id, "light");
    for (const m of MODULES) found.set(m.id, "light");
    for (const d of gen.kit.options("Device", "any")) if (!lights.has(d.id)) found.set(d.id, "device");
    for (const a of ACCESSORIES) if (a.kind === "device" && !a.legendary) found.set(a.id, "device");
    this.poolCache = [...found].filter(([id]) => !id.startsWith("iron:") && !accessory(id)?.legendary && !accessory(id)?.ubgl).map(([id, kind]) => ({ id, kind }));
    return this.poolCache;
  }
  /** Muestra lo conseguido: las cajas con revelación corta (saltable); el escaparate, directo. */
  private show(item: RevealItem, where: string, direct: boolean) {
    const f = document.activeElement as HTMLElement | null, slot = this.slotDe(f);
    this.from = slot != null ? `[data-slot="${slot}"]` : f?.dataset.crate ? `[data-crate="${f.dataset.crate}"]` : null;
    this.reveal = { t: 0, item, where, done: false };
    this.render();
    if (direct) this.finish(); else this.drawReveal(0);
  }

  /** Avanza la revelación (cápsula sellada → luz de la rareza → ficha) y el contador del escaparate. */
  update(dt: number) {
    this.timerAcc += dt;
    if (this.timerAcc >= 1 && !this.reveal && !this.bulk) {
      // Solo cambia el reloj; se redibuja entero únicamente cuando entra género nuevo
      this.timerAcc = 0; const was = this.stock?.key, { sc } = this.showcase(), clock = this.el.querySelector(".sc-head .timer");
      if (was !== this.stock?.key || !clock) this.render(); else clock.textContent = t("shop.refreshIn", { t: mmss(Math.max(0, sc.refreshAt - this.hooks.gameTime())) });
    }
    const r = this.reveal; if (!r || r.done) return;
    r.t += dt; this.drawReveal(r.t);
    if (r.t >= SHOP.revealSeconds) this.finish();
  }
  /** Qué se pulsó para comprar: al cerrar la revelación, el foco vuelve ahí (o a su loseta si ya está vendida). */
  private from: string | null = null;
  private closeReveal() {
    this.reveal = null; this.render(); const to = this.from ? [...this.el.querySelectorAll<HTMLElement>(this.from)].find((x) => !(x as HTMLButtonElement).disabled) : null;
    (to ?? this.el.querySelector<HTMLElement>("[data-navfirst]"))?.focus({ preventScroll: true });
  }
  skip() { if (this.reveal && !this.reveal.done) this.finish(); }
  private finish() {
    const r = this.reveal!; r.done = true;
    const lvl = RARITIES.findIndex((x) => x.id === revealRarity(r.item).id); this.hooks.chime(lvl);
    this.drawReveal(SHOP.revealSeconds);
  }
  private drawReveal(time: number) {
    const r = this.reveal; if (!r) return;
    const k = Math.min(1, time / SHOP.revealSeconds), el = $("shop-reveal");
    const c = revealRarity(r.item).color;
    const cycle = RARITIES[Math.min(RARITIES.length - 1, Math.floor((time * 9) % RARITIES.length))].color;
    el.style.setProperty("--c", r.done ? c : k > 0.75 ? c : cycle);
    el.classList.toggle("open", r.done);
    const item = r.item;
    const card = item.kind === "weapon" ? weaponCard(item.spec, this.inv.current?.spec ?? null, t("shop.got"), { wide: true })
      : item.kind === "armor" ? armorCard(item.spec)
      : item.kind === "grenade" ? grenadeCard(item.spec)
      : gadgetCard(item.spec);
    el.innerHTML = r.done
      ? `<div class="capsule open"><i></i></div><div class="result"><div class="revealimg"><img data-reveal-thumb alt=""></div>${card}
          <p class="note">${t(`shop.where.${r.where}`)}</p>
          <div class="actions">${item.kind === "weapon" && r.where !== "tray" ? `<button type="button" class="btn" data-act="equip">${t("shop.equipNow")}</button>` : ""}<button type="button" class="btn ghost" data-act="ok">${t("ui.continue")}</button></div></div>`
      : `<div class="capsule" style="--k:${k.toFixed(3)}"><i></i><span>${t("shop.sealed")}</span></div><p class="skip">${t("shop.skipHint")}</p>`;
    if (r.done) {
      // (E08: la foto sale una sola vez, en la ficha (.revealimg); la cápsula abierta queda vacía. E10: la armadura, la
      //  granada y el equipamiento pasan por la misma revelación y usan ese mismo hueco, con su propia foto)
      const photo = el.querySelector<HTMLImageElement>(".revealimg img")!;
      if (item.kind === "weapon") {
        const urlP = this.thumbs.get({ uid: -(Math.abs(item.spec.seed) % 1e9) - 1, spec: item.spec, ammo: 0 } as Item);
        void urlP.then((url) => { photo.src = url; photo.classList.add("ready"); }).catch(() => undefined);
      } else { photo.outerHTML = `<img ${revealThumbAttr(item)} alt="">`; fillNadeThumbs(el); fillArmorThumbs(el); fillGadgetThumbs(el); }
      el.querySelector<HTMLElement>("[data-act]")?.focus({ preventScroll: true });
    }
  }
}

/** Pone la foto de cada granada en sus <img data-nadethumb="tipo:rareza"> (se dibujan una vez y se guardan). */
export function fillNadeThumbs(root: HTMLElement) {
  root.querySelectorAll<HTMLImageElement>("img[data-nadethumb]").forEach((img) => {
    const [k, r] = img.dataset.nadethumb!.split(":") as [GrenadeKind, GrenadeRarity];
    void grenadeThumb(k, r, !img.closest(".nadebig")).then((url) => { img.src = url; img.classList.add("ready"); }).catch(() => undefined);
  });
}

