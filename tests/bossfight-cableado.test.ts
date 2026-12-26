// Cableado de bossfight.ts con la máquina de stageboss.ts: el ángulo del zarpazo sale de la posición real del jefe,
// la franja usa el largo dibujado (2·radio) y los golpes exigen línea de visión (cobertura de por medio = no da).
import "./cortesdom";
import * as THREE from "three";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { StageBossFight, type StageFightWorld } from "../src/game/bossfight";
import { setBlockers } from "../src/game/projblock";
import { STAGE } from "../src/game/stageboss";
import type { Dummy } from "../src/game/dummies";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const src = readFileSync(join(ROOT, "src/game/bossfight.ts"), "utf8");

function fakeDummy(max: number) {
  const group = new THREE.Group();
  const layers = [{ max, value: max }];
  const d = {
    group, layers, alive: true, invulnerable: false, hitboxes: [], chase: null as unknown, flyY: 0,
    kind: { fly: false, boss: true }, bar: { style: { display: "" } },
    get health() { return layers[0].value; },
    center: new THREE.Vector3(), damage: () => 0,
  };
  return d as unknown as Dummy;
}

function mount(kind: "butcher" | "overcharge", bossAt: [number, number], playerAt: () => [number, number]) {
  const scene = new THREE.Scene();
  const boss = fakeDummy(kind === "butcher" ? STAGE.butcher.hp : STAGE.overcharge.hp);
  boss.group.position.set(bossAt[0], 0, bossAt[1]);
  const hits: string[] = [];
  const w: StageFightWorld = {
    player: () => { const [x, z] = playerAt(); return new THREE.Vector3(x, 0, z); },
    centre: () => new THREE.Vector3(bossAt[0], 0, bossAt[1]),
    hit: (_dmg, k) => { hits.push(k); },
    spawnPart: () => null,
    announce: () => undefined,
    radius: 15,
  };
  const fight = new StageBossFight(scene, boss, kind, w, 3);
  return { fight, hits };
}

function run(fight: StageBossFight, secs: number) {
  for (let i = 0, n = Math.round(secs * 60); i < n; i++) fight.update(1 / 60);
}

const box = (x0: number, x1: number, z0: number, z1: number) =>
  new THREE.Box3(new THREE.Vector3(x0, 0, z0), new THREE.Vector3(x1, 3, z1));

afterEach(() => setBlockers([]));

describe("bossfight: ángulo con la posición real del jefe", () => {
  it("fuente: stageBossStep recibe boss con la posición del cuerpo", () => {
    expect(src).toMatch(/stageBossStep\(this\.state, dt, \{[\s\S]*?boss: \{ x: body\.group\.position\.x, z: body\.group\.position\.z \}/);
  });

  it("butcher en (10, 0) y jugador en (10, 3): el zarpazo apunta al jugador (π/2), no al origen", () => {
    const { fight } = mount("butcher", [10, 0], () => [10, 3]);
    setBlockers([]);
    run(fight, 1.5); // aviso del primer zarpazo (sobre 1,0 s), todavía sin fuego
    const a = fight.state.attack;
    expect(a?.kind).toBe("claw");
    expect(a?.stage).toBe("warn");
    expect(a?.angle).toBeCloseTo(Math.PI / 2, 5); // sin cablear: atan2(3, 10) ≈ 0,291
  });
});

describe("bossfight: franja limitada en Z por el largo dibujado", () => {
  it("fuente: inStripe recibe ancho explícito, p.z, c.z y 2·radius", () => {
    expect(src).toContain("inStripeSpan(p.x, c.x, lane, STAGE.overcharge.stripeWidth, p.z, c.z, this.w.radius * 2)");
  });

  it("overcharge: en la franja y dentro del largo (z=10) pega; fuera del largo (z=20) no", () => {
    let pl: [number, number] = [0, 10];
    const { fight, hits } = mount("overcharge", [0, 0], () => pl);
    run(fight, 3.5); // primer aviso sobre 1,0 s, fuego sobre 1,9 s y fin sobre 2,4 s; el siguiente ciclo empieza sobre 5,2 s
    expect(hits).toEqual(["orb"]);

    pl = [0, 20];
    const b = mount("overcharge", [0, 0], () => pl);
    run(b.fight, 3.5);
    expect(b.hits).toEqual([]);
  });
});

describe("bossfight: línea de visión en los golpes", () => {
  it("fuente: importa segmentBlocked y applyHit lo exige en los cuatro ataques", () => {
    expect(src).toContain(`import { segmentBlocked } from "./projblock";`);
    const fn = src.match(/private applyHit\(a: BossAttack, p: THREE\.Vector3\) \{[\s\S]*?\n  \}/);
    expect(fn).not.toBeNull();
    expect((fn?.[0].match(/this\.sees\(/g) ?? []).length).toBe(4); // vomit + stripe + slam + claw/lunge
    expect((fn?.[0].match(/this\.w\.hit\(/g) ?? []).length).toBe(4); // no se ha tocado ningún daño
  });

  it("stripe: sin cobertura pega; con una caja entre el reactor y el jugador no", () => {
    const open = mount("overcharge", [0, 0], () => [0, 10]);
    setBlockers([]);
    run(open.fight, 3.5);
    expect(open.hits).toEqual(["orb"]);

    const cover = mount("overcharge", [0, 0], () => [0, 10]);
    setBlockers([box(-3, 3, 4, 5)]);
    run(cover.fight, 3.5);
    expect(cover.hits).toEqual([]);
  });

  it("claw: jugador dentro del abanico y alcance; una caja en medio lo tapa", () => {
    const open = mount("butcher", [0, 0], () => [0, 3]);
    setBlockers([]);
    run(open.fight, 3); // primer zarpazo: aviso sobre 1,0 s, fuego sobre 1,9 s y fin sobre 2,2 s; el siguiente empieza sobre 4,8 s
    expect(open.hits).toEqual(["melee"]);

    const cover = mount("butcher", [0, 0], () => [0, 3]);
    setBlockers([box(-3, 3, 1, 2)]);
    run(cover.fight, 3);
    expect(cover.hits).toEqual([]);
  });
});
