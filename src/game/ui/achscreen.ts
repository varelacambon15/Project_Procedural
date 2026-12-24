// Pantalla del registro de logros: medallero por categorías con contador, barra hasta el siguiente grado y cobro.
import { getLang, t } from "../../i18n";
import { ACHS, CATS, GRADES, MASTERY, MEDALS, PRIZE, FAR, medals, pending, value, type Ach, type AchState, type Snapshot } from "../achievements";
import { keyHint } from "./common";

const n = (v: number) => v.toLocaleString(getLang() === "es" ? "es-ES" : "en-GB");
/** Medalla: cinta, disco con canto y estrella; apagada hasta el primer grado. */
const medal = (g: number) => `<svg class="ach-medal g${g}" viewBox="0 0 40 48" aria-hidden="true"><path class="rb" d="M10 0h8l4 17-8 3zM30 0h-8l-4 17 8 3z"/><circle class="rim" cx="20" cy="31" r="15"/><circle class="disc" cx="20" cy="31" r="11.5"/><path class="star" d="M20 22.5l2.6 5.5 6 .8-4.4 4.2 1.1 6-5.3-2.9-5.3 2.9 1.1-6-4.4-4.2 6-.8z"/></svg>`;

function card(s: AchState, a: Ach, snap: Snapshot) {
  const g = s.got[a.id] ?? 0, v = value(s, a, snap), full = g >= 3, goal = a.goals[Math.min(g, 2)], pct = full ? 100 : Math.min(100, Math.round((v / goal) * 100));
  const pips = GRADES.map((k, i) => `<i class="${i < g ? k : ""}" title="${t(`ach.g.${k}`)}: ${n(a.goals[i])}"></i>`).join("");
  return `<div class="ach${full ? " full" : ""}${g > (s.paid[a.id] ?? 0) ? " due" : ""}">${medal(g)}<div class="ach-t"><b>${t(`ach.${a.id}`)}</b><span>${t(`ach.${a.id}.d`, { n: n(goal), m: MASTERY, d: FAR })}</span>
    <div class="ach-p"><span class="ct-bar"><i style="width:${pct}%"></i></span><em>${n(Math.min(v, full ? v : goal))}${full ? "" : ` / ${n(goal)}`}</em></div></div>
    <div class="ach-r"><span class="ach-pips">${pips}</span><span>${full ? t("ach.full") : `${PRIZE[g as 0 | 1 | 2]} CR`}</span></div></div>`;
}

export function achievementsHTML(s: AchState, snap: Snapshot, credits: number): string {
  const due = pending(s), got = medals(s);
  return `<div class="term"><header class="termbar"><span class="sim">SIM//</span><h1>${t("ach.title")}</h1><span class="credits">${n(credits)} CR</span><button type="button" class="btn ghost sm" data-close="1">${t("ui.back")}</button></header>
    <div class="ach-body"><div class="ach-top panel"><div class="ach-sum"><b>${got}</b><span>${t("ach.of", { n: MEDALS })}</span><span class="ct-bar"><i style="width:${Math.round((got / MEDALS) * 100)}%"></i></span></div>
      <button type="button" class="btn" data-achclaim="1" ${due.n ? "" : "disabled"}>${due.n ? t("ach.claim", { n: due.n, c: n(due.credits) }) : t("ach.none")}</button></div>
    <div class="ct-scroll">${CATS.map((c) => `<section class="panel ach-cat" tabindex="0"><h2>${t(`ach.c.${c}`)}</h2><div class="ach-grid">${ACHS.filter((a) => a.cat === c).map((a) => card(s, a, snap)).join("")}</div></section>`).join("")}</div></div><footer class="foot">${keyHint("↑↓", "✚", t("ui.navigate")) + keyHint("Enter", "Ⓐ", t("ui.select")) + keyHint("Esc", "Ⓑ", t("ui.back"))}</footer></div>`;
}
