// Trazadoras de los soldados cibernéticos (waves.ts): el material ya no se crea por disparo. Se comparte por color
// del perfil (lo único que varía: núcleo a opacidad 1 y halo a 0,28 son fijos para todos) y va marcado con `share`,
// de modo que `disposeLoose` no lo libera al retirar la trazadora (igual que ya hacía tracerGeo con la geometría).
// Conductual: Waves real con la misma arena que waves-orbe-los (cortesdom); `dispose` de un Material de Three es
// observable con un listener, así no hace falta aserción de fuente.
import "./cortesdom";
import * as THREE from "three";
import { describe, expect, it, vi } from "vitest";
import { GUNMAN, type GunmanId } from "../src/game/gunmen";
import { Waves, type WaveEvents } from "../src/game/waves";

function arena(player: THREE.Vector3) {
  const scene = new THREE.Scene();
  const ev = { onWaveEnd() {}, onAllDone() {}, onPlayerHit: vi.fn() } as unknown as WaveEvents;
  return new Waves(scene, [], { appendChild: () => {} } as unknown as HTMLElement, () => player, vi.fn(), ev);
}
/** Dispara una trazadora del perfil dado (orb con gm, como hace gunShot) y devuelve su malla. */
function trazadora(w: Waves, kind: GunmanId): THREE.Mesh {
  const d = w.spawnAt(kind, new THREE.Vector3(0, 0, -4));
  (w as unknown as { orb(from: unknown, speed: number, dmg: number, spread: number, bullet: boolean, gm: unknown): THREE.Vector3 | null }).orb(d, 30, 5, 0, true, GUNMAN[kind]);
  return (w as unknown as { orbs: { mesh: THREE.Mesh }[] }).orbs.at(-1)!.mesh;
}

describe("materiales de trazadora: compartidos por color del perfil", () => {
  it("dos trazadoras del mismo perfil comparten núcleo y halo (misma instancia, mismo color y opacidades)", () => {
    const w = arena(new THREE.Vector3(0, 0, 30));
    const a = trazadora(w, "cyberrifle"), b = trazadora(w, "cyberrifle");
    expect(a.material).toBe(b.material);
    expect((a.children[0] as THREE.Mesh).material).toBe((b.children[0] as THREE.Mesh).material);
    expect((a.material as THREE.MeshBasicMaterial).color.getHex()).toBe(GUNMAN.cyberrifle.tracer.color);
    expect((a.material as THREE.MeshBasicMaterial).opacity).toBe(1); // núcleo, como antes
    expect(((a.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity).toBe(0.28); // halo, como antes
    w.stop();
  });
  it("otro color de perfil → otra pareja compartida (la clave de la caché es el color, no la geometría)", () => {
    const w = arena(new THREE.Vector3(0, 0, 30));
    const rifle = trazadora(w, "cyberrifle"), elite = trazadora(w, "cyberelite");
    expect(elite.material).not.toBe(rifle.material); // 0xffe08a dorada ≠ 0xd8f6ff blanco-azulada
    expect((elite.material as THREE.MeshBasicMaterial).color.getHex()).toBe(GUNMAN.cyberelite.tracer.color);
    w.stop();
  });
  it("disposeLoose al retirar las trazadoras NO libera el material compartido; el siguiente disparo reusa la instancia", () => {
    const w = arena(new THREE.Vector3(0, 0, 30));
    const a = trazadora(w, "cyberrifle"), b = trazadora(w, "cyberrifle");
    const mat = a.material as THREE.MeshBasicMaterial;
    let disposed = 0;
    mat.addEventListener("dispose", () => { disposed++; });
    expect(b.material).toBe(mat);
    w.stop(); // retirará todas las trazadoras con disposeLoose (waves.ts, stop)
    expect(disposed).toBe(0);
    const w2 = arena(new THREE.Vector3(0, 0, 30));
    const c = trazadora(w2, "cyberrifle");
    expect(c.material).toBe(mat); // misma instancia de la caché, sin copia nueva
    w2.stop();
    expect(disposed).toBe(0);
  });
});