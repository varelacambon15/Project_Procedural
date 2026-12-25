// Rutas y vueltas del 1-1 al 1-4: el robot termina cada nivel con el guion real (Guion + Red sobre las cajas de cajasDe),
// recorre las rutas alternativas de ida y vuelta, comprueba que un atajo con cerrojo no cede desde el lado no privilegiado
// y mide los pasos del 1-3 (ningún estrechamiento por debajo de 1 m, así que no hay geometría que tocar).
import { describe, expect, it } from "vitest";
import { nivelDe } from "../src/data/niveles";
import type { Nivel } from "../src/data/niveles/tipos";
import { Guion } from "../src/game/lugar/guion";
import { cajasDe, paradasDe, puertasDe } from "../src/game/lugar/cajas";
import { huecoEn, levanta, NORMAL } from "../src/game/lugar/planta";
import { Red } from "../src/game/lugar/red";

type P3 = { x: number; y: number; z: number };

/** El mismo robot de niveles-mano, pero devolviendo el fallo en vez de lanzar: cada ruta se para en la primera pega. */
class Robot {
  obra; red: Red; g: Guion; yo: P3; camino: string[] = [];
  constructor(public n: Nivel) {
    this.obra = levanta(n);
    this.red = new Red(this.obra, cajasDe(n, this.obra).map((c) => c.c), puertasDe(n), undefined, paradasDe(n), true, n.saltos);
    this.g = new Guion(n);
    this.yo = { x: n.inicio.x, y: n.inicio.y ?? 0, z: n.inicio.z };
    this.g.pisa(this.yo.x, this.yo.y, this.yo.z);
  }
  pasa = (i: number) => this.g.puerta(this.n.puertas[i]) !== "cerrada";
  zona(x = this.yo.x, y = this.yo.y, z = this.yo.z) { return huecoEn(this.obra, x, y + 0.5, z)?.s.zona; }
  puerta(id: string) { return this.g.puerta(this.n.puertas.find((p) => p.id === id)!); }
  private pisaNodo(k: number) {
    this.yo = { x: this.red.px[k], y: this.red.py[k], z: this.red.pz[k] };
    this.g.pisa(this.yo.x, this.yo.y, this.yo.z);
    for (const p of this.n.puertas) if (p.cierre === "otroLado" && p.desde && this.g.puerta(p) === "cerrada" && Math.hypot(p.x - this.yo.x, p.z - this.yo.z) < 2 && Math.abs(p.y - this.yo.y) < 1 && (this.yo.x - p.x) * NORMAL[p.desde][0] + (this.yo.z - p.z) * NORMAL[p.desde][1] > 0) this.g.descorre(p);
    for (const e of this.n.encuentros) if (this.g.empezados.has(e.id) && (!e.puesto || e.tropa.some((t) => Math.hypot(t.x - this.yo.x, t.z - this.yo.z) < 10 && Math.abs((t.y ?? 0) - this.yo.y) < 2))) this.g.limpia(e.id);
  }
  private nodoPiso(x: number, z: number, yRef: number, r: number) {
    const red = this.red, L = 0.5; let best = -1, bd = Infinity; const i0 = Math.floor(x / L), k0 = Math.floor(z / L), R = Math.ceil(r / L);
    for (let k = k0 - R; k <= k0 + R; k++) for (let i = i0 - R; i <= i0 + R; i++) {
      if (i < 0 || k < 0 || i >= red.nx || k >= red.nz) continue;
      for (const m of red.casilla[k * red.nx + i]) {
        if (red.tapa[m] >= 0 && !this.pasa(red.tapa[m])) continue;
        if (Math.abs(red.py[m] - yRef) > 0.26) continue;
        const d = Math.hypot(red.px[m] - x, red.pz[m] - z);
        if (d <= r && d < bd - 1e-9) { best = m; bd = d; }
      }
    }
    return best;
  }
  ir(x: number, z: number, yRef: number, r = 1.6, etiqueta = "") {
    const t = this.nodoPiso(x, z, yRef, r);
    if (t < 0) return `SIN NODO en (${x},${z}) y~${yRef} [${etiqueta}]`;
    const c = this.red.camino(this.yo, { x: this.red.px[t], y: this.red.py[t], z: this.red.pz[t] }, this.pasa);
    if (!c) return `SIN CAMINO a (${x},${z}) y~${yRef} [${etiqueta}] desde (${this.yo.x},${this.yo.y},${this.yo.z})`;
    for (const k of c) this.pisaNodo(k);
    return null;
  }
  /** Recorre los puntos en orden; si se indica `zona`, comprueba en qué zona acaba cada tramo. */
  ruta(pasos: [x: number, z: number, y: number, zona: string | null, r?: number, etiqueta?: string][]) {
    for (const [x, z, y, zona, r = 1.6, etiqueta = ""] of pasos) {
      const e = this.ir(x, z, y, r, etiqueta || zona || "");
      if (e) return e;
      if (zona !== null && this.zona() !== zona) return `${etiqueta || zona}: acaba en «${this.zona()}» (${this.yo.x},${this.yo.y},${this.yo.z}), no en «${zona}»`;
    }
    return null;
  }
  /** ¿Se cruza el vano en línea recta de un lado al otro de la puerta? (Se prueban alineaciones paralelas al eje del vano.) */
  cruzaRecto(id: string) {
    const p = this.n.puertas.find((q) => q.id === id)!, [dx, dz] = NORMAL[p.desde!];
    for (let s = -0.6; s <= 0.6001; s += 0.05) {
      const ox = -dz * s, oz = dx * s;
      if (this.red.derecho({ x: p.x + dx * 1.2 + ox, y: p.y, z: p.z + dz * 1.2 + oz }, { x: p.x - dx * 1.2 + ox, y: p.y, z: p.z - dz * 1.2 + oz }, this.pasa)) return true;
    }
    return false;
  }
  usar(id: string) {
    const a = this.n.aparatos.find((q) => q.id === id)!; const [dx, dz] = NORMAL[a.mira];
    const fx = a.x + dx * 0.8, fz = a.z + dz * 0.8, fl = huecoEn(this.obra, fx, a.y - 0.3, fz)?.s.suelo ?? 0;
    const err = this.ir(fx, fz, fl, 1.4, `aparato ${id}`);
    if (err) return err;
    if (!this.g.cumple(a.necesita)) return `aparato ${id}: faltan ${a.necesita}`;
    if (!this.g.usa(a)) return `aparato ${id}: usa() devolvió false (usado=${this.g.usado(a)})`;
    this.g.pisa(this.yo.x, this.yo.y, this.yo.z);
    for (const e of this.g.sucesos()) if (e.hacer === "plataforma" || e.hacer === "tras") this.g.haz(e.al);
    return null;
  }
  main() {
    const n = this.n, g = this.g, red = this.red, camino = this.camino;
    const ve = (x: number, y: number, z: number) => { const c = red.camino(this.yo, { x, y, z }, this.pasa); if (!c) return false; for (const k of c) this.pisaNodo(k); return true; };
    const llega = (x: number, y: number, z: number) => ve(x, y, z) || n.aparatos.some((a) => { if (!a.repite) return false; const [dx, dz] = NORMAL[a.mira]; return ve(a.x + dx * 0.8, a.y - 1.5, a.z + dz * 0.8) && g.usa(a) && ve(x, y, z); }) || n.puertas.some((p) => { if (p.cierre !== "otroLado" || !p.desde || g.puerta(p) !== "cerrada") return false; const [dx, dz] = NORMAL[p.desde], antes = this.yo; if (!ve(p.x + dx * 1.2, p.y, p.z + dz * 1.2)) return false; if (ve(x, y, z)) return true; this.yo = antes; return false; });
    const todo = red.alcance(this.yo), suelo = (y: number, x: number, z: number) => { const l = red.casilla[Math.floor(z * 2) * red.nx + Math.floor(x * 2)].filter((k) => todo[k]).map((k) => red.py[k]).filter((v) => v < y + 0.2); return l.length ? Math.max(...l) : Math.max(0, y - 1.4); };
    for (let v = 0; v < 40 && !g.ganado; v++) {
      const p = g.paso!, en = g.meta()!; if (camino[camino.length - 1] !== p.id) camino.push(p.id);
      if (!llega(en[0], suelo(en[1], en[0], en[2]), en[2])) return `main: no llega a ${p.id} ${JSON.stringify(en)}`;
      const cerca = n.aparatos.filter((a) => g.sirve(a) && !g.usado(a) && (!a.repite || (!g.marcas.has(a.repite) && !g.marcas.has("oeste"))) && g.cumple(a.necesita) && Math.hypot(a.x - en[0], a.z - en[2]) < 3.5 && Math.abs(a.y - en[1]) < 2.4);
      for (const a of cerca) { const [x, z] = NORMAL[a.mira]; if (ve(a.x + x * 0.8, suelo(a.y, a.x + x * 0.8, a.z + z * 0.8), a.z + z * 0.8)) { g.usa(a); for (const e of g.sucesos()) if (e.hacer === "plataforma" || e.hacer === "tras") g.haz(e.al); g.pisa(this.yo.x, this.yo.y, this.yo.z); if (camino[camino.length - 1] !== g.paso!.id) camino.push(g.paso!.id); } }
      for (const [k, con, ya] of [[n.mantener, "copia", "copiado"], [n.mantener2, "copia2", "copiado2"]] as const) if (k && g.marcas.has(con) && !g.marcas.has(ya)) { for (const [, e] of k.olas) g.haz([{ hacer: "encuentro", id: e }]); g.haz([{ hacer: "marca", id: ya }, ...(k.al ?? [{ hacer: "paso" as const, id: "ascensor" }])]); if (camino[camino.length - 1] !== g.paso!.id) camino.push(g.paso!.id); }
    }
    return g.ganado ? null : "main: no gana";
  }
}

const prepara = (id: string) => { const n = nivelDe(id)!; const b = new Robot(n); const err = b.main(); return { n, b, err }; };
const pasosDe = (n: Nivel) => n.pasos.map((p) => p.id);

// ===== 1-1 =====
describe("1-1: rutas alternativas", () => {
  const { n, b, err } = prepara("e1-l1");
  it("main: el robot termina el nivel con todos sus pasos", () => {
    expect(err).toBeNull(); expect(b.g.ganado).toBe(true); expect(b.camino).toEqual(pasosDe(n));
  });
  it("atajo: no cede desde el vestíbulo; se abre desde el túnel y se vuelve por él", () => {
    expect(b.puerta("atajo")).toBe("cerrada");
    expect(b.ruta([[26, 28.5, 0, "vestibulo", 1.5, "vestíbulo junto al atajo"]])).toBeNull();
    expect(b.puerta("atajo")).toBe("cerrada"); expect(b.cruzaRecto("atajo")).toBe(false);
    expect(b.ruta([[25.75, 31.75, 0, "tunel", 1.0, "túnel lado sur del atajo"]])).toBeNull();
    expect(b.puerta("atajo")).not.toBe("cerrada"); expect(b.cruzaRecto("atajo")).toBe(true);
    expect(b.ruta([[26, 28.5, 0, "vestibulo", 1.2, "vestíbulo cruzando el atajo"], [26, 35, 0, "tunel", 1.5, "vuelta al túnel"]])).toBeNull();
  });
  it("depósito: el teclado abre la puerta, se coge el cofre y se vuelve al acceso", () => {
    expect(b.puerta("deposito")).toBe("cerrada");
    expect(b.usar("puerta-deposito")).toBeNull();
    expect(b.puerta("deposito")).not.toBe("cerrada");
    expect(b.ruta([[36, 12.7, 0, "deposito", 1.5, "cofre del depósito"], [35, 21, 0, "acceso", 1.5, "vuelta al acceso"]])).toBeNull();
  });
  it("panel: se retira el panel, se entra al escondite y se vuelve a máquinas", () => {
    expect(b.usar("panel")).toBeNull(); expect(b.puerta("panel")).not.toBe("cerrada");
    expect(b.ruta([[58.7, 44.4, 0, "escondite", 1.5, "cofre del escondite"], [54, 42, 0, "maquinas", 1.5, "vuelta a máquinas"]])).toBeNull();
  });
  it("pasarela: no cede desde la garita; se abre desde el núcleo, se cruza y se vuelve", () => {
    expect(b.puerta("pasarela")).toBe("cerrada");
    expect(b.ruta([[38.25, 24, 3.6, "garita", 1.0, "garita lado oeste de la pasarela"]])).toBeNull();
    expect(b.puerta("pasarela")).toBe("cerrada"); expect(b.cruzaRecto("pasarela")).toBe(false);
    expect(b.ruta([[40.75, 24, 3.6, "nucleo", 1.0, "núcleo lado este de la pasarela"]])).toBeNull();
    expect(b.puerta("pasarela")).not.toBe("cerrada"); expect(b.cruzaRecto("pasarela")).toBe(true);
    expect(b.ruta([[35, 18, 3.6, "garita", 1.5, "garita cruzando la pasarela"], [44, 21, 0, "nucleo", 2.0, "vuelta al núcleo"]])).toBeNull();
  });
  it("carga: se entra a la sala de carga y se vuelve a máquinas", () => {
    expect(b.ruta([[53.5, 32.5, 0, "carga", 1.5, "sala de carga"], [47, 40, 0, "maquinas", 2.0, "vuelta a máquinas"]])).toBeNull();
  });
});

// ===== 1-2 =====
describe("1-2: recorridos de ida y vuelta", () => {
  const { n, b, err } = prepara("e1-l2");
  it("main: el robot termina el nivel con todos sus pasos", () => {
    expect(err).toBeNull(); expect(b.g.ganado).toBe(true); expect(b.camino).toEqual(pasosDe(n));
  });
  it("galería: no cede desde el patio; se abre desde vigilancia y se vuelve por ella", () => {
    expect(b.puerta("galeria")).toBe("cerrada");
    expect(b.ruta([[39, 27, 0, "patio", 1.5, "patio pie de escalera"], [27, 15, 3.6, "patio", 1.2, "galería lado sur"]])).toBeNull();
    expect(b.puerta("galeria")).toBe("cerrada"); expect(b.cruzaRecto("galeria")).toBe(false);
    expect(b.ruta([[27, 12.3, 3.6, "vigilancia", 1.0, "vigilancia lado norte de la galería"]])).toBeNull();
    expect(b.puerta("galeria")).not.toBe("cerrada"); expect(b.cruzaRecto("galeria")).toBe(true);
    expect(b.ruta([[27, 15, 3.6, "patio", 1.2, "galería cruzando la puerta"], [40.5, 20, 3.6, "patio", 1.2, "galería este"], [39, 27, 0, "patio", 1.5, "patio pie de escalera"], [32, 10, 3.6, "vigilancia", 2.0, "vuelta a vigilancia por la galería"]])).toBeNull();
  });
  it("dirección → estante → librería → escondite y vuelta a dirección", () => {
    expect(b.ruta([[42.5, 18, 0, "direccion", 1.2, "puerta de dirección"]])).toBeNull();
    expect(b.usar("estante")).toBeNull(); expect(b.puerta("libreria")).not.toBe("cerrada");
    expect(b.ruta([[60.4, 18.3, 0, "escondite", 1.5, "cofre del escondite"], [50, 22, 0, "direccion", 2.0, "vuelta a dirección"]])).toBeNull();
  });
  it("del patio a recepción se vuelve directo", () => {
    expect(b.ruta([[31.5, 37, 0, "recepcion", 2.0, "recepción"]])).toBeNull();
  });
});

// ===== 1-3 =====
describe("1-3: recorridos de ida y vuelta", () => {
  const { n, b, err } = prepara("e1-l3");
  it("main: el robot termina el nivel con todos sus pasos", () => {
    expect(err).toBeNull(); expect(b.g.ganado).toBe(true); expect(b.camino).toEqual(pasosDe(n));
  });
  it("armario: se retira el armario, se entra al escondite y se vuelve al anillo norte", () => {
    expect(b.puerta("armario")).toBe("cerrada");
    expect(b.usar("armario")).toBeNull(); expect(b.puerta("armario")).not.toBe("cerrada");
    expect(b.ruta([[10.9, 15.9, 3.6, "escondite", 1.5, "cofre del escondite"], [25, 17, 3.6, "anilloN", 1.5, "vuelta al anillo norte"]])).toBeNull();
  });
  it("transformadores: no cede desde el anillo este; se abre desde dentro, se sale y se vuelve", () => {
    expect(b.puerta("transformadores")).toBe("cerrada");
    expect(b.ruta([[40.25, 27, 3.6, "anilloE", 1.2, "anillo este lado oeste de la puerta"]])).toBeNull();
    expect(b.puerta("transformadores")).toBe("cerrada"); expect(b.cruzaRecto("transformadores")).toBe(false);
    expect(b.ruta([[42.5, 27, 3.6, "transformadores", 1.2, "transformadores lado este"]])).toBeNull();
    expect(b.puerta("transformadores")).not.toBe("cerrada"); expect(b.cruzaRecto("transformadores")).toBe(true);
    expect(b.ruta([[38.5, 27, 3.6, "anilloE", 1.2, "anillo este cruzando la puerta"], [45, 30, 3.6, "transformadores", 1.5, "vuelta a transformadores"]])).toBeNull();
  });
  it("frío: se entra y se vuelve al anillo norte", () => {
    expect(b.ruta([[28, 12, 3.6, "frio", 1.5, "sala de frío"], [28, 17.5, 3.6, "anilloN", 1.5, "vuelta al anillo norte"]])).toBeNull();
  });
  it("pozo: se baja de los anillos, se vuelve a subir y se llega al montacargas", () => {
    expect(b.ruta([[26, 28, 0, "pozo", 2.0, "pozo"], [25, 17, 3.6, "anilloN", 2.0, "anillo norte"], [26, 28, 0, "pozo", 2.0, "pozo otra vez"], [28, 17, 0, "montacargas", 1.2, "montacargas"]])).toBeNull();
  });
});

// ===== 1-4 =====
describe("1-4: recorridos de ida y vuelta", () => {
  const { n, b, err } = prepara("e1-l4");
  it("main: el robot termina el nivel con todos sus pasos; tras la bomba, bombas cerrada y desagüe abierto", () => {
    expect(err).toBeNull(); expect(b.g.ganado).toBe(true); expect(b.camino).toEqual(pasosDe(n));
    expect(b.puerta("bombas")).toBe("cerrada"); expect(b.puerta("desague")).not.toBe("cerrada");
    expect(b.puerta("paso")).toBe("cerrada");
  });
  it("desagüe y montacargas: se entra, se sale y se vuelve a subir al puente", () => {
    expect(b.ruta([[30, 37.5, 0, "desague", 1.5, "desagüe"], [29.5, 46, 0, "montacargas", 1.5, "montacargas"], [30, 37.5, 0, "desague", 1.5, "vuelta al desagüe"], [30, 27, 0, "balsa", 1.5, "fondo de la balsa"], [29.5, 28, 3.6, null, 1.5, "puente arriba"]])).toBeNull();
    expect(Math.abs(b.yo.y - 3.6)).toBeLessThan(0.3);
  });
  it("paso: no cede desde la llegada; se abre desde el taller, se cruza y se vuelve", () => {
    expect(b.puerta("paso")).toBe("cerrada");
    expect(b.ruta([[22.75, 42, 3.6, "llegada", 1.2, "llegada lado este del paso"]])).toBeNull();
    expect(b.puerta("paso")).toBe("cerrada"); expect(b.cruzaRecto("paso")).toBe(false);
    expect(b.ruta([[20.25, 42, 3.6, "taller", 1.2, "taller lado oeste del paso"]])).toBeNull();
    expect(b.puerta("paso")).not.toBe("cerrada"); expect(b.cruzaRecto("paso")).toBe(true);
    expect(b.ruta([[23, 42, 3.6, "llegada", 1.2, "llegada cruzando el paso"], [18, 42, 3.6, "taller", 1.5, "vuelta al taller"]])).toBeNull();
  });
  it("filtros: abierto tras el main, se pasa de la balsa a filtros y se vuelve", () => {
    expect(b.puerta("filtros")).not.toBe("cerrada");
    expect(b.ruta([[18, 28, 3.6, "balsa", 1.2, "balsa lado este de filtros"], [15, 28, 3.6, "filtros", 1.2, "filtros"], [19, 28, 3.6, "balsa", 1.2, "vuelta a la balsa"], [14, 24.5, 3.6, "filtros", 1.5, "filtros otra vez"]])).toBeNull();
  });
});

describe("1-4: cercados del principio", () => {
  const n = nivelDe("e1-l4")!, b = new Robot(n);
  it("paso y filtros no ceden desde su lado no privilegiado", () => {
    expect(b.puerta("paso")).toBe("cerrada"); expect(b.puerta("filtros")).toBe("cerrada");
    expect(b.ruta([[22.75, 42, 3.6, "llegada", 1.2, "llegada lado este del paso"], [18, 28, 3.6, "balsa", 1.2, "balsa lado este de filtros"]])).toBeNull();
    expect(b.puerta("paso")).toBe("cerrada"); expect(b.cruzaRecto("paso")).toBe(false);
    expect(b.puerta("filtros")).toBe("cerrada"); expect(b.cruzaRecto("filtros")).toBe(false);
  });
});

// ===== 1-3: anchura de los pasos =====
describe("1-3: ningún paso por debajo de 1 m", () => {
  it("zonas, aparatos, cofres y objetivos quedan alcanzables con 0,5 m de holgura de cuerpo", () => {
    const n = nivelDe("e1-l3")!, obra = levanta(n), cajas = cajasDe(n, obra).map((q) => q.c);
    const S = 0.05, W = Math.ceil(n.ancho / S), H = Math.ceil(n.fondo / S), MIN = 0.5;
    const dist = (x: number, z: number, obs: typeof cajas) => { let m = Infinity; for (const c of obs) { const dx = x < c.x0 ? c.x0 - x : x > c.x1 ? x - c.x1 : 0, dz = z < c.z0 ? c.z0 - z : z > c.z1 ? z - c.z1 : 0, d = Math.hypot(dx, dz); if (d < m) m = d; } return m; };
    /** Holgura máxima (radio libre) desde la que se llega a cada celda del piso, inundando desde el inicio. */
    const inunda = (piso: number, sx: number, sz: number) => {
      const obs = cajas.filter((c) => c.y1 > piso + 0.45 && c.y0 < piso + 1.8), hol = new Float32Array(W * H), ok = new Uint8Array(W * H), best = new Float32Array(W * H), monton: number[] = [];
      for (let k = 0; k < H; k++) for (let i = 0; i < W; i++) { const x = (i + 0.5) * S, z = (k + 0.5) * S; if (huecoEn(obra, x, piso + 0.5, z)) { ok[k * W + i] = 1; hol[k * W + i] = dist(x, z, obs); } }
      const sube = (j: number) => { monton.push(j); for (let i = monton.length - 1; i > 0;) { const p = (i - 1) >> 1; if (best[monton[p]] >= best[monton[i]]) break; [monton[p], monton[i]] = [monton[i], monton[p]]; i = p; } };
      const saca = () => { const t = monton[0], u = monton.pop()!; if (monton.length) { monton[0] = u; for (let i = 0; ;) { const a = 2 * i + 1, c = a + 1; let m = i; if (a < monton.length && best[monton[a]] > best[monton[m]]) m = a; if (c < monton.length && best[monton[c]] > best[monton[m]]) m = c; if (m === i) break; [monton[m], monton[i]] = [monton[i], monton[m]]; i = m; } } return t; };
      for (let k = 0; k < H; k++) for (let i = 0; i < W; i++) { const j = k * W + i; if (ok[j] && Math.hypot((i + 0.5) * S - sx, (k + 0.5) * S - sz) <= 2.5 && hol[j] > best[j]) { best[j] = hol[j]; sube(j); } }
      while (monton.length) { const q = saca(), c = best[q], i = q % W, k = (q / W) | 0; for (const [di, dk] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = i + di, d = k + dk; if (a < 0 || d < 0 || a >= W || d >= H) continue; const j = d * W + a; if (!ok[j] || best[j] >= c) continue; const v = Math.min(c, hol[j]); if (v > best[j]) { best[j] = v; sube(j); } } }
      return best;
    };
    const r3 = inunda(3.6, n.inicio.x, n.inicio.z), r0 = inunda(0, 26, 28);
    const cerca = (best: Float32Array, x: number, z: number, rad = 0.5) => { let m = 0; const i0 = Math.round(x / S), k0 = Math.round(z / S), R = Math.ceil(rad / S); for (let dk = -R; dk <= R; dk++) for (let di = -R; di <= R; di++) { if (Math.hypot(di * S, dk * S) > rad) continue; const a = i0 + di, b = k0 + dk; if (a >= 0 && b >= 0 && a < W && b < H) m = Math.max(m, best[b * W + a]); } return m; };
    const anchos: [number, string][] = [], zonas = new Map<string, number>();
    for (const [piso, r] of [[3.6, r3], [0, r0]] as const) for (let k = 0; k < H; k++) for (let i = 0; i < W; i++) {
      if (!r[k * W + i]) continue; const h = huecoEn(obra, (i + 0.5) * S, piso + 0.5, (k + 0.5) * S); if (!h || Math.abs(h.s.suelo - piso) > 0.01) continue;
      const key = `${h.s.zona}@${piso}`; zonas.set(key, Math.max(zonas.get(key) ?? 0, r[k * W + i]));
    }
    for (const [key, h] of zonas) anchos.push([h, `zona ${key}`]);
    for (const a of n.aparatos) { const [dx, dz] = NORMAL[a.mira], fx = a.x + dx * 0.8, fz = a.z + dz * 0.8, fl = huecoEn(obra, fx, a.y - 0.3, fz)?.s.suelo ?? 0, r = fl > 2 ? r3 : r0; anchos.push([cerca(r, fx, fz), `aparato ${a.id}`]); }
    for (const c of n.cofres) anchos.push([cerca((c.y ?? 0) > 2 ? r3 : r0, c.x, c.z), `cofre ${c.id}`]);
    for (const p of n.pasos) if (p.id !== "ascensor") { const fl = Math.abs(p.en[1] - 5) < 1.5 ? 3.6 : 0; anchos.push([cerca(fl > 2 ? r3 : r0, p.en[0], p.en[2], 0.3), `paso ${p.id}`]); }
    const estrechos = anchos.filter(([h]) => h < MIN - 1e-6).map(([h, q]) => `${q}: ${(h * 2).toFixed(2)} m`);
    expect(estrechos).toEqual([]);
    expect(anchos.length).toBeGreaterThanOrEqual(zonas.size + n.aparatos.length + n.cofres.length + n.pasos.length - 1);
  }, 30000);
});
