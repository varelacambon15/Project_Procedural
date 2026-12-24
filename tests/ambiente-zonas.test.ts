// Ambiente por zonas: toda zona declarada resuelve (definición completa y sonido sintetizado
// existente) y no hay definiciones muertas, importando las fuentes reales.
// Las zonas no usan ficheros de assets/sonidos: todo es síntesis de ambsynth.ts (verificado en
// la herramienta tools/ambiente-zonas.mjs). Cómo suena no lo comprueba ningún test.
import { describe, expect, it } from "vitest";
import { ABSORB } from "../src/game/acoustics";
import { AMB_IDS, AMBIENCES, ambOfTheme, ambScene, eventPool, PROP_EVENTS, reactionOf, STYLE_EVENTS, type AmbCtx, type Role } from "../src/game/ambdefs";
import { EVENTS, TEXTURES } from "../src/game/ambsynth";
import { RAID_THEMES } from "../src/game/raidgen";
import { ROOMSET_STYLES } from "../src/game/roomsets";

const ROLES: readonly Role[] = ["aire", "maquina", "vida", "tension"];
const ATS = new Set(["pared", "techo", "suelo", "lejos"]);
// raid.ts:1579 pasa styles=[style, shape] a la sala: de ahí salen las claves vivas de STYLE_EVENTS.
const SHAPES = ["box", "L", "T", "cross", "U", "nave", "pasarela", "foso", "oct", "ring", "balcony"] as const;
const REACTIONS = ["explosion", "cierre", "apertura", "despejada", "compuerta", "llegada"] as const;

describe("ambiente por zonas: las 17 zonas resuelven y ninguna está muerta", () => {
  it("ids únicos: AMB_IDS son las claves de AMBIENCES, sin duplicados", () => {
    expect(new Set(AMB_IDS).size).toBe(AMB_IDS.length);
    expect([...AMB_IDS].sort()).toEqual(Object.keys(AMBIENCES).sort());
    expect(AMB_IDS).toHaveLength(17);
  });

  it("cada zona trae los campos obligatorios de Ambience con sonido resoluble y rangos sanos", () => {
    for (const id of AMB_IDS) {
      const z = AMBIENCES[id], at = id;
      expect(Object.hasOwn(ABSORB, z.finish), at).toBe(true);
      expect(Number.isFinite(z.trim), at).toBe(true);
      expect(z.every[0] > 0 && z.every[0] <= z.every[1], at).toBe(true);
      expect(Object.hasOwn(EVENTS, z.debris), `${at} debris`).toBe(true);
      expect(z.layers.length, at).toBeGreaterThan(0);
      for (const l of z.layers) {
        expect(Object.hasOwn(TEXTURES, l.tex), `${at}:${l.tex}`).toBe(true);
        expect(ROLES.includes(l.role), `${at}:${l.tex}`).toBe(true);
        expect(Number.isFinite(l.db), `${at}:${l.tex}`).toBe(true);
        if (l.rate !== undefined) expect(l.rate > 0, `${at}:${l.tex}`).toBe(true);
        if (l.filter) { expect(l.filter.f > 0, `${at}:${l.tex}`).toBe(true); if (l.filter.q !== undefined) expect(l.filter.q > 0, `${at}:${l.tex}`).toBe(true); }
        if (l.lfo) {
          expect(l.lfo.hz > 0 && l.lfo.depth >= 0, `${at}:${l.tex}`).toBe(true);
          if (l.lfo.on === "nivel") expect(l.lfo.depth <= 1, `${at}:${l.tex}`).toBe(true); // declarado 0..1 (ambdefs.ts:19)
        }
      }
      expect(z.events.length, at).toBeGreaterThan(0);
      for (const e of z.events) {
        expect(Object.hasOwn(EVENTS, e.id), `${at}:${e.id}`).toBe(true);
        expect(e.w > 0, `${at}:${e.id}`).toBe(true);
        if (e.at !== undefined) expect(ATS.has(e.at), `${at}:${e.id}`).toBe(true);
        if (e.db !== undefined) expect(Number.isFinite(e.db), `${at}:${e.id}`).toBe(true);
      }
    }
  });

  it("STYLE_EVENTS y PROP_EVENTS: sucesos con síntesis y claves de estilo alcanzables", () => {
    const reachable = new Set<string>([...RAID_THEMES.flatMap((t) => t.styles), ...ROOMSET_STYLES, ...SHAPES]);
    for (const [key, evs] of Object.entries(STYLE_EVENTS)) {
      expect(reachable.has(key), key).toBe(true);
      expect(evs.length, key).toBeGreaterThan(0);
      for (const e of evs) { expect(Object.hasOwn(EVENTS, e.id), `${key}:${e.id}`).toBe(true); expect(e.w > 0, `${key}:${e.id}`).toBe(true); }
      expect(eventPool("hall", [key]).length).toBeGreaterThan(AMBIENCES.hall.events.length);
    }
    for (const k of Object.keys(PROP_EVENTS)) expect(Object.hasOwn(EVENTS, k), k).toBe(true);
  });

  it("las reacciones de toda zona y todo tipo resuelven a sucesos sintetizados", () => {
    for (const id of AMB_IDS) for (const kind of REACTIONS) {
      const rs = reactionOf(kind, id, 10);
      expect(rs.length, `${id}:${kind}`).toBeGreaterThan(0);
      for (const r of rs) { expect(Object.hasOwn(EVENTS, r.id), `${id}:${kind}:${r.id}`).toBe(true); expect(r.at >= 0 && Number.isFinite(r.db), `${id}:${kind}`).toBe(true); }
    }
  });

  it("ambScene alcanza las 17 zonas (ni muertas ni inexistentes) y cada espacio tiene volumen > 0", () => {
    const base: AmbCtx = { screen: "juego", pos: { x: 0, y: 0, z: 10 }, night: false, fighting: 0 };
    const got = new Set<string>();
    const take = (c: AmbCtx) => { const s = ambScene(c)!; got.add(s.id); expect(s.space.w > 0 && s.space.d > 0 && s.space.h > 0, s.id).toBe(true); expect(s.space.finish).toBe(AMBIENCES[s.id].finish); return s; };
    for (const t of RAID_THEMES) take({ ...base, raid: { theme: t.id, type: "sala", w: 20, d: 20, h: 6, open: false, center: { x: 0, y: 0, z: 0 }, styles: [], props: [], started: false, cleared: false } });
    take({ ...base, pos: { x: 0, y: 0, z: 10 } }); // hall
    take({ ...base, pos: { x: 40, y: 0, z: 18 } }); // command
    expect(take({ ...base, pos: { x: 0, y: 0, z: 50 } }).id).toBe("range");
    expect(take({ ...base, pos: { x: 0, y: 0, z: 50 }, night: true }).id).toBe("night");
    expect(take({ ...base, hunt: true }).id).toBe("city");
    expect(take({ ...base, waves: { x0: -30, x1: 30, z0: -76, z1: -1 } }).id).toBe("survival");
    expect(take({ ...base, cabin: true }).id).toBe("shaft");
    expect([...got].sort()).toEqual([...AMB_IDS].sort());
    // El tema desconocido cae al defecto declarado, que sí existe (ambdefs.ts:107).
    expect(ambOfTheme("no-existe")).toBe("nexus");
    expect(AMBIENCES[ambOfTheme("no-existe")]).toBeDefined();
  });

  it("sin síntesis muerta: cada textura y cada suceso de ambsynth se usa en alguna zona", () => {
    const usedTex = new Set<string>(), usedEv = new Set<string>();
    for (const id of AMB_IDS) {
      for (const l of AMBIENCES[id].layers) usedTex.add(l.tex);
      for (const e of eventPool(id, Object.keys(STYLE_EVENTS))) usedEv.add(e.id);
      usedEv.add(AMBIENCES[id].debris);
      for (const kind of REACTIONS) for (const r of reactionOf(kind, id, 10)) usedEv.add(r.id);
    }
    for (const k of Object.keys(PROP_EVENTS)) usedEv.add(k);
    expect([...usedTex].sort()).toEqual(Object.keys(TEXTURES).sort());
    expect([...usedEv].sort()).toEqual(Object.keys(EVENTS).sort());
  });
});
