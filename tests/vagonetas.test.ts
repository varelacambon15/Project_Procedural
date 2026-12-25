// Vagonetas de los niveles a mano: solo andan con alguien encima, respetan los topes, no atropellan y mantienen la distancia.
import { describe, expect, it } from "vitest";
import type { Vagoneta } from "../src/data/niveles/tipos";
import { nivelDe } from "../src/data/niveles";
import { cajasDe, puertasDe } from "../src/game/lugar/cajas";
import { Guion } from "../src/game/lugar/guion";
import { levanta, NORMAL } from "../src/game/lugar/planta";
import { bultosVagon } from "../src/game/lugar/piezas";
import { Red } from "../src/game/lugar/red";
import { Player } from "../src/game/player";
import { Rodante } from "../src/game/lugar/vagonetas";

const BASE: Vagoneta = { id: "v", zona: "z", x0: 10, z: 5, largo: 5, ancho: 2, alto: 0.4, v: 3, topes: [{ hasta: 10 }, { con: "a", hasta: 40 }], carga: [] };
const rueda = (r: Rodante, s: number, marcas: string[], o: { ref?: number; monta?: boolean; tapa?: boolean } = {}) => { for (let i = 0; i < s * 60; i++) r.tick(1 / 60, (m) => marcas.includes(m), o.ref ?? null, !!o.monta, !!o.tapa); return r.x; };

describe("vagonetas", () => {
  it("espera a su marca y frena justo en el tope, sin pasarse", () => {
    const r = new Rodante(BASE);
    expect(rueda(r, 5, [])).toBe(10);
    expect(rueda(r, 30, ["a"])).toBeGreaterThan(39.9);
    expect(r.x).toBeLessThanOrEqual(40);
    expect(r.v).toBe(0);
  });
  it("la que se monta solo anda con alguien encima, y se para al bajarse", () => {
    const r = new Rodante({ ...BASE, monta: true });
    expect(rueda(r, 4, ["a"])).toBe(10);
    const x = rueda(r, 4, ["a"], { monta: true });
    expect(x).toBeGreaterThan(15);
    expect(rueda(r, 4, ["a"]) - x).toBeLessThan(3);
    expect(r.v).toBe(0);
  });
  it("con `sola` sigue rodando aunque se salte de ella, a la velocidad `lenta`", () => {
    const r = new Rodante({ ...BASE, monta: true, sola: "arde", lenta: ["arde", 1] });
    rueda(r, 5, ["a", "arde"]);
    expect(r.v).toBeCloseTo(1, 1);
  });
  it("se para en seco si hay alguien delante", () => {
    const r = new Rodante(BASE); rueda(r, 4, ["a"]);
    const x = r.x; expect(rueda(r, 2, ["a"], { tapa: true })).toBe(x);
  });
  it("la que va delante guarda la distancia con la que la sigue", () => {
    const r = new Rodante({ ...BASE, tras: { id: "o", d: 20 } });
    expect(rueda(r, 30, ["a"], { ref: 5 })).toBeLessThanOrEqual(25);
    expect(rueda(r, 30, ["a"], { ref: 30 })).toBeGreaterThan(39.9);
  });
});

describe("nivel 1-7: el que huye con el pase", () => {
  const n = nivelDe("e1-l7")!, suya = n.vagonetas!.find((v) => v.id === "suya")!, mia = n.vagonetas!.find((v) => v.id === "mia")!;
  it("si nadie lo mata, se baja donde se para y suelta el pase antes de medio minuto; y el nivel se termina", () => {
    const g = new Guion(n), r = new Rodante(suya), h = suya.huye!, tiene = (m: string) => g.tiene(m), red = new Red(levanta(n), cajasDe(n, levanta(n)).map((c) => c.c), puertasDe(n));
    g.haz([{ hacer: "marca", id: "dentro" }]); for (let t = 0; t < 60; t += 1 / 60) r.tick(1 / 60, tiene, null, false, false); expect(r.x).toBeCloseTo(114, 0); expect(r.apea).toBe(false); // (en la primera parada espera a que lo persigas)
    g.haz([{ hacer: "marca", id: "g1" }, { hacer: "marca", id: "g2" }, { hacer: "marca", id: "r0" }]); expect(g.tiene("g3")).toBe(true);
    let t = 0; for (; t < 60 && !r.apea; t += 1 / 60) r.tick(1 / 60, tiene, 129, false, false); expect(r.apea).toBe(true); expect(g.tiene("pase")).toBe(false);
    const g4 = n.aparatos.find((a) => a.id === "g4")!; expect(g.usa(g4)).toBe(false);
    for (; r.quieta <= h.suelta; t += 1 / 60) r.tick(1 / 60, tiene, 129, false, false); expect(h.suelta).toBeLessThanOrEqual(30); g.haz(h.al); expect(g.tiene("pase")).toBe(true); expect(g.paso!.id).toBe("pase");
    // Se baja a un suelo al que se llega andando, por los dos lados, y a la vista desde el andén de enfrente
    const pasa = (i: number) => g.puerta(n.puertas[i]) !== "cerrada", yo = { x: 129, y: 0, z: 19.4 }; for (const l of [-1, 1]) expect(red.camino(yo, { x: r.x + 1, y: 0, z: suya.z + l * (suya.ancho / 2 + 0.55) }, pasa)).not.toBeNull();
    const [dx, dz] = NORMAL[g4.mira]; expect(red.camino(yo, { x: g4.x + dx * 0.8, y: 0, z: g4.z + dz * 0.8 }, pasa)).not.toBeNull();
    expect(g.usa(g4)).toBe(true); g.haz([{ hacer: "marca", id: "r1" }, { hacer: "marca", id: "r2" }, { hacer: "marca", id: "r3" }]); expect(g.paso!.id).toBe("salir"); expect(g.puerta(g.puertaDe("salida"))).not.toBe("cerrada");
    expect(red.camino({ x: 150, y: 0, z: 19.4 }, { x: 179.2, y: 0, z: 19.5 }, pasa)).not.toBeNull(); g.pisa(179.2, 0, 19.5); expect(g.ganado).toBe(true);
  });
  it("a la tuya se sube andando por los dos lados y por detrás", () => {
    const paso = Player.STEP, r = 0.35, [, bateria, estribo] = bultosVagon(0); expect(mia.alto).toBeLessThanOrEqual(paso);
    for (const c of mia.carga) { const ancho = 1.26; expect(mia.ancho / 2 + r * 0.6 - Math.abs(c.z) - ancho / 2).toBeGreaterThan(r); }
    const y = mia.alto + estribo.y + estribo.h; expect(y).toBeLessThanOrEqual(paso); expect(mia.alto + bateria.h - y).toBeLessThanOrEqual(paso); expect(estribo.x + estribo.w / 2).toBeGreaterThanOrEqual(-mia.largo / 2);
  });
});
