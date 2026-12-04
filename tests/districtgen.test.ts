import { describe, expect, it } from "vitest";
import { DISTRICT, findPath, generateDistrict, insideBuilding, linkKind, nearestNode } from "../src/game/districtgen";

describe("distrito de la cacería", () => {
  const seeds = [1, 7, 42, 1234, 99991, 20261204];
  it("es determinista por semilla y cambia entre semillas", () => {
    expect(JSON.stringify(generateDistrict(42))).toBe(JSON.stringify(generateDistrict(42)));
    expect(JSON.stringify(generateDistrict(42).blds)).not.toBe(JSON.stringify(generateDistrict(43).blds));
  });
  it("los edificios no se solapan, caben en el distrito y las calles quedan libres", () => {
    for (const s of seeds) {
      const d = generateDistrict(s), H = DISTRICT.size / 2;
      for (const b of d.blds) { expect(Math.abs(b.x) + b.w / 2).toBeLessThanOrEqual(H + 0.01); expect(Math.abs(b.z) + b.d / 2).toBeLessThanOrEqual(H + 0.01); expect(b.w).toBeGreaterThan(0.9); expect(b.d).toBeGreaterThan(0.9); }
      for (let i = 0; i < d.blds.length; i++) for (let j = i + 1; j < d.blds.length; j++) {
        const a = d.blds[i], b = d.blds[j];
        const ox = (a.w + b.w) / 2 - Math.abs(a.x - b.x), oz = (a.d + b.d) / 2 - Math.abs(a.z - b.z);
        expect(ox > 0.01 && oz > 0.01, `solape ${i}-${j} (semilla ${s})`).toBe(false);
      }
      // ningún nodo de calle dentro de un edificio y ningún tramo de calle atraviesa uno
      for (const n of d.nodes) if (n.roof == null) expect(insideBuilding(d, n.x, n.z, 0), `nodo en edificio (semilla ${s})`).toBe(false);
      for (const [i, n] of d.nodes.entries()) for (const l of n.links) if (l.kind === "walk") {
        const m = d.nodes[l.to];
        for (let t = 0.05; t < 1; t += 0.05) expect(insideBuilding(d, n.x + (m.x - n.x) * t, n.z + (m.z - n.z) * t, 0.8), `tramo ${i}->${l.to} (semilla ${s})`).toBe(false);
      }
    }
  });
  it("tiene tejados accesibles, un anillo de rascacielos y el decorado pedido", () => {
    for (const s of seeds) {
      const d = generateDistrict(s);
      expect(d.blds.filter((b) => b.roof).length).toBeGreaterThan(15);
      expect(d.blds.filter((b) => b.tower).length).toBeGreaterThan(20);
      expect(d.terminals.length).toBe(DISTRICT.terminals);
      expect(d.holos.length).toBe(DISTRICT.holos);
      expect(d.signs.length).toBeGreaterThan(10); expect(d.stalls.length).toBeGreaterThan(3); expect(d.cables.length).toBeGreaterThan(5);
      expect(Math.hypot(d.spawn.player.x - d.spawn.clone.x, d.spawn.player.z - d.spawn.clone.z)).toBeGreaterThan(110);
    }
  });
  it("del clon a cualquier sitio hay camino, también a los tejados (subiendo con el gancho)", () => {
    for (const s of seeds) {
      const d = generateDistrict(s), from = nearestNode(d, d.spawn.clone);
      for (let i = 0; i < d.nodes.length; i++) if (i !== from) expect(findPath(d, from, i).length, `sin camino a ${i} (semilla ${s})`).toBeGreaterThan(0);
      const roof = d.nodes.findIndex((n) => n.roof != null), path = findPath(d, from, roof);
      expect(linkKind(d, path[path.length - 2], roof)).toBe("zip");
      expect(nearestNode(d, { x: d.nodes[roof].x + 0.5, y: d.nodes[roof].y, z: d.nodes[roof].z })).toBe(roof);
    }
  });
});
