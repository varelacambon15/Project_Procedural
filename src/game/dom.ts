// HUD sin repintar de más (24/12). Escribir en la página el mismo texto que ya tenía no es gratis: el navegador tira el nodo, crea
// otro igual y vuelve a calcular y pintar esa zona. El HUD lo hacía una treintena de veces por fotograma, y en un móvil se nota.
// Aquí, asignar lo que ya hay no hace nada; el resto funciona igual.

function sinRepetir<T extends object>(proto: T, prop: string, igual: (el: never, v: unknown) => boolean) {
  const d = Object.getOwnPropertyDescriptor(proto, prop); if (!d?.set || !d.get) return;
  Object.defineProperty(proto, prop, { ...d, set(this: T, v: unknown) { if (!igual(this as never, v)) d.set!.call(this, v); } });
}
const G = globalThis as unknown as { __domAhorro?: boolean };
if (typeof document !== "undefined" && typeof HTMLElement === "function" && typeof Node === "function" && !G.__domAhorro) {
  G.__domAhorro = true;
  sinRepetir(Node.prototype, "textContent", (el: Node, v) => {
    if (el.nodeType !== 1) return false; const f = el.firstChild, s = v == null ? "" : String(v);
    return f ? f === el.lastChild && f.nodeType === 3 && s !== "" && (f as Text).data === s : s === "";
  });
  sinRepetir(HTMLElement.prototype, "hidden", (el: HTMLElement, v) => typeof v === "boolean" && el.hasAttribute("hidden") === v && (!v || el.getAttribute("hidden") === ""));
  sinRepetir(Element.prototype, "className", (el: Element, v) => el.getAttribute("class") === String(v));
}

const puesto = new WeakMap<Element, { html: string; f: ChildNode | null }>();
/** `innerHTML` solo si cambia (y si nadie ha tocado el contenido por otro lado). */
export function pintaHTML(el: Element, html: string) {
  const p = puesto.get(el); if (p && p.html === html && p.f === el.firstChild) return;
  el.innerHTML = html; puesto.set(el, { html, f: el.firstChild });
}
