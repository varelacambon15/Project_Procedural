// Progresión (progreso.ts): tabla de desbloqueos alcanzable con lo que hay, tipos de arma que entran poco a poco y
// partidas anteriores que no pierden nada.
import { describe, expect, it } from "vitest";
import { ALL_LEVEL_IDS, LEVELS_PER_STAGE, OPEN_STAGES, levelPos, newCampaign, type CampaignState } from "../src/game/campaign";
import { refreshContracts } from "../src/game/contracts";
import { DESBLOQUEOS, MODOS, ORDEN_TIPOS, PESO_NIVEL, PESO_TIPO, PISTOLAS_INICIALES, Progresion, actualiza, migraProgreso, nuevoProgreso, pesosTipo, requisito, sorteaTipo, tipoEstreno, tiposDisponibles, usado } from "../src/game/progreso";
import { parseSave, type SaveData } from "../src/game/save";
import { mulberry32 } from "../src/weapons/rng";
import { MENUS_EN, MENUS_ES } from "../src/i18n-menus";

const camp = (hechos: number): CampaignState => { const c = newCampaign(); for (const id of ALL_LEVEL_IDS.slice(0, hechos)) c.levels[id] = { done: true, bestTime: 60, runs: 1, challenges: { clears: 0, types: [] } } as unknown as CampaignState["levels"][string]; return c; };
const guardado = (x: Partial<SaveData> = {}): SaveData => ({ version: 5, savedAt: "", name: "", playSeconds: 0, credits: 0, weapons: [], active: 0, bank: [], shop: { spent: 0, history: [] }, settings: {}, lang: "es", pixelLevel: 64, ...x });
const arma = (type: string, extra: object = {}) => ({ spec: { type, stats: {}, parts: [], rarity: { id: "comun" }, ...extra }, ammo: 0, area: "pack", index: 0 }) as unknown as SaveData["weapons"][number];

describe("tabla de desbloqueos", () => {
  it("la tienda es de nivel 3, Into the ProcNet está siempre abierto y todo se alcanza con las etapas abiertas", () => {
    expect(DESBLOQUEOS.find((d) => d.id === "chest")!.nivel).toBe(3);
    expect(nuevoProgreso().abierto.sort()).toEqual(["gallery", "hack", "storage"]);
    for (const d of DESBLOQUEOS) { if (d.tras) expect(levelPos(d.tras)!.e).toBeLessThan(OPEN_STAGES + 1); else expect(d.nivel).toBeLessThanOrEqual(8); }
    const p = nuevoProgreso(); actualiza(p, { nivel: 8, camp: camp(OPEN_STAGES * LEVELS_PER_STAGE) }); expect(p.abierto.length).toBe(DESBLOQUEOS.length);
    expect(MODOS[1]).toBe("raid"); // (la incursión, el contenido sin fin, es lo primero que se abre)
  });
  it("abre solo lo nuevo, en orden, y nunca vuelve a cerrar", () => {
    const p = nuevoProgreso();
    expect(actualiza(p, { nivel: 3, camp: camp(2) }).map((d) => d.id)).toEqual(["workbench", "chest"]);
    expect(actualiza(p, { nivel: 3, camp: camp(3) }).map((d) => d.id)).toEqual(["raid"]);
    expect(actualiza(p, { nivel: 1, camp: camp(0) })).toEqual([]); expect(p.abierto).toContain("chest"); expect(p.abierto).toContain("raid");
  });
  it("dice lo que falta", () => {
    const d = (id: string) => DESBLOQUEOS.find((x) => x.id === id)!;
    expect(requisito(d("raid"), { nivel: 1, camp: camp(1) })).toMatchObject({ clase: "campana", hay: 1, meta: 3, cumple: false, e: 1, n: 3 });
    expect(requisito(d("defense"), { nivel: 1, camp: camp(10) })).toMatchObject({ hay: 10, meta: 14, e: 2, n: 4 });
    expect(requisito(d("chest"), { nivel: 2, camp: camp(0) })).toMatchObject({ clase: "nivel", hay: 2, meta: 3, cumple: false });
  });
  it("«todo abierto» no toca lo guardado", () => {
    const g = new Progresion(() => ({ nivel: 1, camp: camp(0) })); g.todo = true;
    expect(g.abierto("forge")).toBe(true); expect(g.pendientes()).toEqual([]); g.todo = false; expect(g.abierto("forge")).toBe(false); expect(g.p).toEqual(nuevoProgreso());
  });
  it("presenta una vez y marca como nuevo hasta la visita", () => {
    let nivel = 1; const g = new Progresion(() => ({ nivel, camp: camp(0) })); expect(g.pendientes()).toEqual([]);
    nivel = 3; const l = g.pendientes().map((d) => d.id); expect(l).toEqual(["workbench", "chest"]); g.avisa(l); expect(g.pendientes()).toEqual([]);
    expect(g.esNuevo("chest")).toBe(true); expect(g.visita("chest")).toBe(true); expect(g.visita("chest")).toBe(false); expect(g.esNuevo("chest")).toBe(false);
  });
  it("cada puesto que se abre tiene su descripción en los dos idiomas", () => { for (const d of DESBLOQUEOS) if (d.nivel !== 1) for (const M of [MENUS_ES, MENUS_EN]) expect(M[`pr.d.${d.id}`], d.id).toBeTruthy(); });
});

describe("tipos de arma", () => {
  it("se empieza con pistolas, cada tipo entra en su orden y nada salta de golpe", () => {
    for (const [i] of PESO_NIVEL.entries()) expect(ORDEN_TIPOS.reduce((a, t) => a + PESO_TIPO[t][i], 0)).toBeCloseTo(100, 5);
    const a = pesosTipo(1); expect(a.pistol).toBeGreaterThan(70); expect(a.shotgun + a.rifle + a.sniper + a.lmg).toBe(0);
    for (let n = 1; n < 20; n++) { const x = pesosTipo(n), y = pesosTipo(n + 1); for (const t of ORDEN_TIPOS) expect(Math.abs(y[t] - x[t]), `${t} ${n}`).toBeLessThan(17); }
    const entra = ORDEN_TIPOS.map((t) => { for (let n = 1; n <= 20; n++) if (tiposDisponibles(n).includes(t)) return n; return 99; });
    expect(entra).toEqual([...entra].sort((x, y) => x - y)); expect(entra[entra.length - 1]).toBeLessThanOrEqual(8);
    for (const t of ORDEN_TIPOS) expect(pesosTipo(20)[t]).toBeCloseTo(100 / 7, 5);
  });
  it("el sorteo sigue los pesos, sin bullpups al principio y con ellos después", () => {
    const cuenta = (n: number) => { const r = mulberry32(5 + n), c: Record<string, number> = {}; let bp = 0; for (let i = 0; i < 20000; i++) { const s = sorteaTipo(n, r); c[s.tipo] = (c[s.tipo] ?? 0) + 1; if (s.type === "bullpup") { bp++; expect(s.clase).toBe(s.tipo); } } return { c, bp }; };
    const uno = cuenta(1), veinte = cuenta(20); expect(uno.c.pistol / 20000).toBeCloseTo(0.78, 1); expect(uno.bp).toBe(0); expect(uno.c.rifle).toBeUndefined();
    expect(veinte.bp / 20000).toBeCloseTo((0.25 + 0.18 + 0.12 + 0.12) / 7, 1); expect(veinte.c.lmg / 20000).toBeCloseTo(1 / 7, 1);
  });
  it("evita repetir si puede, y respeta el tipo fijo", () => {
    const r = mulberry32(9); for (let i = 0; i < 200; i++) { expect(sorteaTipo(1, r, { sin: new Set(["pistol"]) }).tipo).not.toBe("pistol"); expect(sorteaTipo(1, r, { fijo: "lmg" }).tipo).toBe("lmg"); }
    expect(ORDEN_TIPOS).toContain(sorteaTipo(5, r, { sin: new Set(ORDEN_TIPOS) }).tipo);
  });
  it("los primeros niveles estrenan un tipo cada uno", () => {
    const tiene = ["pistol"], sale: (string | null)[] = []; for (const n of [1, 2, 3, 5, 6, 8, 9]) { const t = tipoEstreno(n, tiene); sale.push(t); if (t) tiene.push(t); }
    expect(sale).toEqual(["revolver", "smg", "shotgun", "rifle", "sniper", "lmg", null]);
  });
  it("hay varias pistolas iniciales", () => { expect(new Set(PISTOLAS_INICIALES.map((p) => p.seed)).size).toBeGreaterThanOrEqual(5); });
  it("los contratos no piden armas que aún no salen ni oleadas con Supervivencia cerrada; sin límites, los de siempre", () => {
    for (let d = 1; d <= 28; d++) {
      const f = new Date(2026, 1, d), l = refreshContracts(null, f, { tipos: ["pistol", "smg"], oleadas: false }).list;
      for (const c of l) { expect([null, "pistol", "smg"]).toContain(c.weapon); expect(["wave", "waveClean"]).not.toContain(c.kind); }
      expect(refreshContracts(null, f, {})).toEqual(refreshContracts(null, f));
    }
  });
});

describe("partidas anteriores", () => {
  const todo = DESBLOQUEOS.map((d) => d.id).sort();
  it("quien ya iba avanzado lo conserva todo, sin avisos en cadena", () => {
    const p = migraProgreso(undefined, guardado({ weapons: [arma("sniper"), arma("bullpup", { clase: "smg" })] }), { nivel: 22, camp: camp(25) });
    expect([...p.abierto].sort()).toEqual(todo); expect(p.avisado).toEqual(p.abierto); expect(p.visto).toEqual(p.abierto); expect(p.libres.sort()).toEqual(["smg", "sniper"]);
  });
  it("se abre según el nivel y el avance reales", () => {
    const p = migraProgreso(undefined, guardado(), { nivel: 5, camp: camp(4) });
    expect([...p.abierto].sort()).toEqual(["chest", "contracts", "gallery", "hack", "raid", "storage", "workbench"]);
  });
  it("lo que ya usó no se cierra aunque el nivel no llegue", () => {
    const d = guardado({ shop: { spent: 120, history: [] }, weapons: [arma("lmg"), arma("rifle", { forge: { reforges: 1 } })], furniture: ["rack"], raidsDone: 2, records: { survival: 4, defense: 3, shaft: 6, gallery: 0 }, achievements: { n: { hunts: 1, "w.shotgun": 12 } } });
    const p = migraProgreso(undefined, d, { nivel: 1, camp: camp(0) });
    for (const id of ["chest", "forge", "furniture", "raid", "survival", "defense", "shaft", "hunt"]) expect(p.abierto, id).toContain(id);
    expect(p.libres.sort()).toEqual(["lmg", "rifle", "shotgun"]); expect(pesosTipo(1, p.libres).lmg).toBeGreaterThan(5);
    expect(usado(guardado())).toEqual([]);
  });
  it("una partida sin estrenar de nivel 1 sigue la progresión nueva", () => { expect(migraProgreso(undefined, guardado(), { nivel: 1, camp: camp(0) })).toEqual(nuevoProgreso()); });
  it("el progreso guardado vuelve igual y aguanta datos dañados", () => {
    const p = nuevoProgreso(); actualiza(p, { nivel: 3, camp: camp(3) }); p.tipos = ["pistol"]; p.avisado = [...p.abierto];
    const r = parseSave(JSON.stringify(guardado({ progreso: p, shop: { spent: 0, history: [], freeUsed: false } }))); expect(r.ok).toBe(true); if (!r.ok) return;
    expect(migraProgreso(r.data.progreso, r.data, { nivel: 3, camp: camp(3) })).toEqual(p); expect(r.data.shop.freeUsed).toBe(false);
    expect(parseSave(JSON.stringify(guardado())).ok && "progreso" in (parseSave(JSON.stringify(guardado())) as { data: object }).data).toBe(false);
    const roto = migraProgreso({ abierto: [3, null, "forge"], visto: "x" }, guardado(), { nivel: 1, camp: camp(0) }); expect(roto.abierto).toContain("forge"); expect(roto.abierto).toContain("hack"); expect(roto.abierto.every((x) => typeof x === "string")).toBe(true);
  });
});
