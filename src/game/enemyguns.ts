// Armas de los enemigos ya cocidas (24/12). Cada tipo lleva siempre la misma, así que montarla en cada partida (piezas de
// varios MB, ~0,3 s de cálculo y otro tanto de reducción, por veinticuatro tipos) era tirar el tiempo: ahora se leen de
// `assets/enemigos/armas/*.bin`, sacadas con `node tools/armas-enemigas.mjs`. Si falta un fichero se monta como antes.
import * as THREE from "three";
import type { WeaponGenerator } from "../weapons/generator";
import type { AssembledWeapon } from "../weapons/assembler";
import { mallaLigera } from "../weapons/ligera";
import { ENEMY_WEAPON_RARITY, KINDS, enemyWeapon } from "./dummies";

export interface ArmaEnemiga { group: THREE.Group; grip: THREE.Vector3; muzzle: THREE.Vector3; support: THREE.Vector3; mag: THREE.Vector3; short: boolean }
/** Todos los tipos que empuñan algo («cyberpistol:smg»: el que dispara ráfagas de subfusil). */
export const armados = () => [...Object.keys(KINDS).filter((k) => enemyWeapon(k)), "cyberpistol:smg"];
export const ficheroArma = (kindKey: string) => `${kindKey.replace(/[^\w-]/g, "_")}.bin`;

/** Su arma: del generador del juego, común, sin linterna ni láser (nada de luces nuevas). */
export function armaDeTipo(gen: WeaponGenerator, kindKey: string) {
  const type = kindKey.endsWith(":smg") ? "smg" as const : enemyWeapon(kindKey); if (!type) return null;
  // (el fusil que le tocaba al marcador perdía la punta del cañón al aligerarse: se le da otro)
  let h = 7; for (const c of `${kindKey}-${kindKey === "cybermarker" ? "2712" : "1612"}`) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const spec = gen.generate(h, type, ENEMY_WEAPON_RARITY); spec.tweaks.light = null; spec.tweaks.device = null; return { spec, type };
}
export const deMontada = (w: AssembledWeapon, group: THREE.Group, type: string): ArmaEnemiga => ({ group, grip: w.handles.grip.clone(), muzzle: w.muzzle.clone(), support: w.handles.support.clone(), mag: w.handles.magwell.clone(), short: type === "pistol" });

// Formato: cabecera JSON (longitud en un uint32) + vértices de 24 bytes + índices uint16. Posición en 16 bits dentro de la caja
// (menos de 0,02 mm de error), normal, color, rugosidad y brillo en 8 bits.
interface Cabecera { nv: number; ni: number; min: number[]; tam: number[]; em: number; g: number[]; m: number[]; s: number[]; c: number[]; corta: boolean }
const V = 24;
export function guarda(a: ArmaEnemiga): Uint8Array {
  let malla: THREE.Mesh | null = null; a.group.traverse((o) => { if ((o as THREE.Mesh).isMesh) malla = o as THREE.Mesh; });
  const g = malla!.geometry as THREE.BufferGeometry, [P, N, C, R, E] = ["position", "normal", "color", "rm", "em"].map((k) => g.attributes[k] as THREE.BufferAttribute); g.computeBoundingBox();
  const b = g.boundingBox!, tam = b.getSize(new THREE.Vector3()), em = Math.max(1e-6, ...Array.from(E.array as Float32Array)), vistos = new Map<string, number>(), filas: Uint8Array[] = [], ind: number[] = [], u8 = (x: number) => Math.round(Math.min(1, Math.max(0, x)) * 255);
  for (let i = 0; i < P.count; i++) {
    const f = new Uint8Array(V), d = new DataView(f.buffer); for (let e = 0; e < 3; e++) { d.setUint16(e * 2, Math.round(((P.getComponent(i, e) - b.min.getComponent(e)) / (tam.getComponent(e) || 1)) * 65535), true); d.setInt8(8 + e, Math.round(N.getComponent(i, e) * 127)); f[12 + e] = u8(Math.sqrt(C.getComponent(i, e))); f[20 + e] = u8(E.getComponent(i, e) / em); }
    f[16] = u8(R.getX(i)); f[17] = u8(R.getY(i)); const k = f.join(); let j = vistos.get(k); if (j === undefined) { j = filas.length; vistos.set(k, j); filas.push(f); } ind.push(j);
  }
  const cab: Cabecera = { nv: filas.length, ni: ind.length, min: b.min.toArray(), tam: tam.toArray(), em, g: a.grip.toArray(), m: a.muzzle.toArray(), s: a.support.toArray(), c: a.mag.toArray(), corta: a.short }; if (filas.length > 65535) throw new Error("demasiados vértices");
  let txt = JSON.stringify(cab); while ((txt.length + 4) % 4) txt += " "; const t = new TextEncoder().encode(txt), out = new Uint8Array(4 + t.length + filas.length * V + ind.length * 2);
  new DataView(out.buffer).setUint32(0, t.length, true); out.set(t, 4); filas.forEach((f, i) => out.set(f, 4 + t.length + i * V)); out.set(new Uint8Array(Uint16Array.from(ind).buffer), 4 + t.length + filas.length * V); return out;
}
export function abre(buf: ArrayBuffer): ArmaEnemiga {
  const n = new DataView(buf).getUint32(0, true), k = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))) as Cabecera, d = new DataView(buf, 4 + n, k.nv * V), pos = new Float32Array(k.nv * 3), nor = new Int8Array(k.nv * 3), col = new Float32Array(k.nv * 3), rm = new Uint8Array(k.nv * 2), em = new Float32Array(k.nv * 3);
  for (let i = 0; i < k.nv; i++) { const o = i * V; for (let e = 0; e < 3; e++) { pos[i * 3 + e] = k.min[e] + (d.getUint16(o + e * 2, true) / 65535) * k.tam[e]; nor[i * 3 + e] = d.getInt8(o + 8 + e); const c = d.getUint8(o + 12 + e) / 255; col[i * 3 + e] = c * c; em[i * 3 + e] = (d.getUint8(o + 20 + e) / 255) * k.em; } rm[i * 2] = d.getUint8(o + 16); rm[i * 2 + 1] = d.getUint8(o + 17); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.BufferAttribute(nor, 3, true)); g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.setAttribute("rm", new THREE.BufferAttribute(rm, 2, true)); g.setAttribute("em", new THREE.BufferAttribute(em, 3));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf.slice(4 + n + k.nv * V, 4 + n + k.nv * V + k.ni * 2)), 1)); g.computeBoundingSphere();
  const v = (a: number[]) => new THREE.Vector3().fromArray(a), group = new THREE.Group(); group.add(mallaLigera(g)); return { group, grip: v(k.g), muzzle: v(k.m), support: v(k.s), mag: v(k.c), short: k.corta };
}

/** Proveedor con caché: el fichero cocido o, si no está, montarla (`monta`). Cada enemigo recibe un clon que comparte malla. */
export function proveedor(base: string, monta: (kindKey: string) => Promise<ArmaEnemiga | null>) {
  const cache = new Map<string, Promise<ArmaEnemiga | null>>();
  return (kindKey: string): Promise<ArmaEnemiga | null> => {
    if (!enemyWeapon(kindKey.replace(/:smg$/, ""))) return Promise.resolve(null);
    let p = cache.get(kindKey);
    if (!p) cache.set(kindKey, (p = fetch(base + ficheroArma(kindKey)).then((r) => { if (!r.ok || /html/.test(r.headers.get("content-type") ?? "")) throw new Error("sin cocer"); return r.arrayBuffer(); }).then(abre).catch(() => monta(kindKey).catch(() => null))));
    return p.then((w) => (w ? { ...w, group: w.group.clone(true) } : null));
  };
}
