// E36-5: conservar el desplazamiento y el foco al rehacer un menú con innerHTML. El inventario se redibuja entero en
// cada cambio (inv.onChange, subir de nivel, cada clic) y sus paneles con scroll volvían arriba: «sube y baja solo».

/** Lo mínimo que hace falta de un elemento con scroll (en los tests vale un objeto suelto). */
export interface ScrollBox { scrollTop: number }

/** Redibuja con `redraw` y devuelve a cada caja su desplazamiento de antes (por orden). Si `same` es falso (otra
 *  pestaña, otro contenido), no restaura nada. */
export function keepScroll(boxes: () => ArrayLike<ScrollBox>, redraw: () => void, same = true): void {
  const before = Array.from(boxes(), (b) => b.scrollTop);
  redraw();
  if (!same) return;
  const after = boxes();
  for (let i = 0; i < Math.min(before.length, after.length); i++) if (before[i]) after[i].scrollTop = before[i];
}

/** Atributos que identifican un elemento del inventario (loseta, pestaña, pieza, botón…), por orden de preferencia. */
const IDS = ["data-uid", "data-tab", "data-armor", "data-gd", "data-gdeq", "data-skill", "data-branch", "data-skraise", "data-super", "data-act", "data-rar", "data-cyc"];
/** Selector que vuelve a encontrar un elemento tras redibujar: su etiqueta y el atributo `data-*` que lo identifica
 *  (uno de IDS o, si no, el primero que tenga). Null si no tiene ninguno. */
export function focusKey(el: { tagName: string; attributes: ArrayLike<{ name: string; value: string }> } | null): string | null {
  if (!el) return null;
  const attrs = Array.from(el.attributes).filter((a) => a.name.startsWith("data-"));
  const a = IDS.map((n) => attrs.find((x) => x.name === n)).find(Boolean) ?? attrs[0];
  return a ? `${el.tagName.toLowerCase()}[${a.name}="${a.value.replace(/["\\]/g, "\\$&")}"]` : null;
}
