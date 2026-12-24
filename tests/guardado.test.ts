// Robustez del guardado (claude/guardado): cortes, copias, daños, versiones, dos pestañas y almacenamiento lleno.
// Regla única que se comprueba en todos los casos: el inventario no se pierde.
import { beforeAll, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { WeaponGenerator } from "../src/weapons/generator";
import { MemoryStorage } from "../src/game/storage";
import { AUTO, SAVE_VERSION, SaveManager, parseSave, type LoadResult, type SaveData, type SlotId } from "../src/game/save";
import { newAcc } from "../src/weapons/accbank";
import { makeGrenade } from "../src/game/grenades";
import { makeGadget } from "../src/game/gadgets";
import { makeArmor } from "../src/game/armor";
import { cleanSettings } from "../src/game/settings";
import { hasKey } from "../src/i18n";
import { Inventory, makeItem } from "../src/game/inventory";
import { placeWeapons, savedWeapons } from "../src/game/saveinv";
import type { Manifest, WeaponSpec } from "../src/weapons/types";

const gen = new WeaponGenerator(JSON.parse(readFileSync(new URL("../assets/weapons/manifest.json", import.meta.url), "utf8")) as Manifest);
const specs: WeaponSpec[] = [];
beforeAll(() => { for (let i = 0; i < 8; i++) specs.push(gen.generate(100 + i * 7)); });

/** Partida con inventario de verdad: `n` armas, 3 accesorios, 2 granadas, 2 equipos y 2 armaduras. */
function game(n = 6, extra: Partial<SaveData> = {}): SaveData {
  return {
    version: SAVE_VERSION, savedAt: "", name: "Partida", playSeconds: 3600, credits: 1234, data: 55,
    weapons: Array.from({ length: n }, (_, i) => ({ spec: structuredClone(specs[i % specs.length]), ammo: 3, area: i < 2 ? "equip" as const : "pack" as const, index: i < 2 ? i : i - 2 })),
    active: 0, bank: [newAcc("optic", "acc:reddot"), newAcc("muzzle", "acc:brake"), newAcc("light", "pa-combo")], shop: { spent: 10, history: [] },
    settings: { fov: 90 }, lang: "es", pixelLevel: 48,
    grenades: [makeGrenade(1, "frag", "rara"), makeGrenade(2, "mine", "epica")], grenadeActive: 0,
    gadgets: [makeGadget(3, "turret", "rara"), makeGadget(4, "shield", "epica")], gadgetActive: 0,
    armors: [makeArmor(5, "head", "rara"), makeArmor(6, "torso", "epica")], worn: { head: null, torso: null, legs: null },
    progress: { level: 12, xp: 40, skills: {}, superTokens: 1 },
    ...extra,
  };
}
const names = (r: LoadResult) => (r.ok ? r.data.weapons.map((w) => w.spec.name) : []);
const count = (r: LoadResult) => (r.ok ? r.data.weapons.length : 0);
/** Empieza una sesión (partida nueva o cargada) si el gestor lo admite: el de antes no tenía ese paso. */
const begin = async (m: SaveManager, from: string | null, r?: LoadResult) => { await (m as unknown as { begin?: (f: string | null, r?: LoadResult) => Promise<void> }).begin?.(from, r); };
const copies = async (m: SaveManager) => (await (m as unknown as { copies?: () => Promise<{ slot: string; weapons?: number; credits?: number; error?: string }[]> }).copies?.()) ?? [];
/** Todas las partidas que se pueden cargar todavía, salgan de una ranura o de una copia. */
async function reachable(m: SaveManager): Promise<SaveData[]> {
  const out: SaveData[] = [];
  for (const k of [...(await m.list()), ...(await copies(m))].map((x) => x.slot)) { const r = await m.load(k as SlotId); if (r.ok) out.push(r.data); }
  return out;
}
const quota = () => Object.assign(new Error("The quota has been exceeded."), { name: "QuotaExceededError" });
/** Almacén con tope de espacio, como localStorage. */
class SmallStorage extends MemoryStorage {
  cap = Infinity; blocked = false; dieAfter = Infinity; torn = false;
  used() { let n = 0; for (const [k, v] of this.map) n += k.length + v.length; return n; }
  protected set(k: string, v: string) {
    if (this.blocked) throw Object.assign(new Error("denied"), { name: "SecurityError" });
    if (this.dieAfter-- <= 0) { if (this.torn && this.dieAfter === -1) super.set(k, v.slice(0, v.length >> 1)); throw new Error("corte de luz"); }
    if (this.used() - (this.map.get(k)?.length ?? -k.length) + v.length > this.cap) throw quota();
    super.set(k, v);
  }
}

describe("1 · corte a mitad de guardado", () => {
  it("se corte donde se corte, siempre carga entera la partida nueva o la anterior", async () => {
    for (const torn of [false, true]) for (let at = 0; at < 6; at++) {
      const st = new SmallStorage(), m = new SaveManager(st);
      await m.save("slot1", game(4)); await m.save("slot1", game(5));
      st.dieAfter = at; st.torn = torn;
      await m.save("slot1", game(6)).catch(() => undefined);
      st.dieAfter = Infinity;
      const r = await new SaveManager(st).load("slot1");
      expect([5, 6], `corte en el paso ${at}${torn ? " (a medio escribir)" : ""}`).toContain(count(r));
    }
  });
  it("dos cortes seguidos tampoco dejan la ranura sin partida", async () => {
    for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) {
      const st = new SmallStorage(), m = new SaveManager(st);
      await m.save("slot1", game(5));
      for (const at of [a, b]) { st.dieAfter = at; st.torn = true; await m.save("slot1", game(6)).catch(() => undefined); }
      st.dieAfter = Infinity;
      expect(count(await new SaveManager(st).load("slot1")), `cortes ${a} y ${b}`).toBeGreaterThanOrEqual(5);
    }
  });
});

describe("2 · datos dañados", () => {
  const damaged = async (hurt: (text: string) => string, saves = 2) => {
    const st = new MemoryStorage(), m = new SaveManager(st);
    for (let i = 0; i < saves; i++) await m.save("slot1", game(5 + i));
    st.map.set("slot1", hurt(st.map.get("slot1")!));
    return new SaveManager(st).load("slot1");
  };
  it("archivo cortado, vacío, en blanco o con basura: se recupera solo de la copia anterior y lo dice", async () => {
    for (const [what, hurt] of [["cortado", (t: string) => t.slice(0, t.length * 0.7)], ["vacío", () => ""], ["ceros", (t: string) => "\0".repeat(t.length)], ["basura", () => "basura"], ["null", () => "null"], ["lista", () => "[]"]] as [string, (t: string) => string][]) {
      const r = await damaged(hurt);
      expect(count(r), what).toBeGreaterThanOrEqual(5);
      expect(r.ok && (r as { recovered?: string }).recovered, what).toBe("backup");
    }
  });
  it("un byte cambiado que sigue siendo JSON válido se detecta (suma de comprobación)", async () => {
    const r = await damaged((t) => t.replace('"credits":1234', '"credits":9234'));
    expect(r.ok && r.data.credits).toBe(1234);
  });
  it("sin copia anterior (partida de hoy, cortada): se rescatan las armas enteras que quedan", async () => {
    const text = JSON.stringify(game(6)), st = new MemoryStorage();
    st.map.set("slot1", text.slice(0, text.indexOf('"weapons"') + (text.indexOf('"active":0') - text.indexOf('"weapons"')) * 0.8));
    const r = await new SaveManager(st).load("slot1");
    expect(count(r)).toBeGreaterThanOrEqual(3); expect(r.ok && r.data.credits).toBe(1234);
  });
  it("sin copia anterior, con un trozo ilegible en medio: se pierde solo el arma tocada", async () => {
    const text = JSON.stringify(game(6)), at = text.indexOf('"spec"', text.length * 0.3) + 200, st = new MemoryStorage();
    st.map.set("slot1", text.slice(0, at) + "\0\0\0\0" + text.slice(at + 4));
    const r = await new SaveManager(st).load("slot1");
    expect(count(r)).toBeGreaterThanOrEqual(5);
    expect(r.ok && r.data.bank.length).toBe(3); expect(r.ok && r.data.armors?.length).toBe(2);
  });
  it("un arma con cualquier parte dañada no tira las demás, ni el banco, ni el equipo", () => {
    const hurts: [string, (w: Record<string, unknown>) => void][] = [];
    const base = game(1).weapons[0].spec as unknown as Record<string, unknown>;
    for (const k of Object.keys(base)) for (const v of [null, 7, "x", [null], {}]) hurts.push([`spec.${k}=${JSON.stringify(v)}`, (w) => { (w.spec as Record<string, unknown>)[k] = v; }]);
    for (const k of ["spec", "ammo", "area", "index"]) for (const v of [null, -1, "x", {}]) hurts.push([`${k}=${JSON.stringify(v)}`, (w) => { w[k] = v; }]);
    const bad: string[] = [];
    for (const [what, hurt] of hurts) {
      const g = game(4), good = g.weapons.map((w) => w.spec.name).filter((_, i) => i !== 1);
      hurt(g.weapons[1] as unknown as Record<string, unknown>);
      let r: LoadResult | null = null; try { r = parseSave(JSON.stringify(g)); } catch { /* lanza: mal */ }
      if (!r?.ok || !good.every((n) => names(r!).includes(n)) || r.data.bank.length !== 3 || r.data.armors?.length !== 2) bad.push(what);
    }
    expect(bad).toEqual([]);
  });
  it("cualquier otro campo dañado no tira las armas", () => {
    const bad: string[] = [];
    for (const k of Object.keys(game(1)).filter((x) => x !== "weapons").concat("contracts", "challenges", "reticles", "campaign", "records", "loadouts", "placed", "furniture", "supersOwned", "superId"))
      for (const v of [null, -5, "x", [null], [{}], { a: null }, { list: [null] }]) {
        if (k === "version" && v === -5) continue;
        let r: LoadResult | null = null; try { r = parseSave(JSON.stringify({ ...game(3), [k]: v })); } catch { /* lanza: mal */ }
        if (count(r ?? { ok: false, error: "corrupt" }) !== 3) bad.push(`${k}=${JSON.stringify(v)}`);
      }
    expect(bad).toEqual([]);
  });
  it("lo que no se entiende se aparta en la partida (no se borra) y sobrevive a guardar y cargar", async () => {
    const m = new SaveManager(new MemoryStorage()), g = game(3) as unknown as { weapons: unknown[] };
    const weird = { spec: { type: "railgun-de-otra-version", seed: 77 }, area: "pack", index: 5 };
    g.weapons.push(weird);
    const r = parseSave(JSON.stringify(g)); expect(r.ok && r.dropped).toBe(1); if (!r.ok) return;
    await m.save("slot1", r.data);
    const again = await m.load("slot1"); expect(again.ok).toBe(true); if (!again.ok) return;
    expect(JSON.stringify(again.data)).toContain("railgun-de-otra-version");
    expect(again.dropped).toBe(0); // (ya avisado: no se repite el aviso en cada carga)
  });
});

describe("3 · versiones", () => {
  it("una partida v1 con el inventario a medias migra lo que tiene", () => {
    const r = parseSave(JSON.stringify({ version: 1, inventory: { equip: { 0: specs[0] }, pack: [null, specs[1], 5] }, scrap: 35 }));
    expect(names(r)).toContain(specs[1].name); expect(r.ok && r.data.credits).toBe(35);
  });
  it("el número de versión dañado no tira la partida", () => {
    for (const version of ["5", null, 4.5, 0]) expect(count(parseSave(JSON.stringify({ ...game(3), version }))), String(version)).toBe(3);
  });
  it("una partida de versión futura no se carga, pero jugar con esta versión no la borra", async () => {
    const st = new MemoryStorage(), future = JSON.stringify({ ...game(6), version: SAVE_VERSION + 1, cosaNueva: { a: 1 } });
    st.map.set(AUTO, future);
    const m = new SaveManager(st);
    expect(await m.load(AUTO)).toMatchObject({ ok: false, error: "newer" });
    await begin(m, null); await m.save(AUTO, game(0)); await m.save(AUTO, game(1)); await m.save(AUTO, game(1));
    expect([...st.map.values()]).toContain(future);
    expect((await copies(m)).some((c) => c.error === "newer")).toBe(true);
  });
});

describe("4 · dos pestañas", () => {
  it("la pestaña vieja no pisa a la nueva: falla con «conflict» y su partida queda aparte", async () => {
    const st = new MemoryStorage(), a = new SaveManager(st), b = new SaveManager(st);
    await begin(a, null); await a.save(AUTO, game(2));
    const r = await b.load(AUTO); await begin(b, AUTO, r); await b.save(AUTO, game(8));
    let kind = ""; try { await a.save(AUTO, game(3)); } catch (e) { kind = (e as { kind?: string }).kind ?? ""; }
    expect(count(await new SaveManager(st).load(AUTO))).toBe(8);
    expect(kind).toBe("conflict");
    expect((await reachable(new SaveManager(st))).map((d) => d.weapons.length)).toContain(3);
  });
  it("una sola pestaña nunca se avisa a sí misma, ni con guardados seguidos sin esperar", async () => {
    const m = new SaveManager(new MemoryStorage()); await begin(m, null);
    await Promise.all([m.save(AUTO, game(1)), m.save(AUTO, game(2)), m.save(AUTO, game(3))]);
    expect(count(await m.load(AUTO))).toBe(3);
  });
});

describe("5 · almacenamiento lleno o bloqueado", () => {
  it("lleno: avisa con «full», no toca lo anterior y vuelve a guardar en cuanto hay sitio", async () => {
    const st = new SmallStorage(), m = new SaveManager(st); await begin(m, null);
    await m.save(AUTO, game(3)); await m.save("slot1", game(4));
    st.cap = st.used() + 10;
    let kind = ""; try { await m.save(AUTO, game(8)); } catch (e) { kind = (e as { kind?: string }).kind ?? ""; }
    expect(kind).toBe("full");
    expect(count(await new SaveManager(st).load(AUTO))).toBe(3); expect(count(await new SaveManager(st).load("slot1"))).toBe(4);
    st.cap = Infinity; await m.save(AUTO, game(8)); expect(count(await m.load(AUTO))).toBe(8);
  });
  it("casi lleno: si cabe la partida pero no una segunda copia, se guarda igual", async () => {
    const st = new SmallStorage(), m = new SaveManager(st); await begin(m, null);
    await m.save(AUTO, game(3));
    st.cap = JSON.stringify(game(4)).length + 400;
    await m.save(AUTO, game(4));
    expect(count(await new SaveManager(st).load(AUTO))).toBe(4);
  });
  it("bloqueado por el navegador: avisa con «blocked»", async () => {
    const st = new SmallStorage(), m = new SaveManager(st); st.blocked = true;
    let kind = ""; try { await m.save("slot1", game(1)); } catch (e) { kind = (e as { kind?: string }).kind ?? ""; }
    expect(kind).toBe("blocked");
  });
});

describe("6 · empezar o cargar otra partida no borra la que solo estaba en el autoguardado", () => {
  it("partida nueva: la anterior sigue recuperable", async () => {
    const st = new MemoryStorage(), a = new SaveManager(st); await begin(a, null); await a.save(AUTO, game(7));
    const b = new SaveManager(st); await begin(b, null); for (let i = 0; i < 5; i++) await b.save(AUTO, game(0, { playSeconds: i }));
    expect((await reachable(new SaveManager(st))).map((d) => d.weapons.length)).toContain(7);
  });
  it("cargar por error una ranura vieja: el autoguardado más avanzado sigue recuperable", async () => {
    const st = new MemoryStorage(), m = new SaveManager(st); await begin(m, null);
    await m.save("slot1", game(2, { playSeconds: 600 })); await m.save(AUTO, game(8, { playSeconds: 36000 }));
    const r = await m.load("slot1"); await begin(m, "slot1", r); for (let i = 0; i < 4; i++) await m.save(AUTO, game(2, { playSeconds: 700 + i }));
    expect((await reachable(new SaveManager(st))).map((d) => d.weapons.length)).toContain(8);
  });
  it("muchas partidas nuevas seguidas no echan a la partida larga", async () => {
    const st = new MemoryStorage(); { const m = new SaveManager(st); await begin(m, null); await m.save(AUTO, game(7, { playSeconds: 90000 })); }
    for (let g = 0; g < 12; g++) { const m = new SaveManager(st); await begin(m, null); await m.save(AUTO, game(1, { playSeconds: 60 + g, name: `n${g}` })); }
    expect((await reachable(new SaveManager(st))).map((d) => d.weapons.length)).toContain(7);
    expect(st.map.size).toBeLessThan(14); // (y no crece sin fin)
  });
});

describe("7 · compatibilidad", () => {
  it("una partida guardada hoy (sin suma ni copia) carga exactamente igual", async () => {
    const g = game(6), st = new MemoryStorage(); st.map.set("slot1", JSON.stringify(g));
    const r = await new SaveManager(st).load("slot1"); expect(r.ok).toBe(true); if (!r.ok) return;
    expect(r.dropped).toBe(0); expect(r.data.weapons).toEqual(g.weapons.map((w) => JSON.parse(JSON.stringify(w))));
    for (const k of ["bank", "grenades", "gadgets", "armors", "credits", "progress", "settings", "worn", "data"] as const) expect(r.data[k], k).toEqual(JSON.parse(JSON.stringify(g[k])));
  });
  it("lo que se guarda ahora lo sigue leyendo el formato de siempre (JSON, misma versión, mismos campos)", async () => {
    const st = new MemoryStorage(); await new SaveManager(st).save("slot1", game(4));
    const d = JSON.parse(st.map.get("slot1")!); expect(d.version).toBe(5); expect(d.weapons).toHaveLength(4);
  });
});

describe("8 · del inventario a la partida y vuelta", () => {
  const item = (i: number) => makeItem(structuredClone(specs[i]));
  const all = (ws: { spec: WeaponSpec }[]) => ws.map((w) => w.spec.name).sort();
  it("cerrar en pleno reto diario o ruleta: se guardan tus armas, no las prestadas, y lo que hayas recogido", () => {
    const inv = new Inventory(), [a, b, bag, loan, loot] = [0, 1, 2, 3, 4].map(item);
    inv.equip[0] = loan; inv.equip[1] = loot; inv.pack[0] = bag; const loan2 = item(5); inv.pack[1] = loan2;
    const r = savedWeapons(inv, { equip: [a, b], active: 1, uids: new Set([loan.uid, loan2.uid]) });
    expect(all(r.weapons)).toEqual(all([a, b, bag, loot])); expect(r.active).toBe(1);
    expect(r.weapons.filter((w) => w.area === "equip").map((w) => w.spec)).toEqual([a.spec, b.spec]);
    expect(inv.equip).toEqual([loan, loot]); // (guardar no toca la partida en curso)
    expect(savedWeapons(inv, null).weapons).toHaveLength(4);
  });
  it("sitios repetidos, fuera de rango o sin hueco: no se pierde ninguna arma", () => {
    const inv = new Inventory(), ws = Array.from({ length: 70 }, (_, i) => ({ spec: structuredClone(specs[i % 8]), ammo: 1, area: (["equip", "pack", "storage"] as const)[i % 3], index: i % 5 === 0 ? -1 : i % 4 }));
    expect(placeWeapons(inv, ws, (s) => gen.refresh(s))).toEqual([]);
    expect(inv.all).toHaveLength(70);
  });
  it("un arma que no se puede montar vuelve tal cual (para apartarla) y las demás se colocan", () => {
    const inv = new Inventory(), bad = { ...structuredClone(specs[1]), type: "railgun" as never };
    const back = placeWeapons(inv, [{ spec: structuredClone(specs[0]), ammo: 2, area: "pack", index: 0 }, { spec: bad, ammo: 2, area: "pack", index: 1 }, { spec: structuredClone(specs[2]), ammo: NaN, area: "pack", index: 2 }], (s) => gen.refresh(s));
    expect(back.map((w) => w.spec.type)).toEqual(["railgun"]); expect(inv.all).toHaveLength(2);
    expect(inv.all.every((x) => Number.isFinite(x.ammo))).toBe(true);
  });
  it("las armas dañadas al azar que pasen el filtro quedan utilizables o apartadas, nunca rompen la carga", () => {
    const bad: string[] = [], base = specs[0] as unknown as Record<string, unknown>;
    for (const k of Object.keys(base)) for (const v of [null, 7, "x", [null], [{}], {}]) {
      const r = parseSave(JSON.stringify({ version: 5, bank: [], weapons: [{ spec: { ...base, [k]: v }, ammo: 1, area: "pack", index: 0 }, { spec: specs[1], ammo: 1, area: "pack", index: 1 }] }));
      if (!r.ok) { bad.push(`${k}: no carga`); continue; }
      const inv = new Inventory(), back = placeWeapons(inv, r.data.weapons, (s) => gen.refresh(s));
      if (inv.all.length + back.length + (r.data.quarantine?.length ?? 0) !== 2 || !inv.all.some((x) => x.spec.name === specs[1].name)) bad.push(`${k}=${JSON.stringify(v)}`);
    }
    expect(bad).toEqual([]);
  });
});

describe("9 · ajustes y avisos", () => {
  it("un ajuste dañado vuelve a su valor por defecto y los demás se conservan", () => {
    expect(cleanSettings({ fov: null, volume: "x", sensitivity: 1.4, quality: "mega", binds: null, night: true, otro: 3 })).toEqual({ sensitivity: 1.4, night: true, otro: 3 });
    expect(cleanSettings("x")).toEqual({});
  });
  it("los avisos del guardado están en los dos idiomas", () => {
    const keys = [...["full", "blocked", "conflict", "error", "recovered", "partial", "newer", "lost"].flatMap((k) => [`save.warn.${k}`, `save.warn.${k}.d`]), ...["export", "retry", "take", "other", "ok"].map((k) => `save.act.${k}`), ...["alt", "past", "bak", "future", "broken"].map((k) => `save.copy.${k}`), "save.rec.backup", "save.rec.partial"];
    for (const lang of ["en", "es"] as const) expect(keys.filter((k) => !hasKey(lang, k))).toEqual([]);
  });
  it("guardar no se nota: menos de 30 ms con 60 armas", async () => {
    const m = new SaveManager(new MemoryStorage()), g = game(60); await begin(m, null); await m.save(AUTO, g);
    let best = Infinity; for (let i = 0; i < 5; i++) { const t0 = performance.now(); await m.save(AUTO, g); best = Math.min(best, performance.now() - t0); }
    console.log(`autoguardado de 60 armas: ${best.toFixed(1)} ms, ${(JSON.stringify(g).length / 1000).toFixed(0)} k caracteres; sin sello ni copia, ${(() => { const t0 = performance.now(); JSON.stringify(g); return (performance.now() - t0).toFixed(1); })()} ms`);
    expect(best).toBeLessThan(30);
  });
});
