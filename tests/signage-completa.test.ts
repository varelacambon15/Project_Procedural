// Signage completa (carril D): la cartelería de signage.ts resuelve en ES y EN, es única
// en su ámbito y tiene consumidor real (buildSigns en raid.ts:1410, repintado main.ts:922).
// Parejas Two [es,en] de signage.ts:10; claves sg.* en i18n.ts:38 (EN) y :245 (ES).
import "./fakedom";
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { READOUTS, ROOM_NAMES, WARNINGS, roomName } from "../src/game/signage";
import { RAID_THEMES } from "../src/game/raidgen";
import { hasKey, t } from "../src/i18n";

const signSrc = readFileSync(new URL("../src/game/signage.ts", import.meta.url), "utf8");
type Two = readonly [string, string];
const ph = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((x) => x[1]).sort().join(",");
const ICONS = ["volt", "heat", "bio", "rad", "crane", "laser", "fall", "noentry", "helmet", "extinguisher", "silence", "wind"];

function checkPairs(id: string, pairs: Two[]) {
  for (const [es, en] of pairs) {
    expect(es.trim(), `${id} ES`).not.toBe("");
    expect(en.trim(), `${id} EN`).not.toBe("");
    expect(ph(en), `${id} placeholders`).toBe(ph(es));
  }
  for (const side of [0, 1] as const) {
    const texts = pairs.map((p) => p[side]);
    expect(new Set(texts).size, `${id} únicos lado ${side}`).toBe(texts.length);
  }
}

describe("signage completa: registros de signage.ts", () => {
  it("los 10 temas de raidgen tienen nombres, avisos y lecturas (sin apoyarse en el fallback datacore)", () => {
    const ids = RAID_THEMES.map((x) => x.id);
    expect(ids).toHaveLength(10);
    expect(Object.keys(ROOM_NAMES).sort()).toEqual([...ids].sort());
    expect(Object.keys(WARNINGS).sort()).toEqual([...ids].sort());
    expect(Object.keys(READOUTS).sort()).toEqual([...ids].sort());
  });

  it("ROOM_NAMES: start/boss + 7 rooms por tema, parejas completas y únicas por tema", () => {
    let total = 0;
    for (const [theme, n] of Object.entries(ROOM_NAMES)) {
      expect(n.rooms, theme).toHaveLength(7);
      checkPairs(`room.${theme}`, [n.start, n.boss, ...n.rooms]);
      total += 2 + n.rooms.length;
    }
    expect(total).toBe(90);
  });

  it("WARNINGS: 26 avisos, iconos de la unión con rama de dibujo, textos únicos por tema", () => {
    const iconHead = signSrc.split("\n").slice(99, 119).join("\n"); // icon() signage.ts:100-119
    let total = 0;
    for (const [theme, ws] of Object.entries(WARNINGS)) {
      expect(ws.length, theme).toBeGreaterThanOrEqual(2);
      total += ws.length;
      for (const [icon, pair] of ws) {
        expect(ICONS, `${theme}:${icon}`).toContain(icon);
        expect(iconHead, `${theme}:${icon} dibujado`).toContain(`k === "${icon}"`);
        checkPairs(`warn.${theme}`, [pair]);
      }
      checkPairs(`warn.${theme}`, ws.map((w) => w[1]));
    }
    expect(total).toBe(26);
    expect(new Set(Object.values(WARNINGS).flat().map((w) => w[0]))).toEqual(new Set(ICONS)); // los 12 se usan
  });

  it("READOUTS: 32 filas ≤4 por tema (lo que dataDraw pinta), valores no vacíos", () => {
    let total = 0;
    for (const [theme, rows] of Object.entries(READOUTS)) {
      expect(rows.length, theme).toBeLessThanOrEqual(4);
      expect(rows.length, theme).toBeGreaterThanOrEqual(2);
      total += rows.length;
      checkPairs(`read.${theme}`, rows.map((r) => r[0]));
      for (const [, vals] of rows) {
        expect(vals.length).toBeGreaterThanOrEqual(1);
        for (const v of vals) expect(v.trim()).not.toBe("");
      }
    }
    expect(total).toBe(32);
  });
});

describe("signage completa: roomName real y claves sg.*", () => {
  const fakeMap = (theme: string, kinds: string[]) =>
    ({ theme, rooms: kinds.map((kind) => ({ kind })) }) as unknown as Parameters<typeof roomName>[0];

  it("roomName reparte start/boss/loot/fight en orden y con fallback a datacore", () => {
    const m = fakeMap("foundry", ["start", "fight", "fight", "loot", "boss"]);
    expect(roomName(m, 0)).toEqual(["Recepción", "Intake"]);
    expect(roomName(m, 1)).toEqual(["Colada", "Casting"]);
    expect(roomName(m, 2)).toEqual(["Laminado", "Rolling mill"]);
    expect(roomName(m, 3)).toEqual(["Depósito", "Storage"]); // loot literal signage.ts:56
    expect(roomName(m, 4)).toEqual(["Horno principal", "Main furnace"]);
    const wrap = fakeMap("datacore", ["fight", "fight", "fight", "fight", "fight", "fight", "fight", "fight"]);
    expect(roomName(wrap, 7)).toEqual(roomName(wrap, 0)); // % length signage.ts:57
    expect(roomName(fakeMap("tema-inexistente", ["start"]), 0)).toEqual(["Control de acceso", "Access control"]);
  });

  it("las 7 claves sg.* existen en EN y ES y resuelven sin devolver la clave", () => {
    const keys = [...new Set([...signSrc.matchAll(/"(sg\.[\w.]+)"/g)].map((x) => x[1]))].sort();
    expect(keys).toEqual(["sg.back", "sg.goal", "sg.here", "sg.main", "sg.plan", "sg.sector", "sg.side"]);
    for (const k of keys) {
      expect(hasKey("en", k), `${k} en EN`).toBe(true);
      expect(hasKey("es", k), `${k} en ES`).toBe(true); // t() cae ES->EN->clave (i18n.ts:438): estar en ES basta
      const v = t(k); // idioma por defecto en Node: EN
      expect(v.trim(), `${k} resuelve`).not.toBe("");
      expect(v, `${k} no es la clave`).not.toBe(k);
      expect(ph(v), `${k} placeholders`).toBe("");
    }
  });
});

describe("signage completa: consumidores (solo lectura)", () => {
  const read = (f: string) => readFileSync(new URL(`../src/game/${f}`, import.meta.url), "utf8");

  it("cada registro llega a su dibujo y buildSigns se monta y repinta", () => {
    expect(signSrc).toContain("ROOM_NAMES[map.theme]"); // roomName :56 -> door/number/data
    expect(signSrc).toContain("WARNINGS[map.theme] ?? WARNINGS.datacore"); // :228
    expect(signSrc).toContain("READOUTS[map.theme] ?? READOUTS.datacore"); // :212
    expect(signSrc).toContain("rows.slice(0, 4)");
    for (const k of ["door", "number", "floor", "warn", "screen", "plan"]) expect(signSrc).toContain(`note("${k}"`);
    const raid = read("raid.ts"), main = read("main.ts");
    expect(raid).toContain('import { buildSigns, roomName, type Signage } from "./signage"');
    expect(raid).toContain("this.signs = buildSigns(map");
    expect(main).toContain("raid.signs?.repaint()");
  });

  it("onWall guarda las cotas de colocación (no hay posiciones estáticas declaradas)", () => {
    expect(signSrc).toContain("Math.abs(t0) + w / 2 > half - 0.4");
    expect(signSrc).toContain("y + h / 2 > ctx.wallH(r) - 0.15");
    expect(signSrc).toContain("/^lum_/"); // no pinta sobre las luminarias (:155)
  });
});
