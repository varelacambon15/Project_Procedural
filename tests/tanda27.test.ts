// Tanda de enemigos del 27/12: portadora, dron de humo, marcador y doble cuchilla.
import "./cortesdom";
import * as THREE from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CQC, cqcPose, holdMelee } from "../src/game/cqc";
import { KINDS } from "../src/game/dummies";
import { FACCIONES, familia } from "../src/game/facciones";
import { FOE_VOICES } from "../src/game/foedefs";
import { humanoidBasePose } from "../src/game/enemymodels";
import { hasKey } from "../src/i18n";
import { setBlockers } from "../src/game/projblock";
import { HUMO, MARCA, PORTADORA, cruzaNube, pasoMarca, sitioNube } from "../src/game/tanda27";
import { Waves, extraWave, type WaveEvents } from "../src/game/waves";
import { buildHumanoid } from "./glb1612";

const cam = new THREE.PerspectiveCamera(), DT = 1 / 60, V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const caja = (x: number, z: number, w: number, d: number) => new THREE.Box3(V(x - w / 2, 0, z - d / 2), V(x + w / 2, 4, z + d / 2));
function arena(player: THREE.Vector3) {
  const onPlayerHit = vi.fn(), onWarn = vi.fn(), ev = { onWaveEnd() {}, onAllDone() {}, onPlayerHit, onWarn } as unknown as WaveEvents;
  const w = new Waves(new THREE.Scene(), [], { appendChild: () => {} } as unknown as HTMLElement, () => player, () => {}, ev);
  return { w, onPlayerHit, onWarn, pasa: (s: number) => { for (let i = 0; i < s * 60; i++) { for (const d of [...w.list]) d.update(DT, cam, 800, 600); w.update(DT); } } };
}
afterEach(() => { setBlockers([]); });
const NUEVOS = ["broodspider", "smokedrone", "cybermarker", "cybertwin"];

describe("ficha", () => {
  it("cada uno tiene ficha, voz, nombre en los dos idiomas y al menos un sitio donde vive", () => {
    for (const k of NUEVOS) {
      expect(KINDS[k]?.key, k).toBe(k); expect(FOE_VOICES[k], k).toBeTruthy(); for (const l of ["es", "en"] as const) expect(hasKey(l, KINDS[k].shape ? `dummy.${k}` : `foe.${k}`), `${l} ${k}`).toBe(true);
      expect(Object.values(FACCIONES).some((f) => f.gente.some(([q]) => q === k)), k).toBe(true); expect(extraWave(6, 11)[k], k).toBeGreaterThan(0);
    }
    expect(familia("broodspider")).toBe("maquina"); expect(familia("smokedrone")).toBe("maquina"); expect(familia("cybertwin")).toBe("soldado");
  });
});
describe("portadora", () => {
  it("al morir suelta sus tres crías una sola vez y la sala no se da por limpia entre medias", () => {
    const a = arena(V(0, 0, 14)), d = a.w.spawnAt("broodspider", V(0, 0, 0)); expect(a.w.living).toBe(1);
    d.damage(1e6, null, false, d.center); expect(d.alive).toBe(false); expect(a.w.living, "en el mismo instante de caer").toBe(1);
    a.pasa(0.1); const c = a.w.list; expect(c.length).toBe(PORTADORA.crias); for (const x of c) { expect(x.kind.key).toBe("swarmling"); expect(x.madre).toBe(d); }
    a.pasa(1); expect(a.w.list.length).toBe(PORTADORA.crias); for (const x of [...a.w.list]) x.damage(1e6, null, false, x.center); a.pasa(0.1); expect(a.w.living).toBe(0); a.w.stop();
  });
  it("las crías no atraviesan una pared al saltar", () => {
    setBlockers([caja(0, 0.7, 6, 0.2)]); const a = arena(V(0, 0, -14)), d = a.w.spawnAt("broodspider", V(0, 0, 0)); d.damage(1e6, null, false, d.center); a.w.update(DT);
    for (const x of a.w.list) expect(x.group.position.z).toBeLessThan(0.6); a.w.stop();
  });
});
describe("dron de humo", () => {
  it("suelta una nube entre él y tú, estorba el tiro que la cruza y se disipa al derribarlo", () => {
    const yo = V(0, 0, 12), a = arena(yo), d = a.w.spawnAt("smokedrone", V(0, 0, 0)), s = a.w.spawnAt("cyberrifle", V(0, 0, 0.5)); a.pasa(HUMO.primera + 1.2);
    expect(a.w.nubes.length).toBe(1); const n = a.w.nubes[0]; expect(n.p.z).toBeGreaterThan(d.group.position.z); expect(n.p.z).toBeLessThan(yo.z);
    s.group.position.set(n.p.x, 0, n.p.z - 1); expect(a.w.punteria(s)).toBe(HUMO.dispersion); expect(a.onPlayerHit.mock.calls.filter((c) => c[1] === "melee").length, "él no pega").toBe(0);
    d.damage(1e6, null, false, d.center); a.pasa(HUMO.alCaer + 0.1); expect(a.w.nubes.length).toBe(0); a.w.stop(); expect(a.w.nubes.length).toBe(0);
  });
  it("cuentas de la nube", () => {
    const n = { p: V(0, 1, 5), t: 1, r: 2, de: 0 }; expect(cruzaNube(n, V(0, 1, 0), V(0, 1, 10))).toBe(true); expect(cruzaNube(n, V(5, 1, 0), V(5, 1, 10))).toBe(false); expect(cruzaNube(n, V(0, 1, 0), V(0, 1, 2)), "se queda corto").toBe(false);
    const p = sitioNube(V(0, 4, 0), V(0, 0, 60)); expect(p.z).toBeCloseTo(HUMO.alcance); expect(p.y).toBeCloseTo(1.1);
  });
});
describe("marcador", () => {
  it("tarda en fijarte, avisa, hace afinar a los demás y cubrirse lo corta", () => {
    const a = arena(V(0, 0, 14)), d = a.w.spawnAt("cybermarker", V(0, 0, 0)), s = a.w.spawnAt("cyberrifle", V(3, 0, 0)); d.chase!.speed = s.chase!.speed = 0;
    a.pasa(MARCA.fija * 0.6); expect(a.w.fijado).toBe(false); expect(a.onWarn.mock.calls.some((c) => c[0] === "beam")).toBe(true); a.pasa(MARCA.fija * 0.6); expect(a.w.fijado).toBe(true);
    expect(a.w.punteria(s)).toBe(MARCA.dispersion); expect(a.w.punteria(d), "él no se beneficia").toBe(1);
    setBlockers([caja(0, 10, 12, 0.4)]); a.pasa(MARCA.suelta * 0.3); expect(a.w.fijado).toBe(false); a.w.stop();
  });
  it("si cae, se acaba la marca", () => { const a = arena(V(0, 0, 14)), d = a.w.spawnAt("cybermarker", V(0, 0, 0)); a.pasa(2); expect(a.w.fijado).toBe(true); d.damage(1e6, null, false, d.center); a.pasa(0.05); expect(a.w.fijado).toBe(false); a.w.stop(); });
  it("sube y baja a su ritmo", () => { expect(pasoMarca(0, true, 9)).toBe(MARCA.fija); expect(pasoMarca(MARCA.fija, false, MARCA.suelta)).toBeCloseTo(0); });
});
describe("doble cuchilla", () => {
  it("las dos manos llevan hoja, van en espejo, llegan a su sitio y no se tocan", () => {
    const m = buildHumanoid("soldado_base"); humanoidBasePose(m.root, m.rig); const d = new THREE.Group(), i = new THREE.Group(); m.rig.get("mov_antebrazo_der")!.add(d); m.rig.get("mov_antebrazo_izq")!.add(i);
    const P = CQC.cybertwin; expect(P.doble).toBe(true); const pd = V(0, 0, 0), pi = V(0, 0, 0);
    for (const n of [0, 1]) for (const [wind, since] of [[0, 99], [P.wind * 0.4, 99], [0.06, 99], [0, 0.05], [0, 0.12]]) {
      const r = holdMelee(m.rig, d, "cybertwin", cqcPose("cybertwin", { wind, since, n, run: 0 }), 1, 0, i)!; expect(r.right, `der ${n} ${wind}/${since}`).toBeLessThan(0.03); expect(r.left, `izq ${n} ${wind}/${since}`).toBeLessThan(0.05);
      m.root.updateMatrixWorld(true); d.getWorldPosition(pd); i.getWorldPosition(pi); expect(pd.distanceTo(pi), "manos separadas").toBeGreaterThan(0.055);
    }
  });
});
