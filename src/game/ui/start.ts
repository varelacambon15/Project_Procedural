import { FPS_MAX, type FpsMax } from "../ritmo";
import pkg from "../../../package.json";
// Inicio y pausa en una sola pantalla con identidad: título, versión, menú (jugar/continuar, partidas, ajustes,
// controles, idioma, salir) y un panel que muestra el arma equipada girando, los ajustes, las ranuras o los controles.
import { LANGS, getLang, setLang, t, type Lang } from "../../i18n";
import { PIXEL_LEVELS, pixelLevel, setPixelLevel } from "../../weapons/textures";
import { DIFICULTADES, type Dificultad, settings, setSetting, sideFov, COLOR_MODES, QUALITIES, HUD_SIZES, RANGES, TEXT_SIZES, type ColorMode, type HudSize, type Quality, type Settings, type TextSize } from "../settings";
import { padText } from "../padicons";
import { BIND_ORDER, DEFAULT_BINDS, DEFAULT_PAD, PAD_NAMES, PAD_ORDER } from "../input";
import { ASSIST_LEVELS, radialStick, type AssistLevel } from "../aimassist";
import { rarityPips, tone } from "../colorblind";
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

type RangeKey = keyof typeof RANGES;
const pct = (v: number) => `${Math.round(v * 100)}%`, times = (v: number) => `${v.toFixed(2)}×`;
/** Paso y texto de cada deslizador (el mismo al pintarlo y mientras se arrastra). */
const SLIDERS: Record<RangeKey, [step: number, text: (v: number) => string]> = {
  sensitivity: [0.05, times], adsSens: [0.05, times], zoomSens1: [0.05, times], zoomSens2: [0.05, times], zoomSens6: [0.05, times], padSens: [0.05, times], padAdsSens: [0.05, times],
  fov: [1, (v) => `${v}°<small>${t("set.fovSide", { d: sideFov(v, innerWidth / Math.max(1, innerHeight)) })}</small>`],
  volume: [0.05, pct], music: [0.05, pct], renderScale: [0.05, pct], screenShake: [0.05, pct], padDeadL: [0.02, pct], padDeadR: [0.02, pct],
};
const range = (k: RangeKey) => `<label class="row"><span>${t(`set.${k}`)}</span><input type="range" min="${RANGES[k][0]}" max="${RANGES[k][1]}" step="${SLIDERS[k][0]}" value="${settings[k]}" data-set="${k}"><output>${SLIDERS[k][1](settings[k])}</output></label>`;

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

  /** La partida que abre «Continuar», en una línea: nombre, créditos y armas. */
  private async lineaContinuar() {
    const b = this.el.querySelector<HTMLElement>('[data-menu="continue"]'); if (!b) return;
    const s = (await this.hooks.listSlots()).filter((x) => !x.empty && !x.error).sort((a, c) => (c.savedAt ?? "").localeCompare(a.savedAt ?? ""))[0];
    if (!s || !b.isConnected || b.querySelector("small")) return;
    const h = Math.floor((s.playSeconds ?? 0) / 3600), m = Math.floor((s.playSeconds ?? 0) / 60) % 60;
    b.insertAdjacentHTML("beforeend", `<small>${[s.name ? esc(s.name) : "", h ? `${h} h ${m} min` : `${m} min`, `${s.credits} ${t("unit.cr")}`, t("save.weapons", { n: s.weapons ?? 0 })].filter(Boolean).join(" · ")}</small>`);
  }

  render() {
    const pause = this.hooks.mode() === "pause";
    this.el.dataset.modo = pause ? "pausa" : "portada";
    $("start-ver").textContent = `v${VERSION} · ${t("ui.simBuild")}`;
    $("start-mode").textContent = pause ? t("ui.pause") : t("ui.simReady");
    const items: [string, string, boolean][] = pause
      ? [["play", t("ui.resume"), true], ["hub", t("ui.toHub"), !!this.hooks.canHub?.()], ["saves", t("ui.saves"), true], ["achievements", t("ach.title"), true], ["settings", t("ui.settings"), true], ["controls", t("ui.controls"), true], ["lang", `${t("ui.language")}: ${LANGS.find((l) => l.id === getLang())!.name}`, true], ["title", t("ui.toTitle"), true]]
      : [["continue", t("ui.continue"), this.hooks.hasSaves()], ["new", t("ui.newGame"), true], ["saves", t("ui.load"), true], ["settings", t("ui.settings"), true], ["controls", t("ui.controls"), true], ["lang", `${t("ui.language")}: ${LANGS.find((l) => l.id === getLang())!.name}`, true], ["quit", t("ui.quit"), this.hooks.canQuit()]];
    $("start-menu").innerHTML = items.filter(([, , show]) => show).map(([id, label]) => `<button type="button" class="mi ${this.panel === id ? "on" : ""}" data-menu="${id}"><span class="mi-t">${label}</span></button>`).join("");
    if (!pause) void this.lineaContinuar();
    const sub = $("start-sub");
    sub.dataset.panel = this.panel;
    if (this.panel === "show") {
      const w = this.hooks.current();
      sub.innerHTML = `<div class="showcase"><div class="viewport" id="start-view"></div><div class="showwait"><i></i><span>${t("ui.showcaseLoad")}</span></div><div class="showcap">${w ? `<em>${t("ui.enMano")}</em><span class="rar" style="color:${w.rarity.color}">${t(`rarity.${w.rarity.id}`)}</span><b style="color:${w.rarity.color}">${esc(w.customName || w.name)}</b>` : ""}</div></div>`;
      this.view.attach($("start-view")); this.view.autoSpin = true; this.view.showcase = true; this.view.zoom = 1.35;
      // El aviso «montando arma…» tapa el hueco hasta que el modelo entra en escena (o si no se pudo montar).
      const sc = sub.querySelector<HTMLElement>(".showcase");
      void this.view.show(w).then(() => sc?.classList.add("ready"), () => sc?.classList.add("ready"));
    } else if (this.panel === "settings") sub.innerHTML = this.settingsHTML();
    else if (this.panel === "controls") { sub.innerHTML = this.controlsHTML(); this.showSticks(); }
    else sub.innerHTML = this.savesHTML(pause);
    sub.insertAdjacentHTML("afterbegin", this.warnHTML());
    $("start-foot").innerHTML = keyHint("↑↓", "✚", t("ui.navigate")) + keyHint("Enter", "Ⓐ", t("ui.select")) + keyHint("Esc", "Ⓑ", t("ui.back"));
  }

  // ---------- Ajustes ----------
  private settingsHTML() {
    const s = settings;
    const QLABEL: Record<Quality, string> = { low: "set.quality.low", medium: "set.quality.medium", high: "set.quality.high", ultra: "set.quality.ultra" };
    const toggle = (k: keyof Settings) => `<div class="row"><span>${t(`set.${k}`)}</span><button type="button" class="tog ${s[k] ? "on" : ""}" data-tog="${k}">${s[k] ? t("ui.on") : t("ui.off")}</button></div>`;
    return `<h2>${t("ui.settings")}</h2><div class="settings">
      <div class="row"><span>${t("rd.difficulty")}</span><div class="seg">${DIFICULTADES.map((v) => `<button type="button" class="chip ${s.dificultad === v ? "on" : ""}" data-dificultad="${v}">${t(`rd.diff${v}`)}</button>`).join("")}</div></div><p class="note">${t(`rd.diffd${s.dificultad}`)}</p>
      ${range("sensitivity")}${range("fov")}
      ${range("volume")}${range("music")}
      <label class="row"><span>${t("set.playerName")}</span><input type="text" maxlength="18" data-name value="${esc(s.playerName ?? "")}" placeholder="${t("set.playerNameHint")}"></label>${toggle("botVoice")}
      <div class="row"><span>${t("ui.language")}</span><div class="seg">${LANGS.map((l) => `<button type="button" class="chip ${l.id === getLang() ? "on" : ""}" data-lang="${l.id}">${l.name}</button>`).join("")}</div></div>
      <h3>${t("set.access")}</h3>
      <div class="row"><span>${t("set.textSize")}</span><div class="seg">${TEXT_SIZES.map((v) => `<button type="button" class="chip ${s.textSize === v ? "on" : ""}" data-text="${v}">${pct(v)}</button>`).join("")}</div></div>
      <div class="row"><span>${t("set.hudSize")}</span><div class="seg">${HUD_SIZES.map((v) => `<button type="button" class="chip ${s.hudSize === v ? "on" : ""}" data-hudk="${v}">${pct(v)}</button>`).join("")}</div></div>
      <div class="row"><span>${t("set.colorblind")}</span><div class="seg">${COLOR_MODES.map((m) => `<button type="button" class="chip ${s.colorblind === m ? "on" : ""}" data-cbmode="${m}">${t(`set.cb.${m}`)}</button>`).join("")}</div></div>
      ${this.legendHTML()}
      ${range("screenShake")}${toggle("reduceFlash")}${toggle("goreReduced")}
      <h3>${t("set.screen")}</h3>
      <div class="row"><span>${t("set.quality")}</span><div class="seg">${QUALITIES.map((q) => `<button type="button" class="chip ${s.quality === q ? "on" : ""}" data-quality="${q}">${t(QLABEL[q])}</button>`).join("")}</div></div>
      ${range("renderScale")}${toggle("autoRes")}
      <div class="row"><span>${t("set.fpsMax")}</span><div class="seg">${FPS_MAX.map((v) => `<button type="button" class="chip ${s.fpsMax === v ? "on" : ""}" data-fpsmax="${v}">${v || t("set.fpsMax.no")}</button>`).join("")}</div></div>
      <div class="row"><span>${t("set.pixel")}</span><div class="seg">${PIXEL_LEVELS.map((p) => `<button type="button" class="chip ${p === pixelLevel() ? "on" : ""}" data-px="${p}">${p}</button>`).join("")}</div></div>
      ${toggle("damageNumbers")}${toggle("impactFx")}${toggle("hitArrows")}${toggle("minimap")}${toggle("objMarker")}${toggle("night")}${toggle("bloom")}${toggle("showFps")}
      <div class="row"><span>${t("set.bench")}</span><button type="button" class="chip" data-bench="1">${t("set.benchBtn")}</button></div>
      ${toggle("tips")}<div class="row"><span>${t("set.tipsAgain")}</span><button type="button" class="chip" data-tipsagain="1">${t("set.tipsAgainBtn")}</button></div>
      <h3>${t("set.devTitle")}</h3>${toggle("dev")}${s.dev ? toggle("sessionLog") : ""}
      ${s.dev ? `<p class="note">${t("set.devNote")}</p><div class="row dev-actions">${["lvl1", "lvl10", "cr", "modules", "armor", "gear", "acc", "open"].map((a) => `<button type="button" class="chip" data-dev="${a}">${t(`set.dev.${a}`)}</button>`).join("")}</div>` : ""}
      <p class="note">${t("set.saved")}</p></div>`;
  }
  /** Muestra de los colores con significado: se ve al momento qué cambia cada modo (con la misma marca que en el juego). */
  private legendHTML() {
    const mark = { foe: '<path d="M8 2 15 14H1z"/>', boss: '<path d="M8 1 15 14H1z"/><circle cx="8" cy="10" r="2.4" fill="#0a0c12"/>', ally: '<circle cx="8" cy="8" r="6"/>', goal: '<path d="M8 1 15 8 8 15 1 8z"/>' } as const;
    return `<div class="cblegend">${(["foe", "boss", "ally", "goal"] as const).map((k) => `<span style="color:${tone(k)}"><svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">${mark[k]}</svg>${t(`set.cb.${k}`)}</span>`).join("")}${(["comun", "poco", "rara", "epica", "legendaria"] as const).map((r) => `<span style="color:${tone(r)}">${rarityPips(r)}${t(`rarity.${r}`)}</span>`).join("")}</div>`;
  }
  private input(e: Event) {
    const el = e.target as HTMLInputElement;
    if (el.dataset.name != null) { setSetting("playerName", el.value.trim().slice(0, 18)); return; }
    const k = el.dataset.set as keyof Settings | undefined; if (!k) return;
    setSetting(k, Number(el.value) as never);
    const out = el.parentElement?.querySelector("output"); if (out) out.innerHTML = SLIDERS[k as RangeKey][1](Number(el.value));
    if (k === "padDeadL" || k === "padDeadR") this.showSticks();
  }

  // ---------- Controles ----------
  private waiting: string | null = null;
  private controlsHTML() {
    const kb: [string, string][] = [["WASD", "c.move"], ["Mouse", "c.look"], ["LMB / RMB", "c.fire"], ["R", "c.reload"], ["1 · 2 · Q · wheel", "c.swap"], ["Shift · Space", "c.sprint"], ["C · Ctrl", "c.crouch"], ["F", "c.inspect"], ["E", "c.use"], ["Tab", "c.inv"], ["Esc", "c.pause"], ["N · P · L", "c.toggles"]];
    const pad: [string, string][] = [["Sticks", "c.sticks"], ["View", "c.inv"], ["Start", "c.pause"], ["LB + RB", "c.super"], ["✚ · Ⓐ · Ⓑ", "c.menus.d"]];
    const dl = (rows: [string, string][]) => `<dl>${rows.map(([k, v]) => `<dt>${k}</dt><dd>${t(v)}</dd>`).join("")}</dl>`;
    const s = settings, tog = (k: keyof Settings) => `<div class="row"><span>${t(`set.${k}`)}</span><button type="button" class="tog ${s[k] ? "on" : ""}" data-tog="${k}">${s[k] ? t("set.toggleMode") : t("set.holdMode")}</button></div>`;
    const flip = (k: keyof Settings) => `<div class="row"><span>${t(`set.${k}`)}</span><button type="button" class="tog ${s[k] ? "on" : ""}" data-tog="${k}">${s[k] ? t("ui.on") : t("ui.off")}</button></div>`;
    const binds = { ...DEFAULT_BINDS, ...s.binds }, keyName = (c: string) => c.replace(/^Key/, "").replace(/^Digit/, "").replace("ShiftLeft", "Shift").replace("ControlLeft", "Ctrl").replace("Space", t("c.space"));
    const rows = BIND_ORDER.map((a) => `<div class="row"><span>${t(`bind.${a}`)}</span><button type="button" class="chip kb" data-bind="${a}">${this.waiting === a ? t("set.pressKey") : keyName(binds[a])}</button></div>`).join("");
    return `<h2>${t("ui.controls")}</h2><div class="settings">${tog("sprintToggle")}${tog("aimToggle")}${tog("crouchToggle")}${flip("invertY")}
      <h3>${t("set.aimSens")}</h3>${range("adsSens")}${range("zoomSens1")}${range("zoomSens2")}${range("zoomSens6")}<p class="note">${t("set.zoomNote")}</p>
      <h3>${t("set.pad")}</h3>${range("padSens")}${range("padAdsSens")}
      <div class="row"><span>${t("set.aimAssist")}</span><div class="seg">${ASSIST_LEVELS.map((v) => `<button type="button" class="chip ${s.aimAssist === v ? "on" : ""}" data-assist="${v}">${t(`set.assist.${v}`)}</button>`).join("")}</div></div><p class="note">${t("set.assistNote")}</p>
      ${flip("padRumble")}${flip("padCursor")}${range("padDeadL")}${range("padDeadR")}
      <div class="sticks">${(["L", "R"] as const).map((k) => `<div class="stick" data-stick="${k}"><i class="core"></i><i class="dot"></i></div>`).join("")}<p class="note" data-stickinfo></p></div></div>
      <h3>${t("set.binds")}</h3><div class="settings binds">${rows}<div class="row"><span></span><button type="button" class="chip" data-bindreset="1">${t("set.bindsReset")}</button></div></div>
      <h3>${t("set.padBinds")}</h3><div class="settings binds">${PAD_ORDER.map((a) => `<div class="row"><span>${t(`pbind.${a}`)}</span><button type="button" class="chip kb" data-pbind="${a}">${this.waiting === "pad:" + a ? t("set.pressButton") : padText(PAD_NAMES[{ ...DEFAULT_PAD, ...s.padBinds }[a]] ?? "?")}</button></div>`).join("")}<div class="row"><span></span><button type="button" class="chip" data-pbindreset="1">${t("set.bindsReset")}</button></div></div>
      <div class="ctrl"><div><h3>${t("ui.kbm")}</h3>${dl(kb)}</div><div><h3>${t("ui.pad")}</h3>${dl(pad)}</div></div>`;
  }

  /** Sticks en directo (Controles): cuadro = recorrido, zona oscura = zona muerta, punto = dónde está el stick ahora. */
  private axes: readonly number[] | null = null;
  sticks(axes: readonly number[] | null) { this.axes = axes; if (this.panel === "controls" && this.isOpen) this.showSticks(); }
  private showSticks() {
    const box = this.el.querySelector<HTMLElement>(".sticks"); if (!box) return;
    box.classList.toggle("off", !this.axes);
    const read: string[] = [];
    (["L", "R"] as const).forEach((k, i) => {
      const el = box.querySelector<HTMLElement>(`[data-stick="${k}"]`)!, dead = i ? settings.padDeadR : settings.padDeadL, x = this.axes?.[i * 2] ?? 0, y = this.axes?.[i * 2 + 1] ?? 0;
      const live = radialStick(x, y, dead).n > 0;
      el.style.setProperty("--dead", `${dead * 100}%`); el.style.setProperty("--x", `${50 + x * 50}%`); el.style.setProperty("--y", `${50 + y * 50}%`);
      el.classList.toggle("live", live);
      read.push(`${t(`set.stick${k}`)}: ${pct(Math.min(1, Math.hypot(x, y)))} · ${t(live ? "set.stickOn" : "set.stickOff")}`);
    });
    const text = this.axes ? read.join("\n") : t("set.stickNone"), info = box.querySelector("[data-stickinfo]")!;
    if (info.textContent !== text) info.textContent = text;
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
    const cb = target.closest<HTMLElement>("[data-cbmode]")?.dataset.cbmode as ColorMode | undefined;
    if (cb) { setSetting("colorblind", cb); this.render(); this.el.querySelector<HTMLElement>(`[data-cbmode="${cb}"]`)?.focus(); return; }
    const tx = target.closest<HTMLElement>("[data-text]");
    if (tx) { const v = Number(tx.dataset.text) as TextSize; setSetting("textSize", v); this.render(); const n = this.el.querySelector<HTMLElement>(`[data-text="${v}"]`); n?.focus(); n?.scrollIntoView({ block: "nearest" }); return; }
    const df = target.closest<HTMLElement>("[data-dificultad]")?.dataset.dificultad;
    if (df) { setSetting("dificultad", Number(df) as Dificultad); this.render(); this.el.querySelector<HTMLElement>(`[data-dificultad="${df}"]`)?.focus(); return; }
    const as = target.closest<HTMLElement>("[data-assist]")?.dataset.assist as AssistLevel | undefined;
    if (as) { setSetting("aimAssist", as); this.render(); const n = this.el.querySelector<HTMLElement>(`[data-assist="${as}"]`); n?.focus(); n?.scrollIntoView({ block: "nearest" }); return; }
    const hk = target.closest<HTMLElement>("[data-hudk]");
    if (hk) { const v = Number(hk.dataset.hudk) as HudSize; setSetting("hudSize", v); this.render(); const n = this.el.querySelector<HTMLElement>(`[data-hudk="${v}"]`); n?.focus(); n?.scrollIntoView({ block: "nearest" }); return; }
    const fm = target.closest<HTMLElement>("[data-fpsmax]");
    if (fm) { const v = Number(fm.dataset.fpsmax) as FpsMax; setSetting("fpsMax", v); this.render(); const n = this.el.querySelector<HTMLElement>(`[data-fpsmax="${v}"]`); n?.focus(); n?.scrollIntoView({ block: "nearest" }); return; }
    if (target.closest("[data-bench]")) { if (this.hooks.mode() === "pause") this.hooks.play(); dispatchEvent(new Event("pp:bench")); return; }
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
