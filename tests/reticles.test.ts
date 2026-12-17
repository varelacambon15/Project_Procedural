// Catálogo de retículas: cada forma es un SVG válido y reticleFor() resuelve ópticas, procedimentales y el respaldo por mira.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { RETICLES, RETICLE_IDS, reticleFor } from "../src/game/reticles";
import { accMods, accessory } from "../src/weapons/accessories";

describe("catálogo de retículas", () => {
  it("cada id del catálogo existe y es un SVG válido", () => {
    for (const id of RETICLE_IDS) {
      const svg = RETICLES[id];
      expect(svg, id).toBeTypeOf("string");
      expect(svg.startsWith("<"), id).toBe(true);
      expect(svg.includes('viewBox="0 0 100 100"'), id).toBe(true);
      expect(svg.trimEnd().endsWith("</svg>"), id).toBe(true);
    }
  });

  it("el catálogo no tiene formas fuera de la lista", () => {
    expect(Object.keys(RETICLES).sort()).toEqual([...RETICLE_IDS].sort());
  });

  it("todas las formas usan el rojo del punto rojo", () => {
    for (const id of RETICLE_IDS) expect(RETICLES[id], id).toContain("#ff3b2a");
  });
});

describe("reticleFor: ópticas del kit", () => {
  const kit: [string, string][] = [
    ["k-att-reddot-east", "dot"],
    ["k-att-reddot-west", "dot"],
    ["k-att-reflex-east", "ring"],
    ["k-att-reflex-west", "ring"],
    ["k-att-holographic-east", "ring-dot"],
    ["k-att-holographic-west", "ring-dot"],
    ["k-att-magnified-east", "chevron-bdc"],
    ["k-att-magnified-west", "chevron-bdc"],
    ["k-att-scope-east", "mildot"],
    ["k-att-scope-west", "mildot"],
  ];

  it("cubre las 10 ópticas con retícula propia", () => {
    expect(kit).toHaveLength(10);
    for (const [optic, id] of kit) expect(reticleFor(optic, "holo"), optic).toBe(id);
  });

  it("el tipo de mira no altera la forma si la óptica ya la define", () => {
    expect(reticleFor("k-att-scope-east", "dot")).toBe("mildot");
    expect(reticleFor("k-att-reddot-east", "scope")).toBe("dot");
  });
});

describe("reticleFor: ópticas procedurales", () => {
  it("reddot, reflex, holo, ACOG, magnified y visores sin modelo", () => {
    expect(reticleFor("acc:reddot", "dot")).toBe("dot");
    expect(reticleFor("acc:reflex", "dot")).toBe("ring");
    expect(reticleFor("acc:holo", "holo")).toBe("ring-dot");
    // La ACOG (y su versión compacta) llevan chevron aunque el juego las apunte con sight "holo"
    expect(reticleFor("acc:acog", "holo")).toBe("chevron");
    expect(reticleFor("acc:acog-c", "holo")).toBe("chevron");
    expect(reticleFor("acc:magnified", "holo")).toBe("chevron-bdc");
    expect(reticleFor("acc:scope2", "holo")).toBe("cross");
    expect(reticleFor("acc:scope6", "scope")).toBe("cross");
  });
});

describe("variedad real de ópticas: aumento, retícula y stats propios por familia", () => {
  const fams = ["acc:reddot", "acc:reflex", "acc:holo", "acc:acog", "acc:magnified"];
  it("cada familia tiene un perfil distinto", () => {
    expect(new Set(fams.map((id) => accessory(id)?.zoom)).size).toBe(fams.length);
    expect(new Set(fams.map((id) => reticleFor(id, "holo"))).size).toBe(fams.length);
    expect(new Set(fams.map((id) => JSON.stringify(accMods(id)))).size).toBe(fams.length);
    expect(accessory("acc:reddot")?.zoom).toBeGreaterThan(accessory("acc:reflex")?.zoom ?? 0);
    expect(accessory("acc:acog")?.zoom).toBeLessThan(accessory("acc:magnified")?.zoom ?? 0);
    expect(accMods("acc:reflex")).toMatchObject({ precision: 3, manejo: 2 });
    expect(accMods("acc:magnified")).toMatchObject({ precision: 10, alcance: 15, manejo: -4 });
  });
  it("las piezas del kit y de la biblioteca usan el perfil de su familia", () => {
    for (const id of ["k-att-reddot-east", "k-att-reddot-west"]) expect(accessory(id)?.id, id).toBe("acc:reddot");
    for (const id of ["k-att-reflex-east", "k-att-reflex-west"]) expect(accessory(id)?.id, id).toBe("acc:reflex");
    for (const id of ["k-att-holographic-east", "k-att-holographic-west"]) expect(accessory(id)?.id, id).toBe("acc:holo");
    for (const id of ["k-att-magnified-east", "k-att-magnified-west", "k-att-magnified-lacog4x"]) expect(accessory(id)?.id, id).toBe("acc:magnified");
    for (const id of ["k-att-scope-east", "k-att-scope-west"]) expect(accessory(id)?.id, id).toBe("acc:scope6");
  });
});

describe("reticleFor: respaldo por tipo de mira", () => {
  it("sin óptica usa el tipo de mira", () => {
    expect(reticleFor(null, "dot")).toBe("dot");
    expect(reticleFor(null, "holo")).toBe("ring-dot");
    expect(reticleFor(null, "scope")).toBe("cross");
  });

  it("una óptica sin forma propia cae al tipo de mira", () => {
    expect(reticleFor("k-optic-rear-rail-01", "holo")).toBe("ring-dot");
    expect(reticleFor("k-optic-rear-rail-02", "dot")).toBe("dot");
    expect(reticleFor("q-acc-scope-1", "scope")).toBe("cross");
  });

  it("las miras de hierro no dibujan retícula", () => {
    expect(reticleFor(null, "irons")).toBe("");
    expect(reticleFor(null, "iron")).toBe("");
    expect(reticleFor("k-ironsight-rear-rail-01", "irons")).toBe("");
  });
});

describe("ópticas del kit: la retícula solo la dibuja el juego", () => {
  const root = resolve(__dirname, "..");
  const man = JSON.parse(readFileSync(resolve(root, "assets/weapons/manifest.json"), "utf8")) as { kit: { id: string; file: string }[] };
  const ids = ["k-att-reddot-east", "k-att-reddot-west", "k-att-reflex-east", "k-att-reflex-west", "k-att-holographic-east", "k-att-holographic-west", "k-att-magnified-east", "k-att-magnified-west", "k-att-scope-east", "k-att-scope-west"];
  const DECO = /^M_PCL_Flat_(Red\.Brick|Blue\.Cerulean)$/;

  it("los 10 GLB no traen pieza plana de color (evita la doble retícula al apuntar)", () => {
    for (const id of ids) {
      const entry = man.kit.find((k) => k.id === id);
      expect(entry, id).toBeTruthy();
      const buf = readFileSync(resolve(root, "assets/weapons", entry!.file));
      expect(buf.readUInt32LE(0), id).toBe(0x46546c67);
      const gltf = JSON.parse(buf.toString("utf8", 20, 20 + buf.readUInt32LE(12)).replace(/\0+$/, ""));
      const names: string[] = (gltf.materials ?? []).map((m: { name?: string }) => m.name ?? "");
      expect(names.some((n) => DECO.test(n)), `${id}: material de retícula dibujada`).toBe(false);
      const used = new Set<string>();
      for (const n of gltf.nodes ?? []) {
        if (n.mesh == null) continue;
        for (const p of gltf.meshes[n.mesh].primitives ?? []) used.add(names[p.material]);
      }
      expect([...used].some((n) => /^Lens$/i.test(n)), `${id}: conserva la lente`).toBe(true);
      expect(used.size, `${id}: conserva cuerpo y lente`).toBeGreaterThanOrEqual(2);
      expect(reticleFor(id, "holo"), id).not.toBe("");
    }
  });
});
