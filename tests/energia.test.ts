import "./cortesdom";
import { afterEach, describe, expect, it } from "vitest";
import * as THREE from "three";
import type { Dummy } from "../src/game/dummies";
import { CHOQUE, DISPERSION, ENERGY_KINDS, EnergiaFx, HOJA, isEnergy, RAYO } from "../src/game/energia";
import { GrenadeFx } from "../src/game/grenadefx";
import { chargesLeft, GRENADE_KINDS, GrenadePouch, isMetered, makeGrenade, METER, type GrenadeKind } from "../src/game/grenades";
import { GADGET_KIND_LIST, INJECT, makeGadget } from "../src/game/gadgets";
import { CAMPO, entra, Magneto, type Atrapable } from "../src/game/magneto";
import { setBlockers } from "../src/game/projblock";
import { PlayerHealth } from "../src/game/waves";

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
interface Falso { d: Dummy; dmg: number; golpes: number; empuje: number }
function foe(x: number, y: number, z: number): Falso {
  const f: Falso = { d: null as never, dmg: 0, golpes: 0, empuje: 0 }, group = new THREE.Group(); group.position.set(x, y, z);
  f.d = { alive: true, group, kind: { key: "x", scale: 1 }, get center() { return group.position.clone().setY(group.position.y + 1); }, push: (_v: unknown, n: number) => { f.empuje = Math.max(f.empuje, n); }, slow: () => {} } as unknown as Dummy; return f;
}
function monta(foes: Falso[]) {
  const scene = new THREE.Scene(), mira = { eye: V(0, 1.5, 0), dir: V(0, 0, -1) };
  const e = new EnergiaFx(scene, { enemies: () => foes.map((f) => f.d), onHit: (d, _p, n) => { const f = foes.find((x) => x.d === d)!; f.dmg += n; f.golpes++; }, view: () => ({ eye: mira.eye.clone(), dir: mira.dir.clone() }), mano: () => V(-0.1, 1.4, -0.5), pies: () => V(0, 0, 0) });
  return { e, mira, scene, pasa: (s: number, sigue = false, queda = 1, gasta?: (n: number) => void) => { for (let t = 0; t < s; t += 1 / 60) e.update(1 / 60, sigue, queda, gasta); } };
}
const lanza = (m: ReturnType<typeof monta>, kind: GrenadeKind) => { const g = makeGrenade(7, kind, "comun"); let pagadas = 0; expect(m.e.carga(g, () => (pagadas++, true))).toBe(true); m.pasa(0.4); m.e.suelta(); expect(pagadas).toBe(1); return g; };
afterEach(() => setBlockers([]));

describe("rayos de energía", () => {
  it("los seis están en la ranura de granadas y la esfera es la de siempre", () => { for (const k of ENERGY_KINDS) { expect(GRENADE_KINDS[k]).toBeTruthy(); expect(isEnergy(k)).toBe(true); } expect(isEnergy("frag")).toBe(false); });
  it("piden carga: sin soltar no sale nada, y mientras se carga no se puede empezar otro", () => {
    const f = foe(0, 0, -5), m = monta([f]), g = makeGrenade(7, "ebeam", "comun"); let cobra = 0;
    m.e.carga(g, () => (cobra++, true)); m.pasa(0.4); expect(f.dmg).toBe(0); expect(cobra).toBe(0); expect(m.e.ocupada).toBe(true); expect(m.e.carga(g, () => true)).toBe(false);
  });
  it("el rayo atraviesa a la fila entera y le hace el daño de la ficha", () => {
    const a = foe(0, 0, -5), b = foe(0.2, 0, -12), c = foe(4, 0, -8), m = monta([a, b, c]), g = lanza(m, "ebeam"); m.pasa(RAYO.dur + 0.1);
    for (const f of [a, b]) { expect(f.dmg).toBeGreaterThan(g.damage * 0.8); expect(f.dmg).toBeLessThan(g.damage * 1.05); } expect(c.dmg).toBe(0); expect(m.e.ocupada).toBe(false);
  });
  it("el rayo se para en la pared y estalla allí", () => {
    setBlockers([new THREE.Box3(V(-5, 0, -9), V(5, 4, -8))]); const tras = foe(0, 0, -12), junto = foe(2.2, 0, -7.4), m = monta([tras, junto]); lanza(m, "ebeam"); m.pasa(1); expect(tras.dmg).toBe(0); expect(junto.dmg).toBeGreaterThan(20);
  });
  it("dispersión: ocho ondas; de cerca casi todas dan y de lejos, pocas", () => {
    const cerca = foe(0, 0.4, -2), m = monta([cerca]), g = lanza(m, "espread"); m.pasa(0.6); expect(cerca.golpes).toBeGreaterThanOrEqual(6); expect(cerca.dmg).toBeLessThanOrEqual(g.damage + 1); expect(DISPERSION.n).toBe(8);
    const lejos = foe(0, 0.4, -16), n = monta([lejos]); lanza(n, "espread"); n.pasa(0.6); expect(lejos.golpes).toBeLessThan(cerca.golpes);
  });
  it("onda de choque: solo cerca y de frente, y empuja", () => {
    const cerca = foe(0, 0, -3), lado = foe(1.5, 0, -2.4), detras = foe(0, 0, 3), lejos = foe(0, 0, -14), m = monta([cerca, lado, detras, lejos]); lanza(m, "epulse"); expect(cerca.dmg).toBeGreaterThan(150); expect(cerca.empuje).toBe(CHOQUE.empuje); expect(lado.dmg).toBeGreaterThan(0); expect(detras.dmg).toBe(0); expect(lejos.dmg).toBe(0);
  });
  it("onda continua: dura lo que el medidor o hasta soltar", () => {
    const f = foe(0, 0, -6), m = monta([f]), g = makeGrenade(7, "estream", "comun"), p = new GrenadePouch(g); m.e.carga(g, () => p.use()); m.pasa(0.4, true); m.e.suelta();
    const corre = (s: number, sigue: boolean) => { for (let t = 0; t < s; t += 1 / 60) { m.e.update(1 / 60, sigue, p.charges, (n) => p.drain(n)); p.update(1 / 60); } };
    corre(1, true); expect(f.dmg).toBeGreaterThan(g.damage * 0.8); expect(p.charges).toBeCloseTo(1 - 1 / g.fuse, 1); corre(0.4, false); expect(m.e.ocupada).toBe(false); const d = f.dmg; corre(0.5, false); expect(f.dmg).toBe(d);
    const q = new GrenadePouch(g); m.e.carga(g, () => q.use()); m.pasa(0.4, true); m.e.suelta(); for (let t = 0; t < g.fuse + 0.6; t += 1 / 60) m.e.update(1 / 60, true, q.charges, (n) => q.drain(n)); expect(q.charges).toBe(0); expect(m.e.ocupada).toBe(false);
  });
  it("hoja: corta una vez a cada uno de los que cruza, también a los lados", () => {
    const a = foe(0, 0, -5), b = foe(1.3, 0, -9), c = foe(5, 0, -9), m = monta([a, b, c]), g = lanza(m, "eblade"); m.pasa(HOJA.alcance / HOJA.vel + 0.1); expect(a.dmg).toBe(g.damage); expect(b.dmg).toBe(g.damage); expect(c.dmg).toBe(0); expect(m.e.enVuelo).toBe(0);
  });
});

describe("medidor", () => {
  it("la onda continua y el escudo magnético llevan medidor; el resto, cargas", () => { expect(isMetered("estream")).toBe(true); expect(isMetered("magshield")).toBe(true); expect(isMetered("ebeam")).toBe(false); for (const r of ["comun", "legendaria"] as const) { expect(makeGrenade(3, "estream", r).charges).toBe(1); expect(makeGadget(3, "magshield", r).charges).toBe(1); } expect(makeGrenade(3, "estream", "legendaria").fuse).toBeGreaterThan(makeGrenade(3, "estream", "comun").fuse); expect(GADGET_KIND_LIST).toContain("magshield"); });
  it("se vacía, espera y se rellena solo; con casi nada no arranca", () => {
    const g = makeGrenade(3, "estream", "comun"), p = new GrenadePouch(g); expect(p.use()).toBe(true); expect(p.charges).toBe(1); p.drain(0.95); expect(p.ready).toBe(false); p.update(METER.wait * 0.5); expect(p.charges).toBeCloseTo(0.05); for (let t = 0; t < g.recharge + 1; t += 0.05) p.update(0.05); expect(p.charges).toBe(1); expect(p.progress).toBe(1);
  });
  it("lo guardado conserva la fracción del medidor y redondea las cargas", () => { expect(chargesLeft({ kind: "estream", charges: 1, loaded: 0.4 })).toBe(0.4); expect(chargesLeft({ kind: "frag", charges: 3, loaded: 1.7 })).toBe(1); expect(chargesLeft({ kind: "frag", charges: 3, loaded: NaN })).toBe(3); expect(chargesLeft({ kind: "frag", charges: 3 })).toBe(3); });
});

describe("explosivo remoto", () => {
  it("se pega, espera lo que haga falta y estalla con la orden", () => {
    setBlockers([new THREE.Box3(V(-5, 0, -7), V(5, 4, -6))]); const f = foe(1.5, 0, -4.5), scene = new THREE.Scene(), n = new GrenadeFx(scene, { dummies: () => [f.d], onHit: (_d, _p, x) => { f.dmg += x; }, listener: () => ({ pos: V(0, 0, 0), quat: new THREE.Quaternion() }) });
    n.throw(makeGrenade(5, "remote", "comun"), V(0, 1.5, 0), V(0, 0, -1)); n.throw(makeGrenade(6, "remote", "comun"), V(0, 1.5, 0), V(0.1, 0, -1)); for (let t = 0; t < 20; t += 1 / 30) n.update(1 / 30);
    expect(n.remotas).toBe(2); expect(f.dmg).toBe(0); expect(n.detonaRemotas()).toBe(2); expect(n.remotas).toBe(0); for (let t = 0; t < 0.5; t += 1 / 30) n.update(1 / 30); expect(f.dmg).toBeGreaterThan(150); expect(n.detonaRemotas()).toBe(0);
  });
});

describe("escudo magnético", () => {
  it("solo atrapa lo que viene de frente y está llegando", () => { const eye = V(0, 1.5, 0), dir = V(0, 0, -1); expect(entra(eye, dir, V(0, 1.4, -3), V(0, 0, 60))).toBe(true); expect(entra(eye, dir, V(0, 1.4, -20), V(0, 0, 60))).toBe(false); expect(entra(eye, dir, V(0, 1.4, -2), V(0, 0, -60))).toBe(false); expect(entra(eye, dir, V(0, 1.4, 2), V(0, 0, -60))).toBe(false); });
  it("para los proyectiles mientras se mantiene y al soltar los devuelve con más daño", () => {
    const f = foe(0, 0.5, -20), scene = new THREE.Scene(); let balas = [0, 1, 2].map((i) => ({ p: new THREE.Object3D(), v: V(0, 0, 50), i })); balas.forEach((b) => b.p.position.set(b.i * 0.2 - 0.2, 1.5, -8));
    const m = new Magneto(scene, { enemies: () => [f.d], redadas: () => [(toca) => { const d = balas.filter((b) => toca(b.p.position, b.v)); balas = balas.filter((b) => !d.includes(b)); return d.map((b): Atrapable => ({ mesh: b.p, dmg: 10 })); }], view: () => ({ eye: V(0, 1.5, 0), dir: V(0, 0, -1), quat: new THREE.Quaternion() }), mano: () => V(-0.1, 1.4, -0.5), onHit: (_d, _p, n) => { f.dmg += n; f.golpes++; } });
    const g = makeGadget(3, "magshield", "comun"); expect(m.abre(g)).toBe(true); let q = 1; for (let t = 0; t < 0.5; t += 1 / 60) { for (const b of balas) b.p.position.addScaledVector(b.v, 1 / 60); m.update(1 / 60, true, q, (n) => { q -= n; }); }
    expect(m.atrapados).toBe(3); expect(q).toBeCloseTo(1 - 0.5 / g.duration, 1); expect(m.para(V(0, 1, -10))).toBe(true); expect(m.para(V(0, 1, 10))).toBe(false); for (let t = 0; t < CAMPO.vida; t += 1 / 60) m.update(1 / 60, false, q); expect(m.activo).toBe(false); expect(f.golpes).toBe(3); expect(f.dmg).toBeCloseTo(30 * g.power, 0); expect(m.devueltos).toBe(0);
  });
});

describe("inyector de salud", () => {
  it("arranca la regeneración sin esperar y no la impide para siempre", () => { const h = new PlayerHealth(); h.hit(h.max * 0.6); h.update(0.1); const v = h.value; h.update(0.1); expect(h.value).toBe(v); h.regenNow(); h.update(0.5); expect(h.value).toBeGreaterThan(v); expect(INJECT.heal).toBeGreaterThan(0.05); expect(INJECT.regen).toBeGreaterThan(1.5); });
});
