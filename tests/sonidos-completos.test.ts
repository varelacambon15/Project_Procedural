// Sonidos completos (carril D): ids pedibles del alcance resuelven a fichero real >0, sin ids
// duplicados en el registro. Alcance: tipos/efectos/scifi del manifest, atípicas de sounds.ts y
// directos TIME_SFX. El árbol de assets se lee (statSync) sin tocarlo. Voces (radio.ts:43,81) e
// ia/ (hallbot.ts:96,212) solo se cuentan como excluidos; ambiente y música no se reabren.
import { describe, expect, it } from "vitest";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, posix, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { SILENCIADAS_ATIPICAS, cycleSounds, filesOfType, pickReload, pickShot, soundType, type SoundManifest } from "../src/game/sounds";
import { SURFACES, impactKey, stepKey } from "../src/game/surfaces";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const BASE = join(ROOT, "assets", "sonidos");
const src = (rel: string) => readFileSync(join(ROOT, rel), "utf8");
const m = JSON.parse(readFileSync(join(BASE, "manifest.json"), "utf8")) as SoundManifest & { scifi_storm_psr: Record<string, string | string[]> };
const norm = (p: string) => posix.normalize(p.replace(/\\/g, "/"));
const escapes = (p: string) => { const n = norm(p); return n === ".." || n.startsWith("../") || posix.isAbsolute(n); };
function assertFileOk(f: string) {
  expect(escapes(f), f).toBe(false);
  const p = join(BASE, norm(f));
  expect(existsSync(p), f).toBe(true);
  expect(statSync(p).size, f).toBeGreaterThan(0);
}
function walk(dir: string): string[] {
  const out: string[] = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(p)); else out.push(p);
  }
  return out;
}

// Tipos de juego que usan el pack: WeaponType (types.ts:3) menos las exclusiones de generator.ts:455.
const weaponTypes = [...src("src/weapons/types.ts").split(/\r?\n/).find((l) => l.includes("export type WeaponType"))!.matchAll(/"([a-z]+)"/g)].map((x) => x[1]);
const genExcl = new Set([...src("src/weapons/generator.ts").split(/\r?\n/).find((l) => l.includes("get types()"))!.matchAll(/"([a-z]+)"/g)].map((x) => x[1]));
const GAME = weaponTypes.filter((t) => !genExcl.has(t));

const GAME_SRC = ["src/game/gun.ts", "src/game/main.ts", "src/game/grenadefx.ts", "src/game/deathsound.ts", "src/game/surfaces.ts"];
const texts = GAME_SRC.map(src);
const allSrc = texts.join("\n");
const AUDIO = /\.(ogg|mp3|wav|m4a|flac)$/i;

function directOgg(): string[] {
  return [...src("src/game/grenadefx.ts").matchAll(/"([^"]+\.ogg)"/g)].map((x) => x[1]);
}
function requestedEffects(): Set<string> {
  const req = new Set<string>();
  for (const s of SURFACES) { req.add(impactKey(s)); req.add(stepKey(s)); } // surfaces.ts:45,47 vía funciones reales
  for (const text of texts) {
    for (const x of text.matchAll(/efectos(?:\?\.)?\.([A-Za-z_][A-Za-z0-9_]*)/g)) req.add(x[1]);
    for (const x of text.matchAll(/efectos\s*(?:\?\.)?\[[`'"]([A-Za-z0-9_]+)[`'"]\]/g)) req.add(x[1]);
    for (const x of text.matchAll(/\bplayFx\(\s*[`'"]([A-Za-z0-9_]+)[`'"]/g)) req.add(x[1]);
    for (const x of text.matchAll(/\bplayKey\(\s*[`'"]([A-Za-z0-9_]+)[`'"]/g)) req.add(x[1]);
  }
  const death = src("src/game/deathsound.ts");
  for (const x of death.matchAll(/\blayer\(\s*[`'"]([A-Za-z0-9_]+)[`'"]/g)) req.add(x[1]);
  const main = src("src/game/main.ts");
  for (const mm of main.matchAll(/(?:const|let|var)\s+([A-Za-z_][\w]*)\s*=\s*soundManifest\s*\?\.\s*efectos\s*;/g)) {
    const alias = mm[1];
    const block = main.slice(mm.index, mm.index + 1600).split(/\r?\n/).slice(0, 14).join("\n");
    for (const x of block.matchAll(new RegExp(`\\b${alias}\\.([A-Za-z_][A-Za-z0-9_]*)`, "g"))) req.add(x[1]);
  }
  // efectos[<var>] con var fijada en las 3 líneas anteriores (grenadefx.ts:193-194: rebote_*)
  const glines = src("src/game/grenadefx.ts").split(/\r?\n/);
  glines.forEach((line, i) => {
    for (const mm of line.matchAll(/efectos\s*(?:\?\.)?\[([A-Za-z_][\w]*)\]/g)) {
      const v = mm[1];
      for (let j = i; j >= Math.max(0, i - 2); j--) {
        const a = glines[j].match(new RegExp(`\\b(?:const|let)\\s+(?:[^,;]*,\\s*)?${v}\\s*=\\s*([^;]+)`));
        if (!a) continue;
        for (const x of a[1].matchAll(/["'`]([a-z][a-z0-9_]*)["'`]/g)) req.add(x[1]);
        break;
      }
    }
  });
  for (const k of Object.keys(m.efectos)) if (new RegExp(`(^|[^A-Za-z0-9_])${k}([^A-Za-z0-9_]|$)`).test(allSrc)) req.add(k);
  return req;
}

describe("sonidos completos: tipos del pack", () => {
  it("cada tipo pedido resuelve (bullpup→rifle), con disparo y recarga reales", () => {
    expect(GAME).toEqual(["pistol", "revolver", "smg", "rifle", "bullpup", "shotgun", "sniper", "lmg"]);
    const keys = new Set(GAME.map((t) => soundType(t)!));
    expect(keys).toEqual(new Set(["pistol", "revolver", "smg", "rifle", "shotgun", "sniper", "lmg"]));
    for (const t of GAME) {
      const k = soundType(t)!;
      expect(m.tipos[k], t).toBeDefined();
      expect(m.tipos[k].disparo.length, t).toBeGreaterThan(0);
      expect(m.tipos[k].recarga?.length, t).toBeGreaterThan(0);
      const files = filesOfType(m, t);
      expect(files.length, t).toBeGreaterThan(3);
      expect(new Set(files).size, t).toBe(files.length); // filesOfType deduplica por diseño (sounds.ts:126)
      for (const f of files) assertFileOk(f);
      expect(m.tipos[k].disparo).toContain(pickShot(m, t, false, () => 0.5, 7)!.main);
      expect(m.tipos[k].recarga).toContain(pickReload(m, t, 123)!);
    }
  });

  it("las cuatro acciones pedibles tienen muestra en algún tipo (cycleSounds con fallback)", () => {
    for (const kind of ["cerrojo", "bombeo", "martillo", "corredera"]) {
      const files = cycleSounds(m, "pistol", kind);
      expect(files.length, kind).toBeGreaterThan(0);
      for (const f of files) assertFileOk(f);
    }
  });

  it("sin ids duplicados en el registro: tipos, efectos y variantes de recarga", () => {
    expect(new Set(Object.keys(m.tipos)).size).toBe(Object.keys(m.tipos).length);
    expect(new Set(Object.keys(m.efectos)).size).toBe(Object.keys(m.efectos).length);
    for (const [type, t] of Object.entries(m.tipos)) {
      const ids = (t.recarga ?? []).map((v) => v.id);
      expect(new Set(ids).size, type).toBe(ids.length);
      for (const v of t.recarga ?? []) for (const p of v.pasos) expect(p.en >= 0 && p.en <= 1, `${type}:${v.id}`).toBe(true);
    }
  });
});

describe("sonidos completos: efectos, atípicas y directos", () => {
  it("todo efecto pedido (directo, generado por superficie o dinámico) existe y no está vacío", () => {
    const req = requestedEffects();
    expect(req.size).toBe(43);
    for (const id of req) {
      expect(m.efectos[id], id).toBeDefined();
      expect(m.efectos[id].length, id).toBeGreaterThan(0);
      for (const f of m.efectos[id]) assertFileOk(f);
    }
    expect(Object.keys(m.efectos).filter((k) => !req.has(k)).sort()).toEqual(["melee_espada_swing", "melee_hacha_golpe"]);
  });

  it("atípicas: registradas en silenciado y en disco, nunca seleccionadas (sounds.ts:35-48)", () => {
    const silenced = new Set(Object.values(m.tipos).flatMap((t) => t.silenciado ?? []));
    expect(Object.keys(SILENCIADAS_ATIPICAS)).toHaveLength(7);
    for (const f of Object.keys(SILENCIADAS_ATIPICAS)) { expect(silenced.has(f), f).toBe(true); assertFileOk(f); }
    for (const t of GAME) for (const f of filesOfType(m, t)) expect(SILENCIADAS_ATIPICAS[f], f).toBeUndefined();
  });

  it("directos TIME_SFX de grenadefx.ts:56-62 existen en disco", () => {
    const direct = directOgg();
    expect(direct).toHaveLength(5);
    for (const f of direct) assertFileOk(f);
  });
});

describe("sonidos completos: disco (solo lectura)", () => {
  it("partición sin otros: manifest ∪ directos ∪ voces ∪ ia; registrados sin uso exactos", () => {
    const disk = walk(BASE).filter((p) => AUDIO.test(p)).map((p) => relative(BASE, p).replace(/\\/g, "/"));
    for (const f of disk) expect(statSync(join(BASE, f)).size, f).toBeGreaterThan(0);
    const manRefs = new Set<string>();
    for (const t of Object.values(m.tipos)) {
      for (const k of ["disparo", "silenciado", "grave", "lejano", "seco"] as const) for (const f of t[k] ?? []) manRefs.add(norm(f));
      for (const v of t.recarga ?? []) for (const p of v.pasos) manRefs.add(norm(p.archivo));
      for (const arr of Object.values(t.accion ?? {})) for (const f of arr) manRefs.add(norm(f));
    }
    for (const arr of Object.values(m.efectos)) for (const f of arr) manRefs.add(norm(f));
    const storm = (v: string | string[]): string[] => (Array.isArray(v) ? v.flatMap(storm) : [v]);
    for (const v of Object.values(m.scifi_storm_psr)) for (const f of storm(v)) manRefs.add(norm(f));
    expect(manRefs.size).toBe(371);
    const directSet = new Set(directOgg().map(norm));
    const other = disk.filter((f) => !manRefs.has(f) && !directSet.has(f) && !f.startsWith("voces/") && !f.startsWith("ia/"));
    expect(other).toEqual([]);
    expect(disk.filter((f) => f.startsWith("voces/"))).toHaveLength(140); // excluido: radio.ts:43,81
    expect(disk.filter((f) => f.startsWith("ia/"))).toHaveLength(95); // excluido: hallbot.ts:96,212
    const requestedKeys = new Set(GAME.map((t) => soundType(t)!));
    expect(Object.keys(m.tipos).filter((t) => !requestedKeys.has(t))).toEqual(["crossbow"]);
    expect(Object.keys(m.scifi_storm_psr).sort()).toEqual(["apagado", "carga", "disparo", "recarga"]);
  });
});
