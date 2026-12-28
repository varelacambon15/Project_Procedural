// Inventario: rejilla por rareza con filtros y orden, ficha del arma elegida comparada con la equipada y acciones
// (equipar, a la mochila, renombrar, soltar, desguazar con confirmación suave). Teclado, ratón y mando.
import { isEnergy } from "../energiakinds";
import { type GrenadeSpec } from "../grenades";
import { candado, incognita, superIcon } from "../supericons";
import { SUPERS, SUPER_IDS, SPIRIT_REQ, spiritProgressVisible, type SpiritProgress, type SuperId } from "../supers";
import { BRANCHES, SKILLS, branchPoints, canRaise, isEffect, pointsFree, raise, rank, respec, respecCost, skillNode, xpToNext, MAX_LEVEL, MAX_SUPER_TOKENS, type Branch, type SkillNode } from "../progress";
import { skillIcon } from "../skillicons";
import { fillNadeThumbs } from "./shop";
import { fillGadgetThumbs } from "../gadgetthumb";
import type { GadgetSpec } from "../gadgets";
import { armorCard, armorTile, gadgetCard, gadgetTile, grenadeCard, grenadeTile } from "./common";
import { HOLO_H, HOLO_W, runHoloFigure } from "./holofig";
import { fillArmorThumbs } from "../armormodel";
import { shieldOf } from "../armor";
import type { ArmorSpec } from "../armor";
import { RARITIES } from "../../weapons/generator";
import { accName, typeName } from "../../weapons/labels";
import { accessoriesOf } from "../../weapons/accbank";
import { scrap } from "../../weapons/workshop";
import { getLang, t } from "../../i18n";
import { MISC, miscDef, setMisc, type MiscDef } from "../misc";
import { WATCH, WH, WW, drawWatch, watchDef, type WatchSoft } from "../watch";
import { focusKey, keepScroll } from "./keepview";
import { padText } from "../padicons";
import type { Inventory, Item } from "../inventory";
import { $, compareCard, keyHint, nameOf, softConfirm, tileHTML, weaponCard, type Thumbnails } from "./common";
import { ERAS, MARKS, SORTS, arrange, classOf, cycle, noFilter, type Sort } from "../weaponlist";

const ORDER = RARITIES.map((r) => r.id);

export interface InventoryHooks {
  close(): void; drop(it: Item): void; rename(it: Item): void; toast(m: string): void; changed(it: Item | null): void;
  /** Soltar una granada al suelo (delante del jugador). */ dropNade(g: GrenadeSpec): void;
  /** Ha cambiado el árbol de habilidades (aplicar sus efectos). */ perks?(): void;
  /** Armaduras: se ha puesto o quitado una pieza; soltar una al suelo. */ armorChanged?(): void; dropArmor?(a: ArmorSpec): void;
  /** Soltar una pieza de equipamiento al suelo. */ dropGadget?(g: GadgetSpec): void;
  /** Gastar una ficha de súper (desbloquea una al azar de las bloqueadas del sorteo). */ useSuperToken?(): void;
  /** Progreso de las tres condiciones secretas de Spirit Nova (campaña Hack y récords). */ spiritState?(): SpiritProgress;
}

type Cat = "all" | "weapons" | "grenades" | "gear";
/** Habilidad cuyo icono hace de emblema de cada rama. */
const EMBLEMA: Readonly<Record<Branch, string>> = { gunner: "g_crit", survivor: "s_guard", tactician: "t_charge", runner: "r_sprint", brawler: "b_dmg" };
export class InventoryScreen {
  private el = $("inventory");
  isOpen = false;
  private sel: number | null = null;
  /** Granada elegida (uid), en lugar de un arma. */ private selNade: number | null = null;
  private filter = noFilter();
  private sort: Sort = "rarity";
  /** Apartado de la mochila que se ve: todo (agrupado por apartados), armas, granadas o equipamiento. */ private cat: Cat = "all";
  /** Arma fijada para comparar (uid): las demás se miran a su lado hasta que se quite. */ private pin: number | null = null;
  /** Pestaña: equipo (armas y granadas) o habilidades (súper). */ private tab: "gear" | "armor" | "skills" | "tree" = "gear";

  constructor(private inv: Inventory, private thumbs: Thumbnails, private hooks: InventoryHooks) {
    this.el.addEventListener("click", (e) => this.click(e));
    this.el.addEventListener("pointerdown", (e) => { this.pt = e.pointerType === "touch" ? "touch" : ""; }); // (solo el dedo deja marca; ratón y lápiz, limpio)
    this.el.addEventListener("pointercancel", () => { this.pt = ""; }); // (el navegador se llevó el gesto —scroll—: no habrá clic que lo consuma)
    this.el.addEventListener("mouseover", (e) => { const tile = (e.target as HTMLElement).closest<HTMLElement>(".tile[data-uid]"); if (tile && document.body.classList.contains("pad")) this.select(Number(tile.dataset.uid)); });
    this.el.addEventListener("focusin", (e) => { const tile = (e.target as HTMLElement).closest<HTMLElement>(".tile[data-uid]"); if (tile && !this.restoring) this.select(Number(tile.dataset.uid), false); });
    this.el.addEventListener("contextmenu", (e) => { this.pt = ""; e.preventDefault(); const tile = (e.target as HTMLElement).closest<HTMLElement>(".tile[data-uid]"); if (tile) { this.select(Number(tile.dataset.uid)); this.quickEquip(); } }); // (largopulso: también acaba sin clic)
    inv.onChange(() => { if (this.isOpen) this.render(); });
    this.dragAndDrop();
  }

  /** Arrastrar armas, granadas, equipamiento y armaduras: a su ranura, a la mochila o a la zona de soltar. */
  private dragAndDrop() {
    let dragged: number | null = null;
    let draggedNade: number | null = null;
    let draggedGad: number | null = null;
    let draggedArmor: number | null = null;
    const target = (e: DragEvent) => (e.target as HTMLElement).closest<HTMLElement>(
      draggedArmor != null ? "[data-armorslot], [data-packzone], [data-dropzone]"
        : draggedGad != null ? "[data-gadgetslot], [data-packzone], [data-dropzone]"
          : draggedNade != null ? "[data-nadeslot], [data-packzone], [data-dropzone]"
            : "[data-eqslot], [data-packzone], [data-dropzone], [data-storezone]");
    this.el.addEventListener("dragstart", (e) => {
      const clearSel = () => { this.selWatch = false; this.selMisc = null; this.selNade = null; this.selArmor = null; this.selGadget = null; this.sel = null; };
      // Armadura: a su ranura (equipar), a la mochila (quitar) o a la zona de soltar
      const at = (e.target as HTMLElement).closest<HTMLElement>(".tile[data-armor]");
      if (at) { draggedArmor = Number(at.dataset.armor); clearSel(); this.selArmor = draggedArmor;
        e.dataTransfer?.setData("text/plain", "armor"); if (e.dataTransfer) e.dataTransfer.effectAllowed = "move"; this.el.classList.add("dragging"); return; }
      // Equipamiento: a su ranura (equipar), a la mochila (quitar) o a la zona de soltar
      const gt = (e.target as HTMLElement).closest<HTMLElement>(".tile[data-gd]");
      if (gt) { draggedGad = Number(gt.dataset.gd); clearSel(); this.selGadget = draggedGad;
        e.dataTransfer?.setData("text/plain", "gadget"); if (e.dataTransfer) e.dataTransfer.effectAllowed = "move"; this.el.classList.add("dragging"); return; }
      // Granada: a su ranura (equipar), a la mochila (quitar) o a la zona de soltar
      const nt = (e.target as HTMLElement).closest<HTMLElement>(".tile[data-nade]");
      if (nt) { draggedNade = Number(nt.dataset.nade); clearSel(); this.selNade = draggedNade; // (sin redibujar: se cancelaría el arrastre)
        e.dataTransfer?.setData("text/plain", "nade"); if (e.dataTransfer) e.dataTransfer.effectAllowed = "move"; this.el.classList.add("dragging"); return; }
      const tile = (e.target as HTMLElement).closest<HTMLElement>(".tile[data-uid]"); if (!tile) return;
      dragged = Number(tile.dataset.uid); this.select(dragged, false);
      e.dataTransfer?.setData("text/plain", String(dragged)); if (e.dataTransfer) e.dataTransfer.effectAllowed = "move";
      this.el.classList.add("dragging");
    });
    this.el.addEventListener("dragend", () => { dragged = null; draggedNade = null; draggedGad = null; draggedArmor = null; this.el.classList.remove("dragging"); this.el.querySelectorAll(".over").forEach((x) => x.classList.remove("over")); });
    this.el.addEventListener("dragover", (e) => {
      const t = target(e); if ((dragged == null && draggedNade == null && draggedGad == null && draggedArmor == null) || !t) return;
      e.preventDefault(); if (e.dataTransfer) e.dataTransfer.dropEffect = "move";
      this.el.querySelectorAll(".over").forEach((x) => x !== t && x.classList.remove("over")); t.classList.add("over");
    });
    this.el.addEventListener("dragleave", (e) => { const t = target(e); if (t && !t.contains(e.relatedTarget as Node)) t.classList.remove("over"); });
    this.el.addEventListener("drop", (e) => {
      const t = target(e);
      if (draggedArmor != null && t) {
        e.preventDefault(); const uid = draggedArmor; draggedArmor = null; this.el.classList.remove("dragging");
        const a = this.inv.armors.find((x) => x.uid === uid); if (!a) return this.render();
        if (t.dataset.armorslot != null) {
          if (t.dataset.armorslot !== a.slot) return this.render(); // (una pieza solo va a su ranura)
          this.inv.worn[a.slot] = a.uid; this.hooks.armorChanged?.(); return this.render();
        }
        if (t.dataset.dropzone != null) {
          if (this.inv.worn[a.slot] === a.uid) this.inv.worn[a.slot] = null;
          this.inv.armors.splice(this.inv.armors.indexOf(a), 1); if (this.selArmor === a.uid) this.selArmor = null;
          this.hooks.armorChanged?.(); this.hooks.dropArmor?.(a); return this.render();
        }
        if (t.dataset.packzone != null && this.inv.worn[a.slot] === a.uid) { this.inv.worn[a.slot] = null; this.hooks.armorChanged?.(); }
        return this.render();
      }
      if (draggedGad != null && t) {
        e.preventDefault(); const uid = draggedGad; draggedGad = null; this.el.classList.remove("dragging");
        const k = this.inv.gadgets.findIndex((g) => g.uid === uid); if (k < 0) return this.render();
        const g = this.inv.gadgets[k];
        if (t.dataset.gadgetslot != null) this.inv.gadgetActive = k;
        else if (t.dataset.dropzone != null) {
          this.inv.gadgets.splice(k, 1); if (this.inv.gadgetActive === k) this.inv.gadgetActive = -1; else if (this.inv.gadgetActive > k) this.inv.gadgetActive--;
          if (this.selGadget === uid) this.selGadget = null; this.hooks.dropGadget?.(g);
        }
        else if (t.dataset.packzone != null && this.inv.gadgetActive === k) this.inv.gadgetActive = -1;
        return this.render();
      }
      if (draggedNade != null && t) {
        e.preventDefault(); const uid = draggedNade; draggedNade = null; this.el.classList.remove("dragging");
        const k = this.inv.grenades.findIndex((g) => g.uid === uid); if (k < 0) return this.render();
        if (t.dataset.nadeslot != null) this.inv.grenadeActive = k;
        else if (t.dataset.dropzone != null) return this.nadeAction("drop");
        else if (t.dataset.packzone != null && this.inv.grenadeActive === k) this.inv.grenadeActive = -1;
        return this.render();
      }
      if (dragged == null || !t) return;
      e.preventDefault();
      const it = this.inv.byUid(dragged), from = it && this.inv.find(it.uid); dragged = null;
      this.el.classList.remove("dragging");
      if (!it || !from) return;
      if (t.dataset.dropzone != null) return this.action("drop");
      if (t.dataset.eqslot != null) {
        const slot = Number(t.dataset.eqslot);
        if (from.area === "equip" && from.index === slot) return this.render();
        this.inv.move(from, { area: "equip", index: slot }); this.hooks.changed(it); return;
      }
      if (t.dataset.storezone != null && from.area !== "storage") this.action("tostore");
      else if (t.dataset.packzone != null && from.area === "equip") this.action("store");
      else if (t.dataset.packzone != null && from.area === "storage") this.action("fromstore");
      else this.render();
    });
  }

  /** En el puesto de almacén se ve también el almacén (el inventario normal solo enseña lo que llevas encima). */
  storageMode = false;
  open(storage = false) {
    this.storageMode = storage; this.isOpen = true; this.el.hidden = false; if (storage) this.tab = "gear";
    // E36: la entrada de los paneles (sube 10 px y aparece) solo al abrir, no en cada redibujo
    this.el.classList.add("opening"); clearTimeout(this.openT); this.openT = setTimeout(() => this.el.classList.remove("opening"), 600);
    this.drawn = ""; this.grab = null; this.selWatch = false; this.selMisc = null; this.selArmor = this.selNade = this.selGadget = null;
    this.pin = null; // (cada visita empieza sin comparar)
    this.el.classList.toggle("storage-mode", storage);
    this.el.querySelector("h1")!.textContent = t(storage ? "ui.storage" : "ui.inventory");
    const w = this.selected && this.inv.find(this.selected.uid);
    if (!this.selected || (!storage && w?.area === "storage")) this.sel = this.inv.current?.uid ?? this.inv.carried[0]?.uid ?? (storage ? this.inv.all[0]?.uid : null) ?? null;
    this.render();
  }
  private openT: ReturnType<typeof setTimeout> | undefined;
  close() { this.isOpen = false; this.el.hidden = true; this.el.classList.remove("storage-mode"); this.el.querySelector("h1")!.textContent = t("ui.inventory"); this.hooks.close(); }
  /** Ⓑ: suelta el arma cogida; desde las acciones vuelve al arma elegida; si no, cierra. */
  back() {
    if (this.grab != null) { this.grab = null; return this.render(); }
    const f = document.activeElement as HTMLElement | null, tile = document.body.classList.contains("pad") && f?.closest("#inventory .detail") ? this.el.querySelector<HTMLElement>(".list .tile.sel") : null;
    if (tile) return tile.focus();
    this.close();
  }
  /** Lleva el foco a los botones del arma elegida (sin cambiar de arma por el camino). */
  private toActions() { this.el.querySelector<HTMLElement>(".detail .actions button:not([disabled])")?.focus(); }
  /** ¿Hay un arma cogida con el cursor? */ get holding() { return this.grab != null; }
  /** Filtros de rareza, clase, época y orden: van con la mochila, que es lo que filtran. */ private filtros = "";
  /** Stick derecho a un lado: apartado anterior o siguiente (todo, armas, granadas, equipamiento). */
  stepCat(d: -1 | 1) {
    if (this.storageMode || (this.tab !== "gear")) return; const K: Cat[] = ["all", "weapons", "grenades", "gear"]; this.cat = K[(K.indexOf(this.cat) + d + K.length) % K.length]; this.render();
    this.el.querySelector<HTMLElement>(`[data-cat="${this.cat}"]`)?.focus({ preventScroll: true });
  }
  /** Desplaza la ficha con el stick derecho. */
  scroll(px: number) { const d = this.el.querySelector(".detail"); if (d) d.scrollTop += px; }
  /** Tras quitar el arma elegida: la equipada, o la primera que se vea. */
  private reselect() { if (this.selected) return; this.sel = this.inv.current?.uid ?? (this.storageMode ? this.inv.all : this.inv.carried)[0]?.uid ?? null; }
  get selected() { return this.sel != null ? this.inv.byUid(this.sel) : null; }

  private visible(list: Item[]) { return arrange(list, this.filter, this.sort); }
  /** Con qué se compara: el arma fijada o, si no hay, la que llevas en la mano. */
  private get ref() { return (this.pin != null ? this.inv.byUid(this.pin) : null) ?? this.inv.current; }
  /** Ficha del arma elegida: comparada con la equipada o, con una fijada, las dos lado a lado. */
  private cardHTML(it: Item) {
    const cur = this.inv.current, pinned = this.pin != null ? this.inv.byUid(this.pin) : null;
    if (!pinned) return weaponCard(it.spec, cur && cur !== it ? cur.spec : null, cur && cur !== it ? t("ui.vsEquipped") : t("ui.equippedNow"), { wide: true });
    if (pinned !== it) return compareCard(pinned.spec, it.spec);
    const hint = `<p class="note cmphint">⇄ ${t("cmp.hint", { n: nameOf(it.spec) })}</p>`; // (recién fijada: se ve ya frente a la que llevas en la mano)
    return hint + (cur && cur !== it ? compareCard(cur.spec, it.spec, t("ui.inHand")) : weaponCard(it.spec, null, "", { wide: true }));
  }

  /** Parámetros de la descripción de un súper. */
  private static spArgs(id: SuperId) { const s = SUPERS[id]; return { s: Math.round((s.slow ?? 1) * 100), h: Math.round((s.heal ?? 0) * 100), a: s.active ?? 0, d: s.damage ?? 0, r: s.radius ?? 0, n: s.count ?? 0, g: Math.round((1 - (s.guard ?? 1)) * 100), v: Math.round(((s.vuln ?? 1) - 1) * 100), c: Math.round(((s.crit ?? 1) - 1) * 100), f: Math.round((s.frac ?? 0) * 100) }; }
  /** Rama y habilidad abiertas en la pestaña Habilidades. */ private branch: Branch = "gunner"; private skillSel: string | null = null;
  private static skillText(n: SkillNode, r = 1) { return t(`pg.d.${n.id}`, { v: Math.round(n.per * r * 1000) / 10, ...(n.v ?? {}) }); }
  /** Un nodo del árbol: la primera pulsación lo abre a la derecha y la segunda lo sube o lo canjea. */
  private pickSkill(id: string) {
    const p = this.inv.progress, n = skillNode(id); if (!n) return;
    if (this.skillSel === id && raise(p, id)) { this.hooks.perks?.(); if (isEffect(n)) this.hooks.toast(t("pg.got", { n: t(`pg.s.${id}`) })); }
    this.skillSel = id; this.render(); this.el.querySelector<HTMLElement>(`.sknode[data-skill="${id}"]`)?.focus({ preventScroll: true });
  }
  /**
   * Pestaña Habilidades (rehecha el 28/12): a la izquierda, las ramas; en medio, el árbol de la elegida, por columnas
   * según los puntos que piden; a la derecha, la ficha de la habilidad abierta con lo que hace ahora y al subirla.
   */
  private renderTree() {
    const p = this.inv.progress, free = pointsFree(p), need = xpToNext(p.level), cost = respecCost(p), b = this.branch, L = SKILLS[b], got = branchPoints(p, b);
    const sel = L.find((n) => n.id === this.skillSel) ?? L[0]; this.skillSel = sel.id; const cols = [...new Set(L.map((n) => n.req ?? 0))].sort((x, y) => x - y), all = BRANCHES.flatMap((x) => SKILLS[x]);
    const rail = BRANCHES.map((x) => { const N = SKILLS[x], h = N.filter((n) => rank(p, n.id)).length, sube = N.some((n) => canRaise(p, n.id)); return `<button type="button" class="skbranch b-${x} ${x === b ? "on" : ""}" data-branch="${x}" aria-pressed="${x === b}" data-nav><span class="em">${skillIcon(EMBLEMA[x])}</span><span class="tx"><b>${t(`pg.b.${x}`)}</b><small>${t(`pg.bd.${x}`)}</small></span><span class="pt">${branchPoints(p, x)}${sube && free ? "<i></i>" : ""}</span><span class="bar"><i style="width:${Math.round((h / N.length) * 100)}%"></i></span></button>`; }).join("");
    const node = (n: SkillNode) => {
      const r = rank(p, n.id), lock = (n.req ?? 0) > got, ok = canRaise(p, n.id);
      return `<button type="button" class="sknode ${isEffect(n) ? "ef" : "ps"} ${r ? "own" : ""} ${r >= n.max ? "max" : ""} ${lock ? "lock" : ""} ${ok ? "can" : ""} ${n === sel ? "sel" : ""}" data-skill="${n.id}" aria-label="${t(`pg.s.${n.id}`)}" data-nav><span class="hx">${skillIcon(n.id)}</span><span class="nm">${t(`pg.s.${n.id}`)}</span><span class="rk">${isEffect(n) ? (r ? "✓" : `${n.cost ?? 1} pt`) : Array.from({ length: n.max }, (_, i) => `<i class="${i < r ? "on" : ""}"></i>`).join("")}</span></button>`;
    };
    const tree = cols.map((c) => `<div class="skcol ${c <= got ? "open" : ""}"><span class="gate">${c <= got ? (c ? "◆" : "") : ""}${c ? ` ${c} pt` : "◆"}</span><div>${L.filter((n) => (n.req ?? 0) === c).map(node).join("")}</div></div>`).join("");
    const r = rank(p, sel.id), lock = (sel.req ?? 0) - got, ok = canRaise(p, sel.id), fx = isEffect(sel);
    const que = fx ? `<p class="what">${InventoryScreen.skillText(sel)}</p>`
      : `<div class="step ${r ? "" : "off"}"><small>${t("pg.now")}</small><span>${r ? InventoryScreen.skillText(sel, r).replace(/ (por rango|per rank)$/, "") : "—"}</span></div>${r < sel.max ? `<div class="step nx"><small>${t("pg.next")}</small><span>${InventoryScreen.skillText(sel, r + 1).replace(/ (por rango|per rank)$/, "")}</span></div>` : ""}`;
    const boton = r >= sel.max ? `<span class="skdone">${t(fx ? "pg.redeemed" : "pg.full")}</span>` : `<button type="button" class="btn" data-skraise="${sel.id}" data-nav ${ok ? "" : "disabled"}>${fx ? t("pg.redeem", { c: sel.cost ?? 1 }) : t("pg.raise")}</button>${ok ? "" : `<p class="note warn">${lock > 0 ? t("pg.locked", { n: lock }) : t("pg.nopts")}</p>`}`;
    $("inv-body").innerHTML = `
      <section class="panel sktree b-${b}">
        <header class="skhead"><span class="lv"><b>${p.level}</b><small>${t("pg.lv")}</small></span><span class="xp"><small>${p.level >= MAX_LEVEL ? t("pg.max") : `${p.xp} / ${need} XP`} · ${t("pg.count", { n: all.filter((n) => rank(p, n.id)).length, m: all.length })}</small><span class="bar"><i style="width:${p.level >= MAX_LEVEL ? 100 : Math.round((p.xp / need) * 100)}%"></i></span></span><span class="fp ${free ? "hay" : ""}"><b>${free}</b><small>${t("pg.free")}</small></span></header>
        <nav class="skrail">${rail}</nav>
        <div class="skcols" style="--n:${cols.length}">${tree}</div>
        <aside class="skcard"><span class="hx big">${skillIcon(sel.id)}</span><small class="kind">${t(`pg.b.${b}`)} · ${t(fx ? "pg.effect" : "pg.passive")}</small><h3>${t(`pg.s.${sel.id}`)}</h3>${fx ? "" : `<small class="kind">${t("pg.rank", { r, n: sel.max })}</small>`}${que}<div class="actions">${boton}</div><button type="button" class="btn ghost sm" data-respec="1" ${cost && this.inv.credits >= cost ? "" : "disabled"} data-nav>${t("pg.respec", { c: cost })}</button></aside></section>`;
    $("inv-credits").textContent = `${this.inv.credits} ${t("unit.cr")}`;
    $("inv-foot").innerHTML = `<span class="nopad">${keyHint("Enter", "", t("pg.raise"))}</span><span class="solopad">${keyHint("", "Ⓐ Ⓐ", t("pg.raise"))}</span>` + keyHint("Q / E", "LB / RB", t("ui.tabs")) + keyHint("Esc", "Ⓑ", t("ui.back"));
  }
  /** Súper que se está mirando (puede estar bloqueado). */ private spView: SuperId | null = null;
  /** Pestaña Habilidades: los súperes; elegir uno desbloqueado lo equipa (los bloqueados se ven, pero hace falta su módulo). */
  private selGadget: number | null = null;
  private get gadgetSel() { return this.selGadget == null ? null : this.inv.gadgets.find((g) => g.uid === this.selGadget) ?? null; }
  /** Ficha de equipamiento (cuarto espacio de Gear): foto, rareza, tipo, cargas. */
  private gadgetTileHTML(g: GadgetSpec, equipped: boolean) { return gadgetTile(g, { sel: this.selGadget === g.uid, slot: equipped ? "E" : "", attrs: `data-gd="${g.uid}" draggable="true"` }); }
  private gadgetPanel(g: GadgetSpec) {
    const cur = this.inv.gadget;
    return gadgetCard(g, cur && cur !== g ? t("ui.vsEquipped") : t("ui.equippedNow"), cur && cur !== g ? cur : null) +
      `<div class="actions">${this.inv.gadget === g ? "" : `<button type="button" class="btn" data-gdeq="${g.uid}" data-nav><kbd class="pad">${padText("RT")}</kbd> ${t("gr.equip")}</button>`}</div><p class="note">${t("gd.how")}</p>`;
  }
  private spiritNow(): SpiritProgress {
    return this.hooks.spiritState?.() ?? { campaign: false, defense: this.inv.records.defense, survival: this.inv.records.survival };
  }
  private renderSkills() {
    const eq = this.inv.superId, sel = this.spView ?? eq, have = this.inv.hasSuper(sel), n = SUPER_IDS.filter((id) => this.inv.hasSuper(id)).length;
    const tokens = Math.max(0, this.inv.progress.superTokens ?? 0);
    const spirit = this.spiritNow(), spiritOpen = spiritProgressVisible(spirit);
    const secret = sel === "spirit" && !have;
    const ficha = (id: SuperId) => {
      const own = this.inv.hasSuper(id), hidden = id === "spirit" && !own;
      return `<button type="button" class="tile skill ${id === sel ? "sel" : ""} ${own ? "" : "locked"}" data-super="${id}" data-nav><span class="glyph">${own ? superIcon(id) : hidden ? incognita() : superIcon(id) + candado()}</span><span class="lbl">${own && id === eq && this.inv.hasSuper(eq) ? "✓ " + t("sp.equipped") : own ? t("sp.super") : t("sp.locked")}</span><span class="nm">${own || !hidden ? t(`sp.${id}`) : "???"}</span></button>`;
    }, fichas = SUPER_IDS.map(ficha).join("");
    const spiritLines = spiritOpen ? `<p class="note">${t("sp.spiritCond.campaign", { s: spirit.campaign ? "✓" : "—" })}</p><p class="note">${t("sp.spiritCond.defense", { n: spirit.defense, req: SPIRIT_REQ.defense, s: spirit.defense >= SPIRIT_REQ.defense ? " ✓" : "" })}</p><p class="note">${t("sp.spiritCond.survival", { n: spirit.survival, req: SPIRIT_REQ.survival, s: spirit.survival >= SPIRIT_REQ.survival ? " ✓" : "" })}</p>` : "";
    const detail = secret
      ? `<p class="note">${t("sp.spiritHint")}</p>${spiritLines}`
      : `<p class="note">${t(`sp.d.${sel}`, InventoryScreen.spArgs(sel))}</p>${have ? "" : `<p class="note warn">${t("sp.needToken")}</p>`}`;
    $("inv-body").innerHTML = `
      <section class="panel list"><h2>${t("sp.title")}</h2>
        <p class="note">${t("sp.owned", { n, of: SUPER_IDS.length })} · ${t("sp.tokens", { n: tokens, max: MAX_SUPER_TOKENS })}</p>
        ${tokens > 0 ? `<div class="actions"><button type="button" class="btn" data-usetoken="1" data-nav>${t("sp.tokenUse")}</button></div>` : ""}
        <div class="tiles skills">${fichas}</div>
        <p class="note">${t("sp.how")}</p></section>
      <section class="panel detail"><div class="card"><div class="skillbig">${secret ? incognita() : superIcon(sel)}</div><span class="lbl">${t("sp.super")}</span><div class="nm">${secret ? "???" : t(`sp.${sel}`)}</div>
        ${detail}</div></section>`;
    $("inv-credits").textContent = `${this.inv.credits} ${t("unit.cr")}`;
    $("inv-foot").innerHTML = keyHint("Enter", "Ⓐ", t("sp.equip")) + keyHint("Esc", "Ⓑ", t("ui.back"));
  }
  private renderTabs() {
    const el = $("inv-tabs"); el.hidden = this.storageMode;
    el.innerHTML = (InventoryScreen.TABS).map((k) => `<button type="button" class="chip ${this.tab === k ? "on" : ""}" data-tab="${k}">${t(`sp.tab.${k}`)}</button>`).join("");
  }

  private restoring = false;
  /** Pestaña (y modo almacén) del último dibujo: el desplazamiento solo se conserva si se redibuja lo mismo. */
  private drawn = "";
  /** Redibuja conservando el desplazamiento de los paneles y el foco (E36: antes volvían arriba en cada refresco). */
  render() {
    const body = $("inv-body"), now = `${this.tab}:${this.storageMode}`, same = now === this.drawn;
    const f = document.activeElement as HTMLElement | null, key = f && this.el.contains(f) ? focusKey(f) : null;
    const TILES = ".list .tile[data-nav]", at = f?.closest(TILES) ? Array.from(this.el.querySelectorAll(TILES)).indexOf(f.closest(TILES)!) : -1;
    keepScroll(() => [body, ...Array.from(body.querySelectorAll<HTMLElement>(".panel"))], () => this.draw(), same);
    this.drawn = now;
    if (!key || !same || document.activeElement === f) return;
    // Si lo enfocado ya no está (vendida, guardada, desactivado), el foco pasa a lo que ocupa su sitio: nunca se pierde
    const again = this.el.querySelector<HTMLElement>(key), tiles = this.el.querySelectorAll<HTMLElement>(TILES);
    const to = again && !(again as HTMLButtonElement).disabled ? again : at >= 0 ? tiles[Math.min(at, tiles.length - 1)] : this.el.querySelector<HTMLElement>(".list .tile.sel") ?? tiles[0];
    // (devolver el foco a su loseta no la elige: con el cursor del mando sobre otra, la elección saltaba de vuelta)
    this.restoring = to === again && this.selected != null; to?.focus({ preventScroll: true }); this.restoring = false;
  }
  private draw() {
    this.renderTabs();
    if (this.tab === "skills" && !this.storageMode) return this.renderSkills();
    if (this.tab === "tree" && !this.storageMode) return this.renderTree();
    if (this.tab === "armor" && !this.storageMode) return this.renderArmor();
    const i = this.inv, it = this.selected, ref = this.ref, grab = this.grab != null, vs = (x: Item) => (ref && ref !== x ? ref.spec : null);
    const chips = ["all", ...ORDER].map((r) => `<button type="button" class="chip ${this.filter.rarity === r ? "on" : ""} ${r !== "all" ? `r-${r}` : ""}" data-rar="${r}" style="${r !== "all" ? `--c:${RARITIES.find((x) => x.id === r)!.color}` : ""}">${r === "all" ? t("ui.all") : t(`rarity.${r}`)}</button>`).join("");
    this.filtros = `<div class="filters">
          <div class="chips">${chips}</div>
          <div class="cycles" ${this.cat === "all" || this.cat === "weapons" || this.storageMode ? "" : "hidden"}>
            <button type="button" class="cyc" data-cyc="cls"><span>${t("ui.class")}</span><b>${this.filter.cls === "all" ? t("ui.all") : typeName(this.filter.cls)}</b></button>
            <button type="button" class="cyc" data-cyc="era"><span>${t("ui.era")}</span><b>${this.filter.era === "all" ? t("ui.all") : t(`era.${this.filter.era}`)}</b></button>
            <button type="button" class="cyc" data-cyc="mark"><span>★</span><b>${t(`mark.${this.filter.mark}`)}</b></button>
            <button type="button" class="cyc" data-cyc="sort"><span>${t("ui.sortBy")}</span><b>${t(`sort.${this.sort}`)}</b></button>
          </div>
        </div>`;
    const packItems = this.visible(i.pack.filter((x): x is Item => !!x));
    const free = i.pack.filter((x) => !x).length;
    $("inv-body").innerHTML = `
      <section class="panel list">
        <h2>${t("ui.equipped")}</h2>
        <div class="tiles eq">${i.equip.map((x, k) => `<div class="slotwrap" data-eqslot="${k}">${x ? tileHTML(x, { sel: x.uid === this.sel, slot: k, inHand: k === i.active, dim: !this.visible([x]).length, pin: x.uid === this.pin, cmp: this.pin != null ? vs(x) : null }) : `<div class="tile empty" ${grab ? `data-nav tabindex="0" data-hole="${k}"` : ""}><span class="slotno">${k + 1}</span>${t("ui.empty")}</div>`}</div>`).join("")}
          <div class="slotwrap" data-nadeslot>${i.grenade ? this.nadeTileHTML(i.grenade, true) : `<div class="tile empty"><span class="slotno">G</span>${t("gr.slot")}</div>`}</div>
          <div class="slotwrap" data-gadgetslot>${i.gadget ? this.gadgetTileHTML(i.gadget, true) : `<div class="tile empty"><span class="slotno">E</span>${t("gd.slot")}</div>`}</div></div>
        <div class="misc-row">${i.misc.map((id, k) => this.miscTile(id, k)).join("")}</div>

        ${this.packHTML(packItems, 18 - free, vs, grab)}
        <div class="dropzone" data-dropzone>${t("ui.dropZone")}</div>
        ${this.storageMode ? this.storageHTML() : ""}
      </section>
      <section class="panel detail">
        ${this.selMisc != null ? this.miscPanel(this.selMisc) : this.armorSel ? this.armorCardHTML(this.armorSel) : this.gadgetSel ? this.gadgetPanel(this.gadgetSel) : this.nadeSel ? this.nadeCard(this.nadeSel) : it ? this.cardHTML(it) : `<div class="card empty">${t("ui.noWeapons")}</div>`}
        ${this.selMisc != null || this.nadeSel || this.armorSel || this.gadgetSel ? "" : it ? this.actions(it) : ""}
      </section>`;
    $("inv-credits").textContent = `${i.credits} ${t("unit.cr")}`;
    $("inv-foot").innerHTML = `<span>${t("ui.bankCount", { n: i.bank.length })}</span>` +
      `<span class="solopad">${keyHint("", "Ⓐ Ⓐ", t("sp.equip"))}</span><span class="nopad">${keyHint("Enter", "", t("ui.selectEquip"))}</span>` + keyHint("1 / 2", "LT / RT", t("ui.equipSlot")) + keyHint("Q / E", "LB / RB", t("ui.tabs")) + `<span class="solopad">${keyHint("", "RS", t("ui.padScroll"))}</span>` + keyHint("C", "Start", t("cmp.do")) + keyHint("F", "LS", t("ui.favBtn")) + keyHint("X", "Ⓧ", t("ui.scrapAction")) + keyHint("Esc", "Ⓑ", t("ui.back")); // (renombrar y soltar llevan su tecla en su botón)
    this.el.querySelectorAll<HTMLElement>(".tile[data-uid]").forEach((x) => { x.draggable = true; x.classList.toggle("grab", this.grab != null && Number(x.dataset.uid) === this.grab); });
    this.el.classList.toggle("padgrab", this.grab != null);
    this.thumbs.fill(this.el, this.storageMode ? i.all : i.carried);
    fillNadeThumbs(this.el); fillGadgetThumbs(this.el); fillArmorThumbs(this.el);
  }
  static readonly TABS = ["gear", "armor", "skills", "tree"] as const;
  /** Pestaña Armadura: silueta holográfica con las tres ranuras apiladas al lado; debajo, las piezas guardadas. */
  private renderArmor() {
    const i = this.inv, sel = this.armorSel;
    const holo = `<canvas class="holo holo3d" width="${HOLO_W}" height="${HOLO_H}" data-holofig aria-hidden="true"></canvas>`;
    const slot = (sl: "head" | "torso" | "legs") => { const a = i.wornOf(sl); return `<div class="slotwrap" data-armorslot="${sl}">${a ? armorTile(a, { sel: this.selArmor === a.uid, slot: t(`ar.key.${sl}`), attrs: `data-armor="${a.uid}" draggable="true"` }) : `<div class="tile empty"><span class="slotno">${t(`ar.key.${sl}`)}</span>${t(`ar.slot.${sl}`)}</div>`}</div>`; };
    const bag = i.armors.filter((a) => !i.wornList.includes(a));
    const tot = i.wornList.reduce((s2, a) => s2 + (a?.reduction ?? 0), 0);
    const shield = i.wornList.reduce((s2, a) => s2 + (a ? shieldOf(a) : 0), 0); // escudo total de las piezas puestas (16-12)
    $("inv-body").innerHTML = `
      <section class="panel list armorpanel"><div class="ar-head"><h2>${t("ar.title")} <small>${Math.round(Math.min(0.6, tot) * 1000) / 10} % ${t("ar.short")}${shield > 0 ? ` · +${shield} ${t("ar.shield")}` : ""}</small></h2>${this.watchTile()}</div>
        <div class="armor-rig">${holo}<div class="armor-slots">${slot("head")}${slot("torso")}${slot("legs")}</div></div>
        <h2>${t("ar.stored")} <small>${i.armors.length}/12</small></h2>
        <div class="tiles" data-packzone>${bag.map((a) => armorTile(a, { sel: this.selArmor === a.uid, attrs: `data-armor="${a.uid}" draggable="true"` })).join("") || `<div class="tile empty wide">${t("ar.none")}</div>`}</div>
        <div class="dropzone" data-dropzone>${t("ui.dropZone")}</div>
      </section>
      <section class="panel detail">${sel ? this.armorCardHTML(sel) : this.selWatch ? this.watchPanel() : `<div class="card empty">${t("ar.pick")}</div>`}</section>`;
    this.animWatch();
    runHoloFigure(this.el.querySelector<HTMLCanvasElement>("[data-holofig]"), { head: i.wornOf("head"), torso: i.wornOf("torso"), legs: i.wornOf("legs") }, watchDef(i.watch)?.color ?? null, () => this.isOpen);
    fillArmorThumbs(this.el);
    $("inv-credits").textContent = `${i.credits} ${t("unit.cr")}`;
    $("inv-foot").innerHTML = keyHint("Enter", "Ⓐ", t("ui.select")) + keyHint("Q / E", "LB / RB", t("ui.tabs")) + keyHint("Esc", "Ⓑ", t("ui.back"));
  }
  /** Cambiar de pestaña (LB / RB en el mando). */
  cycleTab(d: number) {
    if (this.storageMode) return;
    const T = InventoryScreen.TABS, k = (T.indexOf(this.tab) + d + T.length) % T.length; this.tab = T[k]; this.selWatch = false; this.selMisc = null; this.render();
    this.el.querySelector<HTMLElement>(`[data-tab="${this.tab}"]`)?.focus({ preventScroll: true });
  }
  /** Menú del reloj abierto en el panel de la derecha: solo al pulsar su icono (otro toque, otra pieza u otra pestaña lo cierran). */ private selWatch = false;
  private watchTile() {
    const w = watchDef(this.inv.watch);
    return `<button type="button" class="wt-slot ${this.selWatch && !this.armorSel ? "sel" : ""}" style="--c:${w?.color ?? "#6d747c"}" data-watchslot data-nav>
      <canvas class="wt" width="${WW}" height="${WH}" data-watch="${w?.id ?? ""}"></canvas><span class="lbl">${t("wt.slot")}</span><span class="nm">${t(`wt.${w?.id ?? "off"}`)}</span></button>`;
  }
  /** Ranura «Misc» cuyo menú está abierto a la derecha. */ private selMisc: number | null = null;
  private miscIcon(m: MiscDef | null) { return `<svg viewBox="0 0 24 24" aria-hidden="true">${m?.icon ?? `<path d="M12 7v10M7 12h10"/>`}</svg>`; }
  private miscTile(id: string | null, k: number) {
    const m = miscDef(id); return `<button type="button" class="misc-slot ${m ? "" : "empty"} ${this.selMisc === k ? "sel" : ""}" style="--c:${m?.color ?? "#6d747c"}" data-miscslot="${k}" aria-label="${t("ms.pick", { n: k + 1 })}" data-nav>${this.miscIcon(m)}<span><span class="lbl">${t("ms.slot")} ${k + 1}</span><span class="nm">${m ? t(`ms.${m.id}`) : t("ui.empty")}</span></span></button>`;
  }
  /** Ficha de una ranura «Misc»: lo que lleva y lo que se le puede poner. */
  private miscPanel(k: number) {
    const m = miscDef(this.inv.misc[k]), L = MISC.filter((x) => this.inv.miscOwned.includes(x.id));
    return `<div class="card misc-card" style="--c:${m?.color ?? "#6d747c"}"><span class="rar">${t("ms.pick", { n: k + 1 })}</span><span class="nm">${m ? t(`ms.${m.id}`) : t("ui.empty")}</span><span class="meta">${m ? t(`ms.d.${m.id}`) : L.length ? "" : t("ms.none")}</span></div>
      <div class="misc-list">${L.map((x) => `<button type="button" class="misc-slot ${this.inv.misc[k] === x.id ? "sel" : ""}" style="--c:${x.color}" data-miscitem="${x.id}" aria-pressed="${this.inv.misc[k] === x.id}" data-nav>${this.miscIcon(x)}<span><span class="lbl">${this.inv.misc[k] === x.id ? t("ms.off") : t(`ms.d.${x.id}`)}</span><span class="nm">${t(`ms.${x.id}`)}</span></span></button>`).join("")}</div>`;
  }
  /** Ficha del reloj: vista previa grande, qué hace y los programas que se le pueden poner. */
  private watchPanel() {
    const w = watchDef(this.inv.watch), b = (id: WatchSoft | "", c: string) => `<button type="button" class="tile wt-soft ${(w?.id ?? "") === id ? "sel" : ""}" style="--c:${c}" data-watchsoft="${id}" aria-pressed="${(w?.id ?? "") === id}" data-nav><canvas class="wt" width="${WW}" height="${WH}" data-watch="${id}"></canvas><span class="nm">${t(`wt.${id || "off"}`)}</span></button>`;
    return `<div class="card wt-card" style="--c:${w?.color ?? "#6d747c"}"><canvas class="wt big" width="${WW}" height="${WH}" data-watch="${w?.id ?? ""}"></canvas><div><span class="rar">${t("wt.soft")}</span><span class="nm">${t(`wt.${w?.id ?? "off"}`)}</span><span class="meta">${t(`wt.d.${w?.id ?? "off"}`)}</span></div></div>
      <div class="tiles wt-list">${b("", "#6d747c")}${WATCH.filter((x) => this.inv.watchOwned.includes(x.id)).map((x) => b(x.id, x.color)).join("")}</div>${this.inv.watchOwned.length < WATCH.length ? `<p class="note">${t("wt.shop")}</p>` : ""}`;
  }
  private watchRaf = 0;
  /** Mueve las pantallas del reloj mientras se vean (12 dibujos por segundo; se para solo al cerrar o cambiar de pestaña). */
  private animWatch() {
    cancelAnimationFrame(this.watchRaf); let k = -1;
    const paso = (ms: number) => {
      const L = this.isOpen ? this.el.querySelectorAll<HTMLCanvasElement>("canvas[data-watch]") : null; if (!L?.length) return;
      const q = Math.floor(ms / 83); if (q !== k) { k = q; L.forEach((c) => { const g = c.getContext("2d"); if (g) drawWatch(g, (c.dataset.watch || null) as WatchSoft | null, ms / 1000, getLang()); }); }
      this.watchRaf = requestAnimationFrame(paso);
    };
    paso(performance.now());
  }
  /** Armadura elegida (uid). */ private selArmor: number | null = null;
  private get armorSel() { return this.selArmor == null ? null : this.inv.armors.find((a) => a.uid === this.selArmor) ?? null; }
  private armorCardHTML(a: ArmorSpec) {
    const worn = this.inv.worn[a.slot] === a.uid, other = this.inv.wornOf(a.slot);
    return `${armorCard(a, worn ? t("ui.equippedNow") : other ? t("ui.vsEquipped") : "", worn ? null : other)}
      <div class="actions"><button type="button" class="btn" data-aact="eq"><kbd class="pad">${padText("RT")}</kbd> ${worn ? t("ar.unequip") : t("ar.equip")}</button><button type="button" class="btn ghost" data-aact="drop"><kbd class="pad">${padText("RS")}</kbd> ${t("ui.drop")}</button></div>
      <p class="note">${t("ar.sellAtShop")}</p>`;
  }

  private get nadeSel() { return this.selNade == null ? null : this.inv.grenades.find((g) => g.uid === this.selNade) ?? null; }
  /** Mochila por apartados (24/12): botones con lo que hay de cada cosa y, en «Todo», un bloque con título por apartado. */
  private packHTML(guns: Item[], used: number, vs: (x: Item) => Item["spec"] | null, grab: boolean) {
    const i = this.inv, r = this.filter.rarity, orden = <T extends { rarity: string }>(L: T[]) => L.filter((x) => r === "all" || x.rarity === r).sort((a, b) => (ORDER as readonly string[]).indexOf(b.rarity) - (ORDER as readonly string[]).indexOf(a.rarity));
    const nades = i.grenades.filter((g) => g !== i.grenade), gads = i.gadgets.filter((g) => g !== i.gadget);
    const hueco = (texto: string) => `<div class="tile empty wide">${texto}</div>`;
    const G: Record<Exclude<Cat, "all">, { n: string; total: number; tiles: string[]; vacio: string }> = {
      weapons: { n: `${used}/18`, total: used, tiles: guns.map((x) => tileHTML(x, { sel: x.uid === this.sel, pin: x.uid === this.pin, cmp: vs(x) })), vacio: used ? t("ui.noMatch") : t("ui.packEmpty") },
      grenades: { n: `${i.grenades.length}/8`, total: nades.length, tiles: [...orden(nades)].sort((a, b) => Number(isEnergy(a.kind)) - Number(isEnergy(b.kind))).map((g) => this.nadeTileHTML(g, false)), vacio: nades.length ? t("ui.noMatch") : t("ui.noMoreNades") },
      gear: { n: `${i.gadgets.length}/8`, total: gads.length, tiles: orden(gads).map((g) => this.gadgetTileHTML(g, false)), vacio: gads.length ? t("ui.noMatch") : t("ui.noMoreGear") },
    };
    const K = ["weapons", "grenades", "gear"] as const, ver = K.filter((k) => (this.cat === "all" ? k === "weapons" || G[k].total > 0 : this.cat === k));
    const boton = (k: Cat, extra: string) => `<button type="button" class="chip ${this.cat === k ? "on" : ""}" data-cat="${k}" aria-pressed="${this.cat === k}">${t(`ui.cat.${k}`)}${extra}</button>`;
    return `<h2>${t("ui.backpack")}</h2>
        <div class="chips packcats">${boton("all", "")}${K.map((k) => boton(k, ` <small>${G[k].n}</small>`)).join("")}</div>
        ${this.filtros}
        <div class="packzone" data-packzone>${ver.map((k) => `${this.cat === "all" ? `<h3 class="packcat"><span>${t(`ui.cat.${k}`)}</span><small>${G[k].n}</small></h3>` : ""}
          <div class="tiles" data-packcat="${k}">${G[k].tiles.join("")}${k === "weapons" && grab ? `<div class="tile empty wide" data-nav tabindex="0" data-hole="pack">${t("ui.dropHere")}</div>` : G[k].tiles.length ? "" : hueco(G[k].vacio)}</div>`).join("")}</div>`;
  }
  /** Ficha de granada con el estilo de las armas (foto, rareza, tipo, daño y datos). */
  private nadeTileHTML(g: GrenadeSpec, equipped: boolean) {
    return grenadeTile(g, { sel: this.selNade === g.uid, slot: equipped ? "G" : "", attrs: `data-nade="${g.uid}" draggable="true"` });
  }
  private nadeCard(g: GrenadeSpec) {
    const eq = this.inv.grenade === g;
    return `${grenadeCard(g, eq ? t("ui.equippedNow") : "", eq ? null : this.inv.grenade)}
      <div class="actions"><button type="button" class="btn" data-nact="eq"><kbd class="pad">${padText("RT")}</kbd> ${eq ? t("gr.unequip") : t("gr.equip")}</button><button type="button" class="btn ghost" data-nact="drop"><kbd class="pad">${padText("RS")}</kbd> ${t("ui.drop")}</button></div>
      <p class="note">${t("gr.sellAtShop")}</p>`;
  }
  private selectNade(uid: number) { this.selNade = uid; this.sel = null; this.selArmor = null; this.selGadget = null; this.render(); }
  private nadeAction(a: string) {
    const g = this.nadeSel; if (!g) return;
    const k = this.inv.grenades.indexOf(g);
    if (a === "eq") this.inv.grenadeActive = this.inv.grenadeActive === k ? -1 : k;
    if (a === "drop") { this.inv.grenades.splice(k, 1); if (this.inv.grenadeActive === k) this.inv.grenadeActive = -1; else if (this.inv.grenadeActive > k) this.inv.grenadeActive--; this.selNade = null; this.hooks.dropNade(g); }
    this.render();
  }

  private storageHTML() {
    const items = this.visible(this.inv.storage.filter((x): x is Item => !!x)), used = this.inv.storage.filter(Boolean).length;
    return `<h2>${t("ui.storage")} <small>${used}/${this.inv.storage.length}</small></h2>
      <div class="tiles store" data-storezone>${items.map((x) => tileHTML(x, { sel: x.uid === this.sel, pin: x.uid === this.pin, cmp: this.ref && this.ref !== x ? this.ref.spec : null })).join("")}${items.length ? "" : `<div class="tile empty wide" ${this.grab != null ? `data-nav tabindex="0" data-hole="store"` : ""}>${used ? t("ui.noMatch") : t("ui.storageEmpty")}</div>`}</div>`;
  }

  private actions(it: Item) {
    const where = this.inv.find(it.uid)!, inPack = where.area === "pack";
    // (4e, 04/12) Botones con su tecla y su botón del mando; favorita (candado); accesorios montados y valor de desguace
    const g = (kb: string, pad: string) => `<kbd class="kb">${kb}</kbd><kbd class="pad">${padText(pad)}</kbd>`;
    const fav = !!it.spec.fav, mounted = accessoriesOf(it.spec);
    const favBtn = `<button type="button" class="btn ghost ${fav ? "on" : ""}" data-act="fav" aria-pressed="${fav}">${g("F", "LS")}${t(fav ? "ui.unfav" : "ui.favBtn")}</button>`;
    const pinned = this.pin === it.uid, cmpBtn = `<button type="button" class="btn ghost ${pinned ? "on" : ""}" data-act="cmp" aria-pressed="${pinned}">${g("C", "Start")}${t(this.pin == null ? "cmp.do" : pinned ? "cmp.stop" : "cmp.other")}</button>`;
    const extra = `<p class="note acc-list">${mounted.length ? `${t("ui.mounted")}: ${mounted.map((a) => accName(a.id)).join(" · ")}` : t("ui.noMounted")} · ${t("ui.scrapValue", { s: scrap(it.spec).scrap })}</p>${fav ? `<p class="note">★ ${t("ui.favLocked")}</p>` : ""}`;
    if (where.area === "storage") return `<div class="actions">
      <button type="button" class="btn" data-act="fromstore" ${this.inv.pack.includes(null) ? "" : "disabled"}>${t("ui.toPack")}</button>
      <button type="button" class="btn" data-act="eq0">${g("1", "LT")}${t("ui.equipTo", { n: 1 })}</button><button type="button" class="btn" data-act="eq1">${g("2", "RT")}${t("ui.equipTo", { n: 2 })}</button>
      <button type="button" class="btn ghost" data-act="rename">${g("R", "Ⓨ")}${t("ui.rename")}</button>
      ${favBtn}${cmpBtn}
    </div>${extra}`;
    const value = scrap(it.spec).scrap, acc = mounted.length;
    const lastWeapon = this.inv.all.length <= 1;
    return `<div class="actions">
      ${inPack ? `<button type="button" class="btn" data-act="eq0">${g("1", "LT")}${t("ui.equipTo", { n: 1 })}</button><button type="button" class="btn" data-act="eq1">${g("2", "RT")}${t("ui.equipTo", { n: 2 })}</button>`
        : `<button type="button" class="btn" data-act="use" ${where.index === this.inv.active ? "disabled" : ""}>${t("ui.useNow")}</button><button type="button" class="btn ghost" data-act="store" ${this.inv.pack.includes(null) ? "" : "disabled"}>${t("ui.toPack")}</button>`}
      ${this.storageMode ? `<button type="button" class="btn" data-act="tostore" ${this.inv.storage.includes(null) ? "" : "disabled"}>${t("ui.toStorage")}</button>` : ""}
      <button type="button" class="btn ghost" data-act="rename">${g("R", "Ⓨ")}${t("ui.rename")}</button>
      ${favBtn}${cmpBtn}
      <button type="button" class="btn ghost" data-act="drop" ${fav ? "disabled" : ""}>${g("G", "RS")}${t("ui.drop")}</button>
      <button type="button" class="btn danger" data-act="scrap" ${lastWeapon || fav ? "disabled" : ""} data-confirm="${t("ui.scrapConfirm", { s: value, a: acc })}">${g("X", "Ⓧ")}${t("ui.scrapFor", { s: value })}</button>
    </div>${extra}${acc && !fav ? `<p class="note">${t("ui.scrapKeepsAcc", { n: acc })}</p>` : ""}`;
  }

  private select(uid: number, rerender = true) {
    if (this.selNade != null || this.selArmor != null || this.selGadget != null) { this.selNade = null; this.selArmor = null; this.selGadget = null; this.sel = null; }
    if (this.sel === uid) return;
    this.sel = uid;
    { const it = this.inv.byUid(uid); if (it?.fresh) { it.fresh = false; this.el.querySelector(`.tile[data-uid="${uid}"] .fresh`)?.remove(); } } // (4e: vista = deja de ser nueva)
    if (rerender) this.render(); // (conserva el foco)
    else this.renderDetail();
  }
  private renderDetail() {
    const it = this.selected;
    this.el.querySelectorAll(".tile.sel").forEach((x) => x.classList.remove("sel"));
    if (it) this.el.querySelector(`.tile[data-uid="${it.uid}"]`)?.classList.add("sel");
    const d = this.el.querySelector(".detail"); if (!d) return;
    d.innerHTML = it ? this.cardHTML(it) + this.actions(it) : "";
  }

  private click(e: Event) {
    const touch = this.pt === "touch"; this.pt = ""; // (se consume: solo el clic que viene justo del dedo vale como toque; ratón y mando, igual que siempre)
    const target = e.target as HTMLElement;
    if (target.closest("[data-close]")) return this.back(); // (el botón Volver hace lo mismo que Esc/Ⓑ: paso a paso)
    const tb = target.closest<HTMLElement>("[data-tab]");
    if (tb) { this.tab = tb.dataset.tab as InventoryScreen["tab"]; this.selWatch = false; this.selMisc = null; this.render(); return this.el.querySelector<HTMLElement>(`[data-tab="${this.tab}"]`)?.focus({ preventScroll: true }); }
    const gd = target.closest<HTMLElement>("[data-gd]"); if (gd) { const u = Number(gd.dataset.gd); if (this.selGadget === u) { this.inv.gadgetActive = this.inv.gadgets.findIndex((g) => g.uid === u); } this.selGadget = u; this.selNade = null; this.selArmor = null; this.sel = null; this.render(); return; }
    const ge = target.closest<HTMLElement>("[data-gdeq]"); if (ge) { this.inv.gadgetActive = this.inv.gadgets.findIndex((g) => g.uid === Number(ge.dataset.gdeq)); this.selGadget = null; this.render(); return; }
    const sk = target.closest<HTMLElement>("[data-skill]");
    if (sk) return this.pickSkill(sk.dataset.skill!);
    const br = target.closest<HTMLElement>("[data-branch]"); if (br) { this.branch = br.dataset.branch as Branch; this.skillSel = null; this.render(); return this.el.querySelector<HTMLElement>(`[data-branch="${this.branch}"]`)?.focus({ preventScroll: true }); }
    const up = target.closest<HTMLElement>("[data-skraise]"); if (up) return this.pickSkill(up.dataset.skraise!);
    if (target.closest("[data-respec]")) { const c = respecCost(this.inv.progress); if (c && this.inv.credits >= c) { this.inv.credits -= c; respec(this.inv.progress); this.hooks.perks?.(); this.hooks.toast(t("pg.respecDone")); } return this.render(); }
    const ut = target.closest<HTMLElement>("[data-usetoken]");
    if (ut) { this.hooks.useSuperToken?.(); this.render(); return; }
    const sp = target.closest<HTMLElement>("[data-super]");
    if (sp) { const id = sp.dataset.super as SuperId; this.spView = id; if (this.inv.hasSuper(id)) { this.inv.superId = id; this.spView = null; } this.render(); return this.el.querySelector<HTMLElement>(`[data-super="${this.inv.superId}"]`)?.focus({ preventScroll: true }); }
    const mk = target.closest<HTMLElement>("[data-miscslot]");
    if (mk) { const k = Number(mk.dataset.miscslot); this.selMisc = this.selMisc === k ? null : k; this.selArmor = this.selNade = this.selGadget = null; this.render(); return this.el.querySelector<HTMLElement>(`[data-miscslot="${k}"]`)?.focus({ preventScroll: true }); }
    const mi = target.closest<HTMLElement>("[data-miscitem]");
    if (mi && this.selMisc != null) { const id = mi.dataset.miscitem!; this.inv.misc = setMisc(this.inv.misc, this.selMisc, id); this.inv.changed(); this.render(); return this.el.querySelector<HTMLElement>(`[data-miscitem="${id}"]`)?.focus({ preventScroll: true }); }
    if (target.closest(".tile")) this.selMisc = null; // (tocar un arma, una granada o una pieza cierra el menú de la ranura)
    if (target.closest("[data-watchslot]")) { this.selWatch = !this.selWatch || !!this.armorSel; this.selArmor = this.selNade = this.selGadget = null; this.render(); return; }
    const ws = target.closest<HTMLElement>("[data-watchsoft]");
    if (ws) { this.inv.watch = watchDef(ws.dataset.watchsoft)?.id ?? null; this.render(); return this.el.querySelector<HTMLElement>(`[data-watchsoft="${this.inv.watch ?? ""}"]`)?.focus({ preventScroll: true }); }
    const at = target.closest<HTMLElement>(".tile[data-armor]");
    if (at && this.selArmor === Number(at.dataset.armor) && document.body.classList.contains("pad")) { this.el.querySelector<HTMLElement>('.detail [data-aact="eq"]')?.click(); return; }
    if (at) { this.selWatch = false; this.selArmor = Number(at.dataset.armor); this.selNade = null; this.selGadget = null; this.sel = null; this.render(); return; }
    const aa = target.closest<HTMLElement>("[data-aact]");
    if (aa && this.armorSel) {
      const a = this.armorSel;
      if (aa.dataset.aact === "eq") this.inv.worn[a.slot] = this.inv.worn[a.slot] === a.uid ? null : a.uid;
      else { if (this.inv.worn[a.slot] === a.uid) this.inv.worn[a.slot] = null; this.inv.armors.splice(this.inv.armors.indexOf(a), 1); this.selArmor = null; this.hooks.dropArmor?.(a); }
      this.hooks.armorChanged?.(); this.render(); return;
    }
    const nt = target.closest<HTMLElement>(".tile[data-nade]");
    if (nt) { const u = Number(nt.dataset.nade); return this.selNade === u && document.body.classList.contains("pad") ? this.nadeAction("eq") : this.selectNade(u); } // (con mando, Ⓐ otra vez la equipa)
    const na = target.closest<HTMLElement>("[data-nact]");
    if (na) return this.nadeAction(na.dataset.nact!);
    const tile = target.closest<HTMLElement>(".tile[data-uid]");
    // Con mando ya no se equipa al tocar: Ⓐ sobre el arma elegida la coge, y Ⓐ sobre la ranura 1 o 2 la deja ahí
    // (como arrastrar con el cursor). Ⓐ en cualquier otro sitio la suelta. También valen los botones Equipar en 1/2.
    // Ⓐ otra vez sobre la misma: sus acciones. También se puede dejar en la mochila o, en el puesto, en el almacén.
    // Con dedo (A3) hace lo mismo con dos toques: el primero elige, el segundo coge; luego, tocar la ranura,
    // la mochila, el almacén o la zona de soltar la deja ahí. El ratón sigue con el arrastre HTML5 de siempre.
    const keys = document.body.classList.contains("nav-keys");
    if (this.grab != null && !target.closest("[data-act]")) {
      const slotEl = target.closest<HTMLElement>("[data-eqslot]"), it = this.inv.byUid(this.grab), from = it && this.inv.find(it.uid), again = !!tile && Number(tile.dataset.uid) === this.grab; this.grab = null;
      if (again) { this.render(); return this.toActions(); }
      if (it && from) {
        const to = target.closest("[data-storezone]") ? "storage" : target.closest("[data-packzone]") ? "pack" : null;
        if (slotEl) { const slot = Number(slotEl.dataset.eqslot); if (!(from.area === "equip" && from.index === slot)) { this.inv.move(from, { area: "equip", index: slot }); this.hooks.changed(it); } }
        else if (target.closest("[data-dropzone]")) return this.action("drop"); // (zona de soltar: igual que al soltar con el ratón)
        else if (to && to !== from.area) this.action(to === "storage" ? "tostore" : from.area === "storage" ? "fromstore" : "store");
      }
      return this.render();
    }
    this.grab = null;
    if (tile && Number(tile.dataset.uid) === this.sel) {
      if (document.body.classList.contains("pad") || touch) { this.grab = this.sel; if (!touch) this.hooks.toast(t("ui.padGrab")); this.render(); if (keys) this.el.querySelector<HTMLElement>(`[data-eqslot="${this.inv.active}"] [data-nav]`)?.focus(); return; } // (el foco salta a la ranura en uso: Ⓐ otra vez y equipada; con dedo no hay toast de mando)
      if (keys) return this.toActions(); // (con el teclado, el foco ya la había elegido)
    }
    if (tile) return this.select(Number(tile.dataset.uid));
    const cat = target.closest<HTMLElement>("[data-cat]");
    if (cat) { this.cat = cat.dataset.cat as Cat; return this.renderKeep(cat); }
    const chip = target.closest<HTMLElement>("[data-rar]");
    if (chip) { this.filter.rarity = chip.dataset.rar!; return this.renderKeep(chip); }
    const cyc = target.closest<HTMLElement>("[data-cyc]");
    if (cyc) {
      const k = cyc.dataset.cyc!;
      if (k === "sort") this.sort = cycle(SORTS, this.sort);
      else if (k === "mark") this.filter.mark = cycle(MARKS, this.filter.mark);
      else if (k === "cls") this.filter.cls = cycle(["all", ...new Set((this.storageMode ? this.inv.all : this.inv.carried).map((x) => classOf(x.spec)))], this.filter.cls);
      else this.filter.era = cycle(ERAS, this.filter.era);
      return this.renderKeep(cyc);
    }
    const act = target.closest<HTMLElement>("[data-act]");
    if (act) this.action(act.dataset.act!, act);
  }
  private renderKeep(el: HTMLElement) {
    const sel = el.dataset.cat ? `[data-cat="${el.dataset.cat}"]` : el.dataset.rar ? `[data-rar="${el.dataset.rar}"]` : `[data-cyc="${el.dataset.cyc}"]`;
    this.render(); this.el.querySelector<HTMLElement>(sel)?.focus({ preventScroll: true });
  }

  /** Acción sobre el arma elegida (también desde atajos de teclado y mando). */
  action(a: string, btn?: HTMLElement) {
    const it = this.selected; if (!it) return;
    const where = this.inv.find(it.uid); if (!where) return;
    if (a === "eq0" || a === "eq1") { const slot = a === "eq0" ? 0 : 1; this.inv.move(where, { area: "equip", index: slot }); this.inv.active = slot; this.inv.changed(); this.hooks.changed(it); return; }
    if (a === "use" && where.area === "equip") { this.inv.active = where.index; this.inv.changed(); return; }
    if (a === "store" && where.area === "equip") { const free = this.inv.pack.indexOf(null); if (free < 0) return this.hooks.toast(t("ui.packFull")); this.inv.move(where, { area: "pack", index: free }); return; }
    if (a === "tostore" && where.area !== "storage") { if (!this.storageMode) return; const free = this.inv.storage.indexOf(null); if (free < 0) return this.hooks.toast(t("ui.storageFull")); this.inv.move(where, { area: "storage", index: free }); if (where.area === "equip") this.hooks.changed(null); return; }
    if (a === "fromstore" && where.area === "storage") { const free = this.inv.pack.indexOf(null); if (free < 0) return this.hooks.toast(t("ui.packFull")); this.inv.move(where, { area: "pack", index: free }); return; }
    if (where.area === "storage" && (a === "drop" || a === "scrap" || a === "use" || a === "store")) return;
    if (a === "cmp") {
      this.pin = this.pin === it.uid ? null : it.uid; // (la elegida pasa a ser la fijada; otra vez sobre ella, se quita)
      return this.render();
    }
    if (a === "fav") { it.spec.fav = !it.spec.fav || undefined; this.hooks.toast(t(it.spec.fav ? "ui.favOn" : "ui.favOff")); this.render(); return; }
    if ((a === "drop" || a === "scrap") && it.spec.fav) return this.hooks.toast(t("ui.favLocked"));
    if (a === "rename") return this.hooks.rename(it);
    if (a === "drop") { this.inv.remove(where); this.hooks.drop(it); this.reselect(); this.render(); return; }
    if (a === "scrap") {
      if (this.inv.all.length <= 1) return;
      const b = btn ?? this.el.querySelector<HTMLElement>('[data-act="scrap"]');
      if (b && !softConfirm(b, b.dataset.confirm!)) return;
      const r = scrap(it.spec), acc = accessoriesOf(it.spec);
      this.inv.credits += r.scrap; this.inv.bank.push(...acc); this.inv.remove(where);
      this.hooks.toast(t(acc.length ? "ui.scrappedAcc" : "ui.scrappedCr", { s: r.scrap, a: acc.length }));
      this.reselect(); this.hooks.changed(null); this.render();
    }
  }
  /** Arma cogida con el mando (Ⓐ) o con el dedo, pendiente de soltar en una ranura. */
  private grab: number | null = null;
  /** Marca del último toque de dedo ("" o "touch") dentro del inventario: el clic que viene justo después es de dedo (A3). Se limpia al consumirse y en pointercancel / contextmenu. */
  private pt = "";
  /** Clic derecho / atajo: equipar en la ranura activa o guardar en la mochila. */
  quickEquip() {
    const it = this.selected; if (!it) return; const w = this.inv.find(it.uid)!;
    this.action(w.area === "storage" ? "fromstore" : w.area === "pack" ? (this.storageMode ? "tostore" : this.inv.active === 0 ? "eq0" : "eq1") : "store");
  }
  key(code: string) {
    // Enter/Espacio en un hueco (div con data-nav) lo activa, igual que Ⓐ con el mando; en botones nativos manda el navegador
    if (code === "Enter" || code === "Space") { const f = typeof document !== "undefined" ? document.activeElement : null; if (f instanceof HTMLElement && f.closest("[data-hole]")) { f.click(); return true; } }
    if (code === "KeyQ" || code === "KeyE") { this.cycleTab(code === "KeyQ" ? -1 : 1); return true; }
    const map: Record<string, string> = { Digit1: "eq0", Digit2: "eq1", KeyR: "rename", KeyG: "drop", KeyX: "scrap", KeyF: "fav", KeyC: "cmp" };
    if (map[code]) { this.action(map[code]); return true; }
    return false;
  }
  pad(b: number) {
    // LB / RB: pestaña anterior / siguiente (Equipo, Armadura, Habilidades, Progreso)
    if (b === 4 || b === 5) { this.cycleTab(b === 4 ? -1 : 1); return true; }
    // Granada, equipamiento o armadura elegidos: LT/RT equipa y RS suelta; lo demás es de las armas (y no toca la que quedó elegida detrás)
    if (this.armorSel || this.nadeSel || this.gadgetSel) { const q = b === 6 || b === 7 ? '[data-aact="eq"],[data-nact="eq"],[data-gdeq]' : b === 11 ? '[data-aact="drop"],[data-nact="drop"]' : ""; const e = q && this.el.querySelector<HTMLElement>(`.detail :is(${q})`); if (e) e.click(); return !!e; }
    if (!this.storageMode && this.tab !== "gear") return false;
    const map: Record<number, string> = { 3: "rename", 11: "drop", 2: "scrap", 6: "eq0", 7: "eq1", 9: "cmp", 10: "fav" };
    if (map[b]) { this.action(map[b]); return true; }
    return false;
  }
}
