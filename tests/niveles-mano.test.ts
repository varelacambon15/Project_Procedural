// Niveles hechos a mano (src/data/niveles): se levantan, se entienden (textos en los dos idiomas, referencias que existen) y se
// pueden terminar. Un robot sin pantalla los recorre con las mismas cajas con las que choca el jugador y el mismo guion.
import { suelosProyectados } from "../src/game/lugar/proyeccion";
import { describe, expect, it } from "vitest";
import { jefeDeClave } from "../src/game/shaftjefemodelo";
import { NIVELES, nivelDe } from "../src/data/niveles";
import type { Efecto, Nivel, Txt } from "../src/data/niveles/tipos";

import waves from "../src/data/waves.json";
import { Guion } from "../src/game/lugar/guion";
import { cajasDe, paradasDe, puertasDe } from "../src/game/lugar/cajas";
import { huecoEn, levanta, NORMAL } from "../src/game/lugar/planta";
import { Red } from "../src/game/lugar/red";
import { apunta, dentroDe } from "../src/game/lugar/vigilancia";

const prepara = (n: Nivel) => { const obra = levanta(n), cajas = cajasDe(n, obra), puertas = puertasDe(n); return { obra, cajas, red: new Red(obra, [...cajas.map((c) => c.c), ...suelosProyectados(n)], puertas, undefined, paradasDe(n), true, [...(n.saltos ?? []), ...(n.corrientes ?? []).flatMap((c) => (c.sale ? [c.sale] : []))]) }; };
const efectos = (n: Nivel): Efecto[] => [...n.aparatos.flatMap((a) => a.al ?? []), ...n.disparadores.flatMap((d) => d.al), ...n.encuentros.flatMap((e) => e.al ?? [])];

describe.each(NIVELES.map((n) => [n.id, n] as const))("nivel a mano %s", (_, n) => {
  const { obra, red } = prepara(n), sala = (x: number, y: number, z: number) => huecoEn(obra, x, y, z)?.s.zona;
  it("todos los textos están en español y en inglés", () => {
    const malos: string[] = [], mira = (o: unknown, donde: string) => { if (!o || typeof o !== "object") return; if ("es" in o && "en" in o) { const t = o as Txt; if (!t.es.trim() || !t.en.trim()) malos.push(donde); return; } for (const [k, v] of Object.entries(o)) mira(v, `${donde}.${k}`); };
    mira(n, n.id); expect(malos).toEqual([]);
  });
  it("lo que se nombra existe", () => {
    const hay = { puerta: new Set(n.puertas.map((p) => p.id)), encuentro: new Set(n.encuentros.map((e) => e.id)), paso: new Set(n.pasos.map((p) => p.id)) }, malos: string[] = [];
    for (const e of efectos(n)) { if ((e.hacer === "abrir" || e.hacer === "cerrar") && !hay.puerta.has(e.puerta)) malos.push(e.puerta); if ((e.hacer === "encuentro" || e.hacer === "paso") && !hay[e.hacer].has(e.id)) malos.push(`${e.hacer}:${e.id}`); }
    for (const [, e] of [...(n.mantener?.olas ?? []), ...(n.mantener2?.olas ?? [])]) if (!hay.encuentro.has(e)) malos.push(e);
    for (const e of n.encuentros) for (const t of e.tropa) if (!(t.tipo in waves.speed) && !(n.jefe?.prestado && jefeDeClave(t.tipo))) malos.push(t.tipo);
    for (const o of [...n.muebles, ...n.lamparas, ...n.tramos, ...n.letreros, ...n.puertas, ...n.aparatos, ...n.pasarelas, ...n.barandas, ...n.escaleras, ...n.manchas, ...n.cofres]) if (!n.zonas[o.zona]) malos.push(`zona:${o.zona}`);
    expect(malos).toEqual([]);
  });
  it("cada cosa está dentro de su zona, no metida en un muro", () => {
    const malos: string[] = [];
    for (const m of n.muebles) if (sala(m.x, (m.y ?? 0) + 0.4, m.z) !== m.zona) malos.push(`${m.id} (${m.x}, ${m.z})`);
    for (const a of n.aparatos) { const [x, z] = NORMAL[a.mira]; if (sala(a.x + x * 0.3, a.y, a.z + z * 0.3) !== a.zona) malos.push(a.id); }
    for (const l of n.letreros) { const [x, z] = l.estilo === "suelo" ? [0, 0] : NORMAL[l.mira]; if (sala(l.x + x * 0.2, l.y + 0.05, l.z + z * 0.2) !== l.zona) malos.push(l.texto.es); }
    for (const l of n.lamparas) if (!sala(l.x, l.y - (l.cuelga ?? 0) - 0.1, l.z)) malos.push(`${l.tipo} (${l.x}, ${l.z})`);
    expect(malos).toEqual([]);
  });
  it("los enemigos nacen de pie en un sitio al que se llega", () => {
    const todo = red.alcance({ x: n.inicio.x, y: n.inicio.y ?? 0, z: n.inicio.z }), malos: string[] = [];
    for (const e of n.encuentros) for (const t of e.tropa) if (t.tipo !== "pylon") for (const [x, z] of [[t.x, t.z], ...(t.ronda ? [t.ronda] : [])]) { const k = red.nodo({ x, y: t.y ?? 0, z }, 0.5); if (k < 0 || !todo[k] || Math.abs(red.py[k] - (t.y ?? 0)) > 0.25) malos.push(`${e.id}:${t.tipo} (${x}, ${z})`); }
    for (const e of n.encuentros) for (const t of e.tropa) if (t.ronda && !red.derecho({ x: t.x, y: t.y ?? 0, z: t.z }, { x: t.ronda[0], y: t.y ?? 0, z: t.ronda[1] })) malos.push(`${e.id}: ronda cortada`);
    expect(malos).toEqual([]);
  });
  if (n.caza || n.muebles.some((m) => m.id === "ropero")) it("el que te sigue llega a todos sus sitios y de cada ropero se puede salir", () => {
    const todo = red.alcance({ x: n.inicio.x, y: n.inicio.y ?? 0, z: n.inicio.z }, (i) => !n.puertas[i].refugio), malos: string[] = [], pisa = (x: number, y: number, z: number, r: number) => { const k = red.nodo({ x, y, z }, r); return k >= 0 && !!todo[k] && Math.abs(red.py[k] - y) < 0.3 && Math.hypot(red.px[k] - x, red.pz[k] - z) < r; };
    for (const [x, y, z] of [...(n.caza?.puntos ?? []), ...(n.caza?.refugios ?? [])]) if (!pisa(x, y, z, 0.8)) malos.push(`punto (${x}, ${y}, ${z})`);
    for (const m of n.muebles) if (m.id === "ropero") { const g = m.giro ?? 0, x = m.x + Math.sin(g) * 1.02, z = m.z + Math.cos(g) * 1.02; if (!pisa(x, m.y ?? 0, z, 0.5)) malos.push(`ropero (${m.x}, ${m.z})`); if (sala(m.x - Math.sin(g) * 0.42, (m.y ?? 0) + 1, m.z - Math.cos(g) * 0.42) !== m.zona) malos.push(`ropero en el muro (${m.x}, ${m.z})`); }
    expect(malos).toEqual([]);
  });
  it("no hay rincones al alcance de los que no se pueda volver", () => {
    // (el suelo de la red es el mismo para ir que para volver, salvo que se caiga uno de una altura: ahí se mira desde abajo)
    const todo = red.alcance({ x: n.inicio.x, y: n.inicio.y ?? 0, z: n.inicio.z }), sueltos: string[] = [];
    for (let k = 0; k < red.px.length; k++) if (!todo[k] && red.py[k] < 0.02) { const z = sala(red.px[k], 0.5, red.pz[k]); sueltos.push(`${z} (${red.px[k]}, ${red.pz[k]})`); }
    expect(sueltos).toEqual([]);
  });
  it("el robot lo termina: va adonde se le dice, con lo que tiene en cada momento", () => {
    const g = new Guion(n), pasa = (i: number) => g.puerta(n.puertas[i]) !== "cerrada"; let yo = { x: n.inicio.x, y: n.inicio.y ?? 0, z: n.inicio.z }; const camino: string[] = []; g.pisa(yo.x, yo.y, yo.z);
    const ve = (x: number, y: number, z: number) => { const c = red.camino(yo, { x, y, z }, pasa); if (!c) return false; for (const k of c) { yo = { x: red.px[k], y: red.py[k], z: red.pz[k] }; g.pisa(yo.x, yo.y, yo.z); for (const p of n.puertas) if (p.cierre === "otroLado" && p.desde && g.puerta(p) === "cerrada" && Math.hypot(p.x - yo.x, p.z - yo.z) < 2 && Math.abs(p.y - yo.y) < 1 && (yo.x - p.x) * NORMAL[p.desde][0] + (yo.z - p.z) * NORMAL[p.desde][1] > 0) g.descorre(p); for (const e of n.encuentros) if (g.empezados.has(e.id) && (e.id === n.caza?.encuentro ? g.marcas.has(n.rehen!.libre) : e.id === n.jefe?.encuentro ? n.jefe.circuitos.every((c) => g.tiene(c.corte)) : !e.puesto || e.tropa.some((t) => { const v = n.vagonetas?.find((q) => q.id === t.en), l = v?.topes.find((q) => q.con === "g3"); return t.tipo === "pylon" ? !!g.paso && Math.hypot(t.x - g.paso.en[0], t.z - g.paso.en[2]) < 16 && Math.hypot(t.x - yo.x, t.z - yo.z) < 16 : Math.hypot((l?.hasta ?? t.x) - yo.x, t.z - yo.z) < 10 && Math.abs((t.y ?? 0) - yo.y) < 2; }))) g.limpia(e.id); // (cae quien está a mano; quien nace por un aviso ya viene a por ti)
      } return true; };
    /** Si no hay paso, se prueba con los cerrojos que se abren desde donde se está (es lo que hace quien juega). */
    const llega = (x: number, y: number, z: number) => ve(x, y, z) || n.aparatos.some((a) => { if (!a.repite) return false; const [dx, dz] = NORMAL[a.mira]; return ve(a.x + dx * 0.8, a.y - 1.5, a.z + dz * 0.8) && g.usa(a) && ve(x, y, z); }) || n.puertas.some((p) => { if (p.cierre !== "otroLado" || !p.desde || g.puerta(p) !== "cerrada") return false; const [dx, dz] = NORMAL[p.desde], antes = yo; if (!ve(p.x + dx * 1.2, p.y, p.z + dz * 1.2)) return false; if (ve(x, y, z)) return true; yo = antes; return false; });
    const todo = red.alcance(yo), suelo = (y: number, x: number, z: number) => { const l = red.casilla[Math.floor(z * 2) * red.nx + Math.floor(x * 2)].filter((k) => todo[k]).map((k) => red.py[k]).filter((v) => v < y + 0.2); return l.length ? Math.max(...l) : Math.max(0, y - 1.4); };
    for (let v = 0; v < 40 && !g.ganado; v++) {
      for (const e of g.sucesos()) if (e.hacer === "tras") g.haz(e.al); // (lo que un disparador deja para dentro de unos segundos)
      const p = g.paso!, en = g.meta()!; if (camino[camino.length - 1] !== p.id) camino.push(p.id);
      expect(llega(en[0], suelo(en[1], en[0], en[2]), en[2]), `no se llega a «${p.id}» desde ${JSON.stringify(yo)}`).toBe(true);
      const cerca = n.aparatos.filter((a) => g.sirve(a) && !g.usado(a) && (!a.repite || !g.marcas.has(a.repite) && !g.marcas.has("oeste")) && g.cumple(a.necesita) && Math.hypot(a.x - en[0], a.z - en[2]) < 3.5 && Math.abs(a.y - en[1]) < 2.4); for (const a of cerca) { const [x, z] = NORMAL[a.mira]; if (ve(a.x + x * 0.8, suelo(a.y, a.x + x * 0.8, a.z + z * 0.8), a.z + z * 0.8)) { g.usa(a); for (const e of g.sucesos()) if (e.hacer === "plataforma" || e.hacer === "tras") g.haz(e.al); g.pisa(yo.x, yo.y, yo.z); if (camino[camino.length - 1] !== g.paso!.id) camino.push(g.paso!.id); } }
      if (n.jefe && g.empezados.has(n.jefe.encuentro)) n.jefe.circuitos.forEach((c, i, l) => { if (!g.tiene(c.vivo) && l.slice(0, i).every((q) => g.tiene(q.corte))) g.haz([{ hacer: "marca", id: c.vivo }, ...(c.al ?? [])]); }); // (tira de un circuito tras otro)
      for (const c of (n.gruas ?? []).flatMap((q) => q.cargas)) { const k = c.sitios.filter((q) => !q.con || g.marcas.has(q.con)).pop()!; if (k.al) g.haz(k.al); if (k.cuelga && c.vuelca && g.marcas.has(c.vuelca.con)) g.haz(c.vuelca.al); g.pisa(yo.x, yo.y, yo.z); } // (la grúa llega y se vuelca)
      for (const t of n.tornos ?? []) t.trabajos.forEach((m) => { if (g.marcas.has(m) && !g.marcas.has(`labra:${m}`)) { g.haz([{ hacer: "marca", id: `labra:${m}` }]); const k = t.trabajos.filter((q) => g.marcas.has(`labra:${q}`)).length; g.haz(t.al[k - 1]); if (camino[camino.length - 1] !== g.paso!.id) camino.push(g.paso!.id); if (k === t.trabajos.length) g.haz(t.fin); } }); // (el torno labra lo que se le ha metido)
      for (const e of n.correo?.envios ?? []) if (g.marcas.has(e.con)) { g.haz([{ hacer: "quita", ids: [e.con] }, ...(e.espera ? [] : e.al ?? [])]); if (camino[camino.length - 1] !== g.paso!.id) camino.push(g.paso!.id); } // (la cápsula llega)
      for (const l of n.lectores ?? []) if (yo.x > l.x0 && yo.x < l.x1 && yo.z > l.z0 && yo.z < l.z1 && Math.hypot(yo.x - en[0], yo.z - en[2]) < 1.5) { g.haz([{ hacer: "marca", id: `leido:${l.id}` }]); g.pisa(yo.x, yo.y, yo.z); g.haz([{ hacer: "quita", ids: [`leido:${l.id}`] }]); if (camino[camino.length - 1] !== g.paso!.id) camino.push(g.paso!.id); } // (se queda en el pasillo hasta que lo leen)
      if (n.silencio && g.tiene(n.silencio.reloj.con) && !g.limpios.has(n.silencio.reloj.guardia)) { g.haz([{ hacer: "encuentro", id: n.silencio.reloj.guardia }]); g.limpia(n.silencio.reloj.guardia); } // (el reloj da la hora y cae la guardia que trae)
      if (n.acompana && Math.hypot(yo.x - n.acompana.hasta[0], yo.z - n.acompana.hasta[2]) < 2.5) { g.haz([{ hacer: "marca", id: n.acompana.marca }]); g.pisa(yo.x, yo.y, yo.z); } // (viene detrás)
      for (const q of n.plataformas ?? []) { const l = (q.auto ?? []).filter((k) => g.tiene(k.con)), a = l[l.length - 1]?.a; if (a && Math.abs(yo.y - a) > 0.3 && q.x0 < yo.x && q.x1 > yo.x && q.z0 < yo.z && q.z1 > yo.z) { ve((q.x0 + q.x1) / 2, a, (q.z0 + q.z1) / 2); if (camino[camino.length - 1] !== g.paso!.id) camino.push(g.paso!.id); } } // (quien se monta, sube)
      for (const [k, con, ya] of [[n.mantener, "copia", "copiado"], [n.mantener2, "copia2", "copiado2"]] as const) if (g.marcas.has(con) && !g.marcas.has(ya)) { for (const [, e] of k!.olas) g.haz([{ hacer: "encuentro", id: e }]); g.haz([{ hacer: "marca", id: ya }, ...(k!.al ?? [{ hacer: "paso" as const, id: "ascensor" }])]); if (camino[camino.length - 1] !== g.paso!.id) camino.push(g.paso!.id); }
    }
    expect(g.ganado, camino.join(" → ")).toBe(true); expect(camino).toEqual(n.pasos.map((p) => p.id));
    // Y todo lo que se puede usar o abrir queda al alcance antes de salir
    const fin = red.alcance({ x: n.inicio.x, y: n.inicio.y ?? 0, z: n.inicio.z }, (i) => pasa(i) || n.puertas[i].tipo === "panel" || n.puertas[i].cierre === "codigo"), lejos: string[] = [];
    for (const a of n.aparatos) { const [x, z] = NORMAL[a.mira], q = { x: a.x + x * 0.8, z: a.z + z * 0.8 }, k = red.nodo({ ...q, y: suelo(a.y, q.x, q.z) }, 1.2); if (k < 0 || !fin[k]) lejos.push(a.id); }
    for (const c of n.cofres) { const k = red.nodo({ x: c.x, y: c.y ?? 0, z: c.z }, 1.6); if (k < 0 || !fin[k]) lejos.push(`cofre ${c.id}`); }
    expect(lejos).toEqual([]);
  });
});

describe("caminos entre plantas", () => {
  it("estar justo encima o debajo del destino no es ir derecho: se busca la escalera", () => {
    const { red } = prepara(nivelDe("e1-l2")!), arriba = { x: 30, y: 3.6, z: 9 }, abajo = { x: 30, y: 0, z: 9 };
    expect(red.derecho(arriba, abajo)).toBe(false); expect(red.siguiente(arriba, abajo)).not.toBeNull();
  });
});

describe("nivel 1-3: tareas en el orden que se quiera", () => {
  const orden = (ids: string[]) => { const n = nivelDe("e1-l3")!, g = new Guion(n), cuentas: string[] = []; g.pisa(28.5, 3.6, 49.6); g.pisa(28, 3.6, 39); expect(g.paso!.id).toBe("alimentadores");
    for (const id of ids) { g.haz([{ hacer: "marca", id }]); cuentas.push(g.cuenta()); } return { g, cuentas }; };
  it.each([[["alim-1", "alim-2", "alim-3"]], [["alim-3", "alim-1", "alim-2"]], [["alim-2", "alim-3", "alim-1"]]])("cortados en el orden %j, la luz se va con el último y no antes", (ids) => {
    const dos = orden(ids.slice(0, 2)); expect(dos.g.corriente).toBe(false); expect(dos.g.paso!.id).toBe("alimentadores"); expect(dos.cuentas[0]).toContain("1/3"); expect(dos.cuentas[1]).toContain("2/3");
    const tres = orden(ids); expect(tres.g.corriente).toBe(true); expect(tres.g.paso!.id).toBe("bajar"); expect(tres.g.empezados.has("pinza")).toBe(true);
  });
  it("señala el alimentador que falta, no el que ya está cortado", () => {
    const { g } = orden(["secc-a", "secc-b", "alim-1", "tarjeta", "alim-3"]); expect(g.meta()).toEqual([28, 5, 6]);
  });
});

describe("cámaras de vigilancia y cabina de curación", () => {
  const con = NIVELES.filter((n) => n.vigilancia);
  it.each(con.map((n) => [n.id, n] as const))("%s: cada cámara ve lo que alumbra y su reserva espera cerrada", (_, n) => {
    const obra = levanta(n), cajas = cajasDe(n, obra).map((q) => q.c), malos: string[] = [];
    for (const v of n.vigilancia!) {
      expect(n.encuentros.find((e) => e.id === v.refuerzo && !e.puesto)).toBeTruthy(); expect(n.cofres.filter((c) => c.con === v.id)).toHaveLength(1);
      for (const c of v.camaras) { const o = apunta(c); if (huecoEn(obra, o.x, o.y, o.z)?.s.zona !== c.zona) malos.push(`${c.zona}: cámara en el muro`); expect(dentroDe(o, o.rumbo, c.hacia[0], c.hacia[1] + 0.6, c.hacia[2])).toBe(true); expect(dentroDe(o, o.rumbo + Math.PI, c.hacia[0], c.hacia[1], c.hacia[2])).toBe(false);
        for (let k = 0.05; k < 0.93; k += 0.02) { const x = o.x + (c.hacia[0] - o.x) * k, y = o.y + (c.hacia[1] - o.y) * k, z = o.z + (c.hacia[2] - o.z) * k; if (cajas.some((b) => b.x0 < x && b.x1 > x && b.y0 < y && b.y1 > y && b.z0 < z && b.z1 > z)) { malos.push(`${c.zona} (${c.x}, ${c.z}): algo tapa el haz al ${Math.round(k * 100)} %`); break; } } }
    }
    expect(malos).toEqual([]);
  });
  it("del 1-2 al 1-10 hay una cabina con los usos contados, y se gasta", () => {
    for (const n of NIVELES.slice(1)) {
      const l = n.aparatos.filter((a) => a.usos); expect(l.map((a) => a.id), n.id).toEqual(["cabina"]); const g = new Guion(n), a = l[0]; expect(g.quedan(a)).toBe(a.usos);
      for (let i = 0; i < a.usos!; i++) { expect(g.sirve(a)).toBe(true); expect(g.usa(a)).toBe(true); } expect(g.usa(a)).toBe(false); expect(g.quedan(a)).toBe(0); expect(g.sucesos().filter((e) => e.hacer === "vida")).toHaveLength(a.usos!);
    }
  });
});
