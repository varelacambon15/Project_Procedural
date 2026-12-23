import pkg from "../../../package.json";
// Inicio y pausa en una sola pantalla con identidad: título, versión, menú (jugar/continuar, partidas, ajustes,
// controles, idioma, salir) y un panel que muestra el arma equipada girando, los ajustes, las ranuras o los controles.
import { LANGS, getLang, setLang, t, type Lang } from "../../i18n";
import { PIXEL_LEVELS, pixelLevel, setPixelLevel } from "../../weapons/textures";
import { settings, setSetting, QUALITIES, type Quality, type Settings } from "../settings";
import { BIND_ORDER, DEFAULT_BINDS, DEFAULT_PAD, PAD_NAMES, PAD_ORDER } from "../input";
import { ALT, AUTO, SLOTS, type CopyId, type SlotId, type SlotSummary } from "../save";
import { $, esc, keyHint, softConfirm, type ModelView } from "./common";
import type { WeaponSpec } from "../../weapons/types";

type Panel = "show" | "settings" | "saves" | "controls";
export interface StartHooks {
  /** "title" antes de empezar; "pause" con una partida en curso. */
  mode(): "title" | "pause";
  play(): void; achievements(): void; newGame(): void; /** «Volver a ver los avisos» de los primeros minutos. */ resetTips(): void;
  hasSaves(): boolean;
  continueLatest(): void;
  listSlots(): Promise<SlotSummary[]>;
  save(slot: SlotId): Promise<void>; load(slot: SlotId | CopyId): Promise<void>; remove(slot: SlotId | CopyId): Promise<void>;
  exportSlot(slot: SlotId | CopyId): Promise<void>; importSlot(slot: SlotId): Promise<void>;
  /** Copias de seguridad recuperables (autoguardados de otras partidas, la otra pestaña, lo dañado). */
  listCopies?(): Promise<SlotSummary[]>;
  /** Aviso del guardado (sin sitio, otra pestaña, recuperada…) con sus botones, o null. */
  warn?(): { bad: boolean; title: string; text: string; actions: [string, string][] } | null; warnAct?(action: string): void;
  /** ¿Lo último no se ha podido guardar? (cambia la pregunta al salir al título) */ unsaved?(): boolean;
  quit(): void; canQuit(): boolean;
  /** Volver al hall desde cualquier modo (incursión, hack, defensa, supervivencia). */
  toHub?(): void; canHub?(): boolean;
  current(): WeaponSpec | null;
  /** Atajos del modo desarrollador (subir niveles, créditos, módulos…). */
  dev?(action: string): void;
  /** Espera la siguiente tecla para una acción (Controles). */
  bindKey?(action: string, done: () => void): void;
  /** Espera el siguiente botón del mando para una acción. */
  bindPad?(action: string, done: () => void): void;
}
export const VERSION: string = pkg.version;

export class StartScreen {
  private el = $("start");
  private panel: Panel = "show";
  private slots: SlotSummary[] = [];
  private copies: SlotSummary[] = []; private copiesOpen = false;
  constructor(private view: ModelView, private hooks: StartHooks) {
    this.el.addEventListener("click", (e) => this.click(e));
    this.el.addEventListener("input", (e) => this.input(e));
  }
  get isOpen() { return !this.el.hidden; }
  open(panel: Panel = "show") { this.el.hidden = false; this.panel = panel; this.render(); if (panel === "saves") void this.refreshSlots(); }
  close() { this.el.hidden = true; }
  /** Ⓑ / Esc: vuelve al panel principal; si ya está ahí y hay partida, vuelve al juego. */
  back() { if (this.panel !== "show") { this.panel = "show"; this.render(); this.el.querySelector<HTMLElement>(".mainmenu button")?.focus(); return true; } if (this.hooks.mode() === "pause") { this.hooks.play(); return true; } return false; }

  render() {
    const pause = this.hooks.mode() === "pause";
    $("start-ver").textContent = `v${VERSION} · ${t("ui.simBuild")}`;
    $("start-mode").textContent = pause ? t("ui.pause") : t("ui.simReady");
    const items: [string, string, boolean][] = pause
      ? [["play", t("ui.resume"), true], ["hub", t("ui.toHub"), !!this.hooks.canHub?.()], ["saves", t("ui.saves"), true], ["achievements", t("ach.title"), true], ["settings", t("ui.settings"), true], ["controls", t("ui.controls"), true], ["lang", `${t("ui.language")}: ${LANGS.find((l) => l.id === getLang())!.name}`, true], ["title", t("ui.toTitle"), true]]
      : [["continue", t("ui.continue"), this.hooks.hasSaves()], ["new", t("ui.newGame"), true], ["saves", t("ui.load"), true], ["settings", t("ui.settings"), true], ["controls", t("ui.controls"), true], ["lang", `${t("ui.language")}: ${LANGS.find((l) => l.id === getLang())!.name}`, true], ["quit", t("ui.quit"), this.hooks.canQuit()]];
    $("start-menu").innerHTML = items.filter(([, , show]) => show).map(([id, label]) => `<button type="button" class="mi ${this.panel === id ? "on" : ""}" data-menu="${id}"><span class="caret">▸</span>${label}</button>`).join("");
    const sub = $("start-sub");
    sub.dataset.panel = this.panel;
    if (this.panel === "show") {
      const w = this.hooks.current();
      sub.innerHTML = `<div class="showcase"><div class="viewport" id="start-view"></div><div class="showwait"><i></i><span>${t("ui.showcaseLoad")}</span></div><div class="showcap">${w ? `<span class="rar" style="color:${w.rarity.color}">${t(`rarity.${w.rarity.id}`)}</span><b style="color:${w.rarity.color}">${esc(w.customName || w.name)}</b>` : ""}<p>${t(pause ? "ui.pauseIntro" : "ui.intro")}</p></div></div>`;
      this.view.attach($("start-view")); this.view.autoSpin = true; this.view.showcase = true; this.view.zoom = 1.35;
      // El aviso «montando arma…» tapa el hueco hasta que el modelo entra en escena (o si no se pudo montar).
      const sc = sub.querySelector<HTMLElement>(".showcase");
      void this.view.show(w).then(() => sc?.classList.add("ready"), () => sc?.classList.add("ready"));
    } else if (this.panel === "settings") sub.innerHTML = this.settingsHTML();
    else if (this.panel === "controls") sub.innerHTML = this.controlsHTML();
    else sub.innerHTML = this.savesHTML(pause);
    sub.insertAdjacentHTML("afterbegin", this.warnHTML());
    $("start-foot").innerHTML = keyHint("↑↓", "✚", t("ui.navigate")) + keyHint("Enter", "Ⓐ", t("ui.select")) + keyHint("Esc", "Ⓑ", t("ui.back"));
  }

  // ---------- Ajustes ----------
  private settingsHTML() {
    const s = settings;
    const QLABEL: Record<Quality, string> = { low: "set.quality.low", medium: "set.quality.medium", high: "set.quality.high", ultra: "set.quality.ultra" };
    const range = (k: keyof Settings, min: number, max: number, step: number, fmt: (v: number) => string) =>
      `<label class="row"><span>${t(`set.${k}`)}</span><input type="range" min="${min}" max="${max}" step="${step}" value="${s[k]}" data-set="${k}"><output>${fmt(s[k] as number)}</output></label>`;
    const toggle = (k: keyof Settings) => `<div class="row"><span>${t(`set.${k}`)}</span><button type="button" class="tog ${s[k] ? "on" : ""}" data-tog="${k}">${s[k] ? t("ui.on") : t("ui.off")}</button></div>`;
    return `<h2>${t("ui.settings")}</h2><div class="settings">
      ${range("sensitivity", 0.3, 2.5, 0.05, (v) => `${v.toFixed(2)}×`)}
      ${range("fov", 60, 100, 1, (v) => `${v}°`)}
      <div class="row"><span>${t("set.pixel")}</span><div class="seg">${PIXEL_LEVELS.map((p) => `<button type="button" class="chip ${p === pixelLevel() ? "on" : ""}" data-px="${p}">${p}</button>`).join("")}</div></div>
      ${range("volume", 0, 1, 0.05, (v) => `${Math.round(v * 100)}%`)}
      ${range("music", 0, 1, 0.05, (v) => `${Math.round(v * 100)}%`)}
      <label class="row"><span>${t("set.playerName")}</span><input type="text" maxlength="18" data-name value="${esc(s.playerName ?? "")}" placeholder="${t("set.playerNameHint")}"></label>${toggle("botVoice")}
      ${toggle("damageNumbers")}${toggle("impactFx")}${toggle("screenShake")}${toggle("hitArrows")}${toggle("minimap")}${toggle("padRumble")}${toggle("arms")}${toggle("night")}${toggle("bloom")}${toggle("reduceFlash")}${toggle("goreReduced")}
      <div class="row"><span>${t("set.quality")}</span><div class="seg">${QUALITIES.map((q) => `<button type="button" class="chip ${s.quality === q ? "on" : ""}" data-quality="${q}">${t(QLABEL[q])}</button>`).join("")}</div></div>
      ${range("renderScale", 0.5, 1, 0.05, (v) => `${Math.round(v * 100)}%`)}${toggle("showFps")}
      ${toggle("tips")}<div class="row"><span>${t("set.tipsAgain")}</span><button type="button" class="chip" data-tipsagain="1">${t("set.tipsAgainBtn")}</button></div>
      <div class="row"><span>${t("ui.language")}</span><div class="seg">${LANGS.map((l) => `<button type="button" class="chip ${l.id === getLang() ? "on" : ""}" data-lang="${l.id}">${l.name}</button>`).join("")}</div></div>
      <h3>${t("set.devTitle")}</h3>${toggle("dev")}${s.dev ? toggle("sessionLog") : ""}
      ${s.dev ? `<p class="note">${t("set.devNote")}</p><div class="row dev-actions">${["lvl1", "lvl10", "cr", "modules", "armor", "gear", "acc"].map((a) => `<button type="button" class="chip" data-dev="${a}">${t(`set.dev.${a}`)}</button>`).join("")}</div>` : ""}
      <p class="note">${t("set.saved")}</p></div>`;
  }
  private input(e: Event) {
    const el = e.target as HTMLInputElement;
    if (el.dataset.name != null) { setSetting("playerName", el.value.trim().slice(0, 18)); return; }
    const k = el.dataset.set as keyof Settings | undefined; if (!k) return;
    setSetting(k, Number(el.value) as never);
    const out = el.parentElement?.querySelector("output"); if (out) out.textContent = k === "volume" || k === "music" ? `${Math.round(Number(el.value) * 100)}%` : k === "fov" ? `${el.value}°` : `${Number(el.value).toFixed(2)}×`;
  }

  // ---------- Controles ----------
  private waiting: string | null = null;
  private controlsHTML() {
    const kb: [string, string][] = [["WASD", "c.move"], ["Mouse", "c.look"], ["LMB / RMB", "c.fire"], ["R", "c.reload"], ["1 · 2 · Q · wheel", "c.swap"], ["Shift · Space", "c.sprint"], ["C · Ctrl", "c.crouch"], ["F", "c.inspect"], ["E", "c.use"], ["Tab", "c.inv"], ["Esc", "c.pause"], ["N · P · L", "c.toggles"]];
    const pad: [string, string][] = [["Sticks", "c.sticks"], ["View", "c.inv"], ["Start", "c.pause"], ["✚ · Ⓐ · Ⓑ", "c.menus.d"]];
    const dl = (rows: [string, string][]) => `<dl>${rows.map(([k, v]) => `<dt>${k}</dt><dd>${t(v)}</dd>`).join("")}</dl>`;
    const s = settings, tog = (k: keyof Settings) => `<div class="row"><span>${t(`set.${k}`)}</span><button type="button" class="tog ${s[k] ? "on" : ""}" data-tog="${k}">${s[k] ? t("set.toggleMode") : t("set.holdMode")}</button></div>`;
    const flip = (k: keyof Settings) => `<div class="row"><span>${t(`set.${k}`)}</span><button type="button" class="tog ${s[k] ? "on" : ""}" data-tog="${k}">${s[k] ? t("ui.on") : t("ui.off")}</button></div>`;
    const range = (k: "adsSens" | "padSens") => `<label class="row"><span>${t(`set.${k}`)}</span><input type="range" min="0.3" max="2" step="0.05" value="${s[k]}" data-set="${k}"><output>${(s[k] as number).toFixed(2)}×</output></label>`;
    const binds = { ...DEFAULT_BINDS, ...s.binds }, keyName = (c: string) => c.replace(/^Key/, "").replace(/^Digit/, "").replace("ShiftLeft", "Shift").replace("ControlLeft", "Ctrl").replace("Space", t("c.space"));
    const rows = BIND_ORDER.map((a) => `<div class="row"><span>${t(`bind.${a}`)}</span><button type="button" class="chip kb" data-bind="${a}">${this.waiting === a ? t("set.pressKey") : keyName(binds[a])}</button></div>`).join("");
    return `<h2>${t("ui.controls")}</h2><div class="settings">${tog("sprintToggle")}${tog("aimToggle")}${tog("crouchToggle")}${flip("invertY")}${range("adsSens")}${range("padSens")}</div>
      <h3>${t("set.binds")}</h3><div class="settings binds">${rows}<div class="row"><span></span><button type="button" class="chip" data-bindreset="1">${t("set.bindsReset")}</button></div></div>
      <h3>${t("set.padBinds")}</h3><div class="settings binds">${PAD_ORDER.map((a) => `<div class="row"><span>${t(`pbind.${a}`)}</span><button type="button" class="chip kb" data-pbind="${a}">${this.waiting === "pad:" + a ? t("set.pressButton") : PAD_NAMES[{ ...DEFAULT_PAD, ...s.padBinds }[a]] ?? "?"}</button></div>`).join("")}<div class="row"><span></span><button type="button" class="chip" data-pbindreset="1">${t("set.bindsReset")}</button></div></div>
      <div class="ctrl"><div><h3>${t("ui.kbm")}</h3>${dl(kb)}</div><div><h3>${t("ui.pad")}</h3>${dl(pad)}</div></div>`;
  }

  // ---------- Partidas ----------
  private warnHTML() {
    const w = this.hooks.warn?.(); if (!w) return "";
    return `<div class="savewarn ${w.bad ? "bad" : ""}" role="alert"><b>${w.title}</b><p>${w.text}</p>${w.actions.length ? `<div class="sa">${w.actions.map(([id, label]) => `<button type="button" class="btn ghost sm" data-warn="${id}">${label}</button>`).join("")}</div>` : ""}</div>`;
  }
  async refreshSlots() { this.slots = await this.hooks.listSlots(); this.copies = (await this.hooks.listCopies?.()) ?? []; if (this.panel === "saves") { const f = (document.activeElement as HTMLElement | null)?.dataset; $("start-sub").innerHTML = this.warnHTML() + this.savesHTML(this.hooks.mode() === "pause"); if (f?.slotAct) this.el.querySelector<HTMLElement>(`[data-slot-act="${f.slotAct}"][data-slot="${f.slot}"]`)?.focus(); } }
  private savesHTML(pause: boolean) {
    const fmt = (iso?: string) => { if (!iso) return ""; const d = new Date(iso); return d.toLocaleString(getLang() === "es" ? "es-ES" : "en-GB", { dateStyle: "short", timeStyle: "short" }); };
    const slotName = (slot: string) => (slot === AUTO ? t("save.auto") : t("save.slot", { n: SLOTS.indexOf(slot as never) + 1 }));
    const infoOf = (s: SlotSummary, title: string) => s.error ? `<span class="down">${t(`save.err.${s.error}`)}</span>` : s.empty ? `<span class="dim">${t("save.empty")}</span>`
      : `<b>${esc(s.name || title)}</b><span>${fmt(s.savedAt)}</span><span>${s.credits} ${t("unit.cr")} · ${t("save.weapons", { n: s.weapons ?? 0 })}${s.best ? ` · <i style="color:var(--r-${s.best})">${t(`rarity.${s.best}`)}</i>` : ""}</span>${s.recovered ? `<span class="amb">${t(`save.rec.${s.recovered}`)}</span>` : ""}`;
    const btn = (slot: string, act: string, label: string, ok: boolean, confirm = "", cls = "ghost") => ok ? `<button type="button" class="btn ${cls} sm" data-slot-act="${act}" data-slot="${slot}" ${confirm ? `data-confirm="${confirm}"` : ""}>${label}</button>` : "";
    const rows = [AUTO, ...SLOTS].map((slot) => {
      const s: SlotSummary = this.slots.find((x) => x.slot === slot) ?? { slot: slot as SlotId, empty: true };
      const title = slotName(slot), over = s.empty ? "" : t("save.overwrite");
      return `<div class="slotrow ${s.error ? "bad" : ""}"><div class="sn">${title}</div><div class="si">${infoOf(s, title)}</div><div class="sa">
        ${btn(slot, "load", t("save.load"), !s.empty && !s.error, "", "")}${btn(slot, "save", s.empty ? t("save.save") : t("save.overwriteShort"), pause && slot !== AUTO, over)}${btn(slot, "exp", t("save.export"), !s.empty)}${btn(slot, "imp", t("save.import"), slot !== AUTO, over)}${btn(slot, "del", t("save.delete"), !s.empty, t("save.confirmDel"), "danger")}
        ${s.error && slot !== AUTO ? `<span class="note">${t("save.tryAuto")}</span>` : ""}</div></div>`;
    }).join("");
    // Copias: plegadas en un botón (casi siempre sobran; cuando hacen falta, el aviso manda aquí)
    const copyName = (k: string) => { const [slot, ext] = k.split("."); return k === ALT ? t("save.copy.alt") : ext ? `${slotName(slot)} · ${t(`save.copy.${ext}`)}` : t("save.copy.past"); };
    const list = this.copies.length ? `<div><button type="button" class="btn ghost sm" data-copies aria-expanded="${this.copiesOpen}">${this.copiesOpen ? "▾" : "▸"} ${t("save.copies", { n: this.copies.length })}</button></div>${this.copiesOpen ? `<div class="slots copies">${this.copies.map((s) => `<div class="slotrow ${s.error ? "bad" : ""}"><div class="sn">${copyName(s.slot)}</div><div class="si">${infoOf(s, "")}</div><div class="sa">${btn(s.slot, "load", t("save.load"), !s.error, "", "")}${btn(s.slot, "exp", t("save.export"), true)}${btn(s.slot, "del", t("save.delete"), true, t("save.confirmDel"), "danger")}</div></div>`).join("")}</div><p class="note">${t("save.copiesHelp")}</p>` : ""}` : "";
    return `<h2>${pause ? t("ui.saves") : t("ui.load")}</h2><div class="slots">${rows}</div>${list}<p class="note">${t("save.help")}</p>`;
  }

  private async click(e: Event) {
    const target = e.target as HTMLElement;
    const wa = target.closest<HTMLElement>("[data-warn]")?.dataset.warn;
    if (wa) { this.hooks.warnAct?.(wa); return; }
    if (target.closest("[data-copies]")) { this.copiesOpen = !this.copiesOpen; await this.refreshSlots(); this.el.querySelector<HTMLElement>("[data-copies]")?.focus(); return; }
    const m = target.closest<HTMLElement>("[data-menu]")?.dataset.menu;
    if (m) {
      if (m === "play") return this.hooks.play();
      if (m === "achievements") return this.hooks.achievements();
      if (m === "continue") return this.hooks.continueLatest();
      if (m === "new") return this.hooks.newGame();
      if (m === "quit") return this.hooks.quit();
      if (m === "hub") { this.hooks.toHub?.(); return; }
      if (m === "title") { const b = target.closest<HTMLElement>("[data-menu]")!; if (!softConfirm(b, t(this.hooks.unsaved?.() ? "ui.toTitleUnsaved" : "ui.toTitleConfirm"))) return; return this.hooks.quit(); }
      if (m === "lang") { const i = LANGS.findIndex((l) => l.id === getLang()); setLang(LANGS[(i + 1) % LANGS.length].id); this.render(); this.el.querySelector<HTMLElement>('[data-menu="lang"]')?.focus(); return; }
      this.panel = this.panel === m ? "show" : (m as Panel); this.render();
      if (this.panel === "saves") void this.refreshSlots();
      this.el.querySelector<HTMLElement>(`[data-menu="${m}"]`)?.focus();
      return;
    }
    const tog = target.closest<HTMLElement>("[data-tog]")?.dataset.tog as keyof Settings | undefined;
    if (tog) { setSetting(tog, !settings[tog] as never); this.render(); this.el.querySelector<HTMLElement>(`[data-tog="${tog}"]`)?.focus(); return; }
    const bd = target.closest<HTMLElement>("[data-bind]")?.dataset.bind;
    if (bd && this.hooks.bindKey) { this.waiting = bd; this.render(); this.hooks.bindKey(bd, () => { this.waiting = null; this.render(); }); return; }
    const pb = target.closest<HTMLElement>("[data-pbind]")?.dataset.pbind;
    if (pb && this.hooks.bindPad) { this.waiting = "pad:" + pb; this.render(); this.hooks.bindPad(pb, () => { this.waiting = null; this.render(); }); return; }
    if (target.closest("[data-tipsagain]")) { this.hooks.resetTips(); if (!settings.tips) { setSetting("tips", true); this.render(); } return; }
    if (target.closest("[data-pbindreset]")) { setSetting("padBinds", {}); this.render(); return; }
    if (target.closest("[data-bindreset]")) { setSetting("binds", {}); this.render(); return; }
    const dv = target.closest<HTMLElement>("[data-dev]")?.dataset.dev;
    if (dv) { this.hooks.dev?.(dv); return; }
    const q = target.closest<HTMLElement>("[data-quality]")?.dataset.quality as Quality | undefined;
    if (q) { setSetting("quality", q); this.render(); this.el.querySelector<HTMLElement>(`[data-quality="${q}"]`)?.focus(); return; }
    const px = target.closest<HTMLElement>("[data-px]")?.dataset.px;
    if (px) { setPixelLevel(Number(px)); this.render(); this.el.querySelector<HTMLElement>(`[data-px="${px}"]`)?.focus(); return; }
    const lang = target.closest<HTMLElement>("[data-lang]")?.dataset.lang;
    if (lang) { setLang(lang as Lang); this.render(); this.el.querySelector<HTMLElement>(`[data-lang="${lang}"]`)?.focus(); return; }
    const sb = target.closest<HTMLElement>("[data-slot-act]");
    if (sb) {
      const slot = sb.dataset.slot as SlotId, act = sb.dataset.slotAct!;
      if (sb.dataset.confirm && !softConfirm(sb, sb.dataset.confirm)) return;
      if (act === "load") await this.hooks.load(slot);
      else if (act === "save") await this.hooks.save(slot);
      else if (act === "del") await this.hooks.remove(slot);
      else if (act === "exp") await this.hooks.exportSlot(slot);
      else if (act === "imp") await this.hooks.importSlot(slot);
      await this.refreshSlots();
    }
  }
}
