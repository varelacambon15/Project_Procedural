// Tanda 2 del taller: caché de canMount, vista previa sin thrash, render por regiones, ajuste en sitio, pausa del
// visor oculto y caché de geometría de drawSlots. Pruebas de comportamiento sobre las funciones y métodos del taller.
import { readFileSync } from "node:fs";
import { noFilter } from "../src/game/weaponlist";
import { afterEach, describe, expect, it } from "vitest";
import { WeaponGenerator, computeStats } from "../src/weapons/generator";
import { ACCESSORIES } from "../src/weapons/accessories";
import { ACC_KINDS, FitCache, attach, canMount, ensureBandRef, mountedAcc, newAcc, type AccItem, type AccKind } from "../src/weapons/accbank";
import { WorkshopScreen } from "../src/game/ui/workshop";
import { ModelView, sameSlotPoints, specSignature } from "../src/game/ui/common";
import type { Manifest, WeaponSpec } from "../src/weapons/types";

const gen = new WeaponGenerator(JSON.parse(readFileSync(new URL("../assets/weapons/manifest.json", import.meta.url), "utf8")) as Manifest);
const g = globalThis as unknown as { document?: unknown };
const prevDoc = g.document;
afterEach(() => { if (prevDoc === undefined) delete g.document; else g.document = prevDoc; });

const proto = WorkshopScreen.prototype as unknown as Record<string, (...a: unknown[]) => unknown>;

describe("Tanda 2: caché de encaje (FitCache)", () => {
  it("devuelve el mismo resultado que canMount, reutiliza el objeto en acierto e invalida al cambiar spec o clear()", () => {
    const w = gen.generate(42, "rifle");
    ensureBandRef(gen, w);
    const sig = specSignature(w);
    const cache = new FitCache();
    const bank: AccItem[] = ACCESSORIES.slice(0, 16).map((a, i) => newAcc(a.kind, a.id, [0, 0.25, -0.25, 0.5][i % 4]));
    let firstRef: unknown = null;
    for (const a of bank) {
      const expected = canMount(gen, w, a);
      const first = cache.canMount(gen, w, a, sig);
      const second = cache.canMount(gen, w, a, sig);
      if (a === bank[0]) firstRef = first;
      expect(first).toEqual(expected);
      expect(second).toBe(first); // acierto de caché: no recalcula
    }
    const mod = structuredClone(w); mod.name = `${mod.name}·prueba`; // (cambia la firma seguro)
    expect(specSignature(mod)).not.toBe(sig);
    const sig2 = specSignature(mod);
    const changed = cache.canMount(gen, mod, bank[0], sig2);
    expect(changed).toEqual(canMount(gen, mod, bank[0]));
    expect(changed).not.toBe(firstRef); // firma distinta => nueva entrada
    const before = cache.canMount(gen, mod, bank[0], sig2);
    expect(before).toBe(changed);
    cache.clear();
    const after = cache.canMount(gen, mod, bank[0], sig2);
    expect(after).toEqual(before);
    expect(after).not.toBe(before);
  });

  it("dos copias con distinto tune se cachean por separado", () => {
    const w = gen.generate(42, "rifle");
    ensureBandRef(gen, w);
    const def = ACCESSORIES.find((a) => a.kind === "muzzle")!;
    const cache = new FitCache(), sig = specSignature(w);
    const a = newAcc("muzzle", def.id, 0.5), b = newAcc("muzzle", def.id, -0.5);
    expect(cache.canMount(gen, w, a, sig)).toEqual(canMount(gen, w, a));
    expect(cache.canMount(gen, w, b, sig)).toEqual(canMount(gen, w, b));
    expect(cache.canMount(gen, w, a, sig)).not.toBe(cache.canMount(gen, w, b, sig));
  });
});

describe("Tanda 2: vista previa y ayuda sin reconstrucción al repetir mouseover", () => {
  it("previewStats solo recalcula/toca la ficha cuando cambia la pieza (o se sale)", () => {
    const w = gen.generate(42, "rifle");
    const def = ACCESSORIES.find((a) => canMount(gen, w, { kind: a.kind, id: a.id }).ok)!;
    const acc = newAcc(def.kind, def.id);
    let writes = 0, pvAdds = 0, pvRemoves = 0;
    const statsEl = {
      dataset: {} as Record<string, string>,
      classList: { add: (c: string) => { if (c === "preview") pvAdds++; }, remove: (c: string) => { if (c === "preview") pvRemoves++; } },
      get innerHTML() { return ""; }, set innerHTML(v: string) { writes++; void v; },
    };
    const ws = Object.create(proto) as Record<string, unknown>;
    ws.sel = { uid: 1, spec: w };
    ws.pvUid = null; ws.gen = gen; ws.inv = { bank: [acc] };
    ws.el = { querySelector: (q: string) => (q === "#ws-card .card .stats" ? statsEl : null) };
    const btn = { dataset: { acc: String(acc.uid) }, closest: (sel: string) => (sel === ".bankitem.fit" ? btn : null) };
    const call = (el: unknown) => (proto.previewStats as (this: unknown, el: unknown) => void).call(ws, el);
    call(btn); expect(writes).toBe(1); expect(pvAdds).toBe(1);
    call(btn); expect(writes).toBe(1); expect(pvAdds).toBe(1); // misma pieza: ni clone ni innerHTML
    const child = { closest: (sel: string) => (sel === ".bankitem.fit" ? btn : null) };
    call(child); expect(writes).toBe(1);
    call(null); expect(writes).toBe(2); expect(pvRemoves).toBe(1); expect(ws.pvUid).toBeNull();
    call(null); expect(writes).toBe(2);
  });

  it("explain no reescribe #ws-why si el texto ya es el mismo", () => {
    let writes = 0, textWrites = 0;
    const why = {
      get innerHTML() { return ""; }, set innerHTML(v: string) { writes++; void v; },
      get textContent() { return ""; }, set textContent(v: string) { textWrites++; void v; },
    };
    g.document = { getElementById: (id: string) => (id === "ws-why" ? why : null) };
    const ws = Object.create(proto) as Record<string, unknown>;
    ws.explainKey = null;
    const mk = (acc: string, whyText: string, isBank: boolean, title = "") => {
      const b = { dataset: { acc, why: whyText }, title, classList: { contains: (c: string) => isBank && c === "bankitem" }, closest: () => b };
      return b;
    };
    const call = (el: unknown) => (proto.explain as (this: unknown, el: unknown) => void).call(ws, el);
    call(mk("1", "acc.noFit", true)); expect(writes).toBe(1);
    call(mk("1", "acc.noFit", true)); expect(writes).toBe(1); // mismo aviso: no toca DOM
    call(mk("2", "", true)); expect(writes).toBe(2); // pieza apta: ✓ encaja
    call(mk("3", "", true)); expect(writes).toBe(2); // otro apto: mismo texto
    const det = { dataset: { detach: "optic" }, title: "no se puede", classList: { contains: () => false }, closest: () => det };
    call(det); expect(writes).toBe(3);
    const det2 = { dataset: { detach: "light" }, title: "", classList: { contains: () => false }, closest: () => det2 };
    call(det2); expect(textWrites).toBe(1); // pista de desmontar
  });
});

describe("Tanda 2: render por regiones", () => {
  const fakeEl = () => {
    let html = "", text = "";
    const o = {
      writes: 0, textWrites: 0,
      get innerHTML() { return html; }, set innerHTML(v: string) { o.writes++; html = v; },
      get textContent() { return text; }, set textContent(v: string) { o.textWrites++; text = v; },
      querySelectorAll: () => [],
    };
    return o;
  };
  it("render('side') solo reconstruye el lado derecho; render() sin argumentos lo reconstruye todo", () => {
    const els: Record<string, ReturnType<typeof fakeEl>> = {};
    for (const id of ["ws-title", "ws-credits", "ws-list", "ws-tags", "ws-card", "ws-side", "ws-foot"]) els[id] = fakeEl();
    g.document = { activeElement: null, getElementById: (id: string) => els[id] ?? null };
    const w = gen.generate(42, "rifle");
    const item = { uid: 1, spec: w, fresh: false, ammo: 10 };
    const ws = Object.create(proto) as Record<string, unknown>;
    Object.assign(ws, {
      isOpen: true, inspect: false, sel: item, gen, bankKind: "all", bankSort: "zone", sort: "rarity", filter: noFilter(), pin: null, loadoutsOpen: false, loPreview: null,
      inv: { carried: [item], equip: [item, null], current: null, bank: [], loadouts: [], reticles: { unlocked: [], kills: {} }, credits: 10, find: () => ({ area: "equip", index: 0 }) },
      pvUid: null, explainKey: null,
      el: { classList: { toggle: () => undefined }, contains: () => false },
      thumbs: { fill: () => undefined }, view: { slots: {}, show: () => undefined },
      side: () => "<p>lado</p>", slotButtons: () => undefined, drawSlots: () => undefined, refocus: () => undefined,
      fitCache: new FitCache(),
    });
    (proto.render as (this: unknown, ...parts: string[]) => void).call(ws, "side");
    expect(els["ws-side"].writes).toBe(1);
    for (const id of ["ws-list", "ws-card", "ws-tags", "ws-foot", "ws-title", "ws-credits"]) expect(els[id].writes + els[id].textWrites).toBe(0);
    (proto.render as (this: unknown) => void).call(ws);
    expect(els["ws-side"].writes).toBe(2);
    expect(els["ws-list"].writes).toBe(1);
    expect(els["ws-card"].writes).toBe(1);
    expect(els["ws-title"].textWrites).toBe(1);
    expect(els["ws-credits"].textWrites).toBe(1);
    expect(els["ws-foot"].writes).toBe(1);
  });
});

describe("Tanda 2: ajuste fino en sitio (sin reemplazar #ws-card)", () => {
  it("tuneInput actualiza estadísticas y daño dentro de la ficha existente y conserva el deslizador", () => {
    let cardWrites = 0, statsWrites = 0, dmgWrites = 0, pvRemoved = 0;
    const w = Array.from({ length: 200 }, (_, s) => gen.generate(s, "rifle")).find((x) => mountedAcc(x, "optic") && mountedAcc(x, "optic") !== x.parts[0].from)!;
    const before = structuredClone(w);
    const small = { textContent: "" }, fx = { innerHTML: "" }, zero = { disabled: false }, undoBtn = { disabled: true };
    const stats = {
      dataset: {} as Record<string, string>,
      classList: { remove: (c: string) => { if (c === "preview") pvRemoved++; } },
      get innerHTML() { return ""; }, set innerHTML(v: string) { statsWrites++; void v; },
    };
    const dmg = { get innerHTML() { return ""; }, set innerHTML(v: string) { dmgWrites++; void v; } };
    const card = {
      get innerHTML() { return ""; }, set innerHTML(v: string) { cardWrites++; void v; },
      querySelector: (q: string) => (q === ".stats" ? stats : q === ".big strong" ? dmg : null),
    };
    const box = { querySelector: (q: string) => (q === "small" ? small : q === ".tunefx" ? fx : q === '[data-act="tune0"]' ? zero : null) };
    const el = { querySelector: (q: string) => (q === '[data-act="undo"]' ? undoBtn : q === "[data-tunebox]" ? box : q === "#ws-card .card" ? card : null) };
    const ws = Object.create(proto) as Record<string, unknown>;
    Object.assign(ws, {
      sel: { uid: 1, spec: w }, gen, inspect: false, bankKind: "optic", loPreview: null, tuneBase: null, tuneDirty: false, pvUid: 42,
      inv: { bank: [] }, undo: { push: () => undefined, size: 1 }, hooks: {}, el,
    });
    (proto.tuneInput as (this: unknown, r: unknown) => void).call(ws, { max: "1", value: "1" });
    expect(cardWrites).toBe(0);
    expect(statsWrites).toBe(1);
    expect(dmgWrites).toBe(1);
    expect(pvRemoved).toBe(1);
    expect(ws.pvUid).toBeNull();
    expect(ws.tuneDirty).toBe(true);
    expect(undoBtn.disabled).toBe(false);
    expect(small.textContent).not.toBe("");
    expect(w.stats).not.toEqual(before.stats);
    // El mismo DOM sigue en su sitio: el deslizador no se ha reconstruido (el objeto box es el mismo)
    expect(el.querySelector("[data-tunebox]")).toBe(box);
  });
});

describe("Tanda 2: visor pausado si la pestaña está oculta y sin onSlots repetido", () => {
  it("update no toca el host cuando document.hidden es true; con la pestaña visible sigue el camino normal", () => {
    const view = new ModelView({} as never);
    let touched = 0;
    (view as unknown as Record<string, unknown>).renderer = {};
    (view as unknown as Record<string, unknown>).host = { get offsetParent() { touched++; return null; } };
    g.document = { hidden: true };
    view.update(0.016);
    expect(touched).toBe(0);
    g.document = { hidden: false };
    view.update(0.016);
    expect(touched).toBe(1);
  });

  it("sameSlotPoints detecta puntos iguales/distintos y la actualización solo avisa si cambian", () => {
    expect(sameSlotPoints({}, {})).toBe(true);
    expect(sameSlotPoints({ optic: { x: 1, y: 2 } }, { optic: { x: 1, y: 2 } })).toBe(true);
    expect(sameSlotPoints({ optic: { x: 1, y: 2 } }, { optic: { x: 1.1, y: 2 } })).toBe(false);
    expect(sameSlotPoints({ optic: { x: 1, y: 2 } }, {})).toBe(false);
    const src = readFileSync("src/game/ui/common.ts", "utf8");
    expect(src).toContain("if (!sameSlotPoints(this.slots, pts)) { this.slots = pts; this.onSlots?.(pts); }");
    expect(src).toContain("if (doc?.hidden) return;");
  });
});

describe("Tanda 2: drawSlots cachea la geometría de los botones", () => {
  it("solo lee offset* la primera vez; se recalcula si se invalida la caché", () => {
    let reads = 0;
    const btn = (x: number) => ({
      get offsetLeft() { reads++; return x; }, get offsetWidth() { reads++; return 100; },
      get offsetTop() { reads++; return 10; }, get offsetHeight() { reads++; return 20; },
    });
    const line = () => ({ style: { display: "" }, attrs: {} as Record<string, string>, setAttribute(k: string, v: string) { this.attrs[k] = v; } });
    const lines = Object.fromEntries(ACC_KINDS.map((k) => [k, line()])) as Record<AccKind, ReturnType<typeof line>>;
    const btns = Object.fromEntries(ACC_KINDS.map((k) => [k, btn(k === "optic" ? 12 : 34)])) as Record<AccKind, ReturnType<typeof btn>>;
    const ws = {
      slotLines: lines, slotBtns: btns, slotGeo: {} as Record<string, { x: number; y: number }>,
      slotZones: { optic: true, muzzle: false, device: false, light: false } as Record<AccKind, boolean>,
    };
    const pts = { optic: { x: 200, y: 150 } };
    const call = () => (proto.drawSlots as (this: unknown, p: unknown) => void).call(ws, pts);
    call();
    expect(reads).toBe(4);
    expect(lines.optic.attrs.x1).toBe("62");
    call();
    expect(reads).toBe(4); // segundo frame: sin layout forzado
    expect(lines.muzzle.style.display).toBe("none");
    ws.slotGeo = {};
    call();
    expect(reads).toBe(8); // invalidada (resize/cambio de texto): se vuelve a medir
  });
});
