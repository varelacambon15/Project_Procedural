// Avisos de los primeros minutos (tarea 19): salen una vez, de uno en uno, y se callan si ya lo haces.
import { describe, expect, it } from "vitest";
import { GAP, READ, TIPS, TIP_IDS, TipBook, type Facts, type TipId } from "../src/game/tips";
import { hasKey, onLang, setLang, t } from "../src/i18n";
void onLang;
const calm: Facts = { playing: true, fighting: false, hp: 1, hurt: false, crouched: false, ammo: 1, reloading: false, enemies: 0, nades: 0, gadgets: 0, superReady: false, hub: false, armed: true, benchNear: false, spare: false, points: 0 };
const store = (v: string | null = null) => { const s = { v, load: () => s.v, save: (x: string) => { s.v = x; } }; return s; };
/** Situación que hace salir cada aviso. */
const CASE: Record<TipId, Partial<Facts>> = {
  cover: { fighting: true, enemies: 1, hurt: true, hp: 0.5 }, reload: { fighting: true, enemies: 1, ammo: 0.1 }, super: { fighting: true, enemies: 1, superReady: true },
  grenade: { fighting: true, enemies: 3, nades: 2 }, gadget: { fighting: true, enemies: 1, gadgets: 1 },
  workshop: { hub: true, benchNear: true }, inventory: { spare: true }, skills: { points: 1 },
};
const run = (b: TipBook, secs: number, f: Partial<Facts>, on = true) => { const out: (TipId | null)[] = []; for (let i = 0; i < secs * 30; i++) { b.update(1 / 30, { ...calm, ...f }, on); if (out[out.length - 1] !== b.now) out.push(b.now); } return out; };

describe("avisos de la primera vez", () => {
  it.each(TIP_IDS)("%s: sale, se va solo y no vuelve ni en otra sesión", (id) => {
    const s = store(), b = new TipBook(s), out = run(b, 60, CASE[id]); expect(out.filter(Boolean)).toEqual([id]); expect(b.now).toBeNull();
    expect(run(new TipBook(s), 60, CASE[id])).toEqual([null]);
  });
  it("todo a la vez: de uno en uno, primero cubrirse, y con descanso entre dos", () => {
    const b = new TipBook(store()), all = Object.assign({}, ...TIP_IDS.map((k) => CASE[k]), { enemies: 3, hub: false }) as Partial<Facts>, on: { id: TipId; a: number; b: number }[] = [];
    for (let i = 0; i < 200 * 30; i++) { b.update(1 / 30, { ...calm, ...all }); const l = on[on.length - 1]; if (b.now) { if (l?.id !== b.now) on.push({ id: b.now, a: i / 30, b: i / 30 }); else l.b = i / 30; } }
    expect(on.map((x) => x.id)).toEqual(["cover", "reload", "super", "grenade", "gadget"]);
    for (let i = 1; i < on.length; i++) expect(on[i].a - on[i - 1].b).toBeGreaterThanOrEqual(GAP - 0.1);
  });
  it("lo que haces por tu cuenta no se explica, y al hacerlo el aviso se quita", () => {
    const b = new TipBook(store()); b.learn("grenade"); expect(run(b, 30, CASE.grenade)).toEqual([null]);
    run(b, 4, CASE.super); expect(b.now).toBe("super"); b.learn("super"); expect(b.now).toBeNull();
    const c = new TipBook(store()); run(c, 5, { ...CASE.cover, crouched: true }); expect(c.has("cover")).toBe(true); expect(c.now).toBeNull();
  });
  it("si deja de venir al caso sin haberlo leído, se guarda para otra vez", () => {
    const b = new TipBook(store()); while (b.now !== "super") run(b, 0.1, CASE.super); run(b, 1, {}); expect(b.now).toBeNull(); expect(b.has("super")).toBe(false);
    run(b, GAP + 3, CASE.super); expect(b.now).toBe("super"); run(b, READ + 0.2, CASE.super); expect(b.has("super")).toBe(true);
  });
  it("apagados no salen ni se gastan; en un menú el tiempo se para; se pueden volver a ver", () => {
    const s = store(), b = new TipBook(s); expect(run(b, 40, CASE.reload, false)).toEqual([null]); expect(b.has("reload")).toBe(false);
    run(b, 3, CASE.reload); expect(b.now).toBe("reload"); run(b, 60, { ...CASE.reload, playing: false }); expect(b.now).toBe("reload");
    run(b, 10, CASE.reload); expect(b.now).toBeNull(); b.reset(); run(b, 3, CASE.reload); expect(b.now).toBe("reload");
  });
  it("almacenamiento dañado o de otra versión: arranca de cero sin fallar", () => {
    for (const v of ["{", "null", "{\"a\":1}", "[1,\"nada\"]", ""]) { const b = new TipBook(store(v)); run(b, 4, CASE.reload); expect(b.now, v).toBe("reload"); }
  });
  it("textos en español e inglés, cortos y con su tecla", () => {
    for (const { id } of TIPS) for (const l of ["es", "en"] as const) {
      expect(hasKey(l, `tip.${id}`) && hasKey(l, `tip.${id}.d`), id).toBe(true); setLang(l); const d = t(`tip.${id}.d`, { k: "X" }); expect(d).toContain("X"); expect(d.length, d).toBeLessThanOrEqual(125);
    }
    setLang("es");
  });
});
