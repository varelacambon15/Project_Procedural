// Notas del usuario sobre miras (W748-KPP, 7037R, TSF-6845N, ELL6537): «¿por qué pone óptica vacía si estoy viendo
// una?», «me gustaría que las armas o tengan mira de hierro, o miras desmontables», «la mira de hierro tapa».
// - Ninguna arma nueva sale con una óptica fija (las largas por código con visor fundido pasan a raíl con abatibles).
// - La óptica de serie de un modelo del pack (punto rojo, holográfica, visor) no se ve sin óptica montada: el arma
//   lleva miras de hierro y la óptica es un accesorio desmontable (el taller ya no dice «vacía» con una óptica a la vista).
// - El alza de mirilla de serie de un modelo se oculta al apuntar del todo, como las mirillas del catálogo.
import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { WeaponGenerator } from "../src/weapons/generator";
import { WeaponAssembler } from "../src/weapons/assembler";
import { accZones, mountedAcc } from "../src/weapons/accbank";
import type { Manifest, WeaponSpec } from "../src/weapons/types";

vi.mock("../src/weapons/ao", () => ({ contactAO: () => {}, contactAOAsync: async () => {} }));
const root = resolve(__dirname, "..");
globalThis.fetch = (async (input: RequestInfo | URL) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  const buf = await readFile(resolve(root, "assets", url.replace(/^\.?\//, "")));
  return new Response(buf, { status: 200, headers: { "content-type": "application/octet-stream" } });
}) as typeof fetch;
const ctx = new Proxy({}, { get: () => () => ({ data: new Uint8ClampedArray(4) }), set: () => true });
(globalThis as unknown as { document: unknown }).document = {
  createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }),
  createElementNS: () => ({ style: {}, setAttribute: () => {}, addEventListener: () => {} }),
};
(globalThis as unknown as { self: unknown }).self = { ...(globalThis as object) };

const gen = new WeaponGenerator(JSON.parse(readFileSync(new URL("../assets/weapons/manifest.json", import.meta.url), "utf8")) as Manifest);
const asm = new WeaponAssembler(gen, "./weapons/");
const own = (w: WeaponSpec) => (gen.byId.get(w.parts[0].from) as { pack?: string; ownSight?: { kind: string } } | undefined);
/** Primera arma (por semilla) sin óptica montada cuyo modelo cumple `pred`. */
function find(pred: (w: WeaponSpec) => boolean, max = 8000): WeaponSpec {
  for (let s = 1; s < max; s++) { const w = gen.generate(s); if (!w.optic && pred(w)) return w; }
  throw new Error("sin arma de muestra");
}

describe("miras: o de hierro o desmontables", () => {
  it("ninguna arma nueva sale con una óptica fija del modelo (sin hierros ni raíl)", () => {
    let fixed = 0, longs = 0; const rows: string[] = [];
    for (let s = 1; s <= 1500; s++) {
      const w = gen.generate(s);
      if (w.layout === "proc-long") longs++;
      if (w.optic && w.optic === w.parts[0].from) { fixed++; if (rows.length < 5) rows.push(`${s} ${w.name} ${w.parts[0].from}`); }
      if (w.tweaks.long) expect(w.tweaks.long.top).not.toBe("optic");
    }
    expect(longs).toBeGreaterThan(100);
    expect(fixed, rows.join("\n")).toBe(0);
  }, 120000);

  for (const kind of ["punto_rojo", "holografica", "visor_largo"]) {
    it(`óptica de serie del modelo (${kind}) sin óptica montada: no se ve, lleva miras de hierro y el taller la da por vacía`, async () => {
      const w = find((x) => own(x)?.pack === "kit39" && own(x)?.ownSight?.kind === kind);
      expect(accZones(gen, w)).toContain("optic");
      expect(mountedAcc(w, "optic")).toBeNull();
      const a = await asm.assemble(w);
      const decor = a.parts.filter((p) => p.role === "scope" && p.from.pack === "kit39");
      expect(decor.length).toBeGreaterThan(0);
      expect(decor.every((p) => p.object.visible === false)).toBe(true);
      expect(a.ownSight).toBeUndefined();
      expect(a.parts.some((p) => p.role === "scope" && p.from.pack === "iron" && p.object.visible !== false), w.name).toBe(true);
      expect(a.sightX).toBeDefined(); // se apunta por el alza
    }, 120000);
  }

  it("alza de mirilla de serie (solo el alza): se marca para ocultarla al apuntar; un alza y punto en una pieza no", async () => {
    const peep = find((x) => x.parts[0].from === "x-p3-m4a4");
    const a = await asm.assemble(peep);
    const d = a.parts.find((p) => p.role === "scope" && p.from.pack === "kit39")!;
    expect(d.object.visible).not.toBe(false);
    expect(d.object.userData.ironRear).toBe("mirilla");
    expect(a.ownSight?.kind).toBe("alza");
    const both = find((x) => x.parts[0].from === "x-p4-g36c");
    const b = await asm.assemble(both);
    expect(b.parts.find((p) => p.role === "scope" && p.from.pack === "kit39")!.object.userData.ironRear).toBeUndefined();
  }, 120000);
});
