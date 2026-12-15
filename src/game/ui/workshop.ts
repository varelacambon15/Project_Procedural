// Taller de armas: vista 3D grande (giro y zoom), zonas de accesorio del arma, banco de accesorios desmontados con
// compatibilidad clara, vista previa con estadísticas antes/después, confirmar/cancelar, deshacer y acabado.
// En modo inspección (banco de inspección de la sala) solo se ve el arma y su ficha comparada con la equipada.
import { ACC_KINDS, accZones, attach, canDetach, canMount, detach, maxTune, mountedAcc, mountedTune, scrapDuplicates, setMountedTune, setTuneValue, type AccItem, type AccKind } from "../../weapons/accbank";
import { TUNE_MODS, TUNE_STEP, tuneRow, type TuneRow } from "../../weapons/acctune";
import { addLoadout, applyPlan, cleanLoadoutName, makeLoadout, planApply, LOADOUT_MAX, type ApplyPlan } from "../../weapons/loadouts";
import { accMods, accessory } from "../../weapons/accessories";
import { KIT_MODS } from "../../weapons/kit";
import { moduleDef } from "../../weapons/modules";
import { computeStats, type WeaponGenerator } from "../../weapons/generator";
import { accName, holdName, paintName } from "../../weapons/labels";
import { gripChoices } from "../../weapons/grip";
import { paints, repaint } from "../../weapons/workshop";
import type { StatKey, WeaponSpec } from "../../weapons/types";
import { t } from "../../i18n";
import type { Inventory, Item } from "../inventory";
import { $, esc, keyHint, softConfirm, statsHTML, tileHTML, weaponCard, type ModelView, type SlotPoints, type Thumbnails } from "./common";
import { RETICLE_COLORS, isReticleColor, isReticleId, reticleFor, reticleSvg, type ReticleColor } from "../reticles";
import { RETICLE_UNLOCKS, nextUnlock, opticFamily, selectorOrder } from "../reticlecustom";
import { fillAccIcons, hasAccIcon } from "../accicon";

export interface Pending { spec: WeaponSpec; bank: AccItem[]; label: string }
/** Entrada del deshacer: el arma, su spec previa y el banco previo. */
export interface UndoEntry { uid: number; spec: WeaponSpec; bank: AccItem[]; label: string }
export const UNDO_MAX = 20;
/** Pila de deshacer global LIFO: una sola pila para todas las armas; deshacer saca siempre la última entrada. */
export class UndoStack {
  private items: UndoEntry[] = [];
  push(e: UndoEntry) { this.items.push(e); if (this.items.length > UNDO_MAX) this.items.shift(); }
  pop(): UndoEntry | null { return this.items.pop() ?? null; }
  clear() { this.items = []; }
  get size() { return this.items.length; }
}
/**
 * Candidato de cambio (vista previa) sin tocar inventario ni banco: copia la spec y el banco y aplica la mutación
 * sobre las copias. Si la mutación falla (pieza que no encaja), devuelve el motivo y no cambia nada (encargo 30i).
 */
export function stageCandidate(current: WeaponSpec, bank: AccItem[], label: string, mutate: (spec: WeaponSpec, bank: AccItem[]) => void): { ok: true; pending: Pending } | { ok: false; error: string } {
  const spec = structuredClone(current), copy = structuredClone(bank);
  try { mutate(spec, copy); } catch (e) { return { ok: false, error: (e as Error).message }; }
  return { ok: true, pending: { spec, bank: copy, label } };
}

export interface WorkshopHooks { close(): void; changed(it: Item): void; rename(it: Item): void; toast(m: string): void; askName?(title: string, value: string, hint?: string): Promise<string | null> }

export class WorkshopScreen {
  private el = $("workbench");
  isOpen = false;
  inspect = false;
  private sel: Item | null = null;
  private pending: Pending | null = null;
  private showBefore = false;
  private undo = new UndoStack();
  private bankKind: AccKind | "all" = "all";
  private bankSort: "zone" | "name" = "zone";
  /** Spec del arma cuando empezó a moverse el deslizador de agarre (una entrada de deshacer por edición). */
  private holdBase: WeaponSpec | null = null;
  /** Spec al empezar a mover el deslizador de ajuste fino, y si esa edición ya entró en el deshacer. */
  private tuneBase: WeaponSpec | null = null;
  private tuneDirty = false;
  /** Ranuras alrededor del visor (30j): botones fijos y su línea hasta la montura, creados una sola vez. */
  private slotBtns: Record<AccKind, HTMLButtonElement>;
  private slotLines: Record<AccKind, SVGLineElement>;
  /** Zonas que tiene el arma mostrada (lo que el arma admite), para activar o atenuar cada botón. */
  private slotZones: Record<AccKind, boolean> = { optic: false, muzzle: false, device: false, light: false };
  /** Configuraciones con nombre (tanda 5): lista abierta y plan de la que se va a aplicar (se muestra antes). */
  private loadoutsOpen = false;
  private loPreview: ApplyPlan | null = null;

  constructor(private inv: Inventory, private gen: WeaponGenerator, private view: ModelView, private thumbs: Thumbnails, private hooks: WorkshopHooks) {
    this.el.addEventListener("click", (e) => this.click(e));
    this.slotBtns = { optic: $<HTMLButtonElement>("ws-slot-optic"), muzzle: $<HTMLButtonElement>("ws-slot-muzzle"), device: $<HTMLButtonElement>("ws-slot-device"), light: $<HTMLButtonElement>("ws-slot-light") };
    const svgLine = (id: string) => document.getElementById(id) as unknown as SVGLineElement;
    this.slotLines = { optic: svgLine("ws-line-optic"), muzzle: svgLine("ws-line-muzzle"), device: svgLine("ws-line-device"), light: svgLine("ws-line-light") };
    // Agarre libre: la posición de la mano de apoyo se guarda al mover el deslizador
    this.el.addEventListener("input", (e) => {
      const r = e.target as HTMLInputElement;
      if (r.dataset.tune) { this.tuneInput(r); return; }
      if (!r.dataset.holdat || !this.sel?.spec.hold) return;
      this.sel.spec.hold = { ...this.sel.spec.hold, at: Number(r.value) / 100 };
    });
    // Al soltar el deslizador: entra en el deshacer y avisa (changed + render), una entrada por edición
    this.el.addEventListener("change", () => { this.tuneDone(); this.holdAtDone(); });
    // El ajuste fino también se cierra al perder el foco (los pasos de teclado/mando no emiten `change`)
    this.el.addEventListener("focusout", (e) => { if ((e.target as HTMLElement).dataset.tune) this.tuneDone(); });
    this.el.addEventListener("focusin", (e) => {
      const r = e.target as HTMLElement;
      if (r.dataset.holdat && this.sel) this.holdBase = structuredClone(this.sel.spec);
      if (r.dataset.tune && this.sel) this.tuneBase = structuredClone(this.sel.spec);
      this.explain(r);
    });
    this.el.addEventListener("mouseover", (e) => { const target = e.target as HTMLElement; this.explain(target); this.previewStats(target); });
    this.el.addEventListener("mouseleave", () => this.previewStats(null));
  }

  open() {
    this.isOpen = true; this.el.hidden = false; this.pending = null; this.showBefore = false; this.holdBase = null;
    this.tuneBase = null; this.tuneDirty = false; this.loadoutsOpen = false; this.loPreview = null;
    this.sel = this.inv.current ?? this.inv.carried[0] ?? null;
    this.view.attach($("ws-view")); this.view.zoom = 1;
    this.view.onSlots = (p) => this.drawSlots(p);
    this.render();
  }
  close() {
    this.pending = null; this.showBefore = false; this.holdBase = null; this.tuneBase = null; this.tuneDirty = false;
    this.loadoutsOpen = false; this.loPreview = null;
    this.isOpen = false; this.el.hidden = true; this.view.onSlots = null; this.hooks.close();
  }
  /** Ⓑ / Esc: con candidato lo descarta (queda todo como estaba); sin candidato cierra. */
  back() {
    if (this.pending) { this.pending = null; this.showBefore = false; this.view.autoSpin = true; this.render(); return; }
    if (this.loPreview) { this.loPreview = null; this.render(); return; }
    this.close();
  }

  private get shown(): WeaponSpec | null { return this.pending && !this.showBefore ? this.pending.spec : this.sel?.spec ?? null; }

  render() {
    if (!this.isOpen) return;
    const it = this.sel, s = it?.spec;
    if (s) this.clampTune(s);
    this.el.classList.toggle("inspect", this.inspect);
    $("ws-title").textContent = t(this.inspect ? "ui.inspect" : "ui.workbench");
    $("ws-credits").textContent = `${this.inv.credits} ${t("unit.cr")}`;
    $("ws-list").innerHTML = this.inv.carried.map((x) => tileHTML(x, { sel: x === it, small: true, slot: this.inv.find(x.uid)?.area === "equip" ? this.inv.find(x.uid)!.index : null })).join("");
    this.thumbs.fill($("ws-list"), this.inv.carried);
    // Vista y ficha
    const eq = this.inv.current;
    const p = this.pending;
    $("ws-tags").innerHTML = `<span>${t("ui.dragZoom")}</span>${p ? `<span class="pv">${t("ui.preview")}: ${p.label}</span><button type="button" class="chip on" data-act="ab">${this.showBefore ? t("ui.before") : t("ui.after")}</button>` : ""}`;
    $("ws-card").innerHTML = !s ? "" : this.inspect
      ? weaponCard(s, eq && eq !== it ? eq.spec : null, eq && eq !== it ? t("ui.vsEquipped") : t("ui.equippedNow"), { wide: true })
      // Antes/después cambia el modelo y las estadísticas a la vez: la ficha sigue al modelo que se ve
      : p ? (this.showBefore ? weaponCard(s, p.spec, t("ui.beforeVsAfter"), { wide: true }) : weaponCard(p.spec, s, t("ui.afterVsBefore"), { wide: true })) : weaponCard(s, null, "", { wide: true });
    void this.view.show(this.shown);
    // Lado derecho: zonas, banco, acciones
    $("ws-side").innerHTML = !s ? "" : this.inspect
      ? `<div class="inspect-summary" style="--c:${s.rarity.color}">${weaponCard(s, eq && eq !== it ? eq.spec : null, eq && eq !== it ? t("ui.vsEquipped") : t("ui.equippedNow"))}</div>
        <h2>${t("ui.accessories")}</h2>
        <div class="inspect-accs">${ACC_KINDS.map((k) => { const id = mountedAcc(s, k); return `<div class="accrow ${id ? "" : "empty"}"><span>${t(`zone.${k}`)}</span>${id ? `<span class="an">${accName(id)} <span class="mods">${mods(id)}</span></span>` : `<span class="ak">${t("ui.emptyZone")}</span>`}</div>`; }).join("")}</div>
        <div class="actions"><button type="button" class="btn ghost" data-act="rename">${t("ui.rename")}</button></div>`
      : this.side(s);
    fillAccIcons($("ws-side"));
    this.slotButtons(s);
    this.drawSlots(this.view.slots);
    $("ws-foot").innerHTML = this.inspect ? keyHint("Esc", "Ⓑ", t("ui.back")) + keyHint("R", "Ⓨ", t("ui.rename")) :
      keyHint("Enter", "Ⓐ", this.pending ? t("ui.confirm") : t("ui.select")) + keyHint("X", "Ⓧ", t("ui.detach")) + keyHint("Z", "LB", t("ui.undo")) + keyHint("R", "Ⓨ", t("ui.rename")) + keyHint("Esc", "Ⓑ", this.pending ? t("ui.cancel") : t("ui.back"));
  }

  private side(s: WeaponSpec) {
    const zones = accZones(this.gen, s), p = this.pending;
    // Filas compactas: elegir la ranura (alrededor del visor o aquí) filtra el banco; Desmontar sigue a la vista
    const zoneRows = ACC_KINDS.map((k) => {
      const has = zones.includes(k), id = mountedAcc(s, k);
      const det = id ? canDetach(this.gen, s, k) : null;
      return `<div class="zone ${has ? "" : "off"} ${has && this.bankKind === k ? "sel" : ""}" ${has ? `data-zone="${k}" tabindex="0" data-nav` : ""}>
        <b>${t(`zone.${k}`)}</b>
        <span class="zv">${!has ? `<span class="why">${t(k === "optic" && s.optic === s.parts[0].from ? "acc.noIntegrated" : `acc.noZone.${k}`)}</span>` : id ? `<span class="acc">${accName(id)}</span><span class="mods">${mods(id)}</span>` : `<span class="empty">${t("ui.emptyZone")}</span>`}</span>
        ${id ? `<button type="button" class="btn ghost sm" data-detach="${k}" ${det!.ok && !p ? "" : "disabled"} title="${det!.ok ? "" : t(det!.reason!)}">${t("ui.detach")}</button>` : ""}
      </div>`;
    }).join("");
    const list = this.inv.bank.filter((a) => this.bankKind === "all" || a.kind === this.bankKind)
      .sort((a, b) => this.bankSort === "zone" ? a.kind.localeCompare(b.kind) || accName(a.id).localeCompare(accName(b.id)) : accName(a.id).localeCompare(accName(b.id)) || a.kind.localeCompare(b.kind));
    // Los iguales con el MISMO ajuste se apilan: «×3» (dos copias con ajustes distintos son piezas distintas)
    const keyOf = (a: AccItem) => `${a.id}|${a.tune ?? 0}`;
    const count = new Map<string, number>(); for (const a of list) { const k = keyOf(a); count.set(k, (count.get(k) ?? 0) + 1); }
    const seen = new Set<string>();
    const stacks = list.filter((a) => { const k = keyOf(a); if (seen.has(k)) return false; seen.add(k); return true; });
    // Las piezas que encajan primero (dentro de cada grupo se mantiene el orden elegido)
    const bank = stacks.map((a) => ({ a, f: canMount(this.gen, s, a) })).sort((x, y) => Number(y.f.ok) - Number(x.f.ok)).map(({ a, f }) => {
      const why = f.ok ? "" : t(f.reason!) + (f.reason === "acc.wrongType" && accessory(a.id)?.for?.length ? ` — ${t("acc.onlyFor")}: ${accessory(a.id)!.for!.map((x) => t(`type.${x}`)).join(", ")}` : "");
      return `<button type="button" class="bankitem ${f.ok ? "fit" : "nofit"}" data-acc="${a.uid}" data-why="${why}" style="--c:var(--t-dim)" ${p ? "disabled" : ""}>
        <span class="ico">${hasAccIcon(a.id) ? `<img data-accicon="${a.id}" alt="">` : `<span class="dot"></span>`}</span><span class="an">${accName(a.id)}${a.tune ? ` <span class="tn">${tuneText(a.tune)}</span>` : ""}${(count.get(keyOf(a)) ?? 1) > 1 ? ` <b class="cnt">×${count.get(keyOf(a))}</b>` : ""}</span><span class="ak">${t(`zone.${a.kind}`)}</span>
        <span class="mods">${mods(a.id)}</span><span class="ok">${f.ok ? "✓" : "✕"}</span></button>`;
    }).join("") || `<p class="note">${t(this.inv.bank.length ? "ui.bankNoMatch" : "ui.bankEmpty")}</p>`;
    return `
      <h2>${t("ui.accessories")}</h2>
      <div class="zones">${zoneRows}</div>
      ${this.tuneHTML(s)}
      <div class="bankhead"><h2>${t("ui.bank")} <small>${this.inv.bank.length}</small></h2>
        <div class="chips">${(["all", ...ACC_KINDS] as const).map((k) => `<button type="button" class="chip ${this.bankKind === k ? "on" : ""}" data-bk="${k}">${k === "all" ? t("ui.all") : t(`zone.${k}`)}</button>`).join("")}
        <button type="button" class="cyc" data-act="bsort"><span>${t("ui.sortBy")}</span><b>${t(this.bankSort === "zone" ? "sort.zone" : "sort.name")}</b></button>
        <button type="button" class="chip" data-act="dupes" ${p ? "disabled" : ""}>${t("ui.dupes")}</button></div></div>
      <div class="bank">${bank}</div>
      <p class="why" id="ws-why">${p ? "" : t("ui.bankHelp")}</p>
      ${this.loadoutsHTML(s)}
      <div class="actions">
        ${p ? `<button type="button" class="btn" data-act="confirm">${t("ui.confirm")}</button><button type="button" class="btn ghost" data-act="cancel">${t("ui.cancel")}</button>` : ""}
        <button type="button" class="btn ghost" data-act="undo" ${this.undo.size > 0 && !p ? "" : "disabled"}>${t("ui.undo")}</button>
        <button type="button" class="btn ghost" data-act="rename" ${p ? "disabled" : ""}>${t("ui.rename")}</button>
      </div>
      <h2>${t("ui.hold")} <small>${holdName(s)}</small></h2>
      <div class="chips">${gripChoices(s).map((g) => `<button type="button" class="chip ${s.hold?.variant === g.variant ? "on" : ""}" data-hold="${g.variant}" ${p ? "disabled" : ""}>${t(`hold.${g.variant}`)}</button>`).join("")}</div>
      ${s.hold?.variant === "custom" ? `<label class="holdat">${t("ui.holdAt")} <input type="range" min="0" max="100" step="5" value="${Math.round((s.hold.at ?? 0.5) * 100)}" data-holdat="1" ${p ? "disabled" : ""}></label>` : ""}
      ${this.reticleHTML(s, !!p)}
      <h2>${t("ui.finish")} <small>${paintName(s.paint)}</small></h2>
      <div class="swatches">${paints().map((pt, i) => `<button type="button" class="swatch ${pt.id === s.paint.id ? "on" : ""}" title="${paintName(pt)}" data-paint="${i}" ${p ? "disabled" : ""} style="background:${pt.color ? `rgb(${pt.color.map((c) => Math.round(c * 255)).join(",")})` : "linear-gradient(135deg,#555,#222)"}"></button>`).join("")}</div>`;
  }

  /** Botones de ranura alrededor del visor (30j): fijos en las esquinas; sin montura en el arma, atenuados y sin línea. */
  private slotButtons(s?: WeaponSpec | null) {
    const zones = s && !this.inspect ? accZones(this.gen, s) : [];
    $("ws-slotlayer").hidden = !zones.length;
    for (const k of ACC_KINDS) {
      const b = this.slotBtns[k], has = zones.includes(k);
      this.slotZones[k] = has;
      const id = s ? mountedAcc(s, k) : null;
      b.disabled = !has;
      b.classList.toggle("off", !has);
      b.classList.toggle("sel", has && this.bankKind === k);
      b.title = s ? t(has ? `socket.${k}` : k === "optic" && s.optic === s.parts[0].from ? "acc.noIntegrated" : `acc.noZone.${k}`) : "";
      (b.querySelector(".zn") as HTMLElement).textContent = t(`zone.${k}`);
      (b.querySelector(".zst") as HTMLElement).textContent = !has ? "" : id ? accName(id) : t("ui.emptyZone");
    }
  }
  /** Conectores botón→montura sobre el visor: cada frame solo se actualizan los atributos x/y (nada de DOM nuevo). */
  private drawSlots(pts: SlotPoints) {
    for (const k of ACC_KINDS) {
      const line = this.slotLines[k], p = pts[k];
      if (!p || !this.slotZones[k]) { line.style.display = "none"; continue; }
      const b = this.slotBtns[k];
      line.style.display = "";
      line.setAttribute("x1", `${b.offsetLeft + b.offsetWidth / 2}`);
      line.setAttribute("y1", `${b.offsetTop + b.offsetHeight / 2}`);
      line.setAttribute("x2", p.x.toFixed(1));
      line.setAttribute("y2", p.y.toFixed(1));
    }
  }

  /** Vista previa de estadísticas al pasar por encima de un accesorio del banco: barras y diferencia respecto al arma actual. */
  private previewStats(el: HTMLElement | null) {
    const card = this.el.querySelector<HTMLElement>("#ws-card .card .stats");
    if (!card || !this.sel || this.pending || this.showBefore) return;
    const b = el?.closest<HTMLElement>(".bankitem.fit");
    if (!b || b.dataset.acc == null) {
      if (card.dataset.pv === "1") { card.innerHTML = statsHTML(this.sel.spec, null); card.classList.remove("preview"); delete card.dataset.pv; }
      return;
    }
    const a = this.inv.bank.find((x) => x.uid === Number(b.dataset.acc)); if (!a) return;
    try {
      const spec = structuredClone(this.sel.spec); attach(this.gen, spec, a); spec.stats = computeStats(spec);
      card.innerHTML = statsHTML(spec, this.sel.spec); card.classList.add("preview"); card.dataset.pv = "1";
    } catch { /* (si no encaja, se queda la ficha actual) */ }
  }
  /** Muestra en la línea de ayuda por qué un accesorio no encaja (al pasar por encima o con el foco). */
  private explain(el: HTMLElement) {
    const b = el.closest<HTMLElement>(".bankitem, [data-detach]"); const why = document.getElementById("ws-why"); if (!why || this.pending) return;
    if (!b) return;
    if (b.dataset.why) why.innerHTML = `<span class="down">✕ ${b.dataset.why}</span>`;
    else if (b.classList.contains("bankitem")) why.innerHTML = `<span class="up">✓ ${t("ui.fitsHint")}</span>`;
    else if (b.title) why.innerHTML = `<span class="down">✕ ${b.title}</span>`;
    else why.textContent = t("ui.detachHint");
  }

  private stage(label: string, mutate: (spec: WeaponSpec, bank: AccItem[]) => void) {
    if (!this.sel) return;
    this.loPreview = null; // (cualquier otro cambio cierra el plan de configuración)
    // Estilo Gunsmith (decisión del usuario: sin confirmar constantemente): se monta al momento; queda el deshacer (Z / LB)
    const r = stageCandidate(this.sel.spec, this.inv.bank, label, mutate);
    if (!r.ok) { this.hooks.toast(t(r.error)); return; }
    this.pending = r.pending; this.showBefore = false; this.commit();
  }
  /** Guarda en la pila de deshacer el estado previo (spec y banco) antes de aplicar un cambio. */
  private pushUndo(uid: number, spec: WeaponSpec, label: string) {
    this.undo.push({ uid, spec, bank: structuredClone(this.inv.bank), label });
  }
  private commit() {
    const p = this.pending, it = this.sel; if (!p || !it) return;
    this.pushUndo(it.uid, it.spec, p.label);
    it.spec = p.spec; this.inv.bank = p.bank; it.ammo = Math.min(it.ammo, it.spec.stats.cargador);
    this.pending = null; this.view.autoSpin = true; this.thumbs.forget(it.uid); this.hooks.changed(it); this.hooks.toast(t("ui.applied", { n: p.label })); this.render();
  }
  /** Desguaza los duplicados del banco a cambio de unos pocos créditos. Se vacía el deshacer: no puede devolver piezas ya cobradas. */
  private dupes() {
    this.loPreview = null;
    const r = scrapDuplicates(this.inv.bank);
    if (!r.removed) { this.hooks.toast(t("ui.dupesNone")); return; }
    this.inv.bank = r.bank; this.inv.credits += r.credits; this.undo.clear();
    if (this.sel) this.hooks.changed(this.sel);
    this.hooks.toast(t("ui.dupesDone", { n: r.removed, c: r.credits })); this.render();
  }
  /** Deshacer global LIFO: deshace siempre la última operación (del arma que sea) con su spec y su banco previos. */
  private doUndo() {
    if (this.pending) return;
    this.loPreview = null;
    const u = this.undo.pop(); if (!u) return;
    this.inv.bank = u.bank;
    const it = this.inv.byUid(u.uid);
    if (it) {
      it.spec = u.spec; it.ammo = Math.min(it.ammo, it.spec.stats.cargador);
      this.thumbs.forget(it.uid); this.hooks.changed(it);
      if (it !== this.sel) { this.sel = it; this.view.resetYaw = true; }
    }
    this.hooks.toast(t("ui.undone", { n: u.label })); this.render();
  }
  /** Cambios directos (retícula, color o agarre): se aplican al instante, pero entran en el deshacer y avisan. */
  private applyDirect(label: string, mutate: (spec: WeaponSpec) => void) {
    const it = this.sel; if (!it || this.pending) return null;
    this.loPreview = null;
    const prev = structuredClone(it.spec), spec = structuredClone(it.spec);
    mutate(spec);
    this.pushUndo(it.uid, prev, label);
    it.spec = spec; this.thumbs.forget(it.uid); this.hooks.changed(it);
    return it;
  }
  /**
   * Un guardado (o un cambio hecho por otra vía) podría traer un ajuste mayor del que cabe en esta arma: al pintar
   * el taller se recorta a su máximo, para que lo que se ve y lo que se guarda nunca saque el arma de banda.
   */
  private clampTune(s: WeaponSpec) {
    for (const k of ACC_KINDS) {
      const t = mountedTune(s, k); if (!t) continue;
      const m = maxTune(this.gen, s, k), c = Math.max(-m, Math.min(m, t));
      if (c !== t) setMountedTune(this.gen, s, k, c);
    }
  }
  /**
   * Ajuste fino del accesorio montado en la ranura elegida (tanda 4): un deslizador por copia con su nombre, su valor
   * y las dos estadísticas que mueve. El recorrido se limita al mayor |t| que deja el arma en su banda de poder.
   */
  private tuneHTML(s: WeaponSpec): string {
    const k = this.bankKind;
    if (this.inspect || k === "all") return "";
    const id = mountedAcc(s, k); if (!id) return "";
    const row = tuneRow(k, id); if (!row) return "";   // (la ranura de módulo no tiene ajuste)
    const m = maxTune(this.gen, s, k), tune = mountedTune(s, k);
    const busy = !!this.pending || m === 0;
    return `<div class="tune" data-tunebox>
      <h3>${t(`tune.${row}`)} <small>${tuneText(tune)}</small></h3>
      <input type="range" data-tune="1" data-nav min="${-m}" max="${m}" step="${TUNE_STEP}" value="${tune}" aria-label="${t(`tune.${row}`)}" ${busy ? "disabled" : ""}>
      <div class="tunefx">${tuneFxHTML(row, tune)}</div>
      ${m === 0 ? `<p class="why">${t("ui.tuneNone")}</p>` : ""}
      <button type="button" class="btn ghost sm" data-act="tune0" ${busy || !tune ? "disabled" : ""}>${t("ui.tuneReset")}</button>
    </div>`;
  }
  /** Señal del deslizador de ajuste: aplica en vivo y apunta UNA entrada de deshacer por edición (al primer paso). */
  private tuneInput(r: HTMLInputElement) {
    const it = this.sel, k = this.bankKind;
    if (!it || this.inspect || this.pending || k === "all") return;
    this.loPreview = null;
    const id = mountedAcc(it.spec, k), row = id ? tuneRow(k, id) : null; if (!id || !row) return;
    if (!this.tuneDirty) {
      this.pushUndo(it.uid, this.tuneBase ?? structuredClone(it.spec), t("ui.tuneLabel", { n: accName(id) }));
      this.tuneDirty = true;
      const ub = this.el.querySelector<HTMLButtonElement>('[data-act="undo"]'); if (ub) ub.disabled = false;
    }
    const m = Math.abs(Number(r.max) || 0), tune = Math.max(-m, Math.min(m, Number(r.value)));
    setTuneValue(it.spec, k, tune); it.spec.stats = computeStats(it.spec);
    // Cifras del ajuste y ficha de estadísticas en sitio (mientras se arrastra no se reconstruye el deslizador)
    const box = this.el.querySelector<HTMLElement>("[data-tunebox]");
    if (box) {
      const cur = mountedTune(it.spec, k);
      const val = box.querySelector("small"); if (val) val.textContent = tuneText(cur);
      const fx = box.querySelector<HTMLElement>(".tunefx"); if (fx) fx.innerHTML = tuneFxHTML(row, cur);
      const zero = box.querySelector<HTMLButtonElement>('[data-act="tune0"]'); if (zero) zero.disabled = !cur;
    }
    $("ws-card").innerHTML = weaponCard(it.spec, null, "", { wide: true });
  }
  /** Fin de la edición del ajuste (soltar el deslizador o perder el foco): avisa para guardar, sin reensamblar. */
  private tuneDone() {
    const dirty = this.tuneDirty, it = this.sel;
    this.tuneDirty = false; this.tuneBase = null;
    if (dirty && it) this.hooks.changed(it);
  }
  /** Vuelve a 0 el ajuste de la ranura elegida (una entrada de deshacer, como el propio deslizador). */
  private resetTune() {
    const it = this.sel, k = this.bankKind;
    if (!it || this.inspect || this.pending || k === "all") return;
    const id = mountedAcc(it.spec, k); if (!id || !tuneRow(k, id) || !mountedTune(it.spec, k)) return;
    const prev = structuredClone(it.spec);
    this.loPreview = null;
    setMountedTune(this.gen, it.spec, k, 0);
    this.pushUndo(it.uid, prev, t("ui.tuneLabel", { n: accName(id) }));
    this.hooks.changed(it); this.render();
    this.el.querySelector<HTMLInputElement>("[data-tune]")?.focus({ preventScroll: true });
  }
  /** Al soltar el deslizador de agarre libre: una entrada de deshacer por edición y el aviso (changed + render). */
  private holdAtDone() {
    const it = this.sel, base = this.holdBase; this.holdBase = null;
    if (!it || !base || this.pending || !it.spec.hold) return;
    if ((base.hold?.at ?? 0.5) === it.spec.hold.at) return;
    this.pushUndo(it.uid, base, t("ui.holdAtLabel"));
    this.hooks.changed(it); this.render();
    this.el.querySelector<HTMLInputElement>("[data-holdat]")?.focus({ preventScroll: true });
  }

  /**
   * Configuraciones con nombre (tanda 5): botón que abre la lista; cada una se puede aplicar (con su plan a la vista),
   * sobrescribir con la build actual o borrar (con la confirmación suave de siempre). También se guarda la actual.
   */
  private loadoutsHTML(s: WeaponSpec): string {
    const list = this.inv.loadouts, busy = !!this.pending;
    const head = `<div class="bankhead"><h2>${t("ui.loadouts")} <small>${list.length}/${LOADOUT_MAX}</small></h2>
      <div class="chips"><button type="button" class="chip ${this.loadoutsOpen ? "on" : ""}" data-act="loadouts" data-nav aria-expanded="${this.loadoutsOpen}">${t(this.loadoutsOpen ? "ui.loadoutHide" : "ui.loadouts")}</button>
      ${this.loadoutsOpen ? `<button type="button" class="chip" data-act="loSave" data-nav ${busy || list.length >= LOADOUT_MAX ? "disabled" : ""}>${t("ui.loadoutSave")}</button>` : ""}</div></div>`;
    if (!this.loadoutsOpen) return head;
    const rows = list.map((l, i) => {
      const same = l.base === s.parts[0]?.from && l.type === s.type;
      return `<div class="loadout ${same ? "" : "bad"}">
        <span class="lnm">${esc(l.name)}</span><span class="lmeta">${t(`type.${l.type}`)}${same ? "" : ` · ${t("loadout.base")}`}</span>
        <div class="chips">
          <button type="button" class="chip" data-lo-apply="${i}" data-nav ${busy ? "disabled" : ""}>${t("ui.loadoutApply")}</button>
          <button type="button" class="chip" data-lo-over="${i}" data-nav ${busy ? "disabled" : ""}>${t("ui.loadoutOverwrite")}</button>
          <button type="button" class="chip" data-lo-del="${i}" data-nav data-confirm="${t("ui.loadoutDeleteConfirm")}" ${busy ? "disabled" : ""}>${t("ui.loadoutDelete")}</button>
        </div></div>`;
    }).join("") || `<p class="note">${t("ui.loadoutNone")}</p>`;
    return `${head}<div class="loadouts">${rows}</div>${this.loPreview ? this.planHTML(this.loPreview) : `<p class="why">${t("ui.loadoutHint")}</p>`}`;
  }
  /** Plan de la configuración elegida: por zona, lo que se montaría, se vaciaría o falta (con su motivo). */
  private planHTML(p: ApplyPlan): string {
    // (solo las zonas con algo que decir: lo que la configuración pide o lo que hay montado ahora)
    const rows = p.zones.filter((z) => z.want || z.have || z.action !== "none").map((z) => {
      const id = z.want ?? z.have;
      const st = z.action === "blocked" ? `<span class="down">✕ ${t(z.reason ?? "loadout.missing")}</span>`
        : z.action === "mount" ? `<span class="up">✓ ${t("ui.loadoutWillMount")}</span>`
          : z.action === "detach" ? `<span class="up">✓ ${t("ui.loadoutWillDetach")}</span>`
            : z.action === "tune" ? `<span class="up">✓ ${t("ui.loadoutWillTune")}</span>`
              : `<span class="dim">= ${t("ui.loadoutKeep")}</span>`;
      return `<div class="lrow ${z.action === "blocked" ? "bad" : ""}"><b>${t(`zone.${z.kind}`)}</b><span class="an">${id ? accName(id) : t("ui.emptyZone")}${id && z.tune ? ` <span class="tn">${tuneText(z.tune)}</span>` : ""}</span>${st}</div>`;
    }).join("");
    // También aplica si solo cambia lo cosmético (retícula, color o acabado), aunque no toque ninguna pieza
    const s = this.sel?.spec;
    const cosmetic = !!s && ((p.loadout.reticle !== undefined && p.loadout.reticle !== s.reticle)
      || (p.loadout.reticleColor !== undefined && p.loadout.reticleColor !== s.reticleColor)
      || (!!p.loadout.paint && p.loadout.paint !== s.paint?.id));
    const can = p.baseOk && p.typeOk && (p.changes.length > 0 || cosmetic) && !this.pending;
    return `<div class="lplan"><h3>${t("ui.loadoutPlan")}</h3>
      ${!p.baseOk || !p.typeOk ? `<p class="why down">${t(p.baseOk ? "loadout.type" : "loadout.base")}</p>` : ""}
      ${rows}
      <div class="actions"><button type="button" class="btn" data-act="loConfirm" data-nav ${can ? "" : "disabled"}>${t("ui.loadoutApply")}</button><button type="button" class="btn ghost" data-act="loCancel" data-nav>${t("ui.cancel")}</button></div></div>`;
  }
  private async saveLoadout() {
    const it = this.sel; if (!it || this.pending) return;
    if (this.inv.loadouts.length >= LOADOUT_MAX) { this.hooks.toast(t("ui.loadoutFull")); return; }
    const n = this.inv.loadouts.length + 1, def = t("ui.loadoutName", { n });
    let name = def;
    if (this.hooks.askName) {
      const v = await this.hooks.askName(t("dlg.loadoutTitle"), def, t("dlg.loadoutHint"));
      if (v === null) return; // (cancelado: no se guarda nada)
      name = cleanLoadoutName(v) || def;
    }
    if (!addLoadout(this.inv.loadouts, makeLoadout(name, it.spec))) { this.hooks.toast(t("ui.loadoutFull")); return; }
    this.hooks.changed(it); this.hooks.toast(t("ui.loadoutSaved", { n: name }));
    if (this.isOpen) this.render();
  }
  /** Sobrescribe la configuración con la build actual (conserva el nombre). */
  private overwriteLoadout(i: number) {
    const it = this.sel, l = this.inv.loadouts[i]; if (!it || !l || this.pending) return;
    this.inv.loadouts[i] = makeLoadout(l.name, it.spec);
    this.loPreview = null; this.hooks.changed(it); this.hooks.toast(t("ui.loadoutOver", { n: l.name })); this.render();
  }
  private delLoadout(i: number) {
    const l = this.inv.loadouts[i]; if (!l) return;
    this.inv.loadouts.splice(i, 1);
    this.loPreview = null; if (this.sel) this.hooks.changed(this.sel);
    this.hooks.toast(t("ui.loadoutDel", { n: l.name })); this.render();
  }
  /** Aplica el plan ya mostrado: atómico; entra en el deshacer (Z / LB) y se revierte entero. */
  private applyLoadout() {
    const p = this.loPreview, it = this.sel; if (!p || !it || this.pending) return;
    const r = applyPlan(p, it.spec, this.inv.bank, this.gen);
    if (!r.ok) { this.loPreview = null; this.hooks.toast(t(r.error ?? "loadout.noApply")); this.render(); return; }
    if (!r.changed) { this.loPreview = null; this.render(); return; }
    this.pushUndo(it.uid, it.spec, t("ui.loadoutLabel", { n: p.loadout.name }));
    it.spec = r.spec; this.inv.bank = r.bank; it.ammo = Math.min(it.ammo, it.spec.stats.cargador);
    this.loPreview = null; this.thumbs.forget(it.uid); this.hooks.changed(it);
    this.hooks.toast(t("ui.loadoutApplied", { n: p.loadout.name })); this.render();
  }

  /** Tarea 5: selector de retícula (forma desbloqueada y color) con vista previa; se aplica al instante y se guarda. */
  private reticleHTML(s: WeaponSpec, busy: boolean): string {
    const fam = opticFamily(s.optic, ""), base = reticleFor(s.optic, "");
    if (!fam || !base) return `<h2>${t("rt.title")}</h2><p class="why">${t("rt.noOptic")}</p>`;
    const prog = this.inv.reticles, cur = isReticleId(s.reticle) && prog.unlocked.includes(s.reticle) ? s.reticle : base;
    const col: ReticleColor = isReticleColor(s.reticleColor) ? s.reticleColor : "rojo";
    const nx = nextUnlock(prog, fam);
    const shapes = selectorOrder(prog).map(({ id, locked }) => {
      const u = RETICLE_UNLOCKS.find((x) => x.id === id);
      const tip = locked && u ? t("rt.locked", { k: u.kills, f: t(`rt.f.${u.family}`), h: prog.kills[u.family] ?? 0 }) : t(`rt.n.${id}`);
      return `<button type="button" class="reticle ${id === cur ? "on" : ""} ${locked ? "locked" : ""}" data-reticle="${id}" title="${tip}" aria-label="${tip}" ${locked || busy ? "disabled" : ""}>${reticleSvg(id, locked ? "blanco" : col)}</button>`;
    }).join("");
    const cols = (Object.keys(RETICLE_COLORS) as ReticleColor[]).map((c) => `<button type="button" class="swatch ${c === col ? "on" : ""}" title="${t(`rt.c.${c}`)}" aria-label="${t(`rt.c.${c}`)}" data-rcolor="${c}" ${busy ? "disabled" : ""} style="background:${RETICLE_COLORS[c]}"></button>`).join("");
    return `<h2>${t("rt.title")} <small>${t(`rt.n.${cur}`)}</small></h2>
      <div class="reticle-prev" aria-hidden="true">${reticleSvg(cur, col)}</div>
      <div class="reticles">${shapes}</div>
      <div class="swatches">${cols}</div>
      ${nx ? `<p class="why">${t("rt.next", { n: t(`rt.n.${nx.id}`), h: nx.have, k: nx.need, f: t(`rt.f.${fam}`) })}</p>` : ""}`;
  }
  private click(e: Event) {
    const target = e.target as HTMLElement;
    if (target.closest("[data-close]")) return this.back();
    const tile = target.closest<HTMLElement>(".tile[data-uid]");
    if (tile) { if (this.pending) return; this.sel = this.inv.byUid(Number(tile.dataset.uid)); this.view.resetYaw = true; return this.render(); }
    const s = this.sel?.spec; if (!s) return;
    // Configuraciones con nombre: aplicar (muestra el plan), sobrescribir o borrar (confirmación suave)
    const lb = target.closest<HTMLElement>("[data-lo-apply],[data-lo-over],[data-lo-del]");
    if (lb) {
      if (this.pending) return;
      const idx = Number(lb.dataset.loApply ?? lb.dataset.loOver ?? lb.dataset.loDel);
      const l = this.inv.loadouts[idx]; if (!l) return;
      if (lb.dataset.loApply !== undefined) {
        this.loPreview = planApply(l, s, this.inv.bank, this.gen); this.render();
        this.el.querySelector<HTMLElement>('[data-act="loConfirm"]')?.focus({ preventScroll: true });
        return;
      }
      if (lb.dataset.loOver !== undefined) return this.overwriteLoadout(idx);
      if (!softConfirm(lb, lb.dataset.confirm ?? t("ui.loadoutDeleteConfirm"))) return;
      return this.delLoadout(idx);
    }
    const det = target.closest<HTMLElement>("[data-detach]");
    if (det && !this.pending) { const k = det.dataset.detach as AccKind; return this.stage(t("ui.detachLabel", { a: accName(mountedAcc(s, k)!) }), (spec, bank) => { const a = detach(this.gen, spec, k); if (!a) throw new Error("acc.bandLow"); bank.push(a); }); }
    const acc = target.closest<HTMLElement>("[data-acc]");
    if (acc && !this.pending) {
      const a = this.inv.bank.find((x) => x.uid === Number(acc.dataset.acc)); if (!a) return;
      const f = canMount(this.gen, s, a); if (!f.ok) { this.hooks.toast(t(f.reason!)); return; }
      return this.stage(t("ui.mountLabel", { a: accName(a.id) }), (spec, bank) => {
        const i = bank.findIndex((x) => x.uid === a.uid); const [mine] = bank.splice(i, 1);
        const gone: typeof bank = [];
        const old = attach(this.gen, spec, mine, gone); if (old) bank.push(old); bank.push(...gone);
      });
    }
    // Clic en una ranura (óptica, boca, accesorio, luz): se enseña solo lo que va ahí; elegir una pieza la equipa
    const zn = target.closest<HTMLElement>("[data-zone]");
    if (zn && !target.closest("[data-detach]") && !this.pending) { this.bankKind = zn.dataset.zone as AccKind; this.render(); this.el.querySelector<HTMLElement>(".bankitem.fit")?.focus({ preventScroll: true }); return; }
    // Botones de ranura alrededor del visor (30j): el mismo filtro que las filas de zona
    const sb = target.closest<HTMLElement>("[data-slot]");
    if (sb && !this.pending) { this.bankKind = sb.dataset.slot as AccKind; this.render(); this.el.querySelector<HTMLElement>(".bankitem.fit")?.focus({ preventScroll: true }); return; }
    const bk = target.closest<HTMLElement>("[data-bk]"); if (bk) { this.bankKind = bk.dataset.bk as AccKind | "all"; this.render(); this.el.querySelector<HTMLElement>(`[data-bk="${this.bankKind}"]`)?.focus({ preventScroll: true }); return; }
    const sw = target.closest<HTMLElement>("[data-paint]");
    if (sw && !this.pending) return this.stage(t("ui.paintLabel", { p: paintName(paints()[Number(sw.dataset.paint)]) }), (spec) => repaint(this.gen, spec, paints()[Number(sw.dataset.paint)]));
    const rb = target.closest<HTMLElement>("[data-reticle]");
    if (rb && this.sel && !this.pending && isReticleId(rb.dataset.reticle) && this.inv.reticles.unlocked.includes(rb.dataset.reticle)) {
      if (this.sel.spec.reticle !== rb.dataset.reticle) this.applyDirect(t("ui.reticleLabel", { n: t(`rt.n.${rb.dataset.reticle}`) }), (sp) => { sp.reticle = rb.dataset.reticle; });
      this.render();
      this.el.querySelector<HTMLElement>(`[data-reticle="${rb.dataset.reticle}"]`)?.focus({ preventScroll: true }); return;
    }
    const rc = target.closest<HTMLElement>("[data-rcolor]");
    if (rc && this.sel && !this.pending && isReticleColor(rc.dataset.rcolor)) {
      if (this.sel.spec.reticleColor !== rc.dataset.rcolor) this.applyDirect(t("ui.rcolorLabel", { n: t(`rt.c.${rc.dataset.rcolor}`) }), (sp) => { sp.reticleColor = rc.dataset.rcolor; });
      this.render();
      this.el.querySelector<HTMLElement>(`[data-rcolor="${rc.dataset.rcolor}"]`)?.focus({ preventScroll: true }); return;
    }
    const hb = target.closest<HTMLElement>("[data-hold]");
    if (hb && this.sel && !this.pending) {
      const g = gripChoices(this.sel.spec).find((x) => x.variant === hb.dataset.hold);
      if (g && this.sel.spec.hold?.variant !== g.variant) {
        this.applyDirect(t("ui.holdLabel", { n: t(`hold.${g.variant}`) }), (sp) => { sp.hold = { ...g, chosen: true, at: g.variant === "custom" ? sp.hold?.at ?? 0.5 : undefined }; });
        this.render();
      }
      this.el.querySelector<HTMLElement>(`[data-hold="${g?.variant}"]`)?.focus({ preventScroll: true });
      return;
    }
    const act = target.closest<HTMLElement>("[data-act]")?.dataset.act;
    if (act) this.action(act);
  }

  action(a: string) {
    if (a === "confirm") this.commit();
    else if (a === "cancel") { this.pending = null; this.showBefore = false; this.view.autoSpin = true; this.render(); }
    else if (a === "undo") this.doUndo();
    else if (a === "ab" && this.pending) { this.showBefore = !this.showBefore; this.render(); }
    else if (a === "dupes" && !this.pending) this.dupes();
    else if (a === "tune0") this.resetTune();
    else if (a === "bsort") { this.bankSort = this.bankSort === "zone" ? "name" : "zone"; this.render(); }
    else if (a === "loadouts") { this.loadoutsOpen = !this.loadoutsOpen; this.loPreview = null; this.render(); }
    else if (a === "loSave") void this.saveLoadout();
    else if (a === "loConfirm") this.applyLoadout();
    else if (a === "loCancel") { this.loPreview = null; this.render(); }
    else if (a === "rename" && this.sel && !this.pending) this.hooks.rename(this.sel);
  }
  key(code: string) {
    if (code === "Enter") { if (this.pending) { this.action("confirm"); return true; } return false; }
    if (code === "KeyZ") { this.action("undo"); return true; }
    if (code === "KeyR") { this.action("rename"); return true; }
    if (code === "Tab") { this.action("ab"); return true; }
    if (code === "KeyX") { const f = document.activeElement?.closest<HTMLElement>("[data-detach]"); f?.click(); return !!f; }
    return false;
  }
  pad(b: number) {
    if (b === 4) { this.action("undo"); return true; }
    if (b === 3) { this.action("rename"); return true; }
    if (b === 5) { this.action("ab"); return true; }
    if (b === 2) { const z = this.el.querySelector<HTMLElement>("[data-detach]:not([disabled])"); z?.click(); return !!z; }
    return false;
  }
}

/** Ajuste legible: «0», «+0.25», «-0.5» (pasos de 0,25; el valor 0 es el neutro). */
function tuneText(tune: number) { return (tune > 0 ? "+" : "") + String(+tune.toFixed(2)); }
/** Las dos estadísticas que mueve el ajuste, con flecha, signo y color (`up`/`down`) para el valor actual. */
function tuneFxHTML(row: TuneRow, tune: number) {
  return (Object.entries(TUNE_MODS[row]) as [StatKey, number][]).map(([k, v]) => {
    const pct = Math.round(v * tune * 100) / 100;
    const cls = pct > 0 ? "up" : pct < 0 ? "down" : "";
    return `<span class="${cls}">${cls ? (pct > 0 ? "▲" : "▼") : "·"} ${t(`stat.short.${k}`)} ${pct > 0 ? "+" : ""}${pct}%</span>`;
  }).join("");
}
/** Resumen corto de lo que hace un accesorio (PRE +4 · ALC +3). Los devices del kit usan KIT_MODS (sus mods reales). */
function mods(id: string) {
  const internal = moduleDef(id), def = accessory(id);
  // Módulos de información (83d-B): no cambian estadísticas; muestran su etiqueta fija.
  if (internal?.info) return `<span>${t(`acc.${internal.id}.t`)}</span>`;
  const m = internal?.mods ?? (def ? accMods(id) : null) ?? KIT_MODS[id]; if (!m) return ""; // (miras de la biblioteca: según su aumento y tamaño)
  const ab: Record<string, string> = { precision: "stat.short.precision", alcance: "stat.short.alcance", manejo: "stat.short.manejo", cadencia: "stat.short.cadencia", dano: "stat.short.dano", cargador: "stat.short.cargador" };
  const parts = Object.entries(m).map(([k, v]) => `<span class="${(v as number) > 0 ? "up" : "down"}">${t(ab[k])} ${(v as number) > 0 ? "+" : ""}${v}${k === "alcance" || k === "cadencia" || k === "dano" || k === "cargador" ? "%" : ""}</span>`);
  if (internal && internal.reloadMult !== 1) {
    const v = Math.round((internal.reloadMult - 1) * 100);
    parts.push(`<span class="${v > 0 ? "down" : "up"}">${t("stat.short.reload")} ${v > 0 ? "+" : ""}${v}%</span>`);
  }
  if (internal) {
    // Modo que impone un selector y sus multiplicadores (los de tiempo se enseñan como velocidad).
    if (internal.mode) parts.push(`<span class="up">${t(`mode.${internal.mode}`)}${internal.burst ? ` ×${internal.burst}` : ""}</span>`);
    const delta = (label: string, v: number, goodUp = true) => {
      const n = Math.round(v); if (!n) return;
      parts.push(`<span class="${(n > 0) === goodUp ? "up" : "down"}">${t(label)} ${n > 0 ? "+" : ""}${n}%</span>`);
    };
    delta("stat.short.dano", (internal.dmgMult - 1) * 100);
    delta("stat.short.recoil", (internal.recoilMult * internal.recoilVMult - 1) * 100, false);
    delta("stat.short.spread", (internal.spreadMult - 1) * 100, false);
    delta("stat.short.ads", (internal.adsMult - 1) * 100);
    delta("stat.short.draw", (1 / internal.equipMult - 1) * 100);
  }
  if (def?.quiet) parts.push(`<span>${t("acc.quiet")}</span>`);
  if (def?.zoom && def.zoom > 1) parts.push(`<span>${def.zoom}×</span>`);
  return parts.join(" ");
}
