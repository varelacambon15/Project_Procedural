// Zonas de tensión (encargo 82): regla CENTRALIZADA de lo que cuesta morir y de las recompensas mejoradas.
// Solo Incursión ('raid') y Ascensor ('elevator', encargo 81) son zonas de tensión. Into the ProcNet,
// Supervivencia, Defensa del núcleo y el campo de tiro NO lo son: allí morir solo cuesta la regla general de
// créditos, sin perder objetos ni mostrar el aviso. El hack tiene además su propia regla de «datos» (DEATH_LOSS
// en hackgen.ts): es una penalización de botín aún no cobrado, distinta de esta, y NO convierte al ProcNet en
// zona de tensión (no se apilan ambas al morir dentro del hack).
import { t } from "../i18n";
import { audio, cueOut } from "./audio";
import type { Item } from "./inventory";
import type { RarityId } from "../weapons/types";

/** Identificadores de las dos únicas zonas de tensión. 'elevator' se reserva para el encargo 81. */
export const TENSION_MODES = ["raid", "elevator"] as const;
export type TensionMode = (typeof TENSION_MODES)[number];
export function isTensionMode(mode: string | null | undefined): mode is TensionMode {
  return !!mode && (TENSION_MODES as readonly string[]).includes(mode);
}

// ---------------------------------------------------------------------------------------------------------------
// Dinero: 15 % de los créditos, mínimo 50 y máximo 5.000; el saldo nunca baja de 0 (si tienes menos de 50,
// pierdes lo que tienes). Se aplica en TODOS los modos (en el hack se suma a DEATH_LOSS, que es de datos sin cobrar).
export const DEATH_CREDIT_RATE = 0.15;
export const DEATH_CREDIT_MIN = 50;
export const DEATH_CREDIT_MAX = 5000;
export function deathCreditLoss(credits: number): number {
  if (!Number.isFinite(credits) || credits <= 0) return 0;
  const cut = Math.max(DEATH_CREDIT_MIN, Math.min(DEATH_CREDIT_MAX, Math.round(credits * DEATH_CREDIT_RATE)));
  return Math.min(Math.floor(credits), cut);
}

// ---------------------------------------------------------------------------------------------------------------
// Recompensas compensan el riesgo: +50 % de créditos y +1 nivel de rareza en el 25 % del botín (de épica a
// legendaria eso aumenta la probabilidad de legendaria; una legendaria se queda en legendaria).
export const TENSION_CREDIT_MULT = 1.5;
export const TENSION_RARITY_UP_CHANCE = 0.25;
const RARITY_ORDER: readonly RarityId[] = ["comun", "poco", "rara", "epica", "legendaria"];
export function tensionCredits(credits: number, mode: string | null | undefined): number {
  return isTensionMode(mode) ? Math.round(credits * TENSION_CREDIT_MULT) : credits;
}
/** `roll` es un aleatorio en [0, 1); se pasa desde fuera para poder decidir con el RNG de la partida. */
export function tensionLootRarity(rarity: RarityId, roll: number, mode: string | null | undefined): RarityId {
  if (!isTensionMode(mode) || roll < 0 || roll >= TENSION_RARITY_UP_CHANCE) return rarity;
  const i = RARITY_ORDER.indexOf(rarity);
  return RARITY_ORDER[Math.min(RARITY_ORDER.length - 1, Math.max(0, i) + 1)];
}

// ---------------------------------------------------------------------------------------------------------------
// Pérdida de objetos: SOLO lo que se lleva en la mochila (`pack`). Se conservan siempre las armas de las ranuras
// (`equip`), el almacén del hall (`storage`) y todo lo demás que se lleva equipado (armadura, equipamiento,
// granadas, MP3). Las legendarias garantizadas de jefe de la campaña, marcadas al entregarlas, también se conservan.
type MarkedSpec = { bossGuaranteed?: boolean };
export interface InventoryLike {
  equip: readonly (Item | null)[];
  pack: readonly (Item | null)[];
  storage: readonly (Item | null)[];
}
export interface LostSlot { index: number; item: Item }
export interface TensionLoss { lost: LostSlot[]; kept: LostSlot[] }

/** Marca la legendaria garantizada de un jefe de campaña (el marcador viaja con la spec, así sobrevive al guardado). */
export function markBossLegendary(item: Item): Item {
  if (item.spec.rarity.id === "legendaria") (item.spec as MarkedSpec).bossGuaranteed = true;
  return item;
}
export function isBossLegendary(item: Item): boolean {
  return (item.spec as MarkedSpec).bossGuaranteed === true;
}
/** Devuelve qué se perdería al caer en zona de tensión, sin modificar el inventario. */
export function tensionLoss(inv: InventoryLike): TensionLoss {
  const lost: LostSlot[] = [], kept: LostSlot[] = [];
  inv.pack.forEach((item, index) => {
    if (!item) return;
    (isBossLegendary(item) ? kept : lost).push({ index, item });
  });
  return { lost, kept };
}
/** Número de objetos en riesgo (para el HUD y el aviso de entrada). */
export const tensionRisk = (inv: InventoryLike) => tensionLoss(inv).lost.length;

// ---------------------------------------------------------------------------------------------------------------
// Aviso de entrada: overlay propio, centrado-alto, NO bloqueante (pointer-events: none, no cambia el estado del
// juego). Calavera dibujada en SVG por código, entrada con barrido/glitch SIM, sonido grave sintetizado y fundido.
const WARNING_MS = 4000;
let styleInjected = false;
let warningEl: HTMLElement | null = null;
let hideTimer: ReturnType<typeof setTimeout> | null = null;
let removeTimer: ReturnType<typeof setTimeout> | null = null;

const SKULL_SVG = `<svg class="tension-skull" viewBox="0 0 120 120" aria-hidden="true">
  <defs>
    <g id="tsk">
      <path d="M47 7 60 0.5 108 28V92L73 112M47 112 12 92V28L34 15" fill="none" stroke="#ff6a3c" stroke-width="3.5"/>
      <path d="M55 8 60 5.5 66 9M55 114 60 117 65 114" fill="none" stroke="#ff6a3c" stroke-width="3.5"/>
      <path fill="#ece3d0" fill-rule="evenodd" d="M60 17 80 22 92 35 95 52 91 66 94 72 90 78 80 79 78 94 71 101H49L42 94 40 79 30 78 26 72 29 66 25 52 28 35 40 22ZM33 49 55 60 52 70 41 71 34 64ZM87 49 65 60 68 70 79 71 86 64ZM60 68 67 81 61.5 79 60 82 58.5 79 53 81ZM49 87H52V101H49ZM58.5 88H61.5V101H58.5ZM68 87H71V101H68Z"/>
      <path fill="#000" opacity=".22" d="M60 17 80 22 92 35 95 52 91 66 94 72 90 78 80 79 78 94 71 101H60V82L61.5 79 67 81 60 68ZM87 49 65 60 68 70 79 71 86 64Z"/>
      <path d="M30 44 56 57 60 55 64 57 90 44" fill="none" stroke="#14100e" stroke-width="3"/>
      <path d="M71 19 66 29 73 35 68 45" fill="none" stroke="#14100e" stroke-width="2"/>
      <path d="M42 79 50 85 70 85 78 79" fill="none" stroke="#14100e" stroke-width="2"/>
    </g>
    <clipPath id="tsa"><path d="M0 0H120V38H0ZM0 45H120V76H0ZM0 82H120V120H0Z"/></clipPath>
    <clipPath id="tsb"><rect y="38" width="120" height="7"/></clipPath>
    <clipPath id="tsc"><rect y="76" width="120" height="6"/></clipPath>
  </defs>
  <use href="#tsk" clip-path="url(#tsa)"/>
  <g class="ts-g1"><use href="#tsk" clip-path="url(#tsb)" transform="translate(6 0)"/></g>
  <g class="ts-g2"><use href="#tsk" clip-path="url(#tsc)" transform="translate(-5 0)"/></g>
  <g class="ts-px" fill="#ff6a3c">
    <path d="M113 38h6v6h-6zM112 52h3v3h-3zM116 62h4v4h-4zM1 70h5v5H1zM6 80h3v3H6z"/>
    <path fill="#35e0ff" d="M112 46h4v4h-4zM0 44h4v4H0zM5 36h3v3H5zM113 74h3v3h-3z"/>
  </g>
</svg>`;

function injectStyle() {
  if (styleInjected || typeof document === "undefined") return;
  styleInjected = true;
  const st = document.createElement("style");
  st.id = "tension-style";
  st.textContent = `.tension-warning{position:fixed;inset:0;z-index:50;pointer-events:none;display:flex;justify-content:center;align-items:flex-start;opacity:0;transition:opacity .45s}
.tension-warning.show{opacity:1}
.tension-warning.out{opacity:0}
.tension-card{margin-top:19vh;box-sizing:border-box;width:min(92vw,720px);padding:14px 22px 16px;text-align:center;font-family:var(--display);color:#f4ede0;background:linear-gradient(180deg,rgba(8,10,12,.94),rgba(8,10,12,.86));border:1px solid rgba(255,105,56,.6);box-shadow:0 12px 40px rgba(0,0,0,.7);text-shadow:0 0 18px rgba(255,75,45,.6),0 2px 4px #000;animation:tensionIn .55s steps(6,end) both}
.tension-skull{width:112px;height:auto;display:block;margin:0 auto 6px;filter:drop-shadow(-2.5px 0 0 rgba(53,224,255,.8)) drop-shadow(2.5px 0 0 rgba(255,45,85,.8));-webkit-mask-image:repeating-linear-gradient(180deg,#000 0 2px,rgba(0,0,0,.5) 2px 3px);mask-image:repeating-linear-gradient(180deg,#000 0 2px,rgba(0,0,0,.5) 2px 3px)}
.ts-g1{animation:tsGlitch 1.3s steps(1,end) infinite}
.ts-g2{animation:tsGlitch 1.3s steps(1,end) -.55s infinite}
.ts-px{animation:tsPix 1.3s steps(2,end) infinite}
@keyframes tsGlitch{0%,62%{transform:none}68%{transform:translateX(-9px)}76%{transform:translateX(4px)}84%,100%{transform:none}}
@keyframes tsPix{0%,100%{transform:none}50%{transform:translateY(-2px)}}
body:has(.tension-warning) #toast{top:auto!important;bottom:17vh!important}
.tension-card b{display:block;font-size:calc(clamp(26px,5vw,56px) * var(--txg, 1));letter-spacing:.16em;color:#ff6a3c}
.tension-card span{display:block;font-size:calc(clamp(12px,1.7vw,16px) * var(--tx, 1));letter-spacing:.06em;margin-top:4px;color:#ece6da}
.tension-card i{display:block;font-size:calc(12px * var(--tx, 1));margin-top:8px;color:#ffb08c;letter-spacing:.04em}
@keyframes tensionIn{0%{opacity:0;transform:translateY(-14px) scaleX(1.08);filter:brightness(2.4)}35%{opacity:1;transform:translateY(2px) scaleX(.96)}60%{transform:translateX(-4px)}80%{transform:translateX(3px)}100%{opacity:1;transform:none;filter:none}}
@media(max-height:520px){.tension-card{margin-top:13vh}.tension-skull{width:74px}}`;
  document.head.appendChild(st);
}

/** Sonido grave propio (sintetizado, sin assets nuevos; respeta el volumen general por `out()`). */
export function playTensionSound() {
  try {
    const a = audio(), now = a.currentTime;
    [110, 55].forEach((hz, i) => {
      const o = a.createOscillator(), g = a.createGain();
      o.type = i ? "sine" : "triangle";
      o.frequency.setValueAtTime(hz, now);
      o.frequency.exponentialRampToValueAtTime(hz * 0.45, now + 1.05);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(i ? 0.075 : 0.035, now + 0.09);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 1.15);
      o.connect(g); g.connect(cueOut()); o.start(now); o.stop(now + 1.2);
    });
  } catch { /* sin audio */ }
}

/** Muestra el aviso ~4 s al entrar en zona de tensión; no bloquea el control ni la mira. */
export function showTensionWarning(risk = 0): void {
  if (typeof document === "undefined") return;
  hideTensionWarning();
  injectStyle();
  const el = document.createElement("div");
  el.className = "tension-warning hud";
  el.setAttribute("aria-hidden", "true");
  el.innerHTML = `<div class="tension-card">${SKULL_SVG}<b>${t("tension.title")}</b><span>${t("tension.warning")}</span>${risk ? `<i>${t("tension.risk", { n: risk })}</i>` : ""}</div>`;
  document.body.appendChild(el);
  warningEl = el;
  requestAnimationFrame(() => el.classList.add("show"));
  hideTimer = setTimeout(() => {
    el.classList.add("out");
    removeTimer = setTimeout(() => { el.remove(); if (warningEl === el) warningEl = null; }, 500);
  }, WARNING_MS);
}

export function hideTensionWarning() {
  if (hideTimer) clearTimeout(hideTimer);
  if (removeTimer) clearTimeout(removeTimer);
  hideTimer = removeTimer = null;
  warningEl?.remove();
  warningEl = null;
}
