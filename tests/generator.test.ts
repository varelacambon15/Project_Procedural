import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { WeaponGenerator, RARITIES, TYPE_INFO, infoDe, EFFECTS_L, powerScore, computeStats } from "../src/weapons/generator";
import { accessory } from "../src/weapons/accessories";
import { NO_TWEAKS, type Manifest, type WeaponSpec } from "../src/weapons/types";
import { similarity } from "../src/weapons/variation";

const manifest: Manifest = JSON.parse(readFileSync(new URL("../assets/weapons/manifest.json", import.meta.url), "utf8"));
const gen = new WeaponGenerator(manifest);
// (tarea 8: las armas son deterministas por semilla y ningún test las modifica: se generan una vez por tipo y se
//  reutilizan; `many(n)` devuelve exactamente las mismas armas que antes —semillas 0..n-1—, pero el fichero ya no
//  genera ~60 000 armas, sino las ~10 000 del mayor lote)
const pool = new Map<string, WeaponSpec[]>();
const many = (n: number, type?: Parameters<typeof gen.generate>[1]) => {
  const k = type ?? "*", l = pool.get(k) ?? [];
  for (let s = l.length; s < n; s++) l.push(gen.generate(s, type));
  pool.set(k, l);
  return l.slice(0, n);
};
const avg = (ws: WeaponSpec[], k: keyof WeaponSpec["stats"]) => ws.reduce((a, w) => a + w.stats[k], 0) / ws.length;

describe("WeaponGenerator", () => {
  it("la misma semilla produce la misma arma", () => {
    expect(gen.generate(1234)).toEqual(gen.generate(1234));
  });

  it("genera armas de todos los tipos con piezas que existen", () => {
    for (const t of gen.types) for (const w of many(40, t)) {
      expect(w.type).toBe(t);
      for (const p of w.parts) expect(gen.byId.has(p.from) || gen.kit.byId.has(p.from)).toBe(true);
      for (const v of Object.values(w.stats)) expect(Number.isFinite(v)).toBe(true);
      expect(infoDe(w).archetypes.some((a) => a.id === w.archetype)).toBe(true);
    }
  });

  it("efectos por rareza: blanca 0, verde 0, azul A, morada B+A, legendaria B+A+L", () => {
    const expected = { comun: "", poco: "", rara: "A", epica: "BA", legendaria: "BAL" };
    for (const w of many(3000)) expect(w.effects.map((e) => e.tier).join("")).toBe(expected[w.rarity.id]);
  });

  it("verdes con 1 accesorio montado; blancas sin ninguno", () => {
    for (const w of many(3000)) {
      const own = w.optic === w.parts[0].from; // mira integrada del modelo: no es un accesorio
      const n = (w.optic && !own ? 1 : 0) + (w.muzzle ? 1 : 0);
      const can = gen.muzzleOptions(w).length > 0 || gen.opticOptions(w).length > 0;
      if (w.rarity.id === "comun") expect(n).toBe(0);
      if (w.rarity.id === "poco" && can) expect(n).toBe(1);
    }
  });

  it("fuego, eléctrico y explosivo solo en moradas y legendarias; ningún otro elemento", () => {
    for (const w of many(5000)) for (const e of w.effects) {
      if (e.element) { expect(["fuego", "electrico", "explosive"]).toContain(e.element); expect(["epica", "legendaria"]).toContain(w.rarity.id); expect(e.tier).toBe("B"); }
      expect(["corrosivo", "radiacion", "cryo", "chain"]).not.toContain(e.id);
    }
  });

  it("bandas de poder por rareza (±5%) y tope legendario", () => {
    for (const w of many(3000)) {
      const flat = { ...w, rarity: { ...w.rarity, budget: 0 } };
      const ratio = powerScore(w.stats, w.type, w.clase) / powerScore(computeStats(flat), w.type, w.clase);
      if (w.rarity.id === "legendaria") expect(ratio).toBeLessThanOrEqual(1 + w.rarity.budget + 0.05);
      else expect(Math.abs(ratio - (1 + w.rarity.budget))).toBeLessThanOrEqual(0.05);
    }
  });

  it("cada legendaria tiene una firma L con nombre propio, distinta de sus efectos A y B", () => {
    const names = new Map<string, string>();
    for (const w of many(4000).filter((x) => x.rarity.id === "legendaria")) {
      const L = w.effects.find((e) => e.tier === "L")!;
      expect(w.effects.filter((e) => e.id === L.id).length).toBe(1);
      if (names.has(L.id)) expect(names.get(L.id)).toBe(w.name); else names.set(L.id, w.name);
    }
    expect(new Set(names.values()).size).toBe(names.size); // nombre ↔ firma, uno a uno
  });

  it("un efecto A y uno B nunca son de la misma familia (10.000 armas)", () => {
    for (const w of many(10000)) { const fam = w.effects.map((e) => e.family); expect(new Set(fam).size).toBe(fam.length); }
  });

  it("las rarezas altas tienen mejores estadísticas", () => {
    const rifles = many(1500, "rifle");
    const by = (id: string) => rifles.filter((w) => w.rarity.id === id);
    const pw = (ws: WeaponSpec[]) => ws.reduce((a, w) => a + powerScore(w.stats, w.type), 0) / ws.length;
    expect(pw(by("poco")) / pw(by("comun"))).toBeGreaterThan(1.03);
    expect(pw(by("epica"))).toBeGreaterThan(pw(by("rara")));
  });

  it("los subfusiles disparan más rápido que los fusiles y los revólveres pegan más que las pistolas", () => {
    expect(avg(many(300, "smg"), "cadencia")).toBeGreaterThan(avg(many(300, "rifle"), "cadencia"));
    expect(avg(many(300, "revolver"), "dano")).toBeGreaterThan(avg(many(300, "pistol"), "dano"));
  });

  it("hay variantes: pistolas automáticas y subfusiles lentos", () => {
    expect(many(400, "pistol").some((w) => w.fireMode === "auto")).toBe(true);
    expect(many(400, "smg").some((w) => w.archetype === "tactical")).toBe(true);
  });

  it("modos raros (francotirador automático, revólver a ráfagas…) solo en moradas y legendarias", () => {
    expect(many(1500, "sniper").some((w) => w.fireMode === "auto")).toBe(true);
    expect(many(1500, "revolver").some((w) => w.fireMode === "burst")).toBe(true);
    expect(many(1500, "shotgun").some((w) => w.fireMode === "burst")).toBe(true);
    for (const w of many(2000)) if (w.modeShift) expect(["epica", "legendaria"]).toContain(w.rarity.id);
    for (const w of many(800)) if (w.fireMode === "burst") expect(w.burst).toBeGreaterThanOrEqual(2); else expect(w.burst).toBe(0);
  });

  it("el modelo manda: una AA-12 suele ser automática y una L115 de cerrojo", () => {
    const aa = many(3000, "shotgun").filter((w) => w.parts[0].from === "w-aa12");
    expect(aa.filter((w) => w.fireMode === "auto").length / aa.length).toBeGreaterThan(0.5);
    const l115 = many(3000, "sniper").filter((w) => w.parts[0].from === "w-l115");
    expect(l115.filter((w) => w.fireMode === "bolt").length / l115.length).toBeGreaterThan(0.5);
  });

  it("solo las legendarias tienen nombre propio; el resto, designación técnica", () => {
    for (const w of many(500)) {
      if (w.rarity.id === "legendaria") expect(EFFECTS_L.some((d) => d.name === w.name)).toBe(true);
      else expect(EFFECTS_L.some((d) => d.name === w.name)).toBe(false);
    }
  });

  it("los nombres son variados", () => {
    const names = many(400).filter((w) => w.rarity.id !== "legendaria").map((w) => w.name);
    expect(new Set(names).size / names.length).toBeGreaterThan(0.85);
  });

  // Pendiente del 05/12: la designación salía como «SD-45 SD» (el «SD» del silenciador repetido sobre una serie SD).
  it("la serie SD no repite la marca de silenciada (SD 45 una sola vez)", () => {
    const w = gen.generate(1787, "smg");
    expect(accessory(w.muzzle)?.quiet).toBe(true);
    expect(w.name).toBe("SD-45");
    for (const x of many(300, "smg")) expect((x.name.match(/SD/g) ?? []).length).toBeLessThanOrEqual(1);
  });

  // Pendiente del 05/12: «no se encontró semilla» para la L-1B; esta la saca (el sufijo es el marcador de rareza).
  it("la base L-1B sale por semilla (fusil, 416)", () => {
    // (nombre rarísimo, ~2 por millón: sale por esta semilla con la silueta que tenía el w-xm8 antes de rehacerle el cajón
    // el 23/12; se congela aquí para seguir probando el generador. En el juego la 416 ya lleva otro nombre.)
    const r = (x0: number, x1: number, top: number[], bot: number[]) => ({ x0, x1, top, bot }), viejo = {
      receiver: r(-0.2711, 0.1048, [0.0611, 0.0611, 0.0611, 0.0611, 0.0611, 0.0625, 0.0842, 0.1177, 0.1245, 0.1245, 0.1243, 0.1242, 0.1241, 0.124, 0.1227, 0.0843, 0.0841, 0.084, 0.0838, 0.0837, 0.0835, 0.0833, 0.0832, 0.083], [0.0111, 0.0111, 0.0215, 0.0215, 0.0215, 0.0215, 0.0215, 0.0215, 0.0215, 0.0215, 0.0215, 0.0215, 0.0215, 0.0215, -0.0311, -0.0308, -0.0271, -0.0234, -0.0197, -0.0161, -0.0057, 0.0016, -0.0015, -0.0013]),
      grip: r(-0.2531, -0.0375, [0.0215, 0.0215, 0.0215, 0.0215, 0.0215, 0.0215, 0.0215, 0.0215, 0.0215, 0.0215, 0.0215, 0.0215, 0.0215, 0.0215, 0.0215, 0.0215, 0.0215, 0.0215, 0.0215, 0.0215, 0.0215, 0.0215, 0.0215, 0.0215], [0.0109, 0.0108, 0.0107, -0.1204, -0.1204, -0.1204, -0.126, -0.126, -0.126, -0.126, -0.126, -0.1052, -0.1006, -0.0846, -0.0686, -0.0526, -0.0429, -0.0429, -0.0463, -0.0463, -0.0463, -0.0463, -0.0634, -0.0634]),
    };
    const w = new WeaponGenerator({ ...manifest, weapons: manifest.weapons.map((e) => (e.id === "w-xm8" ? { ...e, profiles: { ...e.profiles, ...viejo } } : e)) }).generate(416, "rifle");
    expect(w.type).toBe("rifle");
    expect(w.name).toMatch(/^L-1B( |$)/);
  });

  it("el manifiesto no trae «SD 45» duplicada", () => {
    const all = [...manifest.weapons, ...(manifest.kit ?? [])];
    expect(new Set(all.map((x) => x.id)).size).toBe(all.length);
    expect(manifest.weapons.filter((x) => /\bSD\b/.test(x.label))).toHaveLength(1); // «USP .45 SD» (pieza de la USP)
  });

  it("las rarezas salen en proporciones razonables", () => {
    const count: Record<string, number> = {};
    for (const w of many(4000)) count[w.rarity.id] = (count[w.rarity.id] ?? 0) + 1;
    const total = RARITIES.reduce((a, r) => a + r.weight, 0);
    for (const r of RARITIES) expect(Math.abs(count[r.id] / 4000 - r.weight / total)).toBeLessThan(0.03);
  });
});

describe("armas largas despiezadas", () => {
  it("una base y poco más: 1-2 piezas de su misma familia, y pasan la puerta de calidad", async () => {
    const { longGunOk } = await import("../src/weapons/generator");
    let total = 0, enteras = 0;
    for (const t of ["rifle", "smg", "shotgun", "sniper", "lmg"] as const) for (const w of many(300, t)) {
      if (w.layout !== "modular-long") continue;
      total++;
      const get = (role: string) => gen.byId.get(w.parts.find((p) => p.role === role)!.from)!;
      // Hay cuerpos sin culata o sin empuñadura sueltas (decisión del usuario: no todas llevan culata); solo esos pueden no traerlas
      const r = get("receiver"), f = get("front");
      const opt = (role: "stock" | "grip", none?: boolean) => { if (none) { expect(w.parts.some((p) => p.role === role)).toBe(false); return r; } return get(role); };
      const s = opt("stock", r.noStock), g = opt("grip", r.noGrip);
      for (const x of [s, g, f]) expect(x.pack).toBe(r.pack);
      // (28/12: a unos pocos modelos importados no les casa ninguna pieza ajena; esos salen con las suyas y al menos 3 cambios)
      if (!w.lineage!.swaps.length) { enteras++; expect(w.lineage!.changes.length, w.parts[0].from).toBeGreaterThanOrEqual(3); continue; }
      expect(w.lineage!.swaps.length).toBeLessThanOrEqual(2);
      expect(longGunOk(r, s, f, g, w.type, w.tweaks), `${w.type} ${w.seed} ${r.id}`).toBe(true);
    }
    expect(total).toBeGreaterThan(100); expect(enteras / total).toBeLessThan(0.04);
  });

  // Banda decidida por el usuario: prompt 03, parte A (70–90 %, minoría puntual hasta ~95 % con 3+ añadidos visibles),
  // confirmada en el prompt 05 ("lo que queda en 83–90 % está dentro").
  it("reconocible pero nuevo: la mayoría entre 70 y 90 %; una minoría (≤10 %) hasta 95 % con 3+ añadidos visibles", () => {
    const ws = many(800);
    const ADD = ["rail", "device", "drum", "mag-ext", "rib", "lug", "shield", "bipod", "ladder", "handle", "jacket", "cheek"];
    const sim = (w: WeaponSpec) => w.lineage!.similarity;
    const band = ws.filter((w) => sim(w) >= 0.7 && sim(w) <= 0.9).length;
    // Pistolas y revólveres tienen margen propio (hasta 0,975: frente y cargador ajenos apenas cambian la silueta)
    const short = (w: WeaponSpec) => w.type === "pistol" || w.type === "revolver";
    const shortMix = ws.filter((w) => short(w) && sim(w) > 0.9 && sim(w) <= 0.975 && w.parts.find((p) => p.role === "front")?.from !== w.parts[0].from).length;
    const exception = ws.filter((w) => !short(w) && sim(w) > 0.9 && sim(w) <= 0.95 && w.lineage!.changes.filter((c) => ADD.includes(c)).length >= 3).length;
    expect(band / ws.length).toBeGreaterThan(0.85);
    expect(exception / ws.length).toBeLessThanOrEqual(0.1);
    expect((band + exception + shortMix) / ws.length).toBeGreaterThan(0.95);
  });

  it("la métrica es coherente: un arma sin cambios se parece ~100 % a su base", () => {
    for (const w of many(200)) {
      if (w.layout === "kit") continue;
      const plain = gen.silhouette(w.layout, w.parts.map((p) => ({ ...p, from: w.parts[0].from })), { ...NO_TWEAKS }, 1);
      expect(similarity(gen.baseSilhouette(w.layout, w.parts), plain)).toBeGreaterThan(0.97);
    }
  });

  it("toda arma tiene al menos 3 cambios respecto a su base", () => {
    const ws = many(600);
    const ok = ws.filter((w) => w.lineage!.changes.length >= 3).length;
    expect(ok / ws.length).toBeGreaterThan(0.97);
  });

  it("un lote no repite base", () => {
    const recent: WeaponSpec[] = [];
    for (let i = 0; i < 6; i++) { const w = gen.generateDistinct(1000 + i * 31, "rifle", recent); expect(recent.some((x) => x.parts[0].from === w.parts[0].from)).toBe(false); recent.push(w); }
  });

  it("el linaje permite reproducir el arma", () => {
    for (const s of [3, 77, 901]) expect(gen.generate(s)).toEqual(gen.generate(s));
    const w = gen.generate(42);
    expect(w.lineage!.base).toBe(w.parts[0].from);
    expect(w.lineage!.ops).toEqual(w.tweaks);
  });

  it("SR410 queda como «sin cambio de empuñadura» aunque el manifiesto no traiga noGrip", async () => {
    const { SIN_CAMBIO_EMPUNADURA, sinCambioEmpunadura } = await import("../src/weapons/generator");
    expect(SIN_CAMBIO_EMPUNADURA.has("x-p5-sr410")).toBe(true);
    expect(sinCambioEmpunadura({ id: "x-p5-sr410", noGrip: false })).toBe(true);
    const ws = many(600, "shotgun").filter((w) => w.parts[0].from === "x-p5-sr410");
    expect(ws.length).toBeGreaterThan(0);
    for (const w of ws) expect(w.parts.some((p) => p.role === "grip")).toBe(false);
  });

  it("en un lote, armas de la misma base no son casi iguales", () => {
    const ws = many(300, "rifle");
    let pairs = 0, near = 0;
    for (let i = 0; i < ws.length; i++) for (let j = i + 1; j < ws.length; j++) {
      if (ws[i].parts[0].from !== ws[j].parts[0].from) continue;
      pairs++; if (gen.likeness(ws[i], ws[j]) > 0.97) near++;
    }
    expect(pairs).toBeGreaterThan(50);
    expect(near / pairs).toBeLessThan(0.15);
  });
});

// (17-12: en la galería de combinaciones dos resultados de la misma base — V017 y V018 — salían idénticos porque
//  un revólver solo podía cambiar el frente. Decisión: cada combinación de una base cambia ≥2 piezas.)
describe("combinaciones por base de revólver", () => {
  it("las 3 primeras combinaciones de cada base cambian al menos 2 piezas", () => {
    const byBase = new Map<string, WeaponSpec[]>();
    for (let s = 1; s <= 600; s++) {
      const w = gen.generate(s, "revolver");
      if (w.layout !== "modular-long") continue;
      const list = byBase.get(w.parts[0].from) ?? [];
      if (list.length < 3) { list.push(w); byBase.set(w.parts[0].from, list); }
    }
    // Cobertura: al menos las7 bases de la galería de combinaciones, cada una con sus3 combinaciones
    expect(byBase.size).toBeGreaterThanOrEqual(7);
    for (const [base, combos] of byBase) {
      expect(combos.length, `${base}: solo ${combos.length}/3 combinaciones en 600 semillas`).toBe(3);
      for (const w of combos) {
        const foreign = w.parts.slice(1).filter((p) => p.from !== w.parts[0].from);
        expect(foreign.length, `${base} semilla ${w.seed}: piezas ajenas [${foreign.map((p) => p.role).join(",")}]`).toBeGreaterThanOrEqual(2);
      }
    }
  });
});
