// Tanda 5 de la auditoría del taller: configuraciones con nombre (base compatible, accesorios con su ajuste fino,
// retícula y acabado). Se guardan con la partida, se aplican solo con piezas que el jugador ya tiene (sin crear nada,
// sin tocar créditos y sin duplicar copias), el plan dice lo que falta y una sola entrada de deshacer lo revierte.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { WeaponGenerator } from "../src/weapons/generator";
import { ACC_KINDS, detach, maxTune, mountedAcc, mountedTune, setMountedTune, type AccItem } from "../src/weapons/accbank";
import { addLoadout, applyPlan, cleanLoadoutName, LOADOUT_MAX, LOADOUT_NAME_MAX, makeLoadout, planApply, validateLoadout, type Loadout } from "../src/weapons/loadouts";
import { MemoryStorage } from "../src/game/storage";
import { SAVE_VERSION, SaveManager, parseSave, type SaveData } from "../src/game/save";
import { UndoStack } from "../src/game/ui/workshop";
import { esc } from "../src/game/ui/common";
import type { Manifest } from "../src/weapons/types";

const gen = new WeaponGenerator(JSON.parse(readFileSync(new URL("../assets/weapons/manifest.json", import.meta.url), "utf8")) as Manifest);
// suite-rapida: las 900 specs se generan UNA vez por fichero (generate es determinista por semilla; verificado
// generate(1234) dos veces = mismo JSON). Antes cada host()/tunedHost() regeneraba las 900 (~20 s por test).
const poolCache: ReturnType<typeof gen.generate>[] = [];
const pool = () => {
  while (poolCache.length < 900) poolCache.push(gen.generate(poolCache.length * 17 + 3));
  return poolCache;
};

/** Arma con mira y boca montadas (dos zonas para comprobar el ida y vuelta completo). */
function host() {
  const w = pool().find((x) => mountedAcc(x, "optic") && mountedAcc(x, "muzzle"));
  if (!w) throw new Error("no hay arma con mira y boca");
  return structuredClone(w); // clon: ningún test puede mutar la plantilla compartida
}
/** Arma con mira cuyo ajuste admite ±0,5 (para que la configuración lleve un `tune` de verdad). */
function tunedHost() {
  for (const base of pool()) {
    if (!mountedAcc(base, "optic") || !mountedAcc(base, "muzzle")) continue;
    if (maxTune(gen, base, "optic") < 0.5) continue;
    const w = structuredClone(base);
    setMountedTune(gen, w, "optic", 0.5);
    if (mountedTune(w, "optic") === 0.5) return w;
  }
  throw new Error("no hay arma con margen de ajuste en la mira");
}

/** Guardado mínimo pero válido, con la lista de configuraciones que se quiera. */
const game = (weapons: SaveData["weapons"], loadouts: Loadout[]): SaveData => ({
  version: SAVE_VERSION, savedAt: "", name: "Prueba", playSeconds: 30, credits: 250,
  weapons, active: 0, bank: [], shop: { spent: 0, history: [] }, settings: {}, lang: "es", pixelLevel: 64, loadouts,
});
/** Un arma guardada cualquiera (las configuraciones no dependen de ella). */
const savedWeapon = (): SaveData["weapons"][number] => ({ spec: gen.generate(11), ammo: 4, area: "equip", index: 0 });

/** Desmonta al banco todo lo que se pueda (lo que no quepa en la banda se queda montado). */
function strip(w: ReturnType<typeof host>) {
  const changed = structuredClone(w), bank: AccItem[] = [];
  for (const k of ACC_KINDS) { const a = detach(gen, changed, k); if (a) bank.push(a); }
  return { changed, bank };
}

describe("configuraciones con nombre: guardado y validación", () => {
  it("una configuración sobrevive a guardar y cargar la partida (y las inválidas se descartan)", async () => {
    const w = host(), l = makeLoadout("Verde oliva", w);
    const m = new SaveManager(new MemoryStorage());
    await m.save("slot1", game([savedWeapon()], [l]));
    const r = await m.load("slot1");
    expect(r.ok).toBe(true); if (!r.ok) return;
    expect(r.data.loadouts).toEqual([l]);
    expect(r.data.loadouts![0].acc).toEqual(l.acc);
    // En crudo: una configuración sin nombre o sin base se descarta; el resto sigue cargando
    const raw = { ...game([savedWeapon()], [l, { name: "", base: l.base, type: l.type, acc: {} }, { name: "sin base", base: "", type: l.type, acc: {} }]) };
    const p = parseSave(JSON.stringify(raw));
    expect(p.ok).toBe(true); if (!p.ok) return;
    expect(p.data.loadouts).toEqual([l]);
    // Tope de 12 también al cargar
    const many = { ...game([savedWeapon()], []), loadouts: Array.from({ length: LOADOUT_MAX + 4 }, (_, i) => makeLoadout(`c${i}`, w)) };
    const q = parseSave(JSON.stringify(many));
    expect(q.ok && q.data.loadouts!.length).toBe(LOADOUT_MAX);
  });

  it("valida forma y ajuste: número recortado, zona inválida fuera y sin tocar el arma", () => {
    const w = host();
    const l = makeLoadout("  Prueba  ", w);
    expect(l.name).toBe("Prueba");
    expect(l.base).toBe(w.parts[0].from);
    expect(l.type).toBe(w.type);
    expect(validateLoadout({ ...l, acc: { ...l.acc, optic: { id: "acc:reddot", tune: 3 }, basura: { id: "x" } } })!.acc.optic).toEqual({ id: "acc:reddot", tune: 1 });
    expect(validateLoadout({ ...l, acc: { light: { id: "pa-light-long", tune: 0.5 } } })!.acc.light).toEqual({ id: "pa-light-long" });
    expect(validateLoadout(null)).toBeNull();
    expect(validateLoadout({ ...l, type: "nave" })).toBeNull();
  });
});

describe("aplicar una configuración", () => {
  it("con todas las piezas en el banco deja el arma como al guardarla, con sus ajustes", () => {
    const w = tunedHost(), l = makeLoadout("Con ajuste", w);
    expect(l.acc.optic?.tune).toBe(0.5);
    const { changed, bank } = strip(w);
    const plan = planApply(l, changed, bank, gen);
    expect(plan.baseOk).toBe(true); expect(plan.typeOk).toBe(true);
    expect(plan.ok).toBe(true);
    const r = applyPlan(plan, changed, bank, gen);
    expect(r.ok).toBe(true); expect(r.changed).toBe(true);
    // Mismas piezas, mismo ajuste y mismas estadísticas que al guardarla
    for (const k of ACC_KINDS) expect(mountedAcc(r.spec, k)).toBe(mountedAcc(w, k));
    expect(mountedTune(r.spec, "optic")).toBe(0.5);
    expect(r.spec.stats).toEqual(w.stats);
    expect(r.spec.paint.id).toBe(w.paint.id);
    expect(r.spec.reticle).toBe(w.reticle);
    // Nada duplicado: lo que se desmontó vuelve al banco y lo que se monta sale de él
    expect(changed).not.toBe(r.spec);
    const ids = r.bank.map((a) => `${a.kind}|${a.id}|${a.tune ?? 0}`);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("si falta una pieza el plan la marca y aplicar no crea piezas ni toca créditos", () => {
    const w = host(), l = makeLoadout("Falta la mira", w);
    const optic = mountedAcc(w, "optic")!;
    const changed = structuredClone(w);
    changed.optic = null; gen.refresh(changed);           // la mira ya no está… y no hay copia en el banco
    const bank: AccItem[] = [];
    const plan = planApply(l, changed, bank);
    const zone = plan.zones.find((z) => z.kind === "optic")!;
    expect(zone.action).toBe("blocked");
    expect(zone.reason).toBe("loadout.missing");
    expect(plan.ok).toBe(false);
    const r = applyPlan(plan, changed, bank, gen);
    expect(r.ok).toBe(true);                       // el resto se aplica
    expect(r.spec.optic).toBeNull();               // la zona se queda como estaba
    expect(r.bank).toEqual([]);                    // ni una pieza nueva
    expect(bank).toEqual([]);
    expect(changed.optic).toBeNull();
    expect(optic).toBeTruthy();
  });

  it("aplicar y deshacer (una entrada) deja la spec y el banco idénticos a antes", () => {
    const w = tunedHost(), l = makeLoadout("Deshacer", w);
    const { changed, bank } = strip(w);
    const beforeSpec = structuredClone(changed), beforeBank = structuredClone(bank);
    const undo = new UndoStack();
    undo.push({ uid: 7, spec: changed, bank: structuredClone(bank), label: "configuración" });
    const r = applyPlan(planApply(l, changed, bank, gen), changed, bank, gen);
    expect(r.ok).toBe(true); expect(r.changed).toBe(true);
    expect(structuredClone(r.spec)).not.toEqual(beforeSpec);
    // Z / LB: la entrada devuelve spec y banco previos de golpe
    const u = undo.pop()!;
    expect(u.spec).toEqual(beforeSpec);
    expect(u.bank).toEqual(beforeBank);
  });

  it("no aplica en otra base y lo dice en el plan", () => {
    const a = host();
    const b = pool().find((x) => x.parts[0].from !== a.parts[0].from && x.type === a.type && mountedAcc(x, "optic"))!;
    const l = makeLoadout("Solo para A", a);
    const bank = strip(a).bank;
    const plan = planApply(l, b, bank, gen);
    expect(plan.baseOk).toBe(false);
    expect(plan.ok).toBe(false);
    expect(plan.problems.every((z) => z.reason === "loadout.base")).toBe(true);
    const r = applyPlan(plan, b, bank, gen);
    expect(r.ok).toBe(false); expect(r.error).toBe("loadout.base");
    expect(r.spec).toBe(b);
  });
});

describe("nombres y tope de la lista", () => {
  it("un nombre con <script> se muestra escapado y el tope de 12 se respeta", () => {
    const w = host();
    const l = makeLoadout("<script>alert(1)</script>", w);
    expect([...l.name].length).toBeLessThanOrEqual(LOADOUT_NAME_MAX);
    const shown = esc(l.name);
    expect(shown).not.toContain("<script>");
    expect(shown).toContain("&lt;script&gt;");
    expect(cleanLoadoutName("  a\n b\tc  ")).toBe("a b c");
    const list: Loadout[] = [];
    for (let i = 0; i < LOADOUT_MAX + 3; i++) expect(addLoadout(list, makeLoadout(`c${i}`, w))).toBe(i < LOADOUT_MAX);
    expect(list.length).toBe(LOADOUT_MAX);
    expect(addLoadout(list, makeLoadout("otra", w))).toBe(false);
  });
});
