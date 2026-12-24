// Cacería del clon en datos puros: ficha de «clone», único clon, vida/arma, cerebro, distrito y terminales.
// La escena Three no se ejecuta: victoria/extracción se citan por parseo (clonehunt.ts/main.ts).
import "./cortesdom";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { KINDS } from "../src/game/dummies";
import { HUMANOID_FOR_KIND, HUMANOID_HEIGHT } from "../src/game/enemymodels";
import {
  CLONE, CLONE_DIFFICULTY, CloneBrain,
  cloneBurstTime, cloneHealth, cloneHitChance, clonePauseTime, cloneReactionTime, cloneWeapon,
} from "../src/game/cloneai";
import { DISTRICT, generateDistrict, insideBuilding, nearestNode, findPath } from "../src/game/districtgen";
import { TERM, extractProgress, holdFraction, holdProgress, termPhase } from "../src/game/huntterm";
import { rng } from "../src/game/raidgen";

const srcHunt = readFileSync("src/game/clonehunt.ts", "utf8");
const srcDummies = readFileSync("src/game/dummies.ts", "utf8");
const srcModels = readFileSync("src/game/enemymodels.ts", "utf8");
const srcMain = readFileSync("src/game/main.ts", "utf8");

describe("ficha de clone (clonehunt.ts:371-372)", () => {
  it("el literal cumple el tipo Kind: key, vida, nivel, arma del catálogo y cy<top", () => {
    const lit = srcHunt.match(/K\.clone = \{([^}]+)\}/)?.[1] ?? "";
    const field = (n: string) => lit.match(new RegExp(`${n}:\\s*("[^"]*"|[\\d.]+)`))?.[1];
    const gunUnion = [...(srcDummies.match(/gun\?: ([^;]+);/)?.[1] ?? "").matchAll(/"(\w+)"/g)].map((m) => m[1]);
    expect(field("key")).toBe('"clone"');
    expect(Number(field("health"))).toBeGreaterThan(0);
    expect(Number(field("level"))).toBeGreaterThan(0);
    expect(gunUnion).toContain((field("gun") ?? "").replace(/"/g, ""));
    expect(Number(field("cy"))).toBeGreaterThan(0);
    expect(Number(field("top"))).toBeGreaterThan(Number(field("cy")));
    const hs = srcHunt.match(/HUMANOID_FOR_KIND as Record<string, string>\)\.clone = "(\w+)"/)?.[1] ?? "";
    const shapes = [...(srcModels.match(/export type HumanoidShape = ([^;]+);/)?.[1] ?? "").matchAll(/"(\w+)"/g)].map((m) => m[1]);
    expect(shapes).toContain(hs);
    expect(hs in HUMANOID_HEIGHT, hs).toBe(true);
  });
  it("aún no vive en el catálogo estático: petición abierta (si se mueve, invertir este test)", () => {
    // Moverla a KINDS (dummies.ts:71) rompe el conjunto exacto sin voz de audio-enemigos.test.ts:60
    // (clone no está en FOE_VOICES) y el calentamiento de main.ts:1689 crearía un warm-clone al arrancar.
    expect("clone" in KINDS).toBe(false);
    expect("clone" in HUMANOID_FOR_KIND).toBe(false);
    expect(/as unknown as Record<string, unknown>/.test(srcHunt)).toBe(true); // (registro en runtime, clonehunt.ts:371)
  });
  it("el catálogo estático está sano y HUMANOID_FOR_KIND no apunta fuera de él", () => {
    for (const [k, v] of Object.entries(KINDS)) {
      expect(v.key, k).toBe(k);
      expect(v.health > 0 && v.level > 0, k).toBe(true);
    }
    for (const k of Object.keys(HUMANOID_FOR_KIND)) expect(k in KINDS, k).toBe(true);
  });
});

describe("un único clon y su fin citados (clonehunt.ts:134,369-382,447)", () => {
  const count = (re: RegExp) => [...srcHunt.matchAll(re)].length;
  it("un spawn, un cerebro y sin persecución propia", () => {
    expect(count(/hooks\.spawn\("clone"/g)).toBe(1);
    expect(count(/this\.spawnClone\(d\)/g)).toBe(1);
    expect(count(/new CloneBrain\(d\)/g)).toBe(1);
    expect(/c\.chase = null; c\.needsLos = false; c\.alwaysBar = true/.test(srcHunt)).toBe(true);
    expect(/spawn: \(kind, pos\) => mobs\.spawnAt\(kind as never, pos\)/.test(srcMain)).toBe(true); // main.ts:2257
  });
  it("victoria al morir (una vez), extracción al completar, derrota en main", () => {
    expect(/if \(!c\.alive\) \{[^}]*onWin\(\)[^}]*this\.clone = null/.test(srcHunt)).toBe(true);
    expect(/this\.exit\.t >= HUNT\.exHold[\s\S]{0,90}onExtract\(\)/.test(srcHunt)).toBe(true);
    expect(/this\.cl\.revealT = HUNT\.reveal/.test(srcHunt) && /this\.brainPing = true/.test(srcHunt)).toBe(true);
    expect(/if \(hunt\.active\) \{ huntEnd\("lost"\); return; \}/.test(srcMain)).toBe(true); // main.ts:1903
    expect(/if \(tm\.used\) continue/.test(srcHunt) && /tm\.used = true/.test(srcHunt)).toBe(true);
  });
});

describe("vida y arma del clon (cloneai.ts:156-174) con semillas concretas", () => {
  it("vida = DPS del jugador × (8+7·diff) acotada a 700-1800; arma = cadencia y daño topados", () => {
    for (const seed of [1, 7, 42, 1999]) {
      const r = rng(seed);
      const dano = 5 + r() * 55, cadencia = 60 + r() * 1140, pellets = 1 + Math.floor(r() * 8);
      for (const diff of [CLONE_DIFFICULTY, 0, 1]) {
        const wantH = Math.round(Math.min(1800, Math.max(700, dano * pellets * (cadencia / 60) * (8 + 7 * diff))));
        expect(cloneHealth({ dano, cadencia }, pellets, diff), `s${seed} diff=${diff}`).toBe(wantH);
        const dps = 30 + 8 * diff, rate = Math.min(9, Math.max(0.7, cadencia / 60));
        const w = cloneWeapon({ dano, cadencia }, pellets, diff);
        expect(w.rate, `s${seed}`).toBeCloseTo(rate, 9);
        expect(w.dmg, `s${seed}`).toBeCloseTo(Math.max(3, Math.min(30, dps / rate)), 9);
        expect(w.rate * w.dmg).toBeLessThanOrEqual(dps + 1e-9);
      }
    }
  });
  it("la dificultad es la única perilla y todo empeora monótono al subirla (cloneai.ts:10-18)", () => {
    expect(CLONE_DIFFICULTY).toBe(0.45);
    let ph = -1, pw = -1, pa = -1, pr = Infinity, pp = Infinity, pb = -1;
    for (const diff of [0, 0.25, 0.45, 0.75, 1]) {
      const h = cloneHealth({ dano: 20, cadencia: 240 }, 1, diff);
      const w = cloneWeapon({ dano: 20, cadencia: 240 }, 1, diff);
      expect(h).toBeGreaterThanOrEqual(ph); ph = h;
      expect(w.rate * w.dmg).toBeGreaterThanOrEqual(pw); pw = w.rate * w.dmg;
      expect(cloneHitChance(5, 0, false, diff)).toBeGreaterThanOrEqual(pa); pa = cloneHitChance(5, 0, false, diff);
      expect(cloneReactionTime(diff)).toBeLessThanOrEqual(pr); pr = cloneReactionTime(diff);
      expect(clonePauseTime(diff)).toBeLessThanOrEqual(pp); pp = clonePauseTime(diff);
      expect(cloneBurstTime(diff)).toBeGreaterThanOrEqual(pb); pb = cloneBurstTime(diff);
    }
    expect(cloneReactionTime(0)).toBeCloseTo(1.15, 9); expect(cloneReactionTime(1)).toBeCloseTo(0.5, 9);
    expect(cloneHitChance(0, 0, false, 1)).toBeCloseTo(0.85, 9); // techo a quemarropa (cloneai.ts:150)
    expect(CLONE.engage < CLONE.sight && CLONE.retreat < CLONE.back && CLONE.back < 1).toBe(true);
  });
});

describe("cerebro puro y distrito por semilla (cloneai.ts:78-127, districtgen.ts:64-201)", () => {
  it("órdenes válidas: sin disparar con el gancho, destinos de nodos, modos del catálogo", () => {
    for (const seed of [1, 42, 1999]) {
      const d = generateDistrict(seed);
      const brain = new CloneBrain(d, rng(seed * 7919 + 13), 8);
      const nodeSet = new Set(d.nodes.map((n) => `${n.x},${n.y},${n.z}`));
      const pos = { ...d.spawn.clone };
      for (let tick = 0; tick < 60; tick++) {
        const o = brain.tick({
          pos: { ...pos }, hp: tick < 30 ? 1 : tick < 50 ? 0.3 : 0.95,
          sees: tick % 17 < 5, player: { ...d.spawn.player },
          shot: tick === 10, ping: tick === 40, hurt: tick === 20,
        }, 0.1);
        expect(["hunt", "engage", "search", "retreat", "patrol"]).toContain(o.mode);
        if (o.zip || o.drop) expect(o.fire, `s${seed} t${tick}`).toBe(false);
        expect([-1, 0, 1]).toContain(o.strafe);
        for (const t of [o.move, o.zip, o.drop]) if (t) expect(nodeSet.has(`${t.x},${t.y},${t.z}`), `s${seed}`).toBe(true);
        if (o.zip) Object.assign(pos, o.zip); else if (o.drop) Object.assign(pos, o.drop);
        else if (o.move) { const dx = o.move.x - pos.x, dz = o.move.z - pos.z, l = Math.hypot(dx, dz); if (l > 0.5) { pos.x += (dx / l) * 0.5; pos.z += (dz / l) * 0.5; } }
      }
      const fresh = new CloneBrain(d, rng(seed), 8);
      expect(fresh.regen(1, 0.2)).toBe(CLONE.regen); // (tras regenDelay sin daño, cloneai.ts:64)
      expect(fresh.regen(1, 1)).toBe(0);
    }
  });
  it("distrito: conteos declarados, spawns lejos, extracción apartada y grafo alcanzable", () => {
    for (const seed of [1, 42, 777, 1999]) {
      const d = generateDistrict(seed);
      const towerFaces = d.faces.filter((f) => d.blds[f.b].tower).length;
      expect(d.terminals.length, `s${seed}`).toBe(DISTRICT.terminals);
      expect(new Set(d.terminals.map((t) => `${t.x},${t.z}`)).size).toBe(d.terminals.length);
      expect(d.vents.length, `s${seed}`).toBe(DISTRICT.vents);
      expect(d.holos.length, `s${seed}`).toBe(Math.min(DISTRICT.holos, towerFaces));
      expect(d.stalls.length).toBeLessThanOrEqual(DISTRICT.stalls);
      expect(d.cables.length).toBeLessThanOrEqual(DISTRICT.cables);
      expect(Math.hypot(d.spawn.player.x - d.spawn.clone.x, d.spawn.player.z - d.spawn.clone.z)).toBeGreaterThan(110);
      expect(Math.hypot(d.extract.x - d.spawn.player.x, d.extract.z - d.spawn.player.z)).toBeGreaterThan(70);
      expect(Math.hypot(d.extract.x - d.spawn.clone.x, d.extract.z - d.spawn.clone.z)).toBeGreaterThan(50);
      expect(insideBuilding(d, d.spawn.player.x, d.spawn.player.z, 0)).toBe(false);
      expect(insideBuilding(d, d.spawn.clone.x, d.spawn.clone.z, 0)).toBe(false);
      const from = nearestNode(d, d.spawn.player), toC = nearestNode(d, d.spawn.clone);
      expect(findPath(d, from, toC).length).toBeGreaterThan(0);
      const seen = new Set([from]); const q = [from];
      while (q.length) { const u = q.pop()!; for (const l of d.nodes[u].links) if (!seen.has(l.to)) { seen.add(l.to); q.push(l.to); } }
      expect(seen.size, `s${seed} alcanzables`).toBe(d.nodes.length);
      const linkSet = new Set<string>();
      d.nodes.forEach((n, i) => n.links.forEach((l) => linkSet.add(`${i}->${l.to}:${l.kind}`)));
      d.nodes.forEach((n, i) => n.links.forEach((l) => {
        if (l.kind === "walk") expect(linkSet.has(`${l.to}->${i}:walk`), `s${seed} walk ${i}`).toBe(true);
      }));
      d.nodes.forEach((n, i) => {
        if (n.roof == null) return;
        expect(d.nodes.some((m, j) => linkSet.has(`${j}->${i}:zip`)), `s${seed} zip ${i}`).toBe(true);
        expect(n.links.some((l) => l.kind === "drop"), `s${seed} drop ${i}`).toBe(true);
      });
    }
  });
});

describe("terminales y extracción puros (huntterm.ts, HUNT clonehunt.ts:31-32)", () => {
  const huntNum = (name: string) => Number(srcHunt.match(new RegExp(`${name}:\\s*([\\d.]+)`))?.[1]);
  it("las constantes dicen lo de la cabecera: 1,5 s de terminal, 8 s de revelado, 3 s de extracción", () => {
    expect(huntNum("termHold")).toBe(1.5);
    expect(huntNum("reveal")).toBe(8);
    expect(huntNum("exHold")).toBe(3);
  });
  it("holdProgress acota a 0..hold también al soltar desde por encima (huntterm.ts:21)", () => {
    expect(holdProgress(2, true, false, 0.1, 1.5)).toBe(1.5);
    expect(holdProgress(1.2, false, true, 0.1, 1.5)).toBe(0);
    expect(holdProgress(0.5, true, true, 0.25, 1.5)).toBe(0.75);
    expect(holdProgress(0.5, true, false, 0.25, 1.5)).toBeCloseTo(0.5 - 0.25 * TERM.leak, 12);
    expect(holdProgress(0.05, true, false, 10, 1.5)).toBe(0);
    expect(termPhase(0, 1.5)).toBe("free");
    expect(termPhase(0.5, 1.5)).toBe("hacking");
    expect(termPhase(1.5, 1.5)).toBe("done");
    expect(holdFraction(0.75, 1.5)).toBe(0.5);
    expect(holdFraction(99, 1.5)).toBe(1);
  });
  it("extractProgress: dentro crece hasta hold, fuera se resetea sin tecla", () => {
    expect(extractProgress(0, true, 0.5, 3)).toBe(0.5);
    expect(extractProgress(2.9, true, 0.5, 3)).toBe(3);
    expect(extractProgress(2, false, 0.5, 3)).toBe(0);
  });
});
