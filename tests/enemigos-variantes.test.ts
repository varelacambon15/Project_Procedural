// Variantes de los enemigos: tela = sitio, chaleco y visor = papel, casco y hombreras = rango. Sin pasarse de triángulos.
import "./fakedom";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { DETALLADOS, AS_IS, HUMANOID_FOR_KIND, HUMANOID_SILUETA, humanoidSilhouette } from "../src/game/enemymodels";
import { gearGeometry } from "../src/game/enemyparts";
import { FOE_RANK, FOE_ROLE, NUMS, RANK_PAINT, THEME_DRESS, cellUv, decalCell, decalMesh, dustAt, foeTheme, makeVariant, setFoeTheme, variantColor, type FoeTheme, type Rank } from "../src/game/enemyvariant";
import { RAID_THEMES } from "../src/game/raidgen";
import { buildHumanoid, glb } from "./glb1612";

const tris = (g: THREE.BufferGeometry) => (g.index ? g.index.count : g.attributes.position.count) / 3, forma = (k: string) => (HUMANOID_FOR_KIND as Record<string, never>)[k];
const cuerpo = (k: string) => { const j = glb(forma(k)).json as unknown as { nodes: { mesh?: number }[]; meshes: { primitives: { indices: number }[] }[]; accessors: { count: number }[] }; let n = 0; for (const x of j.nodes) if (x.mesh != null) for (const p of j.meshes[x.mesh].primitives) n += j.accessors[p.indices].count / 3; return n; };
const kinds = Object.keys(FOE_RANK), themes = Object.keys(THEME_DRESS) as FoeTheme[];
/** Distancia perceptual aproximada (CIE76 sobre Lab). */
const lab = (c: THREE.Color) => { const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116), x = f((0.4124 * c.r + 0.3576 * c.g + 0.1805 * c.b) / 0.9505), y = f(0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b), z = f((0.0193 * c.r + 0.1192 * c.g + 0.9505 * c.b) / 1.089); return [116 * y - 16, 500 * (x - y), 200 * (y - z)]; };
const dE = (a: number | THREE.Color, b: number | THREE.Color) => Math.hypot(...lab(new THREE.Color(a)).map((v, i) => v - lab(new THREE.Color(b))[i]));

describe("variantes de los enemigos", () => {
  it("todos los temas de incursión tienen uniforme, y dos uniformes nunca se confunden", () => {
    for (const { id } of RAID_THEMES) expect(THEME_DRESS[id as FoeTheme], id).toBeTruthy();
    for (const a of themes) for (const b of themes) if (a < b) expect(dE(THEME_DRESS[a].cloth, THEME_DRESS[b].cloth), `${a}/${b}`).toBeGreaterThan(9);
  });
  it("el rango se lee en el casco en cualquier sitio: cuatro pinturas bien separadas", () => {
    const T = { vest: 0x55606a, accent: 0x5e8494, suit: 0x3c4753 };
    for (const th of themes) { const c = ([1, 2, 3, 4] as Rank[]).map((rank) => variantColor({ theme: th, dress: THEME_DRESS[th], rank, role: "asalto", num: 0, wear: 0.5, off: 0 }, "mat_traje", "cabeza", T)!); for (let i = 1; i < 4; i++) for (let j = i + 1; j < 4; j++) expect(dE(c[i], c[j]), `${th} ${i + 1}/${j + 1}`).toBeGreaterThan(20); }
    expect(RANK_PAINT[1]).toBeNull();
  });
  it("incinerador, granaderos y kamikaze no llevan variante; los jefes tampoco; el resto de humanoides sí", () => {
    for (const k of Object.keys(HUMANOID_SILUETA)) { const boss = /^(boss|warden|carrion|butcher|polymorph|mirror)$/.test(k); expect(!!makeVariant(k), k).toBe(!AS_IS.test(k) && !boss && k !== "clone"); } // (el clon lleva el aspecto del jugador, no el uniforme del sitio)
    expect(makeVariant("roller")).toBeNull(); for (const k of kinds) expect(FOE_ROLE[k], k).toBeTruthy();
  });
  it("el sitio lo pone la incursión y se quita al salir", () => { setFoeTheme("reactor"); expect(makeVariant("cyberrifle")!.theme).toBe("reactor"); setFoeTheme(null); expect(foeTheme()).toBeNull(); expect(makeVariant("cyberrifle")!.theme).toBe("base"); });
  it("las mochilas de cada sitio caben en su hueco, miran hacia fuera y no cuestan más que la de siempre", () => {
    for (const m of ["tubo", "rollo", "concha", "rejilla"] as const) { const tam: [number, number, number] = [0.14, 0.4, 0.34], g = gearGeometry("mov_torso", "atras", tam, m); g.computeBoundingBox(); const b = g.boundingBox!; tam.forEach((t, i) => { expect(b.max.getComponent(i), m).toBeLessThanOrEqual(t / 2 + 1e-4); expect(b.min.getComponent(i), m).toBeGreaterThanOrEqual(-t / 2 - 1e-4); }); expect(tris(g), m).toBeLessThanOrEqual(tris(gearGeometry("mov_torso", "atras", tam)));
      const N = g.attributes.normal, P = g.attributes.position; let out = 0; for (let i = 0; i < P.count; i++) out += Math.sign(P.getX(i) * N.getX(i) + P.getY(i) * N.getY(i) + P.getZ(i) * N.getZ(i)); expect(out, m).toBeGreaterThan(0); }
  });
  it("cada soldado, con su equipo y sus calcomanías, cabe en su presupuesto (4.000 triángulos; 8.200 los detallados, que de lejos usan 1.800) y enseña su rango", () => {
    const pobres: string[] = []; let total = 0, casos = 0;
    for (const k of kinds) for (const th of ["base", "foundry", "skyline", "citadel", "nexus"] as FoeTheme[]) {
      setFoeTheme(th); const v = makeVariant(k, () => 0.4)!, b = buildHumanoid(forma(k)); humanoidSilhouette(b.root, b.rig, k, v.dress.mochila); b.root.updateMatrixWorld(true); let n = cuerpo(k); b.root.traverse((o) => { if (/^equipo_/.test(o.name)) n += tris((o as THREE.Mesh).geometry); });
      const d = decalMesh(v, `${k}|${v.dress.mochila}`, b.rig.get("mov_torso")!); if (!d) { pobres.push(`${k} ${th} nada`); continue; } n += tris(d!.geometry); expect(n, `${k} ${th}`).toBeLessThanOrEqual(DETALLADOS.has(forma(k)) ? 8200 : 4000);
      // (el galón está si alguna cara usa su casilla)
      const [u0, , u1, v1] = cellUv(decalCell("rango", v)), U = d!.geometry.attributes.uv; let rango = false; for (let i = 0; i < U.count; i += 6) if (Math.abs(U.getX(i) - u0) < 1e-6 && Math.abs(U.getX(i + 1) - u1) < 1e-6 && Math.abs(U.getY(i + 2) - v1) < 1e-6) rango = true;
      total += tris(d!.geometry) / 2; casos++; if (!rango) pobres.push(`${k} ${th} ${tris(d!.geometry) / 2}`);
    }
    setFoeTheme(null); expect(pobres.join(" · ")).toBe(""); expect(total / casos).toBeGreaterThan(2);
  });
  it("casillas del atlas dentro y sin repetir; el polvo solo llega a la rodilla", () => {
    const seen = new Set<number>(); for (const th of themes) { setFoeTheme(th); for (const k of kinds) { const v = makeVariant(k)!; for (const c of ["rango", "papel", "tema", "num"] as const) { const i = decalCell(c, v); expect(cellUv(i).every((x) => x >= 0 && x <= 1)).toBe(true); seen.add(i); } } } setFoeTheme(null); expect(seen.size).toBeGreaterThan(4 + 9 + 11); expect(NUMS.length).toBe(12);
    const v = makeVariant("cyberrifle")!; expect(dustAt(v, 0.6, 1)).toBe(0); expect(dustAt(v, 0.05, 1)).toBeGreaterThan(0.2); expect(dustAt(v, 0, 1)).toBeLessThanOrEqual(1);
  });
});
