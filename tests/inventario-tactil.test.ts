// A3: inventario con dedo (Android). El arrastre HTML5 (dragstart/drop) no dispara con tacto, y sin poder tocar el
// CSS (touch-action) un arrastre con pointer events pelearía con el scroll de los paneles, que el dedo necesita.
// Se usa el tocar-soltar que ya tiene el mando (grab): primer toque elige, segundo coge, toque en la ranura, la
// mochila, el almacén o la zona de soltar la deja. El ratón sigue con HTML5 y el cursor del menú sigue a pointermove.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const inv = readFileSync(join(ROOT, "src/game/ui/inventory.ts"), "utf8");
const common = readFileSync(join(ROOT, "src/game/ui/common.ts"), "utf8");

describe("A3: inventario con dedo", () => {
  it("el clic sabe si vino de dedo: pointerdown guarda la marca y el clic la consume", () => {
    expect(inv).toMatch(/this\.el\.addEventListener\("pointerdown", \(e\) => \{ this\.pt = e\.pointerType === "touch" \? "touch" : ""; \}\)/);
    expect(inv).toMatch(/const touch = this\.pt === "touch"; this\.pt = "";/);
  });
  it("pt no queda huérfano tras un pointerdown sin clic: pointercancel y largopulso lo limpian", () => {
    expect(inv).toMatch(/this\.el\.addEventListener\("pointercancel", \(\) => \{ this\.pt = ""; \}\)/); // (scroll: no habrá clic)
    expect(inv).toMatch(/addEventListener\("contextmenu", \(e\) => \{ this\.pt = "";/); // (largopulso: también acaba sin clic)
    // pointerup NO limpia: va siempre antes del clic (verificado) y lo rompería; ratón/lápiz dejan "" en su pointerdown
    expect(inv).not.toMatch(/addEventListener\("pointerup"[^\n]*this\.pt/);
  });
  it("el segundo toque coge el arma en el mismo sitio que el mando, sin toast de Ⓐ y con su visual", () => {
    expect(inv).toMatch(/if \(document\.body\.classList\.contains\("pad"\) \|\| touch\) \{ this\.grab = this\.sel;/);
    expect(inv).toMatch(/if \(!touch\) this\.hooks\.toast\(t\("ui\.padGrab"\)\)/);
    expect(inv).toMatch(/x\.classList\.toggle\("grab", this\.grab != null/); // (la loseta cogida se ve marcada)
  });
  it("tocar la zona de soltar con el arma cogida la suelta, como el drop del ratón", () => {
    expect(inv).toMatch(/else if \(target\.closest\("\[data-dropzone\]"\)\) return this\.action\("drop"\);/);
  });
  it("el ratón no cambia: el arrastre HTML5 sigue entero", () => {
    for (const ev of ["dragstart", "dragover", "dragleave", "dragend", "drop"]) expect(inv, ev).toContain(`this.el.addEventListener("${ev}"`);
  });
  it("el cursor del menú sigue también a pointermove sin duplicar el ratón", () => {
    expect(common).toMatch(/addEventListener\("mousemove", \(e\) =>/);
    expect(common).toMatch(/addEventListener\("pointermove", \(e\) => \{ if \(e\.pointerType === "mouse"\) return;/);
    expect(common).toMatch(/addEventListener\("update"|update\(dt/); // (el cursor del mando sigue intacto)
  });
});
