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
import { ACECHO, CABLE, HUMO, LEVANTA, MARCA, MINA, MORTERO, OBRA, PORTADORA, REUBICA, SUPRESION, TECHO, cruzaNube, mirado, pasoMarca, pisaCable, sitioMina, sitioNube, sitiosMortero, sitiosReubica } from "../src/game/tanda27";
import { chestPlate } from "../src/game/enemyparts";
import { gunmanOf } from "../src/game/gunmen";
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
const NUEVOS = ["broodspider", "smokedrone", "cybermarker", "cybertwin", "cybersuppress", "cybersapper", "webspider", "fieldmender", "cyberhammer", "cybertech", "stalker", "roofspider", "cyberplate", "cyberscout", "mortarmech"];

describe("ficha", () => {
  it("cada uno tiene ficha, voz, nombre en los dos idiomas y al menos un sitio donde vive", () => {
    for (const k of NUEVOS) {
      expect(KINDS[k]?.key, k).toBe(k); expect(FOE_VOICES[k], k).toBeTruthy(); for (const l of ["es", "en"] as const) expect(hasKey(l, KINDS[k].shape ? `dummy.${k}` : `foe.${k}`), `${l} ${k}`).toBe(true);
      expect(Object.values(FACCIONES).some((f) => f.gente.some(([q]) => q === k)), k).toBe(true); if (k !== "roofspider") expect(extraWave(7, 11)[k], k).toBeGreaterThan(0); // (la de techo solo sale en salas con techo)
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

describe("artillero de supresión", () => {
  it("vacía el tambor de una vez y luego recarga bastante más de lo que ha disparado", () => {
    const g = gunmanOf("cybersuppress")!; expect(g.shots).toBe(SUPRESION.tiros); const dura = g.shots * g.gap; expect(dura).toBeGreaterThan(1.4); expect(SUPRESION.recarga).toBeGreaterThan(dura * 1.4);
    const a = arena(V(0, 0, 16)), d = a.w.spawnAt("cybersuppress", V(0, 0, 0)); d.chase!.speed = 0; let recarga = 0, disparos = 0; a.pasa(0);
    for (let i = 0; i < 60 * 9; i++) { d.update(DT, cam, 800, 600); a.w.update(DT); if ((d as unknown as { reloadT: number }).reloadT > 0) recarga++; disparos = Math.max(disparos, (a.w as unknown as { orbs: unknown[] }).orbs.length); }
    expect(disparos, "chorro de balas en el aire").toBeGreaterThan(4); expect(recarga / 60).toBeGreaterThan(2); a.w.stop();
  });
});
describe("zapador", () => {
  it("lanza una mina delante, no más de tres, y al caer se apagan sin estallar", () => {
    const a = arena(V(0, 0, 14)), d = a.w.spawnAt("cybersapper", V(0, 0, 0)), minas = () => (a.w as unknown as { mines: { at: THREE.Vector3; mesh: THREE.Mesh }[] }).mines, dianas: THREE.Object3D[] = []; a.w.dianas = dianas; d.chase!.speed = 0;
    a.pasa(MINA.primera + 2.5); expect(minas().length).toBe(1); expect(dianas.length).toBe(1); const at = minas()[0].at; expect(at.z).toBeGreaterThan(1); expect(at.distanceTo(V(0, 0, 14))).toBeGreaterThan(3); a.pasa(MINA.cada * 4); expect(minas().length).toBeLessThanOrEqual(MINA.max);
    d.damage(1e6, null, false, d.center); (a.w as unknown as { orbs: unknown[] }).orbs.length = 0; /* (sus balas ya disparadas no cuentan: aquí solo se miran las minas) */ a.onPlayerHit.mockClear(); a.pasa(MINA.alCaer + 0.2); expect(minas().length).toBe(0); expect(dianas.length).toBe(0); expect(a.onPlayerHit).not.toHaveBeenCalled(); a.w.stop();
  });
  it("de un tiro revienta y también daña a los suyos", () => {
    const a = arena(V(0, 0, 14)), d = a.w.spawnAt("cybersapper", V(0, 0, 0)), dianas: THREE.Object3D[] = []; a.w.dianas = dianas; d.chase!.speed = 0; a.pasa(MINA.primera + 2);
    const s = a.w.spawnAt("cyberrifle", dianas[0].parent!.position.clone().setY(0)), vida = s.health; (dianas[0].userData.onShot as () => void)(); expect(s.health).toBeLessThan(vida); expect(dianas.length).toBe(0); expect(a.onPlayerHit.mock.calls.filter((c) => c[1] === "explosive").length).toBe(0); a.w.stop();
  });
  it("la mina cae a medio camino", () => { const p = sitioMina(V(0, 0, 0), V(0, 0, 8)); expect(p.z).toBeCloseTo(4); expect(sitioMina(V(0, 0, 0), V(0, 0, 60)).z).toBeCloseTo(MINA.alcance); });
});
describe("tejedora", () => {
  it("tiende un cable que avisa, da un calambrazo al pisarlo y desaparece; saltando no toca", () => {
    const yo = V(0, 0, 9), a = arena(yo), d = a.w.spawnAt("webspider", V(0, 0, 0)), dianas: THREE.Object3D[] = []; a.w.dianas = dianas; d.chase!.speed = 0; a.pasa(CABLE.primera + 0.3); expect(dianas.length).toBe(2);
    yo.z = 9 - CABLE.ante; const calambre = () => a.onPlayerHit.mock.calls.filter((c) => c[3] === "shock" && c[0] === CABLE.dano).length; expect(calambre(), "aún cargando").toBe(0); yo.y = 1; a.pasa(CABLE.carga); expect(calambre(), "por encima").toBe(0); yo.y = 0; a.pasa(0.1); expect(calambre()).toBe(1); expect(dianas.length).toBe(0); a.w.stop();
  });
  it("disparar a un anclaje lo corta, y si ella cae también", () => {
    for (const modo of ["tiro", "cae"]) { const a = arena(V(0, 0, 9)), d = a.w.spawnAt("webspider", V(0, 0, 0)), dianas: THREE.Object3D[] = []; a.w.dianas = dianas; d.chase!.speed = 0; a.pasa(CABLE.primera + 0.3); if (modo === "tiro") (dianas[0].userData.onShot as () => void)(); else { d.damage(1e6, null, false, d.center); a.pasa(0.1); } expect(dianas.length, modo).toBe(0); a.w.stop(); }
  });
  it("contacto", () => { const x = V(-2, CABLE.alto, 0), y = V(2, CABLE.alto, 0); expect(pisaCable(x, y, V(1, 0, 0.2))).toBe(true); expect(pisaCable(x, y, V(1, 0, 0.6))).toBe(false); expect(pisaCable(x, y, V(3, 0, 0))).toBe(false); expect(pisaCable(x, y, V(0, 0.6, 0))).toBe(false); });
});
describe("reparador de campo", () => {
  it("levanta una vez al robot caído con media vida; el levantado ya no vuelve", () => {
    const a = arena(V(0, 0, 18)), m = a.w.spawnAt("fieldmender", V(0, 0, 0)), s = a.w.spawnAt("hound", V(1, 0, 2)); m.chase!.speed = 0; s.damage(1e6, null, false, s.center); a.pasa(LEVANTA.tarda * 0.7); expect(a.w.list.filter((d) => d.alive).length).toBe(1); a.pasa(LEVANTA.tarda * 0.5);
    const v = a.w.list.find((d) => d.kind.key === "hound" && d.alive)!; expect(v).toBeTruthy(); expect(v.madre).toBe(s); expect(v.health).toBeCloseTo(v.maxHp * LEVANTA.vida, 0); v.damage(1e6, null, false, v.center); a.pasa(LEVANTA.tarda * 1.5); expect(a.w.list.filter((d) => d.alive).length).toBe(1); a.w.stop();
  });
  it("si le das mientras repara, tarda más; si cae, se acaba", () => {
    const a = arena(V(0, 0, 18)), m = a.w.spawnAt("fieldmender", V(0, 0, 0)), s = a.w.spawnAt("hound", V(1, 0, 2)); m.chase!.speed = 0; s.damage(1e6, null, false, s.center); a.pasa(1); const t = m.obraT; expect(t).toBeGreaterThan(0.5); m.damage(10, null, false, m.center); a.pasa(DT * 1.5); expect(m.obraT).toBeLessThan(t - 0.3); m.damage(1e6, null, false, m.center); a.pasa(4); expect(a.w.living).toBe(0); a.w.stop();
  });
});

describe("rompemuros", () => {
  it("si te cubres detrás de algo que se rompe, avisa y le da un mazazo; contra lo que no se rompe, nada", () => {
    for (const si of [true, false]) {
      const a = arena(V(0, 0, 4)), d = a.w.spawnAt("cyberhammer", V(0, 0, 0)), golpes: THREE.Vector3[] = [], ev = (a.w as unknown as { ev: WaveEvents }).ev; setBlockers([caja(0, 1.8, 3, 0.6)]); d.chase!.speed = 0;
      ev.rompible = () => si; ev.onMazazo = (p) => { golpes.push(p.clone()); }; a.pasa(CQC.cyberhammer.wind * 0.8); expect(golpes.length).toBe(0); a.pasa(1.2);
      expect(golpes.length, String(si)).toBe(si ? 1 : 0); if (si) expect(golpes[0].z).toBeGreaterThan(1.4); expect(a.onPlayerHit).not.toHaveBeenCalled(); a.w.stop(); setBlockers([]);
    }
  });
});
describe("técnico", () => {
  it("monta una sola torreta, delante; si cae él, se apaga", () => {
    const a = arena(V(0, 0, 14)), d = a.w.spawnAt("cybertech", V(0, 0, 0)), torres = () => a.w.list.filter((q) => q.kind.key === "fieldturret"); d.chase!.speed = 0; a.pasa(OBRA.primera + OBRA.tarda * 0.6); expect(torres().length).toBe(0); a.pasa(OBRA.tarda + 0.8); expect(torres().length).toBe(1); expect(torres()[0].group.position.z).toBeGreaterThan(-0.1);
    a.pasa(OBRA.cada + OBRA.tarda); expect(torres().length).toBe(1); d.damage(1e6, null, false, d.center); a.pasa(OBRA.alCaer + 0.3); expect(torres().length).toBe(0); expect(a.w.living).toBe(0); a.w.stop();
  });
  it("a tiros no la acaba", () => {
    const a = arena(V(0, 0, 14)), d = a.w.spawnAt("cybertech", V(0, 0, 0)); d.chase!.speed = 0; a.pasa(OBRA.primera + 0.4); for (let i = 0; i < 12; i++) { a.pasa(0.3); d.damage(5, null, false, d.center); } expect(a.w.list.length).toBe(1); a.w.stop();
  });
});
describe("araña de techo", () => {
  const cuelga = (yo: THREE.Vector3) => { const a = arena(yo); a.w.techo = () => 4.5; return { ...a, d: a.w.spawnAt("roofspider", V(0, 0, 0)) }; };
  it("espera colgada; al pasar por debajo avisa, cae y te da si no te apartas", () => {
    const yo = V(0, 0, 12), { d, ...a } = cuelga(yo); a.pasa(2); expect(d.group.position.y).toBeCloseTo(4.42, 1); expect(d.center.y).toBeLessThan(4.42); yo.z = 1; a.onPlayerHit.mockClear(); a.pasa(TECHO.aviso * 0.8); expect(d.group.position.y).toBeGreaterThan(4); expect(a.onWarn).toHaveBeenCalled(); expect(a.onPlayerHit).not.toHaveBeenCalled();
    a.pasa(0.9); expect(d.cuelga).toBeNull(); expect(d.group.position.y).toBeCloseTo(0, 1); expect(d.group.rotation.z).toBe(0); expect(a.onPlayerHit.mock.calls.filter((c) => c[0] === TECHO.dano).length).toBe(1); a.w.stop();
  });
  it("si te apartas del aro no te da, y tampoco se queda arriba para siempre", () => {
    const yo = V(0, 0, 2), { d, ...a } = cuelga(yo); a.pasa(0.1); yo.z = 8; a.pasa(TECHO.aviso + 0.6); expect(d.cuelga).toBeNull(); expect(a.onPlayerHit.mock.calls.some((c) => c[0] === TECHO.dano)).toBe(false); a.w.stop();
    const b = cuelga(V(0, 0, 25)); b.d.chase!.speed = 0; b.pasa(TECHO.espera + 2); expect(b.d.cuelga).toBeNull(); b.w.stop();
  });
  it("sin techo (azotea, arena) sale por el suelo; muerta colgada, cae", () => {
    const a = arena(V(0, 0, 12)); expect(a.w.spawnAt("roofspider", V(0, 0, 0)).cuelga).toBeNull(); a.w.stop(); const b = cuelga(V(0, 0, 12)); b.d.damage(1e6, null, false, b.d.center); b.pasa(0.1); expect(b.d.cuelga).toBeNull(); expect(b.w.living).toBe(0); b.w.stop();
  });
});
describe("acechador", () => {
  it("mirándolo no entra; de espaldas, sí; y mirarlo sin parar acaba cansándolo", () => {
    const corre = (mira: () => boolean, s: number) => { const yo = V(0, 0, 0), a = arena(yo), d = a.w.spawnAt("stalker", V(0, 0, 9)); a.w.listener = () => ({ pos: yo, quat: new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.atan2(-d.group.position.x, -d.group.position.z) + (mira() ? 0 : Math.PI)) }); let min = 99; for (let i = 0; i < s * 10; i++) { a.pasa(0.1); min = Math.min(min, Math.hypot(d.group.position.x, d.group.position.z)); } a.w.stop(); return min; };
    expect(corre(() => true, ACECHO.paciencia * 0.9)).toBeGreaterThan(6); expect(corre(() => false, 3)).toBeLessThan(3); expect(corre(() => true, ACECHO.paciencia + 4)).toBeLessThan(3);
  });
  it("qué es mirar", () => { expect(mirado(V(0, 0, 0), V(0, 0, 1), V(1, 0, 8))).toBe(true); expect(mirado(V(0, 0, 0), V(0, 0, 1), V(8, 0, 2))).toBe(false); });
});
describe("placa", () => {
  it("el peto tapa el pecho y deja fuera la cabeza y las piernas", () => {
    const g = chestPlate(new THREE.MeshStandardMaterial()); g.position.set(0, 1.31, 0.27); const solido = g.children.filter((c) => c.userData.zone === "shield"), b = new THREE.Box3(); g.updateMatrixWorld(true); for (const c of solido) b.expandByObject(c);
    expect(solido.length).toBe(2); expect(b.min.y).toBeGreaterThan(0.85); expect(b.max.y).toBeLessThan(1.74); expect(b.max.x - b.min.x).toBeGreaterThan(0.45); expect(KINDS.cyberplate.placa).toBe(true);
  });
});
describe("francotirador móvil", () => {
  it("tras disparar se va a otro ángulo y mientras corre no apunta", () => {
    const a = arena(V(0, 0, 20)), d = a.w.spawnAt("cyberscout", V(0, 0, 0)); let n = 0; while (!d.shotsFired && n++ < 200) a.pasa(0.1); expect(d.shotsFired).toBe(1);
    a.pasa(0.1); expect(d.acecho).not.toBeNull(); const x0 = d.group.position.x; a.pasa(REUBICA.tope + 0.2); expect(d.acecho).toBeNull(); expect(Math.abs(d.group.position.x - x0)).toBeGreaterThan(REUBICA.paso); a.w.stop();
  });
  it("los sitios rodean al objetivo a una distancia sana", () => { for (const q of sitiosReubica(V(0, 0, 0), V(0, 0, 60), 1)) expect(Math.hypot(q.x, q.z)).toBeCloseTo(REUBICA.max); });
});
describe("mech de mortero", () => {
  it("marca tres sitios antes de que caigan, y salirse a tiempo salva", () => {
    const yo = V(0, 0, 14), a = arena(yo), d = a.w.spawnAt("mortarmech", V(0, 0, 0)); let n = 0; const caen = () => a.onWarn.mock.calls.filter((c) => c[0] === "fall").length; while (!caen() && n++ < 200) a.pasa(0.05); expect(caen()).toBe(3);
    yo.set(0, 0, 14 + MORTERO.radio + 0.6); a.pasa(MORTERO.vuelo + 0.2); expect(a.onPlayerHit).not.toHaveBeenCalled(); expect(d.alive).toBe(true); a.w.stop();
    const s = sitiosMortero(V(0, 0, 0), V(0, 0, 10)); expect(s[1].z).toBeCloseTo(10); expect(Math.abs(s[1].x)).toBeCloseTo(MORTERO.abre);
  });
  it("de cerca no dispara y retrocede", () => {
    const a = arena(V(0, 0, 4)), d = a.w.spawnAt("mortarmech", V(0, 0, 0)); a.pasa(3); expect(a.onWarn.mock.calls.some((c) => c[0] === "fall")).toBe(false); expect(d.group.position.z).toBeLessThan(-0.8); a.w.stop();
  });
});
