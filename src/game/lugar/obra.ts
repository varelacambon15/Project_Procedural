// Monta en three un nivel hecho a mano: superficies con su luz cocida en una lámina, vestido de muros y techos, muebles,
// luminarias y rótulos, todo fundido por zona y material (una zona que no se ve no se dibuja). Devuelve también las cajas con las
// que se choca. No sabe nada de enemigos ni de lo que pasa: eso es lugar.ts.
import * as THREE from "three";
import { adorno } from "./adornos";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Lado, Lampara, Letrero, Nivel, Puerta, Raya, Sector } from "../../data/niveles/tipos";
import type { PropPart, PropRole } from "../props/catalog";
import { roleTile } from "../props/mesh";
import { partsByRole, propShape } from "../props/shapes";
import { LumBatch } from "../lummesh";
import { decalMesh } from "../surfmesh";
import { getLang } from "../../i18n";
import { settings } from "../settings";
import { Cocina, codifica, Lamina, Voxeles, type Foco } from "./luz";
import { type Solido, barandasDe, cajasDe, choquesDe, patasDe, piezasDe, postesGrua, puertasDe } from "./cajas";
import { levanta, GIRO, huecoEn, NORMAL, peldanos, type Caja, type Obra, type Pano } from "./planta";
import { luce, Taller, tileDe } from "./materiales";
import { METROS, type LaminaId } from "./texturas";
import * as P from "./piezas";
import * as F from "./piezasfundicion";
import { enser } from "./rotos";

/** Tono de cada acabado: [parte baja, parte alta] del muro, suelo y techo. */
const TINTE: Record<string, readonly [number, number]> = {
  panel: [0x7b8488, 0xbfc0ba], tecnico: [0x747c82, 0x8f989d], nucleo: [0x6b747c, 0x8a949c], hormigon: [0xa19d93, 0xa19d93], azulejo: [0xa8c2b8, 0xc9cbc2], chapa: [0x7d8184, 0x7d8184], madera: [0xb98a5a, 0xb98a5a], yeso: [0x49666a, 0xcfc8b8], alicatado: [0x9fb9b0, 0x9fb9b0],
};
const PISO: Record<string, [LaminaId, number]> = { terrazo: ["terrazo", 0xb4aea2], tecnico: ["losetas", 0x8f969b], epoxi: ["epoxi", 0x9b978d], vinilo: ["vinilo", 0xb9c2ba], chapa: ["losetas", 0x6d7276], moqueta: ["moqueta", 0x4e7378], pizarra: ["pizarra", 0x8b908c] };
const CIELO: Record<string, [LaminaId, number]> = { placas: ["placas", 0xb9b7ae], losa: ["losa", 0x8f8d86], vigas: ["losa", 0x777873], nave: ["chapa", 0x6a6e70], vidriera: ["vidriera", 0xa9bcc4] };

/** Puerta: marco y dos hojas en una malla por material; las hojas corren con un «morph». Las de tipo panel son un grupo suelto. */
export interface PuertaMontada { def: Puerta; panel?: THREE.Group; mallas: THREE.Mesh[]; caja: Caja; piloto: THREE.Mesh[] }
export interface Montaje {
  obra: Obra; raiz: THREE.Group; zonas: Map<string, THREE.Group>; vox: Voxeles; taller: Taller; /** Lo que choca, salvo puertas. */ cajas: Solido[]; puertas: PuertaMontada[]; lotes: { lum: LumBatch; tanda: number; de: string; x: number; z: number }[];
  /** Enciende según el tiempo desde que volvió la corriente (−1 = sin ella). */ luz(t: number, dt: number): void; repinta(): void;
  /** Piezas sueltas con la luz de su sitio (llaves, aparatos, trampillas). */ suelta(partes: PropPart[], x: number, y: number, z: number, giro: number, bateria?: boolean, accent?: number): THREE.Group;
  /** Dónde ha quedado, ya fundido, cada mueble y cada cristal que se rompe. */ trozos: Map<object, { m: THREE.Mesh; i: number; n: number }[]>;
  cuenta: { tris: number; mallas: number; ms: number; fases: Record<string, number> };
}

/** Lo que se refuerza la luz de emergencia: a oscuras, pero viendo siempre por dónde se anda. */
const EMERGENCIA = { foco: 2, relleno: 2.9 };
const lin = (hex: number) => new THREE.Color(hex);
/** Luminaria de lummesh.ts para cada tipo y altura a la que cuelga la luz bajo su anclaje. */
export function monta(n: Nivel): Montaje {
  const fases: Record<string, number> = {}; let t0 = performance.now(); const tIni = t0, fase = (k: string) => { const t = performance.now(); fases[k] = Math.round((fases[k] ?? 0) + t - t0); t0 = t; }, baja = settings.quality === "low", obra = levanta(n), raiz = new THREE.Group(); raiz.name = `lugar:${n.id}`;
  const taller = new Taller(0x54c8e8), zonas = new Map<string, THREE.Group>(), zonaG = (z: string) => { let g = zonas.get(z); if (!g) { g = new THREE.Group(); g.name = `zona:${z}`; zonas.set(z, g); raiz.add(g); } return g; };
  for (const z of Object.keys(n.zonas)) zonaG(z);
  // El vano de cada puerta (jambas, marco y hojas) va en su propio grupo: se ve desde los dos lados aunque lo de detrás no se dibuje
  const vanos = n.puertas.map((d) => huecoEn(obra, d.x, d.y + 1, d.z)?.s), grupoDe = (s: Sector, x: number, z: number, y: number) => { const i = n.puertas.findIndex((d, k) => vanos[k] === s && Math.abs(x - d.x) < d.ancho / 2 + 0.7 && Math.abs(z - d.z) < d.ancho / 2 + 0.7 && Math.abs(y - d.y) < 5); return i < 0 ? s.zona : `puerta:${n.puertas[i].id}`; };
  taller.c.moja = !!n.aguas?.length; taller.c.helada = !!n.estufas; taller.c.rueda = !!n.vagonetas?.length || !!n.caza || !!n.peligros?.length || !!n.hornos || !!n.laminadores || !!n.gruas?.some((g) => g.cargas.some((c) => c.caldo)); taller.c.uFoco.value.set(n.foco[0], n.foco[1]); // (local: se le suma el origen al colocarlo)

  // ---------- Cajas de choque ----------
  const barandas = barandasDe(n), piezas = piezasDe(n, obra), choques = choquesDe(piezas), cajas: Montaje["cajas"] = cajasDe(n, obra, piezas), topes = puertasDe(n);

  // ---------- Luz ----------
  const vox = new Voxeles(obra.ancho, obra.alto, obra.fondo); vox.v.fill(1);
  for (let z = 0; z < obra.fondo; z++) for (let x = 0; x < obra.ancho; x++) for (const h of obra.huecos[z * obra.ancho + x]) vox.pon({ x0: x, x1: x + 1, z0: z, z1: z + 1, y0: h.y0, y1: h.y1 }, 0);
  const abierto = vox.v.slice(); // (sin muebles: para lo que se ve de zona a zona)
  for (const q of choques) if (q.c.y1 - q.c.y0 > 0.25) vox.pon(q.c); for (const e of n.escaleras) for (const c of peldanos(e)) vox.pon(e.maciza ? c : { ...c, y0: c.y1 - 0.2 });
  const focos: Foco[] = n.lamparas.filter((l) => l.estado !== "dead").map((l) => { const c = lin(l.color), k = l.k * 9 * (l.estado === "flick" ? 0.8 : 1) * (l.de === "emergencia" ? EMERGENCIA.foco : 1), L = (l.largo ?? 1.2) / 2, girada = Math.abs(Math.sin(l.giro ?? 0)) > 0.7, pared = l.tipo === "bulkhead" || l.tipo === "sconce" || l.tipo === "beacon"; return { x: l.x + (pared ? Math.sin(l.giro ?? 0) * 0.42 : 0), y: l.y - (pared ? 0 : (l.cuelga ?? 0) + 0.2), z: l.z + (pared ? Math.cos(l.giro ?? 0) * 0.42 : 0), r: c.r * k, g: c.g * k, b: c.b * k, lx: girada ? 0.1 : L, lz: girada ? L : 0.1, alcance: l.alcance ?? (pared ? 9 : 14), estado: l.de === "emergencia" ? 0 : l.de === "siempre" ? 2 : 1, baja: pared ? 0 : 0.75 }; });
  const rel = (x: number, y: number, z: number, e: 0 | 1): readonly [number, number, number] => { const h = huecoEn(obra, x, y, z); if (!h) return [0.02, 0.02, 0.025]; const a = n.zonas[h.s.zona].ambiente[e]; return e ? a : [a[0] * EMERGENCIA.relleno, a[1] * EMERGENCIA.relleno, a[2] * EMERGENCIA.relleno * 1.12]; };
  const cocina = new Cocina(vox, focos, rel, n.sol ? (() => { const d = new THREE.Vector3(...n.sol.hacia).normalize(), c = lin(n.sol.color); return { d: [d.x, d.y, d.z] as const, r: c.r * n.sol.k, g: c.g * n.sol.k, b: c.b * n.sol.k }; })() : null, !!n.rompible);
  const D = baja ? 2 : 3, lam = new Lamina(baja ? 256 : 512);
  interface Cara { zona: string; id: LaminaId; tinte: THREE.Color; o: THREE.Vector3; u: THREE.Vector3; v: THREE.Vector3; n: THREE.Vector3; w: number; h: number; uv: [number, number, number, number]; iw: number; ih: number; px: number; py: number }
  const caras: Cara[] = [];
  const cara = (zona: string, id: LaminaId, tinte: number, o: THREE.Vector3, u: THREE.Vector3, v: THREE.Vector3, nn: THREE.Vector3, w: number, h: number, uv: Cara["uv"]) => { const iw = Math.max(2, Math.min(lam.ancho - 2, Math.ceil(w * D))), ih = Math.max(2, Math.ceil(h * D)); caras.push({ zona, id, tinte: lin(tinte), o, u, v, n: nn, w, h, uv, iw, ih, px: 0, py: 0 }); };
  const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), neg = (a: THREE.Vector3) => a.clone().negate();
  for (const s of obra.suelos) { const zo = n.zonas[s.s.zona], [id, col] = PISO[s.s.piso ?? zo.piso], [mx, my] = METROS[id]; cara(grupoDe(s.s, (s.x0 + s.x1) / 2, (s.z0 + s.z1) / 2, s.y), id, s.s.piso ? col : zo.tintes?.piso ?? col, new THREE.Vector3(s.x0, s.y, s.z1), X, neg(Z), Y, s.x1 - s.x0, s.z1 - s.z0, [s.x0 / mx, -s.z1 / my, s.x1 / mx, -s.z0 / my]); }
  for (const s of obra.techos) { if ((s.s.cielo ?? n.zonas[s.s.zona].cielo) === "abierto") continue; const zo = n.zonas[s.s.zona], [id, col] = CIELO[s.s.cielo ?? zo.cielo], [mx, my] = METROS[id]; cara(grupoDe(s.s, (s.x0 + s.x1) / 2, (s.z0 + s.z1) / 2, s.y), id, s.s.cielo ? col : zo.tintes?.cielo ?? col, new THREE.Vector3(s.x0, s.y, s.z0), X, Z, neg(Y), s.x1 - s.x0, s.z1 - s.z0, [s.x0 / mx, s.z0 / my, s.x1 / mx, s.z1 / my]); }
  const zonaP = (p: Pano) => { const c = (p.a + p.b) / 2, alX = p.mira === "n" || p.mira === "s"; return grupoDe(p.s, alX ? c : p.en, alX ? p.en : c, p.suelo); };
  const muroDe = (p: Pano) => p.s.muro ?? n.zonas[p.s.zona].muro;
  obra.panos = obra.panos.filter((p) => !p.s.borde); // (el borde del mundo: detrás solo hay cielo)
  for (const p of obra.panos) {
    const m = muroDe(p), [nx, nz] = NORMAL[p.mira], nn = new THREE.Vector3(nx, 0, nz), u = Y.clone().cross(nn), l = p.b - p.a, alX = nz !== 0, ini = (alX ? u.x : u.z) > 0 ? p.a : p.b, [bajo, alto] = (p.s.muro ? undefined : n.zonas[p.s.zona].tintes?.muro) ?? TINTE[m];
    const banda = (id: LaminaId, col: number, y0: number, y1: number, base = y0) => { if (y1 - y0 < 0.02) return; const [mx, my] = METROS[id], a = ini / mx; cara(zonaP(p), id, col, new THREE.Vector3(alX ? ini : p.en, y0, alX ? p.en : ini), u, Y, nn, l, y1 - y0, [a, (y0 - base) / my, a + l / mx, (y1 - base) / my]); };
    if (p.y1 - p.y0 < 0.7) { banda("losa", 0x6b6e70, p.y0, p.y1); continue; } // (canto de forjado)
    const pie = p.suelo, corte = Math.min(p.y1, Math.max(p.y0, pie + 1.2));
    if (m === "hormigon") banda("hormigon", alto, p.y0, p.y1, pie); else if (m === "chapa") banda("chapa", alto, p.y0, p.y1, pie); else if (m === "madera") banda("listones", alto, p.y0, p.y1, pie); else if (m === "yeso") { banda("yeso", bajo, p.y0, corte, pie); banda("yeso", alto, corte, p.y1, pie + 1.2); }
    else if (m === "alicatado") banda("azulejo", alto, p.y0, p.y1, pie);
    else if (m === "azulejo") { banda("azulejo", bajo, p.y0, corte, pie); banda("panel", alto, corte, p.y1, pie + 1.2); }
    else if (m === "tecnico" || m === "nucleo") { banda("zocalo", bajo, p.y0, corte, pie); banda("tecnico", alto, corte, p.y1, pie + 1.2); }
    else { banda("zocalo", bajo, p.y0, corte, pie); banda("panel", alto, corte, p.y1, pie + 1.2); }
  }
  fase("planta");
  // Lámina de luz: se reparten de más alta a más baja y se cuece cada téxel
  for (const c of [...caras].sort((a, b) => b.ih - a.ih)) [c.px, c.py] = lam.pon(c.iw + 2, c.ih + 2);
  const AN = lam.ancho, AL = Math.max(4, lam.alto), dA = new Uint8Array(AN * AL * 4), dB = new Uint8Array(AN * AL * 4), out = new Float32Array(6);
  for (const c of caras) for (let j = 0; j < c.ih; j++) for (let i = 0; i < c.iw; i++) {
    const a = ((i + 0.5) / c.iw) * c.w, b = ((j + 0.5) / c.ih) * c.h; cocina.punto(c.o.x + c.u.x * a + c.v.x * b, c.o.y + c.u.y * a + c.v.y * b, c.o.z + c.u.z * a + c.v.z * b, c.n.x, c.n.y, c.n.z, out, 0);
    const x0 = i === 0 ? 0 : i + 1, x1 = i === c.iw - 1 ? i + 2 : i + 1, y0 = j === 0 ? 0 : j + 1, y1 = j === c.ih - 1 ? j + 2 : j + 1; // (el borde se repite en el margen)
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const k = ((c.py + y) * AN + c.px + x) * 4; for (let q = 0; q < 3; q++) { dA[k + q] = codifica(out[q]); dB[k + q] = codifica(out[q + 3]); } dA[k + 3] = dB[k + 3] = 255; }
  }
  const tex = (d: Uint8Array) => { const t = new THREE.DataTexture(d, AN, AL); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
  taller.c.lmA.value = tex(dA); taller.c.lmB.value = tex(dB);
  fase("lamina");
  // Mallas de superficies, por zona y lámina
  const mallas = new Map<string, { p: number[]; n: number[]; uv: number[]; lm: number[]; c: number[]; zona: string; id: LaminaId }>();
  for (const c of caras) {
    const k = `${c.zona}|${c.id}`, m = mallas.get(k) ?? mallas.set(k, { p: [], n: [], uv: [], lm: [], c: [], zona: c.zona, id: c.id }).get(k)!;
    const q = [[0, 0], [1, 0], [1, 1], [0, 1]]; for (const i of [0, 1, 2, 0, 2, 3]) { const [a, b] = q[i], x = a * c.w, y = b * c.h; m.p.push(c.o.x + c.u.x * x + c.v.x * y, c.o.y + c.u.y * x + c.v.y * y, c.o.z + c.u.z * x + c.v.z * y); m.n.push(c.n.x, c.n.y, c.n.z); m.uv.push(a ? c.uv[2] : c.uv[0], b ? c.uv[3] : c.uv[1]); m.lm.push((c.px + 1 + a * c.iw) / AN, (c.py + 1 + b * c.ih) / AL); m.c.push(c.tinte.r, c.tinte.g, c.tinte.b); }
  }
  const cuenta: Montaje["cuenta"] = { tris: 0, mallas: 0, ms: 0, fases }, anade = (zona: string, g: THREE.BufferGeometry, m: THREE.Material, orden = 0) => { const o = new THREE.Mesh(g, m); o.userData.noMerge = o.userData.noBlock = true; o.renderOrder = orden; o.matrixAutoUpdate = false; zonaG(zona).add(o); cuenta.mallas++; cuenta.tris += (g.index?.count ?? g.attributes.position.count) / 3; return o; };
  for (const m of mallas.values()) { const g = new THREE.BufferGeometry(); for (const [k, a, s] of [["position", m.p, 3], ["normal", m.n, 3], ["uv", m.uv, 2], ["lmuv", m.lm, 2], ["color", m.c, 3]] as [string, number[], number][]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(a), s)); anade(m.zona, g, taller.plano(m.id)); }

  // ---------- Piezas con luz por vértice ----------
  const EJES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  /** Luz de una pieza: se mide en una rejilla de puntos alrededor (en seis direcciones) y cada vértice mezcla los suyos. */
  const ilumina = (geos: THREE.BufferGeometry[]) => {
    const bb = new THREE.Box3(), b1 = new THREE.Box3(); for (const g of geos) { g.computeBoundingBox(); bb.union(b1.copy(g.boundingBox!)); }
    const s = bb.getSize(new THREE.Vector3()), nn = [s.x, s.y, s.z].map((v) => Math.max(2, Math.min(24, Math.ceil(v / 1.1) + 1))), [nx, ny, nz] = nn, sond = new Float32Array(nx * ny * nz * 36);
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      let x = bb.min.x + (s.x * i) / (nx - 1), y = bb.min.y + (s.y * j) / (ny - 1), z = bb.min.z + (s.z * k) / (nz - 1);
      if (vox.lleno(x, y, z)) { let md = Infinity, mx = x, my = y, mz = z; for (let c = -3; c <= 3; c++) for (let b = -2; b <= 2; b++) for (let a = -3; a <= 3; a++) { const d = a * a + b * b * 1.5 + c * c; if (d < md && !vox.lleno(x + a * 0.25, y + b * 0.25, z + c * 0.25)) { md = d; mx = x + a * 0.25; my = y + b * 0.25; mz = z + c * 0.25; } } x = mx; y = my; z = mz; }
      for (let e = 0; e < 6; e++) cocina.punto(x, y, z, EJES[e][0], EJES[e][1], EJES[e][2], sond, ((k * ny + j) * nx + i) * 36 + e * 6, false);
    }
    for (const g of geos) {
      const p = g.attributes.position, q = g.attributes.normal, A = new Float32Array(p.count * 3), B = new Float32Array(p.count * 3);
      for (let v = 0; v < p.count; v++) {
        const fx = s.x > 0 ? ((p.getX(v) - bb.min.x) / s.x) * (nx - 1) : 0, fy = s.y > 0 ? ((p.getY(v) - bb.min.y) / s.y) * (ny - 1) : 0, fz = s.z > 0 ? ((p.getZ(v) - bb.min.z) / s.z) * (nz - 1) : 0, i = Math.min(nx - 2, Math.floor(fx)), j = Math.min(ny - 2, Math.floor(fy)), k = Math.min(nz - 2, Math.floor(fz)), tx = fx - i, ty = fy - j, tz = fz - k;
        const N = [q.getX(v), q.getY(v), q.getZ(v)], w6 = [N[0] > 0 ? N[0] ** 2 : 0, N[0] < 0 ? N[0] ** 2 : 0, N[1] > 0 ? N[1] ** 2 : 0, N[1] < 0 ? N[1] ** 2 : 0, N[2] > 0 ? N[2] ** 2 : 0, N[2] < 0 ? N[2] ** 2 : 0];
        for (let c = 0; c < 8; c++) { const cx = c & 1, cy = (c >> 1) & 1, cz = c >> 2, w = (cx ? tx : 1 - tx) * (cy ? ty : 1 - ty) * (cz ? tz : 1 - tz); if (w < 1e-4) continue; const o = (((k + cz) * ny + j + cy) * nx + i + cx) * 36; for (let e = 0; e < 6; e++) if (w6[e] > 0) { const f = w * w6[e]; for (let h = 0; h < 3; h++) { A[v * 3 + h] += sond[o + e * 6 + h] * f; B[v * 3 + h] += sond[o + e * 6 + 3 + h] * f; } } }
      }
      g.setAttribute("luzA", new THREE.BufferAttribute(A, 3)); g.setAttribute("luzB", new THREE.BufferAttribute(B, 3));
    }
  };
  const trozos: Montaje["trozos"] = new Map(), apuntes: { de: object; k: string; i: number; n: number }[] = [], van = new Map<string, number>(), apunta = (de: object, m: THREE.Mesh, i: number, n: number) => { (trozos.get(de) ?? trozos.set(de, []).get(de)!).push({ m, i, n }); };
  const lotes = new Map<string, { geos: THREE.BufferGeometry[]; zona: string; mat: THREE.MeshStandardMaterial }>(), tile = (r: PropRole) => tileDe(r as string, roleTile), cache = new Map<string, Map<PropRole, THREE.BufferGeometry>>();
  const coloca = (zona: string, partes: PropPart[], x: number, y: number, z: number, giro: number, o: { v?: number; bat?: boolean | "antes"; accent?: number; clave?: string; limpio?: boolean; de?: object } = {}) => {
    if (!partes.length) return; let porRol = o.clave ? cache.get(o.clave) : undefined; if (!porRol) { porRol = partsByRole(partes, tile, !o.limpio); if (o.clave) cache.set(o.clave, porRol); }
    const M = new THREE.Matrix4().makeRotationY(giro).setPosition(x, y, z), gs = [...porRol].map(([r, g]) => [r, g.clone().applyMatrix4(M)] as const); ilumina(gs.map((q) => q[1]));
    for (const [r, g] of gs) { const mat = taller.viste(g, r as string, o.v ?? 0, o.bat, o.accent), k = `${zona}|${mat.uuid}`, v0 = van.get(k) ?? 0, nv = g.attributes.position.count; van.set(k, v0 + nv); if (o.de) apuntes.push({ de: o.de, k, i: v0, n: nv }); (lotes.get(k) ?? lotes.set(k, { geos: [], zona, mat }).get(k)!).geos.push(g); }
  };
  fase("materiales"); for (const { m, partes } of piezas) if (!m.con && !m.hasta) coloca(m.zona, partes, m.x, m.y ?? 0, m.z, m.giro ?? 0, { de: n.rompible || (n.enseres && enser(n, m)) ? m : undefined, bat: m.bateria, accent: m.accent, clave: m.id === "columna" || m.id === "ramal" ? undefined : `${m.id}:${m.variante ?? 0}` });
  fase("muebles");
  // Muros: zócalo, listones, cornisa y pilares, cada paño a ras del suelo de su hueco
  for (const p of obra.panos) {
    const h = p.techo - p.suelo, m = muroDe(p), l = p.b - p.a, cen = (p.a + p.b) / 2, alX = p.mira === "n" || p.mira === "s", giro = GIRO[p.mira], at = (c: number): [number, number] => (alX ? [c, p.en] : [p.en, c]), llega = p.y1 >= p.techo - 0.01;
    if (p.y0 > p.suelo + 0.05) { if (p.y1 - p.y0 < 0.7) { const [x, z] = at(cen); coloca(zonaP(p), [P.B("dark", l, p.y1 - p.y0 + 0.04, 0.06, 0, (p.y1 - p.y0) / 2, 0.03, undefined, 0.012), P.B("yellow", l, 0.05, 0.012, 0, (p.y1 - p.y0) * 0.62, 0.064, undefined, 0)], x, p.y0, z, giro, { limpio: true }); } else if (llega && m !== "hormigon" && m !== "azulejo") { const [x, z] = at(cen); coloca(zonaP(p), P.molduras(l, h, m, true).slice(3), x, p.suelo, z, giro, { limpio: true }); } continue; }
    if (p.y1 - p.y0 < 1.5) continue;
    { const [x, z] = at(cen); coloca(zonaP(p), P.molduras(l, h, m, llega), x, p.suelo, z, giro, { limpio: true }); }
    const paso = n.zonas[p.s.zona].pilar ?? 0; if (!paso || l < 1.5) continue; const k = Math.max(1, Math.round(l / paso)), hp = p.y1 - p.y0;
    for (let i = 0; i <= k; i++) { const c = p.a + (i * l) / k, borde = i === 0 ? p.rincon[0] : i === k ? p.rincon[1] : true, ex = i === 0 ? 0.2 : i === k ? -0.2 : 0; if (!borde && l > 2.4) continue; const [x, z] = at(c + ex); coloca(zonaP(p), P.pilar(hp, m), x, p.suelo, z, giro, { clave: `pilar:${m}:${hp.toFixed(2)}`, limpio: true }); }
  }
  // Vigas de los techos altos (cruzan por el lado corto)
  for (const s of obra.techos) if ((s.s.cielo ?? n.zonas[s.s.zona].cielo) === "vigas" || (s.s.cielo ?? n.zonas[s.s.zona].cielo) === "nave") { const w = s.x1 - s.x0, d = s.z1 - s.z0; if (Math.min(w, d) < 2.5) continue; const enX = w <= d, l = enX ? w : d, L = enX ? d : w, k = Math.max(1, Math.round(L / 3.4)); for (let i = 0; i < k; i++) { const c = ((i + 0.5) * L) / k; coloca(s.s.zona, P.viga(l, Math.min(0.42, 0.2 + l * 0.02)), enX ? (s.x0 + s.x1) / 2 : s.x0 + c, s.y, enX ? s.z0 + c : (s.z0 + s.z1) / 2, enX ? 0 : Math.PI / 2, { limpio: true }); } }
  for (const e of n.escaleras) { const k = Math.round((e.y1 - e.y0) / 0.2); coloca(e.zona, e.madera ? P.escaleraCasa(k, (e.y1 - e.y0) / k, e.ancho) : P.escalera(k, (e.y1 - e.y0) / k, e.ancho, !!e.maciza), e.x, e.y0, e.z, GIRO[e.sube], { limpio: true }); }
  const rej: Record<string, THREE.BufferGeometry[]> = {};
  for (const p of n.pasarelas) {
    const w = p.x1 - p.x0, d = p.z1 - p.z0, cx = (p.x0 + p.x1) / 2, cz = (p.z0 + p.z1) / 2; coloca(p.zona, P.pasarela(w, d), cx, p.y, cz, 0, { limpio: true });
    const g = new THREE.PlaneGeometry(w, d).toNonIndexed().rotateX(-Math.PI / 2).translate(cx, p.y - 0.008, cz), uv = g.attributes.uv as THREE.BufferAttribute, po = g.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, po.getX(i), po.getZ(i)); g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(po.count * 3).fill(0.55), 3)); (rej[p.zona] ??= []).push(g);
    for (const q of patasDe(p, obra)) coloca(p.zona, P.puntal(p.y - 0.2 - q.y), q.x, q.y, q.z, 0, { clave: `puntal:${p.y - q.y}` });
  }
  for (const [z, l] of Object.entries(rej)) { const g = mergeGeometries(l)!; ilumina([g]); anade(z, g, taller.plano("rejilla")); }
  for (const b of barandas) { const l = Math.hypot(b.x1 - b.x0, b.z1 - b.z0); coloca(b.zona, b.madera ? P.barandaCasa(l) : P.baranda(l, !!b.cristal), (b.x0 + b.x1) / 2, b.y, (b.z0 + b.z1) / 2, Math.abs(b.x1 - b.x0) > Math.abs(b.z1 - b.z0) ? 0 : Math.PI / 2, { limpio: true }); }
  for (const t of n.tramos) { const l = Math.hypot(t.x1 - t.x0, t.z1 - t.z0), x = (t.x0 + t.x1) / 2, z = (t.z0 + t.z1) / 2, techo = huecoEn(obra, x, t.y, z)?.y1 ?? t.y, giro = Math.abs(t.x1 - t.x0) > Math.abs(t.z1 - t.z0) ? 0 : Math.PI / 2; coloca(t.zona, t.id === "fibra" ? P.fibra(l, techo - t.y, t.n) : t.id === "via" ? P.via(l) : t.id === "bandeja" ? P.bandeja(l, techo - t.y, t.n ?? 4) : t.id === "barras" ? P.barras(l, techo - t.y) : t.id === "conducto" ? P.conducto(l, t.r ?? 0.35, techo - t.y) : P.tubos(l, t.r ?? 0.1, t.n ?? 3), x, t.y, z, giro, { limpio: true, bat: t.antes ? "antes" : t.antes === undefined && (t.id === "fibra" || t.id === "via") }); }
  // (sin biseles ni redondeos finos: son muchos y menudos)
  for (const o of n.adornos ?? []) { const era = propShape.low; propShape.low = true; coloca(o.zona, adorno(o), o.x, o.y, o.z, o.giro ?? 0, { limpio: true, bat: true, clave: `ad:${o.id}:${o.w}:${o.h}:${o.v}` }); propShape.low = era; }
  // Ventanas: marco y cristal
  const vidrios: Record<string, THREE.BufferGeometry[]> = {}, mallaV: Record<string, THREE.BufferGeometry[]> = {};
  for (const v of n.ventanas) {
    const l = v.b - v.a, h = v.y1 - v.y0, c = (v.a + v.b) / 2, k = Math.max(1, Math.round(l / 1.8)), x = v.eje === "x" ? v.en : c, z = v.eje === "x" ? c : v.en, giro = v.eje === "x" ? Math.PI / 2 : 0, pp: PropPart[] = [];
    if (v.malla) { const g = new THREE.PlaneGeometry(l, h).toNonIndexed().rotateY(giro).translate(x, (v.y0 + v.y1) / 2, z), uv = g.attributes.uv as THREE.BufferAttribute, po = g.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, (v.eje === "x" ? po.getZ(i) : po.getX(i)) * 0.9, po.getY(i) * 0.9); g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(po.count * 3).fill(0.8), 3)); (mallaV[v.zona] ??= []).push(g); }
    for (const s of [-1, 1]) pp.push(P.B("dark", l + 0.02, 0.09, 0.2, 0, s > 0 ? h - 0.045 : 0.045, 0, undefined, 0.015)); for (let i = 0; i <= k; i++) pp.push(P.B("dark", i % k ? 0.07 : 0.1, h, 0.16, -l / 2 + (i * l) / k + (i === 0 ? 0.05 : i === k ? -0.05 : 0), h / 2, 0, undefined, 0.012)); coloca(v.zona, pp, x, v.y0, z, giro, { limpio: true });
    if (!v.malla) (vidrios[v.zona] ??= []).push(new THREE.PlaneGeometry(l, h).rotateY(giro).translate(x, (v.y0 + v.y1) / 2, z));
  }
  for (const [z, l] of Object.entries(mallaV)) { const g = mergeGeometries(l)!; ilumina([g]); anade(z, g, taller.plano("rejilla")); }
  for (const c of n.cintas ?? []) { const alX = c.hacia === "e" || c.hacia === "o", l = alX ? c.x1 - c.x0 : c.z1 - c.z0, w = alX ? c.z1 - c.z0 : c.x1 - c.x0; coloca(c.zona, P.cinta(l, w, c.y), (c.x0 + c.x1) / 2, 0, (c.z0 + c.z1) / 2, alX ? 0 : Math.PI / 2, { limpio: true }); }
  for (const q of n.gruas ?? []) { const l = postesGrua(q), k = l.length / 2 - 1, paso = (q.z1 - q.z0) / k; for (const [x, z] of l) { const y = huecoEn(obra, x, q.y - 1, z)?.y0 ?? 0; coloca(q.zona, F.posteGrua(q.y - 0.9 - y, x === q.x0 ? 1 : -1), x, y, z, 0, { clave: `poste:${q.y - y}:${x === q.x0}`, limpio: true }); } for (const x of [q.x0, q.x1]) for (let i = 0; i < k; i++) coloca(q.zona, F.carrilGrua(paso), x, q.y, q.z0 + (i + 0.5) * paso, 0, { clave: `carril:${paso}`, limpio: true }); }
  const vidrio = new THREE.MeshStandardMaterial({ color: 0x9fc4cc, metalness: 0.1, roughness: 0.08, transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 0.7 });
  for (const [z, l] of Object.entries(vidrios)) { const m = anade(z, mergeGeometries(l)!, vidrio, 4), suyas = n.ventanas.filter((v) => !v.malla && v.zona === z); l.forEach((g, i) => { const q = g.attributes.position.count; if (suyas[i].rompe) apunta(suyas[i], m, i * q, q); }); }

  fase("vestido");
  // ---------- Puertas ----------
  const puertas: PuertaMontada[] = [], piloto = { cerrada: new THREE.MeshBasicMaterial({ color: 0xff3a22 }), libre: new THREE.MeshBasicMaterial({ color: 0x59ffb0 }) };
  const suelta: Montaje["suelta"] = (partes, x, y, z, giro, bat = false, accent) => {
    const g = new THREE.Group(), M = new THREE.Matrix4().makeRotationY(giro).setPosition(x, y, z), inv = M.clone().invert(), gs = [...partsByRole(partes, tile, false)].map(([r, q]) => [r, q.applyMatrix4(M)] as const); ilumina(gs.map((q) => q[1]));
    const por = new Map<THREE.Material, THREE.BufferGeometry[]>(); for (const [r, q] of gs) { q.applyMatrix4(inv); const m = taller.viste(q, r as string, 0, bat, accent); (por.get(m) ?? por.set(m, []).get(m)!).push(q); }
    for (const [mat, l] of por) { const m = new THREE.Mesh(mergeGeometries(l)!, mat); m.userData.noMerge = m.userData.noBlock = true; g.add(m); } g.position.set(x, y, z); g.rotation.y = giro; return g;
  };
  for (const d of n.puertas) {
    const vz = `puerta:${d.id}`, giro = d.eje === "x" ? 0 : Math.PI / 2, tipo = d.tipo ?? "doble", alX = d.eje === "x"; let g0 = 0; { let a = 0, b = 0; while (a < 3 && huecoEn(obra, d.x + (alX ? 0 : -a - 0.5), d.y + 1, d.z + (alX ? -a - 0.5 : 0))?.y1 === d.y + d.alto) a++; while (b < 3 && huecoEn(obra, d.x + (alX ? 0 : b + 0.5), d.y + 1, d.z + (alX ? b + 0.5 : 0))?.y1 === d.y + d.alto) b++; g0 = Math.max(1, a + b); }
    void g0; const mallas: THREE.Mesh[] = []; let panel: THREE.Group | undefined;
    if (tipo === "panel") { panel = suelta(P.aparato(d.aspecto && d.aspecto !== "cuadro" ? d.aspecto : "panel", d.ancho, d.alto), d.x, d.y, d.z, d.desde ? GIRO[d.desde] : giro); zonaG(vz).add(panel); }
    else {
      const por = new Map<THREE.Material, THREE.BufferGeometry[]>();
      const hs = P.hojasDe(d); for (const { partes, M, va } of [{ partes: P.marco(d.ancho, d.alto, 1, tipo === "carga", d.aspecto === "cuarto"), M: hs[0].M, va: new THREE.Vector3() }, ...hs]) {
        const gs = [...partsByRole(partes, tile, false)].map(([r, q]) => [r, q.applyMatrix4(M)] as const); ilumina(gs.map((q) => q[1]));
        for (const [r, q] of gs) { P.recorre(q, va); const m = taller.viste(q, r as string, 0, false, undefined, "|puerta"); (por.get(m) ?? por.set(m, []).get(m)!).push(q); }
      }
      for (const [m, l] of por) mallas.push(anade(vz, P.unePuerta(l), m));
    }
    const pil: THREE.Mesh[] = []; if (tipo === "carga" && d.ancho > 6) { // (compuerta de vía: semáforo a cada lado, en las dos caras)
      const l: THREE.BufferGeometry[] = []; for (const s of [-1, 1]) for (const k of [-1, 1]) { const x = d.x + (alX ? k * (d.ancho / 2 + 0.75) : s * 0.62), z = d.z + (alX ? s * 0.62 : k * (d.ancho / 2 + 0.75)); coloca(vz, [P.B("dark", 0.42, 0.78, 0.14, 0, 0, 0, undefined, 0.03), P.B("metal", 0.12, 1.9, 0.1, 0, -1.3, 0)], x, d.y + 2.5, z, giro); l.push(new THREE.CylinderGeometry(0.13, 0.13, 0.04, 20).rotateX(Math.PI / 2).translate(0, 0, s * 0.09).rotateY(giro).translate(x, d.y + 2.5, z)); }
      pil.push(anade(vz, mergeGeometries(l)!, piloto.cerrada));
    }
    if (tipo !== "panel") pil.push(anade(vz, mergeGeometries([-1, 1].map((s) => new THREE.BoxGeometry(Math.min(0.7, d.ancho * 0.4), 0.045, 0.02).rotateY(giro).translate(d.x + (alX ? 0 : s * 0.605), d.y + d.alto + 0.17, d.z + (alX ? s * 0.605 : 0))))!, piloto.cerrada));
    puertas.push({ def: d, mallas, panel, caja: topes[puertas.length], piloto: pil });
  }
  (raiz.userData as { piloto: typeof piloto }).piloto = piloto;

  fase("puertas");
  // ---------- Luminarias ----------
  // Un lote por zona; dentro, cada tanda (de emergencia, fijas o las de un corro de 9 m que vuelven a la vez) lleva su propio brillo
  const lums = new Map<string, { lum: LumBatch; tandas: Map<string, Montaje["lotes"][number] & { n: number }> }>();
  for (const l of n.lamparas) if (!l.oculta) {
    const de = l.de ?? "corriente", k = de === "corriente" ? `${Math.floor(l.x / 9)}:${Math.floor(l.z / 9)}` : de, q = lums.get(l.zona) ?? lums.set(l.zona, { lum: new LumBatch(), tandas: new Map() }).get(l.zona)!;
    let t = q.tandas.get(k); if (!t) q.tandas.set(k, (t = { lum: q.lum, tanda: Math.min(23, q.tandas.size), de, x: 0, z: 0, n: 0 })); t.x += l.x; t.z += l.z; t.n++; luminaria(q.lum, l, baja, t.tanda);
  }
  const listos: Montaje["lotes"] = [];
  for (const [zona, q] of lums) { for (const m of q.lum.finish()) { m.userData.noMerge = true; m.matrixAutoUpdate = false; zonaG(zona).add(m); cuenta.mallas++; cuenta.tris += m.geometry.attributes.position.count / 3; } for (const t of q.tandas.values()) listos.push({ lum: t.lum, tanda: t.tanda, de: t.de, x: t.x / t.n, z: t.z / t.n }); }

  fase("lamparas");
  // ---------- Rótulos y suciedad ----------
  const rot = rotulos(n.letreros, n.rayas); for (const [z, l] of rot.porZona) { const g = mergeGeometries(l)!; ilumina([g]); anade(z, g, taller.lisa(rot.tex), 2); }
  for (const z of Object.keys(n.zonas)) { const l = n.manchas.filter((q) => q.zona === z), pisos = new Set(l.map((q) => q.y ?? 0)); for (const y of pisos) { const m = decalMesh(l.filter((q) => (q.y ?? 0) === y).map((q) => ({ kind: q.tipo, x: q.x, z: q.z, w: q.w, d: q.d, rot: q.giro ?? 0, up: false })), 3); if (m) { m.position.y = y; m.updateMatrix(); zonaG(z).add(m); } } }
  const hechas = new Map<string, THREE.Mesh>(); for (const [k, { geos, zona, mat }] of lotes) { const g = mergeGeometries(geos)!; for (const q of geos) q.dispose(); const m = anade(zona, g, mat, mat.transparent ? 4 : 0); m.userData.menudo = true; hechas.set(k, m); }
  for (const a of apuntes) apunta(a.de, hechas.get(a.k)!, a.i, a.n);
  for (const g of cache.values()) for (const q of g.values()) q.dispose();
  vox.v.set(abierto); fase("rotulos"); cuenta.ms = performance.now() - tIni;
  return {
    obra, raiz, zonas, vox, taller, cajas, puertas, lotes: listos, cuenta, trozos, suelta, repinta: rot.repinta,
    luz(t, dt) { taller.c.uT.value = t; for (const q of lums.values()) q.lum.update(dt); for (const q of listos) { const k = luce(t, Math.hypot(q.x - n.foco[0], q.z - n.foco[1])); q.lum.uniforms.uTanda.value[q.tanda] = q.de === "corriente" ? Math.max(0.02, k) : q.de === "emergencia" ? 1 - k * 0.97 : 1; } },
  };
}
function luminaria(b: LumBatch, l: Lampara, low: boolean, tanda: number) {
  const opt = { ...(l.tipo === "bulkhead" ? { h: 0.35 } : {}), ...(l.largo ? { L: l.largo } : {}), ...(l.cuelga ? { drop: l.cuelga } : {}), low };
  b.put(l.tipo, opt, l.x, l.y, l.z, l.giro ?? 0, { tint: l.color, k: l.tipo === "bulkhead" || l.tipo === "sconce" ? 1.1 : 1, state: l.estado, phase: (l.x * 0.37 + l.z * 0.61) % 1, halo: l.tipo !== "beacon", tanda });
}

// ---------- Rótulos: una lámina para todos ----------
function rotulos(lista: readonly Letrero[], rayas: readonly Raya[] = []) {
  const S = 2048, c = document.createElement("canvas"); c.width = S; c.height = S / 2; const g = c.getContext("2d")!, tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const lam = new Lamina(S), sitio = lista.map((l) => { const k = l.estilo === "nota" ? 420 : l.alto > 0.7 ? 120 : 230, w = Math.max(16, Math.min(S - 8, Math.round(l.ancho * k))), h = Math.max(12, Math.round(l.alto * k)); return { l, w, h, x: 0, y: 0 }; });
  const dichos = new Map<string, (typeof sitio)[number]>(); // (los que dicen lo mismo al mismo tamaño comparten trozo)
  for (const q of [...sitio].sort((a, b) => b.h - a.h)) { const id = JSON.stringify([q.l.texto, q.l.sub, q.l.estilo, q.l.color, q.w, q.h]), ya = dichos.get(id); if (ya) { q.x = ya.x; q.y = ya.y; continue; } dichos.set(id, q); [q.x, q.y] = lam.pon(q.w + 4, q.h + 4); q.x += 2; q.y += 2; } if (lam.alto > S / 2) console.warn(`rótulos: no caben (${lam.alto})`);
  const [rx, ry] = lam.pon(520, 28); // (la tira gastada de las rayas del suelo)
  const F = "'Arial Narrow','Liberation Sans Narrow',Arial,sans-serif", texto = (s: string, x: number, y: number, t: number, max: number, peso = 700) => { do { g.font = `${peso} ${t}px ${F}`; } while (g.measureText(s).width > max && --t > 7); g.fillText(s, x, y); };
  const repinta = () => {
    const es = getLang() !== "en"; g.clearRect(0, 0, c.width, c.height); g.textBaseline = "middle";
    for (const { l, w, h, x, y } of dichos.values()) {
      const s = es ? l.texto.es : l.texto.en, sub = l.sub ? (es ? l.sub.es : l.sub.en) : ""; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); let n = x * 7 + y; const r = () => ((n = (n * 16807 + 11) % 2147483647) / 2147483647);
      if (l.estilo === "placa") { g.fillStyle = l.color ?? "#1e252a"; g.fillRect(0, 0, w, h); g.strokeStyle = "rgba(255,255,255,.35)"; g.lineWidth = Math.max(1, h * 0.02); g.strokeRect(h * 0.05, h * 0.05, w - h * 0.1, h * 0.9 + 0.01); g.fillStyle = "#eef1ee"; g.textAlign = "left"; texto(s, h * 0.2, sub ? h * 0.4 : h * 0.52, h * (sub ? 0.42 : 0.5), w - h * 0.4); if (sub) { g.fillStyle = "rgba(238,241,238,.7)"; texto(sub, h * 0.2, h * 0.74, h * 0.2, w - h * 0.4, 400); } }
      else if (l.estilo === "letras" || l.estilo === "suelo") { g.fillStyle = l.color ?? "#e9ebe6"; g.textAlign = "center"; texto(s, w / 2, sub ? h * 0.4 : h * 0.53, h * (sub ? 0.62 : 0.86), w * 0.98); if (sub) texto(sub, w / 2, h * 0.85, h * 0.2, w * 0.96, 500); g.globalCompositeOperation = "destination-out"; for (let i = 0; i < (l.estilo === "suelo" ? 420 : 50); i++) { g.globalAlpha = 0.3 + r() * 0.6; const q = 1 + r() * r() * (l.estilo === "suelo" ? 9 : 3); g.fillRect(r() * w, r() * h, q * (1 + r() * 2), q); } }
      else if (l.estilo === "aviso") { g.fillStyle = "#e0ad1f"; g.fillRect(0, 0, w, h); g.fillStyle = "#15171a"; const b = h * 0.2; for (let i = -1; i < w / b + 1; i++) { g.beginPath(); g.moveTo(i * b, 0); g.lineTo(i * b + b * 0.5, 0); g.lineTo(i * b, b); g.lineTo(i * b - b * 0.5, b); g.fill(); } g.textAlign = "center"; texto(s, w / 2, sub ? h * 0.48 : h * 0.6, h * (sub ? 0.32 : 0.42), w * 0.92); if (sub) texto(sub, w / 2, h * 0.8, h * 0.17, w * 0.92, 500); }
      else { g.fillStyle = l.color ?? "#ddd6bd"; g.fillRect(0, 0, w, h); g.fillStyle = "rgba(60,50,30,.12)"; g.fillRect(0, 0, w, 2); g.fillStyle = "#2a3550"; g.textAlign = "left"; const t = Math.max(9, h * (s.length < 24 ? 0.21 : 0.13)), pal = s.split(" "); g.font = `italic 600 ${t}px 'Comic Sans MS','Segoe Print',cursive`; let fila = "", yy = s.length < 24 ? h * 0.36 : h * 0.16; for (const q of pal) { if (g.measureText(`${fila} ${q}`).width > w * 0.86) { g.fillText(fila, w * 0.07, yy); yy += t * 1.25; fila = q; } else fila = fila ? `${fila} ${q}` : q; } g.fillText(fila, w * 0.07, yy); }
      if (l.estilo === "placa" || l.estilo === "aviso") for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(0,0,0,${r() * 0.16})`; g.fillRect(r() * w, r() * h, 1 + r() * w * 0.1, 1 + r() * 2); } g.restore();
    }
    if (rayas.length) { g.save(); g.beginPath(); g.rect(rx + 4, ry + 4, 512, 20); g.clip(); g.fillStyle = "#fff"; g.fillRect(rx + 4, ry + 4, 512, 20); g.globalCompositeOperation = "destination-out"; let n = 77; const r = () => ((n = (n * 16807 + 11) % 2147483647) / 2147483647); for (let i = 0; i < 260; i++) { g.globalAlpha = 0.25 + r() * 0.7; const q = 1 + r() * r() * 9; g.fillRect(rx + 4 + r() * 512, ry + 4 + r() * 20, q * (1 + r() * 3), q * 0.7); } g.restore(); }
    tex.needsUpdate = true;
  };
  repinta();
  const porZona = new Map<string, THREE.BufferGeometry[]>(), pinta = (q: THREE.BufferGeometry, hex: number, zona: string) => { const c = new THREE.Color(hex), n = q.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); q.setAttribute("color", new THREE.BufferAttribute(a, 3)); (porZona.get(zona) ?? porZona.set(zona, []).get(zona)!).push(q); };
  for (const y of rayas) y.puntos.slice(1).forEach(([x1, z1], i) => {
    const [x0, z0] = y.puntos[i], L = Math.hypot(x1 - x0, z1 - z0), A = y.ancho ?? 0.09, k = Math.max(1, Math.round(L / 3)), giro = Math.atan2(-(z1 - z0), x1 - x0);
    for (let j = 0; j < k; j++) { const t = (j + 0.5) / k, q = new THREE.PlaneGeometry(L / k + (j === k - 1 ? A : 0), A).toNonIndexed(), uv = q.attributes.uv as THREE.BufferAttribute; if (j === k - 1) q.translate(A / 2, 0, 0); for (let m = 0; m < uv.count; m++) uv.setXY(m, (rx + 5 + (j % 2 ? uv.getX(m) : 1 - uv.getX(m)) * 510) / S, 1 - (ry + 5 + (1 - uv.getY(m)) * 18) / (S / 2)); q.rotateX(-Math.PI / 2).rotateY(giro).translate(x0 + (x1 - x0) * t, (y.y ?? 0) + 0.011, z0 + (z1 - z0) * t); pinta(q, y.color, y.zona); }
  });
  for (const { l, w, h, x, y } of sitio) { const q = new THREE.PlaneGeometry(l.ancho, l.alto).toNonIndexed(), uv = q.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < uv.count; i++) uv.setXY(i, (x + uv.getX(i) * w) / S, 1 - (y + (1 - uv.getY(i)) * h) / (S / 2)); if (l.estilo === "suelo") q.rotateX(-Math.PI / 2); q.rotateY(GIRO[l.mira]); const [nx, nz] = NORMAL[l.mira as Lado]; q.translate(l.x + (l.estilo === "suelo" ? 0 : nx * 0.012), l.y + (l.estilo === "suelo" ? 0.012 : 0), l.z + (l.estilo === "suelo" ? 0 : nz * 0.012)); pinta(q, 0xffffff, l.zona); }
  return { tex, porZona, repinta };
}
