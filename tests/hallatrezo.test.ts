// Hall: nada atraviesa nada y todo puesto/pantalla se alcanza a 2,5 m sin barrera delante.
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { HALL_BOT, hallBotBox, hallKitSolidBoxes, HALL_STATIONS, stationBox, type NamedBox } from "../src/game/hallcollide";
import { mezzanineBoxes, RACK_ATREZO_BOX, SHOP_COLLIDER_BOX, MEZZANINE } from "../src/game/hallprops";
import { bloqueosCon, fits, HALL_BLOCKERS, pickAt, sanitizePlaced, sitioDeSerie, type FloorFurnId, type PlacedFurniture, FOOTPRINT } from "../src/game/furnplace";
import { cajasFijas, FIJOS, LOTES, PANELES, TECHO_BAJO, ZONAS } from "../src/game/hallplano";
import { CABINA, HALL, PARADAS } from "../src/game/sitios";

const EPS = 0.05;
const overlap = (a: THREE.Box3, b: THREE.Box3) => ({
  x: Math.min(a.max.x, b.max.x) - Math.max(a.min.x, b.min.x),
  y: Math.min(a.max.y, b.max.y) - Math.max(a.min.y, b.min.y),
  z: Math.min(a.max.z, b.max.z) - Math.max(a.min.z, b.min.z),
});

function fixedBoxes(): NamedBox[] {
  const out: NamedBox[] = [
    ...hallKitSolidBoxes(),
    ...HALL_STATIONS.map((s) => ({ name: `station:${s.id}`, box: stationBox(s) })),
    { name: "hallbot", box: hallBotBox() },
    { name: "rack", box: RACK_ATREZO_BOX.clone() },
    { name: "shop", box: SHOP_COLLIDER_BOX.clone() },
    ...mezzanineBoxes(),
    ...cajasFijas().map(([name, x0, y0, z0, x1, y1, z1]) => ({ name, box: new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1)) })),
    { name: "cabina", box: new THREE.Box3(new THREE.Vector3(-CABINA.lado, 0, PARADAS.hall.z - CABINA.frente), new THREE.Vector3(CABINA.lado, 3.4, HALL.BACK - 0.15)) },
  ];
  return out;
}

describe("hall sin solapes", () => {
  it("ninguna pieza fija de colisión/atrezo se atraviesa", () => {
    const list = fixedBoxes();
    const bad: string[] = [];
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j];
      // Las juntas de los módulos de pared del kit (dos paredes que se encuentran en una esquina) se tocan a propósito.
      const wallA = a.name.startsWith("pared_"), wallB = b.name.startsWith("pared_");
      if (wallA && wallB) continue;
      if (a.name.includes(".") && a.name.split(".")[0] === b.name.split(".")[0]) continue; // (los bultos de un mismo objeto: el robot va dentro de su pórtico)
      const o = overlap(a.box, b.box);
      if (o.x > EPS && o.y > EPS && o.z > EPS) bad.push(`${a.name} x ${b.name} (${o.x.toFixed(2)},${o.y.toFixed(2)},${o.z.toFixed(2)})`);
    }
    expect(bad.slice(0, 30)).toEqual([]);
  });
});

const PLAYER_R = 0.35;
const blocksPlayer = (b: THREE.Box3) => b.max.y > 0.2 && b.min.y < 1.8;
const probe = (x: number, z: number, r = PLAYER_R) => new THREE.Box3(new THREE.Vector3(x - r, 0.2, z - r), new THREE.Vector3(x + r, 1.8, z + r));

interface Target { name: string; box: THREE.Box3; fx: number; fz: number }
function targets(): Target[] {
  const out: Target[] = HALL_STATIONS.map((s) => ({ name: `station:${s.id}`, box: stationBox(s), fx: Math.sin(s.yaw), fz: Math.cos(s.yaw) }));
  out.push({ name: "rack", box: RACK_ATREZO_BOX.clone(), fx: 1, fz: 0 });
  out.push({ name: "shop", box: SHOP_COLLIDER_BOX.clone(), fx: 0, fz: -1 });
  out.push({ name: "hallbot", box: hallBotBox(), fx: -1, fz: 0 });
  // Pantallas fijas de pared (no interactivas pero visibles): TV, diana, tablón, reloj
  out.push({ name: "tv", box: new THREE.Box3(new THREE.Vector3(PANELES.tele.x - 1.5, 1.15, HALL.BACK - 0.2), new THREE.Vector3(PANELES.tele.x + 1.5, 2.95, HALL.BACK - 0.05)), fx: 0, fz: -1 });
  out.push({ name: "dartboard", box: new THREE.Box3(new THREE.Vector3(-23.95, 1.0, PANELES.diana.z - 0.5), new THREE.Vector3(-23.85, 2.5, PANELES.diana.z + 0.5)), fx: 1, fz: 0 });
  out.push({ name: "board", box: new THREE.Box3(new THREE.Vector3(-1.6, 1.25, 0.0), new THREE.Vector3(1.6, 2.95, 0.08)), fx: 0, fz: 1 });
  out.push({ name: "coleccion", box: new THREE.Box3(new THREE.Vector3(PANELES.coleccion.x - 2.7, 0.4, 0.05), new THREE.Vector3(PANELES.coleccion.x + 2.7, 3.9, 0.25)), fx: 0, fz: 1 });
  out.push({ name: "honores", box: new THREE.Box3(new THREE.Vector3(PANELES.honores.x - 0.1, 0.85, PANELES.honores.z - 2.8), new THREE.Vector3(PANELES.honores.x + 0.45, 3.75, PANELES.honores.z + 2.8)), fx: -1, fz: 0 });
  return out;
}
const faceCenter = (t: Target) => {
  const c = t.box.getCenter(new THREE.Vector3());
  if (t.fx > 0.5) c.x = t.box.max.x; else if (t.fx < -0.5) c.x = t.box.min.x;
  if (t.fz > 0.5) c.z = t.box.max.z; else if (t.fz < -0.5) c.z = t.box.min.z;
  return c;
};
/** Punto de uso a 2,5 m de la cara frontal. */
export const APPR = (t: Target) => { const c = faceCenter(t); return { x: c.x + t.fx * 2.5, z: c.z + t.fz * 2.5 }; };

describe("hall despejado y accesible", () => {
  it("el eje de la nave (9,5 m, de la entrada al ascensor) está libre de piezas fijas", () => {
    const centre = new THREE.Box3(new THREE.Vector3(-4.75, 0.2, 5), new THREE.Vector3(4.75, 2.5, 30));
    const bad = fixedBoxes().filter((b) => blocksPlayer(b.box) && overlap(b.box, centre).x > 0 && overlap(b.box, centre).y > 0 && overlap(b.box, centre).z > 0).map((b) => b.name);
    expect(bad).toEqual([]);
  });

  it("toda pantalla o puesto tiene 2,5 m libres delante (sin barrera)", () => {
    const fixed = fixedBoxes();
    const bad: string[] = [];
    for (const t of targets()) {
      const c = faceCenter(t);
      for (let d = 0.45; d <= 2.5 + 1e-6; d += 0.2) {
        const x = c.x + t.fx * d, z = c.z + t.fz * d;
        if (x < -24 || x > 24 || z < 0 || z > HALL.BACK) { bad.push(`${t.name}: 2,5 m se sale del hall (${x.toFixed(1)},${z.toFixed(1)})`); break; }
        const p = probe(x, z, 0.2);
        const hit = fixed.find((f) => f.name !== t.name && blocksPlayer(f.box) && overlap(f.box, p).x > 0 && overlap(f.box, p).y > 0 && overlap(f.box, p).z > 0);
        if (hit) { bad.push(`${t.name}: ${hit.name} a ${d.toFixed(1)} m delante`); break; }
      }
    }
    expect(bad).toEqual([]);
  });

  it("la colocación de mobiliario no permite tapar el acceso a los puestos/pantallas", () => {
    const bad: string[] = [];
    for (const t of targets()) {
      const a = APPR(t);
      // Un mueble de 0,8 m de huella con centro en el punto de uso no debe caber sobre los bloqueadores.
      if (fits("cooler", { x: a.x, z: a.z, rot: 0 }, [], HALL_BLOCKERS)) bad.push(t.name);
    }
    expect(bad).toEqual([]);
  });

  it("se llega andando desde la entrada a cada puesto/pantalla y a las dos puertas", () => {
    const solids = fixedBoxes().filter((b) => blocksPlayer(b.box)).map((b) => b.box);
    const S = 0.25, x0 = -23.5, z0 = 0.5, nx = Math.floor(47 / S) + 1, nz = Math.floor((HALL.BACK - 1) / S) + 1;
    const blocked = (x: number, z: number) => solids.some((b) => { const o = overlap(b, probe(x, z)); return o.x > 0 && o.y > 0 && o.z > 0; });
    const idx = (x: number, z: number) => Math.round((z - z0) / S) * nx + Math.round((x - x0) / S);
    const start: [number, number] = [0, 6];
    expect(blocked(...start)).toBe(false);
    const seen = new Set<number>([idx(...start)]), q: [number, number][] = [start];
    while (q.length) {
      const [x, z] = q.pop()!;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const nx2 = x + dx * S, nz2 = z + dz * S;
        if (nx2 < -23.5 || nx2 > 23.5 || nz2 < 0.5 || nz2 > HALL.BACK - 0.5) continue;
        const i = idx(nx2, nz2); if (seen.has(i) || blocked(nx2, nz2)) continue;
        seen.add(i); q.push([nx2, nz2]);
      }
    }
    const reached = (x: number, z: number) => seen.has(idx(Math.round((x - x0) / S) * S + x0, Math.round((z - z0) / S) * S + z0));
    const bad: string[] = [];
    for (const t of targets()) { const a = APPR(t); if (!reached(a.x, a.z)) bad.push(`${t.name}@${a.x.toFixed(1)},${a.z.toFixed(1)}`); }
    for (const [name, x, z] of [["puerta_derecha", 22.5, 18], ["ascensor", 0, PARADAS.hall.z - CABINA.frente - 0.6]] as const) if (!reached(x, z)) bad.push(name);
    expect(bad).toEqual([]);
    expect(seen.size).toBeGreaterThan(3000);
  });
});

/** Rectángulo libre de `m` metros delante de una cara. */
const delante = (c: THREE.Vector3, fx: number, fz: number, ancho: number, m: number) => { const a = Math.max(0.35, ancho / 2 - 0.1), x = c.x + fx * (0.05 + m / 2), z = c.z + fz * (0.05 + m / 2), hx = Math.abs(fx) > 0.5 ? m / 2 : a, hz = Math.abs(fz) > 0.5 ? m / 2 : a; return new THREE.Box3(new THREE.Vector3(x - hx, 0.2, z - hz), new THREE.Vector3(x + hx, 1.8, z + hz)); };
const choca = (a: THREE.Box3, b: THREE.Box3) => { const o = overlap(a, b); return o.x > 0.01 && o.y > 0.01 && o.z > 0.01; };

describe("hall por zonas", () => {
  it("lo del centro deja cuatro metros de paso a los dos lados y no llega a las cerchas", () => {
    const centro = cajasFijas().filter(([n]) => /^(portico|remolque|carretilla)#/.test(n)), otros = fixedBoxes().filter((b) => blocksPlayer(b.box) && !centro.some(([n]) => n === b.name)), bad: string[] = []; expect(centro.length).toBeGreaterThan(12);
    for (const [n, x0, , z0, x1, y1, z1] of centro) {
      expect(y1).toBeLessThan(6.21); if (Math.min(Math.abs(x0), Math.abs(x1)) < 4.75) bad.push(`${n} pisa el eje`);
      const fuera = new THREE.Box3(new THREE.Vector3(x0 > 0 ? x1 : x0 - 4, 0.3, z0), new THREE.Vector3(x0 > 0 ? x1 + 4 : x0, 2, z1)); for (const b of otros) if (choca(b.box, fuera)) bad.push(`${n}: ${b.name}`);
    }
    expect(bad).toEqual([]);
  });
  it("todo puesto y panel tiene 1,2 m libres delante, a todo su ancho", () => {
    const fixed = fixedBoxes(), bad: string[] = [];
    for (const t of targets()) { const v = t.box.getSize(new THREE.Vector3()), z = delante(faceCenter(t), t.fx, t.fz, Math.abs(t.fx) > 0.5 ? v.z : v.x, 1.2); for (const f of fixed) if (f.name !== t.name && choca(f.box, z)) bad.push(`${t.name}: ${f.name}`); }
    expect(bad).toEqual([]);
  });

  it("cada objeto fijo cae dentro de su zona y ninguno asoma de las paredes", () => {
    const Z = Object.fromEntries(ZONAS.map((z) => [z.id, z])), bad: string[] = [];
    for (const f of FIJOS) { const z = Z[f.zona]; if (f.id !== "recepcion" && f.id !== "planta" && (f.x < z.x0 || f.x > z.x1 || f.z < z.z0 || f.z > z.z1)) bad.push(`${f.id}@${f.x},${f.z} fuera de ${f.zona}`); }
    for (const [n, x0, , z0, x1, , z1] of cajasFijas()) if (x0 < -24 || x1 > 24 || z0 < 0 || z1 > HALL.BACK) bad.push(`${n} en la pared`);
    expect(bad).toEqual([]);
  });

  it("los puestos distan al menos 5 m entre sí y la nave central deja un pasillo de más de 4 m", () => {
    const c = targets().filter((t) => /station|rack|shop|hallbot/.test(t.name)).map((t) => ({ n: t.name, p: t.box.getCenter(new THREE.Vector3()) })), bad: string[] = [];
    for (let i = 0; i < c.length; i++) for (let j = i + 1; j < c.length; j++) { const d = Math.hypot(c[i].p.x - c[j].p.x, c[i].p.z - c[j].p.z); if (d < 5) bad.push(`${c[i].n}-${c[j].n} ${d.toFixed(1)}`); }
    const paso = new THREE.Box3(new THREE.Vector3(-2.4, 0.2, 0.6), new THREE.Vector3(2.4, 2.5, PARADAS.hall.z - CABINA.frente - 0.05));
    for (const f of fixedBoxes()) if (choca(f.box, paso)) bad.push(`pasillo: ${f.name}`);
    expect(bad).toEqual([]);
  });

  it("los muebles comprados tienen sitio de serie, el ocio en la zona de estar, y no se pisan", () => {
    const placed: PlacedFurniture[] = [], estar = ZONAS.find((z) => z.id === "estar")!; let fuera = 0;
    for (const id of ["jukebox", "impact", "capsules", "mood", "holo", "hoop", "arcade", "dancer", "dog", "vending", "cooler"] as FloorFurnId[]) {
      const p = sitioDeSerie(id, placed); expect(p, id).not.toBeNull(); expect(fits(id, p!, placed, HALL_BLOCKERS), id).toBe(true);
      if (p!.x > estar.x1 || p!.z < estar.z0) fuera++; placed.push({ id, ...p! });
    }
    expect(fuera).toBeLessThanOrEqual(3); expect(sanitizePlaced(placed)).toEqual(placed); expect(pickAt(placed[0].x, placed[0].z, placed)?.id).toBe("jukebox");
  });

  it("lo que cuelga del techo no se coloca donde el techo es bajo", () => {
    for (const r of TECHO_BAJO) expect(fits("bag", { x: r.x, z: r.z, rot: 0 }, [], HALL_BLOCKERS)).toBe(false);
    expect(FOOTPRINT.bag.w).toBeGreaterThan(0);
  });

  it("el hall empieza con lo imprescindible: cada conjunto en venta añade solo lo suyo", () => {
    const nada = new Set<string>(), nombres = (t?: ReadonlySet<string>) => new Set(cajasFijas(t).map(([n]) => n.split("#")[0]));
    expect([...nombres(nada)].sort()).toEqual(["bolardo", "contrapeso", "cuadro", "directorio", "estanteria", "lamas", "mostradorAlmacen", "palet", "recepcion", "transpaleta"]);
    const porLote = LOTES.map((l) => cajasFijas(new Set([l])).length - cajasFijas(nada).length); for (const [i, n] of porLote.entries()) expect(n, LOTES[i]).toBeGreaterThan(0);
    expect(porLote.reduce((a, b) => a + b, 0)).toBe(cajasFijas().length - cajasFijas(nada).length); expect(cajasFijas(new Set(LOTES))).toEqual(cajasFijas());
  });
  it("donde no hay nada comprado se puede poner un mueble, y al comprar el conjunto ese mueble vuelve al almacén", () => {
    const f = FIJOS.find((q) => q.id === "remolque")!, pose = { x: 8, z: 19.5, rot: 0 }, nada = bloqueosCon(new Set()), con = bloqueosCon(new Set(["freight"])); expect(Math.hypot(f.x - pose.x, f.z - pose.z)).toBeLessThan(0.5);
    expect(fits("arcade", pose, [], nada)).toBe(true); expect(fits("arcade", pose, [], con)).toBe(false);
    const puestos: PlacedFurniture[] = [{ id: "arcade", ...pose }]; expect(sanitizePlaced(puestos, undefined, nada)).toEqual(puestos); expect(sanitizePlaced(puestos, undefined, con)).toEqual([]);
    for (const r of TECHO_BAJO) expect(fits("bag", { x: r.x, z: r.z, rot: 0 }, [], nada)).toBe(false); // (lo del techo bajo sigue valiendo)
  });

  it("los muebles de partidas anteriores a la reforma vuelven al almacén si su sitio ya no vale, y los demás se quedan", () => {
    const antes: PlacedFurniture[] = [{ id: "vending", x: 0, z: 14, rot: 0 }, { id: "jukebox", x: -20.5, z: 21, rot: 90 }, { id: "arcade", x: 6, z: 20, rot: 180 }];
    expect(sanitizePlaced(antes).map((p) => p.id)).toEqual(["vending", "arcade"]);
  });
});

export { HALL_BOT, MEZZANINE };
