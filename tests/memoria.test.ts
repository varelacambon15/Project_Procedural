// Que la memoria no crezca de una partida a otra: lo que se retira del juego se libera, lo compartido no se toca y las
// colisiones del nivel anterior no se quedan. La medida con el juego de verdad (20 partidas) es tools/memoria/medir.mjs.
import "./cortesdom";
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import { WaveArena } from "../src/game/arena";
import { ARENA_THEME_IDS, generateArena, mutateArena, type ArenaBounds, type ArenaLayout } from "../src/game/arenagen";
import { CloneHunt, type HuntHooks } from "../src/game/clonehunt";
import { disposeLoose, disposeObject3D, share } from "../src/game/dispose";
import { Dummy, KINDS } from "../src/game/dummies";
import { Gore, gore } from "../src/game/gore";
import { Waves } from "../src/game/waves";
import { keepPrograms, sweepGpu, trackGpu, uploadedCount } from "../src/game/gpukeep";
// @ts-expect-error (herramienta en JavaScript, sin tipos)
import { crecimiento, PLAN } from "../tools/memoria/cuentas.mjs";

trackGpu();
/** Hace de renderizador: al «dibujar» escucha el `dispose` de lo que sube, como WebGLGeometries y WebGLMaterials. */
class Gpu {
  geos = new Set<THREE.BufferGeometry>(); mats = new Set<THREE.Material>(); inst = new Set<THREE.InstancedMesh>();
  private up<T extends THREE.BufferGeometry | THREE.Material | THREE.InstancedMesh>(set: Set<T>, r: T) {
    if (set.has(r)) return; set.add(r);
    const off = () => { set.delete(r); (r as THREE.BufferGeometry).removeEventListener("dispose", off); };
    (r as THREE.BufferGeometry).addEventListener("dispose", off);
  }
  draw(root: THREE.Object3D) {
    root.traverse((o) => {
      const m = o as THREE.Mesh; if (!m.geometry || (o as THREE.Sprite).isSprite) return;
      this.up(this.geos, m.geometry); for (const x of [m.material].flat()) this.up(this.mats, x);
      if ((o as THREE.InstancedMesh).isInstancedMesh) this.up(this.inst, o as THREE.InstancedMesh);
    });
  }
  get n() { return [this.geos.size, this.mats.size, this.inst.size]; }
}
const overlay = () => document.createElement("div");

describe("memoria: liberar lo propio y respetar lo compartido", () => {
  it("lo marcado con share() no se libera con un objeto suelto ni con un nivel", () => {
    const g = share(new THREE.BoxGeometry()), m = share(new THREE.MeshBasicMaterial()), own = new THREE.BoxGeometry();
    const s = [vi.spyOn(g, "dispose"), vi.spyOn(m, "dispose"), vi.spyOn(own, "dispose")];
    disposeLoose(new THREE.Mesh(g, m)); disposeObject3D(new THREE.Group().add(new THREE.Mesh(g, m), new THREE.Mesh(own, m)));
    expect(s.map((x) => x.mock.calls.length)).toEqual([0, 0, 1]);
  });

  it("las mallas instanciadas sueltan también sus matrices", () => {
    const gpu = new Gpu(), mk = () => new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 4);
    const a = mk(), b = new THREE.Group().add(mk()); gpu.draw(a); gpu.draw(b); expect(gpu.n).toEqual([2, 2, 2]);
    disposeLoose(a); disposeObject3D(b); expect(gpu.n).toEqual([0, 0, 0]);
  });
});

describe("memoria: enemigos", () => {
  it("20 tandas de enemigos retirados no dejan nada nuevo subido", () => {
    const gpu = new Gpu(), live: number[][] = [];
    for (let k = 0; k < 20; k++) {
      const scene = new THREE.Scene(), ds = ["basic", "shield"].filter((x) => x in KINDS).map((x) => new Dummy(KINDS[x], `m${k}`, new THREE.Vector3(), overlay(), () => {}));
      for (const d of ds) scene.add(d.group);
      gpu.draw(scene);
      for (const d of ds) { scene.remove(d.group); d.dispose(); }
      live.push(gpu.n);
    }
    expect(live[19]).toEqual(live[1]);
  });

  it("parar las oleadas libera a los enemigos que quedaban, también si les cambiaron la malla (traje de color)", () => {
    const gpu = new Gpu(), scene = new THREE.Scene(), list: Dummy[] = [], live: number[][] = [];
    const w = new Waves(scene, list, overlay(), () => new THREE.Vector3(), () => {}, { onAllDone() {}, onWaveEnd() {}, onEnemyShot() {}, onSelfDestruct() {}, onPlayerHit() {} } as unknown as ConstructorParameters<typeof Waves>[5]);
    for (let k = 0; k < 10; k++) {
      const ds = [w.spawnAt("basic", new THREE.Vector3()), w.spawnAt("shield" in KINDS ? "shield" : "basic", new THREE.Vector3(3, 0, 0))];
      ds[0].body.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && !m.userData.shared) m.geometry = m.geometry.clone(); });
      gpu.draw(scene); w.stop(); live.push([...gpu.n, list.length, scene.children.length]);
    }
    expect(live[9]).toEqual(live[1]);
  });

  it("también si murió cortado en pedazos", () => {
    const gpu = new Gpu(), live: number[][] = [], scene = new THREE.Scene(); gore.attach(scene);
    for (let k = 0; k < 6; k++) {
      const d = new Dummy(KINDS.basic, `c${k}`, new THREE.Vector3(), overlay(), () => {}); scene.add(d.group);
      gpu.draw(scene); d.damage(1e9, null, false, d.center); d.deathCut("explosion", d.center, 1.7); gpu.draw(scene);
      scene.remove(d.group); d.dispose(); gpu.draw(scene); // (los pedazos siguen volando un rato)
      for (let i = 0; i < 60 * 30; i++) gore.update(1 / 60);
      expect(gore.counts.chunks).toBe(0); live.push(gpu.n);
    }
    expect(live[5]).toEqual(live[1]);
  });

  it("los trozos que saltan se liberan al desaparecer", () => {
    const gpu = new Gpu(), g = new Gore(), scene = new THREE.Scene(); g.attach(scene); gpu.draw(scene); const base = gpu.n;
    for (let i = 0; i < 12; i++) g.chunk(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), new THREE.MeshStandardMaterial()), new THREE.Vector3(0, 1, 0), new THREE.Vector3(), 0);
    gpu.draw(scene); expect(gpu.n[0]).toBeGreaterThan(base[0]);
    for (let i = 0; i < 60 * 30; i++) g.update(1 / 60);
    expect(g.counts.chunks).toBe(0); expect(gpu.n).toEqual(base);
  });
});

describe("memoria: nadie guarda enemigos retirados", () => {
  it("parar las oleadas olvida también a los que estaban sin teñir y al último muerto", () => {
    const list: Dummy[] = [], w = new Waves(new THREE.Scene(), list, overlay(), () => new THREE.Vector3(), () => {}, {} as ConstructorParameters<typeof Waves>[5]);
    for (let i = 0; i < 4; i++) w.spawnAt("basic", new THREE.Vector3(i, 0, 0)); w["lastDead"] = list[0]; w.stop();
    expect([w["alive"].length, w["unpainted"].size, w["lastDead"]]).toEqual([0, 0, null]);
  });
  it("el cronómetro de bajas no retiene a los heridos que quedaron vivos", () => {
    expect(readFileSync("src/game/main.ts", "utf8")).toMatch(/firstHit: new WeakMap</);
  });
});

describe("memoria: arena de supervivencia", () => {
  const B: ArenaBounds = { x0: -30, x1: 30, z0: 29, z1: 102 };
  it("cambiar de tema y de evento no acumula mallas, colisiones ni blancos", () => {
    const gpu = new Gpu(), scene = new THREE.Scene(), col: THREE.Box3[] = [], shoot: THREE.Object3D[] = [], arena = new WaveArena(scene, col, shoot, B);
    const put = (l: ArenaLayout) => { arena.set(l, true, new THREE.Vector3(0, 0, 60)); gpu.draw(scene); for (let j = 0; j < 40; j++) arena.update(1 / 30); return l; };
    // (cada tema con cuatro cambios de escenario: derrumbe, niebla y metro)
    const lap = () => { ARENA_THEME_IDS.forEach((th, i) => { let l = put(generateArena(100 + i, B, 22, th)); for (let k = 0; k < 4; k++) { l = put(mutateArena(l, B)); if (l.event) seen.add(l.event.kind); } }); return [...gpu.n, col.length, shoot.length, scene.children.length]; };
    const seen = new Set<string>(); lap(); const one = lap(), two = lap(), three = lap(); expect(seen.size).toBeGreaterThan(1);
    expect(two).toEqual(one); expect(three).toEqual(one);
  });
  it("cada caja que choca y cada blanco siguen en la escena", () => {
    const scene = new THREE.Scene(), col: THREE.Box3[] = [], shoot: THREE.Object3D[] = [], arena = new WaveArena(scene, col, shoot, B);
    // (antes las piezas del derrumbe o del metro anterior seguían parando balas y chocando, invisibles)
    let l = generateArena(100, B, 22, ARENA_THEME_IDS[0]);
    for (let i = 0; i < 12; i++) { arena.set(l, true, new THREE.Vector3(0, 0, 60)); for (let j = 0; j < 40; j++) arena.update(1 / 30); l = mutateArena(l, B); }
    for (const o of shoot) { let r = o; while (r.parent) r = r.parent; expect(r).toBe(scene); }
    expect(new Set(col).size).toBe(col.length);
  });
});

describe("arena: coberturas que se rompen y arenas que cambian", () => {
  const B: ArenaBounds = { x0: -30, x1: 30, z0: 29, z1: 102 };
  it("al cambiar de arena cada cobertura tiene la caja de lo que es, y lo roto se repone entero", () => {
    const scene = new THREE.Scene(), col: THREE.Box3[] = [], shoot: THREE.Object3D[] = [], arena = new WaveArena(scene, col, shoot, B);
    for (const [i, th] of [...ARENA_THEME_IDS, ...ARENA_THEME_IDS].entries()) {
      const l = generateArena(200 + i, B, 22, th); arena.set(l, false);
      for (const p of arena["pieces"].values()) { const s = p.box.getSize(new THREE.Vector3()); expect([p.c.kind, s.x.toFixed(2), s.y.toFixed(2), s.z.toFixed(2)]).toEqual([p.c.kind, p.c.w.toFixed(2), p.c.h.toFixed(2), p.c.d.toFixed(2)]); expect(p.g.position.x).toBeCloseTo(p.c.x); expect(col).toContain(p.box); }
      const it = arena.breakables.list[0]; arena.breakables.blast(it.at, 3.5); expect(it.g).not.toBeNull(); // (se le hace un boquete)
      expect(new Set(col).size).toBe(col.length); for (const o of shoot) { let r = o; while (r.parent) r = r.parent; expect(r).toBe(scene); }
    }
    const last = generateArena(300, B, 22, ARENA_THEME_IDS[0]); arena.set(last, false); expect(arena.breakables.list.filter((i) => i.g).length).toBe(0);
  });
});

describe("memoria: cacería del clon", () => {
  it("10 cacerías no acumulan distritos, vapor instanciado ni la marca del clon", () => {
    // (lienzo de mentira algo más completo que el de cortesdom: degradados y medida de texto)
    const ctx = new Proxy({}, { get: () => () => ({ data: new Uint8ClampedArray(4), width: 10, addColorStop() {} }), set: () => true });
    const orig = document.createElement; document.createElement = ((tag: string) => Object.assign(orig.call(document, tag), { getContext: () => ctx })) as typeof document.createElement;
    try {
      const gpu = new Gpu(), scene = new THREE.Scene(), at = new THREE.Vector3(), live: number[][] = []; let clone!: Dummy;
      scene.add(new THREE.HemisphereLight(), new THREE.DirectionalLight());
      const hooks = { colliders: [] as THREE.Box3[], shootables: [] as THREE.Object3D[], low: false, player: () => ({ pos: at, eye: at, vel: new THREE.Vector3(), grounded: true }), weapon: () => null, hurt() {}, tracer() {}, shotSound() {}, toast() {}, t: (k: string) => k, onWin() {}, onExtract() {},
        spawn: (k: string, p: THREE.Vector3) => { clone = new Dummy(KINDS[k as keyof typeof KINDS], "c", p, overlay(), () => {}); scene.add(clone.group); return clone; } } satisfies HuntHooks;
      const hunt = new CloneHunt(scene, hooks);
      for (let k = 0; k < 10; k++) {
        at.copy(hunt.start(50 + k).pos); for (let i = 0; i < 20; i++) hunt.update(1 / 30); gpu.draw(scene);
        hunt.end(); scene.remove(clone.group); clone.dispose(); live.push([...gpu.n, hooks.colliders.length, hooks.shootables.length, scene.children.length]);
      }
      // (los materiales compartidos del atrezo se llenan las primeras veces; lo demás, ni uno)
      expect(live[9]).toEqual(live[4]); expect([live[9][0], ...live[9].slice(2)]).toEqual([live[0][0], ...live[0].slice(2)]);
    } finally { document.createElement = orig; }
  });
});

describe("memoria: barrido al volver al hall", () => {
  it("suelta lo subido que ya no cuelga de la escena y deja lo que sí", () => {
    const gpu = new Gpu(), scene = new THREE.Scene(), mk = () => new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
    const stays = mk(), gone = mk(), crowd = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 2);
    scene.add(stays, gone, crowd); sweepGpu(); gpu.draw(scene); scene.remove(gone, crowd);
    expect(sweepGpu(scene)).toEqual({ geometries: 2, materials: 2, instances: 1 });
    expect(gpu.geos.has(stays.geometry)).toBe(true); expect(gpu.n).toEqual([1, 1, 0]); expect(uploadedCount()).toEqual({ geometries: 1, materials: 1, instances: 0 });
    scene.add(gone); gpu.draw(scene); expect(gpu.n).toEqual([2, 2, 0]); // (si vuelve, se sube otra vez)
  });
  it("los sombreadores compilados se conservan aunque se libere su último material", () => {
    const programs = [{ usedTimes: 1 }, { usedTimes: 2 }], r = { info: { programs } };
    keepPrograms(r); keepPrograms(r); expect(programs.map((p) => p.usedTimes)).toEqual([2, 3]);
    programs.push({ usedTimes: 1 }); keepPrograms(r); expect(programs[2].usedTimes).toBe(2);
  });
});

describe("memoria: criterio de la medida", () => {
  // (dos vueltas del plan: cada partida se compara con la del mismo modo de la vuelta anterior)
  const filas = (f: (i: number) => number, n = 20) => Array.from({ length: n }, (_, i) => { const [modo, , final] = (PLAN as string[])[i % PLAN.length].split(":"); return { modo, final, geoGPU: f(i) }; });
  it("distingue la caché que se llena una vez de la fuga", () => {
    expect(crecimiento(filas((i) => Math.min(i, 5) * 100))).toEqual([]);
    expect(crecimiento(filas((i) => 500 + (i % 2) * 10))).toEqual([]);
    expect(crecimiento(filas((i) => 500 + i * 12))[0]).toMatchObject({ que: "geoGPU", porPartida: 12 });
    expect(crecimiento(filas((i) => 500 + i * 12, 8))[0]).toMatchObject({ que: "geoGPU", porPartida: 12 }); // (menos de una vuelta)
  });
  it("que un modo pese más que otro no es crecer", () => {
    expect(crecimiento(filas((i) => (i % PLAN.length === 9 ? 900 : 500)))).toEqual([]);
  });
  it("juega los siete modos, y ganando, muriendo y saliendo", () => {
    const p = (PLAN as string[]).map((x) => x.split(":")); expect(new Set(p.map((x) => x[0])).size).toBe(7); expect(new Set(p.map((x) => x[2])).size).toBe(3);
  });
});
