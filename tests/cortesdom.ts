// DOM mínimo para construir muñecos en Node (vitest): barras de vida y canvas. Se importa ANTES que dummies.ts.
// (fakedom.ts solo cubre canvas; el constructor de `Dummy` crea un div de barra con querySelector y classList.)
const ctx = new Proxy({}, { get: () => () => ({ data: new Uint8ClampedArray(4) }), set: () => true });
function element(): any {
  const e: any = {
    width: 0, height: 0, style: {}, dataset: {}, children: [] as unknown[],
    classList: { add() {}, remove() {}, toggle() {} },
    appendChild(c: any) { e.children.push(c); c.parentElement = e; return c; },
    remove() {}, removeChild() {}, addEventListener() {}, setAttribute() {},
    querySelector() { return element(); }, querySelectorAll() { return []; },
    getContext() { return ctx; }, innerHTML: "", textContent: "", className: "",
  };
  return e;
}
(globalThis as unknown as { document: unknown }).document = {
  createElement: () => element(),
  createElementNS: () => element(),
  getElementById: () => element(),
  documentElement: element(),
  querySelectorAll: () => [],
  body: { classList: { contains: () => false } },
};

export {};