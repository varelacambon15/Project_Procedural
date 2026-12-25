// Zonas de tensión (encargo 82): regla CENTRALIZADA de lo que cuesta morir y de las recompensas mejoradas.
// Solo Incursión ('raid') y Ascensor ('elevator', encargo 81) son zonas de tensión. Into the ProcNet,
// Supervivencia, Defensa del núcleo y el campo de tiro NO lo son: allí morir solo cuesta la regla general de
// créditos, sin perder objetos ni mostrar el aviso. El hack tiene además su propia regla de «datos» (DEATH_LOSS
// en hackgen.ts): es una penalización de botín aún no cobrado, distinta de esta, y NO convierte al ProcNet en
// zona de tensión (no se apilan ambas al morir dentro del hack).
import { materia, resuena } from "./materia";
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
    <linearGradient id="tkc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f1e8d5"/><stop offset=".5" stop-color="#cfc2a8"/><stop offset="1" stop-color="#8a7a66"/></linearGradient>
    <linearGradient id="tkj" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7d6e5c"/><stop offset="1" stop-color="#c2b498"/></linearGradient>
    <radialGradient id="tke" cx=".62" cy=".55" r=".6"><stop offset="0" stop-color="#5c1208"/><stop offset=".55" stop-color="#260705"/><stop offset="1" stop-color="#060304"/></radialGradient>
    <g id="tsk"><path d="M47 7 60 0.5 108 28V92L73 112M47 112 12 92V28L34 15" fill="none" stroke="#ff6a3c" stroke-width="3.5"/><path d="M102 50V70M18 50V70" stroke="#ff6a3c" stroke-width="1.6" opacity=".7"/><path d="M39 75 L39.5 85 C41 94 45 101 50.5 106 L60 108 L60 91 L46.5 89 L43.5 80 Z" fill="url(#tkj)"/><path d="M81 75L80.5 85C79 94 75 101 69.5 106L60 108L60 91L73.5 89L76.5 80Z" fill="url(#tkj)"/><path d="M46.5 83.5 L45.6 90 L47.4 97.6 L51.5 98.6 L68.5 98.6 L72.6 97.6 L74.4 90 L73.5 83.5 Z" fill="#0a0605"/><path d="M60 12 C46 12 34 19 31 32 C29.5 41 31 48 34.5 53 L32 60 C31 65 33 69 38 71 L43 74 L45.5 86 L60 88 Z" fill="url(#tkc)"/><path d="M60 12C74 12 86 19 89 32C90.5 41 89 48 85.5 53L88 60C89 65 87 69 82 71L77 74L74.5 86L60 88Z" fill="url(#tkc)"/><path d="M32 31 C30.5 40 32 48 35.5 52.5 L39 48 C36.5 43 36 37 37.5 30 Z" fill="#1b1211" opacity=".38"/><path d="M88 31C89.5 40 88 48 84.5 52.5L81 48C83.5 43 84 37 82.5 30Z" fill="#1b1211" opacity=".38"/><path d="M34.5 64 L42.5 71 L46.5 79 L46 85 L42.5 75 L37 71 Z" fill="#120b0a" opacity=".6"/><path d="M85.5 64L77.5 71L73.5 79L74 85L77.5 75L83 71Z" fill="#120b0a" opacity=".6"/><path d="M69 13.5 C80 16 86.5 22 88.6 32 C90 41 89 48 85.5 53 L88 60 C89 65 87 69 82 71 L77 74 L74.5 86 L66 87.5 L68 79 L64 71 L67.5 57 L64.5 46 L69 35 L66 23 Z" fill="#000" opacity=".26"/><path d="M37 50 C41 47 49 49.5 55 55.5 C56 60 54.5 64 51.5 67 C47 70.5 40.5 69.5 37.3 65 C34.8 60.5 34.8 53.5 37 50 Z" fill="#060304"/><path d="M83 50C79 47 71 49.5 65 55.5C64 60 65.5 64 68.5 67C73 70.5 79.5 69.5 82.7 65C85.2 60.5 85.2 53.5 83 50Z" fill="#060304"/><path d="M40 55 C43.5 53 49 55 52 59 C52 62 50 65 47 66 C43 66.5 40 64.5 39 61 C38.5 58.5 38.8 56.5 40 55 Z" fill="url(#tke)"/><path d="M80 55C76.5 53 71 55 68 59C68 62 70 65 73 66C77 66.5 80 64.5 81 61C81.5 58.5 81.2 56.5 80 55Z" fill="url(#tke)"/><path d="M34.8 49.5 C39.5 44.5 49 46.5 56.8 54 L56 56.5 C49 50 41.5 47.5 36.2 50.8 Z" fill="#f3ead8" opacity=".6"/><path d="M85.2 49.5C80.5 44.5 71 46.5 63.2 54L64 56.5C71 50 78.5 47.5 83.8 50.8Z" fill="#f3ead8" opacity=".6"/><g class="ts-eye"><path d="M46 59.6 L48.4 59.6 L48.4 62 L46 62 Z" fill="#e2401f"/><path d="M74 59.6L71.6 59.6L71.6 62L74 62Z" fill="#e2401f"/></g><path d="M60 63 L63 69 L65 76 L61.8 74.6 L60 77 L58.2 74.6 L55 76.2 L57.2 68.4 Z" fill="#060304"/><path d="M46.93 84.8 L49.06 84.8 L49.4 87.8 L49.06 90.8 L46.93 90.56 L46.6 87.8 Z" fill="#8d7d5d" stroke="#0c0707" stroke-width=".8"/><path d="M49.67 84.4 L52.02 84.4 L52.4 87.6 L52.02 90.8 L49.67 90.54 L49.3 87.6 Z" fill="#ab9c7b" stroke="#0c0707" stroke-width=".8"/><path d="M52.73 84 L55.46 84 L55.9 87.4 L55.46 90.8 L52.73 90.52 L52.3 87.4 Z" fill="#cbbd9f" stroke="#0c0707" stroke-width=".8"/><path d="M56.38 83.8 L59.42 83.8 L59.9 87.5 L59.42 91.2 L56.38 90.90 L55.9 87.5 Z" fill="#e0d4bb" stroke="#0c0707" stroke-width=".8"/><path d="M60.48 83.8 L63.52 83.8 L64 87.3 L63.52 90.8 L60.48 90.52 L60 87.3 Z" fill="#cfc1a5" stroke="#0c0707" stroke-width=".8"/><path d="M64.53 84 L67.26 84 L67.7 87.4 L67.26 90.8 L64.53 90.52 L64.1 87.4 Z" fill="#b7a888" stroke="#0c0707" stroke-width=".8"/><path d="M67.97 84.4 L70.32 84.4 L70.7 87.5 L70.32 90.6 L67.97 90.35 L67.6 87.5 Z" fill="#98886a" stroke="#0c0707" stroke-width=".8"/><path d="M70.93 84.8 L73.06 84.8 L73.4 87.7 L73.06 90.6 L70.93 90.36 L70.6 87.7 Z" fill="#7d6e50" stroke="#0c0707" stroke-width=".8"/><path d="M48.13 97.4 L50.26 97.4 L50.6 94.7 L50.26 92 L48.13 92.21 L47.8 94.7 Z" fill="#83744f" stroke="#0c0707" stroke-width=".8"/><path d="M50.86 98 L53.14 98 L53.5 95 L53.14 92 L50.86 92.24 L50.5 95 Z" fill="#9d8d6c" stroke="#0c0707" stroke-width=".8"/><path d="M53.78 98.4 L56.21 98.4 L56.6 95.3 L56.21 92.2 L53.78 92.44 L53.4 95.3 Z" fill="#b3a584" stroke="#0c0707" stroke-width=".8"/><path d="M56.99 98.6 L59.50 98.6 L59.9 95.6 L59.50 92.6 L56.99 92.84 L56.6 95.6 Z" fill="#c0b293" stroke="#0c0707" stroke-width=".8"/><path d="M60.39 98.6 L62.90 98.6 L63.3 95.5 L62.90 92.4 L60.39 92.64 L60 95.5 Z" fill="#b3a584" stroke="#0c0707" stroke-width=".8"/><path d="M63.78 98.4 L66.21 98.4 L66.6 95.4 L66.21 92.4 L63.78 92.64 L63.4 95.4 Z" fill="#9d8d6c" stroke="#0c0707" stroke-width=".8"/><path d="M66.86 98 L69.14 98 L69.5 95 L69.14 92 L66.86 92.24 L66.5 95 Z" fill="#897a59" stroke="#0c0707" stroke-width=".8"/><path d="M69.73 97.4 L71.86 97.4 L72.2 94.7 L71.86 92 L69.73 92.21 L69.4 94.7 Z" fill="#6f6143" stroke="#0c0707" stroke-width=".8"/><path d="M80 21 L74 27 L76.5 33.5 L70.5 39 L72 45" fill="none" stroke="#0a0505" stroke-width="1.5" stroke-linejoin="bevel"/><path d="M79 16.5 L87 23.5 L89 31 L85 30 L83.5 26 L79.5 24.5 L80 20 Z" fill="#060304"/></g>
    <clipPath id="tsa"><path d="M0 0H120V30H0ZM0 36H120V76H0ZM0 82H120V120H0Z"/></clipPath>
    <clipPath id="tsb"><rect y="30" width="120" height="6"/></clipPath>
    <clipPath id="tsc"><rect y="76" width="120" height="6"/></clipPath>
  </defs>
  <use href="#tsk" clip-path="url(#tsa)"/>
  <g class="ts-g1"><use href="#tsk" clip-path="url(#tsb)" transform="translate(6 0)"/></g>
  <g class="ts-g2"><use href="#tsk" clip-path="url(#tsc)" transform="translate(-5 0)"/></g>
  <g class="ts-px" fill="#d9cdb4"><path d="M91 17h3.4v3.4H91zM96 12h2.4v2.4H96zM95 22h2.6v2.6H95zM88 11h2v2h-2z"/></g>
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
.tension-skull{width:124px;height:auto;display:block;margin:0 auto 6px;filter:drop-shadow(-2.5px 0 0 rgba(53,224,255,.8)) drop-shadow(2.5px 0 0 rgba(255,45,85,.8));-webkit-mask-image:repeating-linear-gradient(180deg,#000 0 2px,rgba(0,0,0,.5) 2px 3px);mask-image:repeating-linear-gradient(180deg,#000 0 2px,rgba(0,0,0,.5) 2px 3px)}
.ts-g1{animation:tsGlitch 1.3s steps(1,end) infinite}
.ts-g2{animation:tsGlitch 1.3s steps(1,end) -.55s infinite}
.ts-eye{animation:tsEye 2.6s ease-in-out infinite}
@keyframes tsEye{0%,100%{opacity:1}45%{opacity:.5}55%{opacity:.5}}
.ts-px{animation:tsPix 1.3s steps(2,end) infinite}
@keyframes tsGlitch{0%,62%{transform:none}68%{transform:translateX(-9px)}76%{transform:translateX(4px)}84%,100%{transform:none}}
@keyframes tsPix{0%,100%{transform:none}50%{transform:translateY(-2px)}}
body:has(.tension-warning) #toast{top:auto!important;bottom:17vh!important}
.tension-card b{display:block;font-size:calc(clamp(26px,5vw,56px) * var(--txg, 1));letter-spacing:.16em;color:#ff6a3c}
.tension-card span{display:block;font-size:calc(clamp(12px,1.7vw,16px) * var(--tx, 1));letter-spacing:.06em;margin-top:4px;color:#ece6da}
.tension-card i{display:block;font-size:calc(12px * var(--tx, 1));margin-top:8px;color:#ffb08c;letter-spacing:.04em}
@keyframes tensionIn{0%{opacity:0;transform:translateY(-14px) scaleX(1.08);filter:brightness(2.4)}35%{opacity:1;transform:translateY(2px) scaleX(.96)}60%{transform:translateX(-4px)}80%{transform:translateX(3px)}100%{opacity:1;transform:none;filter:none}}
@media(max-height:520px){.tension-card{margin-top:13vh}.tension-skull{width:84px}}`;
  document.head.appendChild(st);
}

/** Sonido grave propio (sintetizado, sin assets nuevos; respeta el volumen general por `out()`). */
export function playTensionSound() {
  try {
    const a = audio(), now = a.currentTime;
    materia(a, cueOut(), "nucleo", 0.42, 0.85); resuena(a, cueOut(), 120, 48, now, 1.2, 0.1, 4);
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
