// Barras de jefe en pantalla (#bossbar): como mucho 2 a la vista; el resto visible se resume en una línea «+N».
// Lógica pura y sin DOM al cargar (dummies.ts toca `document` en el arranque: por eso esto va aparte y es testeable).

/** Barras de jefe a la vista: como mucho 2 (en orden de creación); las demás que quieran verse se cuentan para el
 *  «+N», para no tapar media pantalla cuando hay varios jefes. */
export function bossBarLayout(wanted: readonly boolean[]): { shown: boolean[]; extra: number } {
  let slots = 2, extra = 0;
  const shown = wanted.map((w) => { if (!w) return false; if (slots > 0) { slots--; return true; } extra++; return false; });
  return { shown, extra };
}

/** Aplica bossBarLayout a los `.hpbar.boss` del contenedor (su deseo va en dataset.want) y mantiene una sola
 *  línea `.bossmore` («+N») al final. */
export function layoutBossBars(container: HTMLElement) {
  const bars = [...container.querySelectorAll<HTMLElement>(".hpbar.boss")];
  const { shown, extra } = bossBarLayout(bars.map((b) => b.dataset.want === "1"));
  bars.forEach((b, i) => { b.style.display = shown[i] ? "" : "none"; });
  let more = container.querySelector<HTMLElement>(".bossmore");
  if (!more) { more = document.createElement("div"); more.className = "bossmore"; }
  more.hidden = extra === 0;
  if (extra > 0) { more.textContent = `+${extra}`; if (container.lastElementChild !== more) container.appendChild(more); }
}
