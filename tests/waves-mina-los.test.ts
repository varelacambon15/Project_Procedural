// Minas del francotirador: la detonación por proximidad respeta la altura (MELEE_MAX_DY, el mismo margen del
// cuerpo a cuerpo) y la línea de visión desde la mina a ras de suelo hasta el jugador (mismo patrón que la onda
// del núcleo en waves.ts: `segmentBlocked(_va.set(x, 0.06, z), _vb.set(pl.x, pl.y, pl.z))`).
import "./cortesdom";
import * as THREE from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MELEE_MAX_DY } from "../src/game/enemyai";
import { setBlockers } from "../src/game/projblock";
import { Waves, type WaveEvents } from "../src/game/waves";

function arena(player: THREE.Vector3, extra: Partial<WaveEvents> = {}) {
  const scene = new THREE.Scene(), onPlayerHit = vi.fn();
  const ev = { onWaveEnd() {}, onAllDone() {}, onPlayerHit, ...extra } as unknown as WaveEvents;
  const w = new Waves(scene, [], { appendChild: () => {} } as unknown as HTMLElement, () => player, vi.fn(), ev);
  return { w, onPlayerHit, scene };
}
/** Francotirador mínimo en `alive`: el squadTick lo ve, planta su mina a su XZ y con su altura `y`. */
function addSniper(a: ReturnType<typeof arena>, x: number, y: number, z: number) {
  const group = new THREE.Group(); group.position.set(x, y, z);
  const d = { num: 101, alive: true, gone: false, seesPlayer: true, kind: { key: "sniper" }, group, center: new THREE.Vector3(x, y + 1.2, z), chase: { damage: 10, range: 20 }, health: 100, maxHp: 100, shotsFired: 0, warnK: 0, bar: { remove() {} }, dispose() {} };
  (a.w as unknown as { alive: unknown[] }).alive.push(d);
  return d;
}
const mineAt = (w: Waves) => (w as unknown as { mines: { at: THREE.Vector3; mesh: THREE.Mesh }[] }).mines[0];
/** Avanza fps hasta que la mina arma (0,6 s) y unos fotogramas más para que dispare si toca. */
function tick(w: Waves, frames: number, dt = 1 / 60) { for (let i = 0; i < frames; i++) w.update(dt); }
function addMine(a: ReturnType<typeof arena>, x: number, z: number) {
  const mesh = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.5, 24), new THREE.MeshBasicMaterial());
  a.scene.add(mesh);
  (a.w as unknown as { mines: unknown[] }).mines.push({ at: new THREE.Vector3(x, 0, z), r: 2.6, dmg: 40, arm: 0, t: 18, mesh });
}
const mineCount = (w: Waves) => (w as unknown as { mines: unknown[] }).mines.length;
afterEach(() => setBlockers([]));

describe("minas del francotirador: altura y línea de visión", () => {
  it("jugador más de MELEE_MAX_DY por encima (bajo una pasarela) no la detona ni recibe daño; a ras de suelo sí", () => {
    const hi = arena(new THREE.Vector3(0.5, MELEE_MAX_DY + 0.8, 0)); addMine(hi, 0, 0); hi.w.update(1 / 60);
    expect(hi.onPlayerHit).not.toHaveBeenCalled();
    expect(mineCount(hi.w)).toBe(1); // (sigue armada: no estalla desde abajo)
    hi.w.stop();

    const lo = arena(new THREE.Vector3(0.5, 0, 0)); addMine(lo, 0, 0); lo.w.update(1 / 60);
    expect(lo.onPlayerHit).toHaveBeenCalledWith(expect.any(Number), "explosive");
    expect(mineCount(lo.w)).toBe(0);
    lo.w.stop();
  });

  it("una pared entre la mina y el jugador a ras de suelo impide detonación y daño; sin pared sí estalla", () => {
    setBlockers([new THREE.Box3(new THREE.Vector3(-2, 0, 0.6), new THREE.Vector3(2, 2, 0.8))]);
    const con = arena(new THREE.Vector3(0, 0, 1.0)); addMine(con, 0, 0); con.w.update(1 / 60);
    expect(con.onPlayerHit).not.toHaveBeenCalled();
    expect(mineCount(con.w)).toBe(1);
    con.w.stop();

    setBlockers([]);
    const sin = arena(new THREE.Vector3(0, 0, 1.0)); addMine(sin, 0, 0); sin.w.update(1 / 60);
    expect(sin.onPlayerHit).toHaveBeenCalledWith(expect.any(Number), "explosive");
    expect(mineCount(sin.w)).toBe(0);
    sin.w.stop();
  });
});

// Losa real (como lugar.ts: caja de 0,2 m de canto, techo en `H`). El francotirador va de pie sobre ella (group.position.y = H).
const H = 1;
const losa = () => new THREE.Box3(new THREE.Vector3(-2, H - 0.2, -2), new THREE.Vector3(2, H, 2));

describe("mina sobre plataforma: hereda la altura del francotirador", () => {
  it("(a) francotirador sobre la losa: la mina guarda at.y = H y el anillo/aviso quedan sobre la losa, no bajo ella", () => {
    setBlockers([losa()]);
    const onWarn = vi.fn();
    const a = arena(new THREE.Vector3(5, 0, 0), { onWarn }); addSniper(a, 0, H, 0); a.w.update(1 / 60);
    expect(mineCount(a.w)).toBe(1);
    const mn = mineAt(a.w);
    expect(mn.at.y).toBe(H);
    expect(mn.mesh.position.y).toBeCloseTo(H + 0.05, 5);
    expect(onWarn).toHaveBeenCalledWith("beep", expect.objectContaining({ x: 0, z: 0 }), 0.5, false);
    const aviso = onWarn.mock.calls[0][1] as THREE.Vector3;
    expect(aviso.y).toBeCloseTo(H + 0.3, 5);
    a.w.stop();
  });

  it("(b) jugador SOBRE la misma losa junto a la mina: detona y hace daño", () => {
    setBlockers([losa()]);
    const a = arena(new THREE.Vector3(0.5, H, 0)); addSniper(a, 0, H, 0);
    tick(a.w, 45); // (planta en el primer paso + 0,6 s de armado)
    expect(a.onPlayerHit).toHaveBeenCalledWith(expect.any(Number), "explosive");
    expect(mineCount(a.w)).toBe(0);
    a.w.stop();
  });

  it("(c) jugador BAJO la losa (centro, mismo XZ) no la detona: dy o la LOS desde el nivel de la losa cruzan la losa", () => {
    setBlockers([losa()]);
    const onBlast = vi.fn();
    const a = arena(new THREE.Vector3(0.5, 0, 0), { onBlast }); addSniper(a, 0, H, 0);
    tick(a.w, 90);
    expect(a.onPlayerHit).not.toHaveBeenCalled();
    expect(onBlast).not.toHaveBeenCalled();
    expect(mineCount(a.w)).toBe(1); // (sigue armada)
    a.w.stop();
  });

  it("destino a la espinilla (LOS_SHIN): un reborde de 0,2 m junto al jugador ya no tapa (detona, como el strike); un obstáculo de 0,9 m (valla, la cobertura más baja de arenagen) sigue bloqueando", () => {
    // Rebase de 0,2 m de alto (canto de losa/pasarela del proyecto), a 0,15 m del jugador: la línea 0,06 → espinilla (0,3) pasa por encima.
    setBlockers([new THREE.Box3(new THREE.Vector3(-2, 0, 0.45), new THREE.Vector3(2, 0.2, 0.55))]);
    const sobre = arena(new THREE.Vector3(0, 0, 0.7)); addMine(sobre, 0, 0); sobre.w.update(1 / 60);
    expect(sobre.onPlayerHit).toHaveBeenCalledWith(expect.any(Number), "explosive");
    expect(mineCount(sobre.w)).toBe(0);
    sobre.w.stop();

    // Cobertura sólida más baja de la arena (barrier, arenagen.ts: 0,9 m): el segmento entra en la caja y bloquea.
    setBlockers([new THREE.Box3(new THREE.Vector3(-2, 0, 0.3), new THREE.Vector3(2, 0.9, 0.5))]);
    const tras = arena(new THREE.Vector3(0, 0, 1.0)); addMine(tras, 0, 0); tras.w.update(1 / 60);
    expect(tras.onPlayerHit).not.toHaveBeenCalled();
    expect(mineCount(tras.w)).toBe(1);
    tras.w.stop();
  });

  it("(d) mina en suelo (y=0): idéntica a hoy (anillo 0,05, aviso y explosión a 0,3, detona)", () => {
    setBlockers([]);
    const onWarn = vi.fn(), onBlast = vi.fn();
    const a = arena(new THREE.Vector3(0.5, 0, 0), { onWarn, onBlast }); addSniper(a, 0, 0, 0);
    a.w.update(1 / 60);
    expect(mineCount(a.w)).toBe(1);
    expect(mineAt(a.w).at.y).toBe(0);
    expect(mineAt(a.w).mesh.position.y).toBeCloseTo(0.05, 5);
    expect((onWarn.mock.calls[0][1] as THREE.Vector3).y).toBeCloseTo(0.3, 5);
    tick(a.w, 45);
    expect(a.onPlayerHit).toHaveBeenCalledWith(expect.any(Number), "explosive");
    expect(onBlast).toHaveBeenCalledTimes(1);
    expect((onBlast.mock.calls[0][0] as THREE.Vector3).y).toBeCloseTo(0.3, 5);
    expect(mineCount(a.w)).toBe(0);
    a.w.stop();
  });
});
