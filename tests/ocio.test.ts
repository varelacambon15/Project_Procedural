// Ocio del hall: armero en partidas antiguas y nuevas, máquina de impacto, cápsula diaria y física de la canasta.
import { describe, expect, it } from "vitest";
import { conArmero, capLibre, DISCOS, fuerza, GOLPE_MAX, lanza, leeOcio, nuevoOcio, pasoPelota, PREMIOS, puntosDe, R_PELOTA, rango, sacaCapsula, tiroJusto, type Aro, type Pelota, type V3 } from "../src/game/ocio";
import { parseSave, SAVE_VERSION } from "../src/game/save";
import { GRID } from "../src/game/music";

const base = { version: SAVE_VERSION, credits: 500, weapons: [], bank: [], settings: {} };
const carga = (x: object) => { const r = parseSave(JSON.stringify({ ...base, ...x })); if (!r.ok) throw new Error(r.error); return r.data; };

describe("armero: partidas antiguas y nuevas", () => {
  it("una partida de antes (sin `ocio`) conserva el armero, con o sin muebles", () => {
    for (const furniture of [undefined, [], ["radio", "tv"]]) {
      const d = carga({ furniture }); expect(d.ocio).toBeUndefined();
      expect(conArmero(d.furniture ?? [], d.ocio)).toEqual([...(furniture ?? []), "rack"]);
    }
  });
  it("una partida nueva empieza sin él y así sigue al recargar; si lo compra, no se duplica", () => {
    const d = carga({ furniture: [], ocio: nuevoOcio() });
    expect(conArmero(d.furniture ?? [], d.ocio)).toEqual([]);
    expect(conArmero(["rack", "tv"], d.ocio)).toEqual(["rack", "tv"]);
    expect(conArmero(["rack"], undefined)).toEqual(["rack"]);
  });
  it("lo guardado vuelve igual, y lo dañado vuelve a su valor sin arrastrar al resto", () => {
    const o = { ...nuevoOcio(), golpe: 512, golpeCon: "Puños", racha: 7, canastas: 31, capDia: "2026-12-24", capRacha: 3, capTotal: 450, disco: "s1", mood: "lluvia" as const, baile: 2, holo: "jefe" as const, perro: "sigue" as const };
    expect(leeOcio(carga({ ocio: o }).ocio)).toEqual(o);
    expect(leeOcio({ ...o, golpe: "x", mood: "rave", disco: "../x", capDia: "ayer", baile: 99 })).toEqual({ ...o, golpe: 0, mood: "normal", disco: null, capDia: "", baile: 2 });
    expect(leeOcio(null)).toEqual(nuevoOcio());
  });
});

describe("máquina de impacto", () => {
  it("manda el momento, luego el arma y luego la carrera; nunca pasa del tope", () => {
    expect(fuerza(20, 1, 0)).toBeGreaterThan(2.5 * fuerza(20, 0, 0));
    expect(fuerza(120, 1, 0)).toBeGreaterThan(fuerza(20, 1, 0));
    expect(fuerza(20, 1, 6)).toBeGreaterThan(fuerza(20, 1, 0));
    expect(fuerza(1e6, 1, 8)).toBe(GOLPE_MAX);
    expect([rango(fuerza(20, 0, 0)), rango(fuerza(20, 1, 0)), rango(GOLPE_MAX)]).toEqual([0, 3, 5]);
  });
});

describe("cápsula diaria", () => {
  it("una al día, los días seguidos suman y atrasar el reloj no da otra", () => {
    const o = nuevoOcio(), a = sacaCapsula(o, "2026-12-30", () => 0)!;
    expect(a).toEqual({ cr: 50, nivel: 0, racha: 1 }); expect(sacaCapsula(o, "2026-12-30")).toBeNull(); expect(capLibre(o, "2026-12-29")).toBe(false);
    expect(sacaCapsula(o, "2026-12-31", () => 0)!.cr).toBe(55); expect(sacaCapsula(o, "2027-01-01", () => 0.999)).toEqual({ cr: 600, nivel: 3, racha: 3 });
    expect(sacaCapsula(o, "2027-01-05", () => 0)!.racha).toBe(1); expect(o.capTotal).toBe(755);
  });
  it("la media es calderilla: menos de 200 CR al día incluso con la racha al máximo", () => {
    const p = PREMIOS.reduce((s, x) => s + x.peso, 0), media = PREMIOS.reduce((s, x) => s + (x.cr * x.peso) / p, 0);
    expect(media).toBeGreaterThan(80); expect(media * 1.5).toBeLessThan(200);
  });
});

describe("canasta", () => {
  const aro: Aro = { x: 0, y: 2.7, z: 0, nx: 0, nz: 1 }, sala = { min: { x: -24, y: 0, z: -10 }, max: { x: 24, y: 7.5, z: 18 } };
  const norma = (v: V3) => { const l = Math.hypot(v.x, v.y, v.z); return { x: v.x / l, y: v.y / l, z: v.z / l }; };
  const tira = (o: V3, yaw: number, pitch = 0) => {
    const d = { x: aro.x - o.x, y: aro.y + 0.15 - o.y, z: aro.z - o.z }, dl = Math.hypot(d.x, d.z), a = Math.atan2(d.x, d.z) + yaw, e = Math.atan2(d.y, dl) + pitch;
    const b: Pelota = { p: { ...o }, v: lanza(o, norma({ x: Math.sin(a) * Math.cos(e), y: Math.sin(e), z: Math.cos(a) * Math.cos(e) }), aro).v, dentro: false, quieta: 0 };
    let cerca = 0; for (let i = 0; i < 180; i++) { pasoPelota(b, 1 / 60, aro, [], sala); if (i < 90) cerca = Math.max(cerca, 0); } return b;
  };
  it("mirando al aro entra desde cualquier sitio; apartando la mirada, falla", () => {
    for (const o of [{ x: 0, y: 1.55, z: 2 }, { x: 1.5, y: 1.55, z: 4 }, { x: -3, y: 1.55, z: 6 }, { x: 0, y: 1.55, z: 9 }]) {
      expect(tira(o, 0).dentro, JSON.stringify(o)).toBe(true); expect(tira(o, 0.03, 0.05).dentro, "margen").toBe(true);
      if (o.z > 3) { expect(tira(o, 0.2).dentro, "a un lado").toBe(false); expect(tira(o, -0.2).dentro, "al otro").toBe(false); }
    }
  });
  it("el fallo se va hacia donde mirabas", () => {
    const o = { x: 0, y: 1.55, z: 5 }, dir = (x: number) => lanza(o, norma({ x, y: 0.25, z: -1 }), aro).v.x;
    expect(dir(0.25)).toBeGreaterThan(0.2); expect(dir(-0.25)).toBeLessThan(-0.2);
    expect(lanza(o, { x: 0, y: 0, z: 1 }, aro).tiro).toBe(false);
  });
  it("bota cada vez menos, acaba quieta en el suelo y no atraviesa cajas ni paredes", () => {
    const caja = { min: { x: 1, y: 0, z: -1 }, max: { x: 2, y: 1, z: 1 } }, b: Pelota = { p: { x: -1, y: 0.6, z: 0.1 }, v: { x: 6, y: 1, z: 0 }, dentro: false, quieta: 0 };
    let toco = false; for (let i = 0; i < 60 * 25; i++) { for (const t of pasoPelota(b, 1 / 60, { ...aro, z: 15 }, [caja], sala)) toco ||= t.que === "pared"; expect(b.p.y).toBeGreaterThan(R_PELOTA - 0.01); expect(b.p.x > 1.02 && b.p.x < 1.98 && b.p.y < 0.98).toBe(false); }
    expect(toco).toBe(true); expect(b.quieta).toBeGreaterThan(1);
    const v = tiroJusto({ x: 0, y: 1.5, z: 5 }, aro); expect(Object.values(v).every(Number.isFinite)).toBe(true); expect([puntosDe(7), puntosDe(4), puntosDe(1)]).toEqual([3, 2, 1]);
  });
});
it("los discos de la gramola son pistas del juego", () => { for (const d of DISCOS) if (d) expect(GRID[d], d).toBeDefined(); });
