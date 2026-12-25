// 25/12 · SHAFT//: eventos de planta. Lógica pura.
import { describe, expect, it } from "vitest";
import { EVENTO, EVENTOS, Eventos, eventosDe, type EventoId } from "../src/game/torreeventos";
import { floorInfo, isBossFloor } from "../src/game/shaftpartida";
import { MENUS_EN, MENUS_ES } from "../src/i18n-menus";
const todos = [...Array(150).keys()].flatMap((s) => [...Array(20).keys()].map((i) => { const seed = s * 977 + 5, f = floorInfo(seed, i + 1), tienda = (s + i) % 2 ? "proxy" as const : null; return { seed, f, tienda, l: eventosDe(seed, f, tienda, i === 9) }; }));
describe("eventos de planta", () => {
  it("la misma semilla da los mismos", () => { for (const x of todos.slice(0, 80)) expect(eventosDe(x.seed, x.f, x.tienda, x.f.floor === 10)).toEqual(x.l); });
  it("ni en la planta 1 ni en las de jefe; como mucho dos, distintos y en orden", () => { for (const x of todos) { if (x.f.floor === 1 || isBossFloor(x.f.floor)) expect(x.l).toHaveLength(0); expect(x.l.length).toBeLessThanOrEqual(x.f.stratum >= 2 ? 2 : 1); expect(new Set(x.l.map((e) => e.id)).size).toBe(x.l.length); if (x.l[1]) expect(x.l[1].a).toBeGreaterThan(x.l[0].a + EVENTOS[x.l[0].id].dura); } });
  it("cada uno desde su planta, las rebajas solo con tienda, y salen todos", () => { const v = new Set<string>(); for (const x of todos) for (const e of x.l) { v.add(e.id); expect(x.f.floor).toBeGreaterThanOrEqual(EVENTOS[e.id].desde); if (e.id === "rebajas") expect(x.tienda).toBeTruthy(); } expect(v.size).toBe(Object.keys(EVENTOS).length); });
  it("el reloj empieza, acaba, espera si no se puede y si no llega el momento lo deja pasar", () => {
    const e = new Eventos([{ id: "bonanza", a: 10 }, { id: "marcado", a: 50 }]); let puede = true; const v: string[] = []; const pasa = (s: number) => { for (let i = 0; i < s * 10; i++) for (const q of e.tick(0.1, () => puede)) v.push(`${q.que} ${q.id}`); };
    pasa(9); expect(v).toEqual([]); pasa(2); expect(v).toEqual(["empieza bonanza"]); expect(e.es("bonanza")).toBe(true); pasa(EVENTOS.bonanza.dura + 1); expect(v.at(-1)).toBe("acaba bonanza"); expect(e.activo).toBeNull();
    puede = false; pasa(50 + EVENTO.espera); puede = true; pasa(20); expect(v).toHaveLength(2);
  });
  it("textos en los dos idiomas", () => { for (const id of Object.keys(EVENTOS) as EventoId[]) for (const k of [`to.ev.${id}`, `to.ev.${id}.a`]) for (const m of [MENUS_EN, MENUS_ES] as Record<string, string>[]) expect(m[k], k).toBeTruthy(); });
});
