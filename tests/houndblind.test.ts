// Sabueso blindado (variante de sabueso, oleadas): aviso agachado con glow, embestida en recta a 4,2× su velocidad,
// un solo golpe fuerte con empuje al contacto, choque contra pared o recta agotada = aturdido, enfriamiento y
// sustitución sin sumar sabuesos. El sabueso normal conserva su salto y su persecución.
import "./cortesdom";
import * as THREE from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import data from "../src/data/waves.json";
import { HOUNDBLIND, KINDS, type Dummy } from "../src/game/dummies";
import { FOE_VOICES } from "../src/game/foedefs";
import { familia } from "../src/game/facciones";
import { hasKey } from "../src/i18n";
import { setBlockers } from "../src/game/projblock";
import { Waves, extraWave, type WaveEvents } from "../src/game/waves";

const box = (x: number, z: number, w: number, h: number, d: number) => new THREE.Box3(new THREE.Vector3(x - w / 2, 0, z - d / 2), new THREE.Vector3(x + w / 2, h, z + d / 2));
const cam = new THREE.PerspectiveCamera(), DT = 1 / 60;

function arena(player: THREE.Vector3) {
  const scene = new THREE.Scene(), onPlayerHit = vi.fn(), onWarn = vi.fn(), onCqc = vi.fn(), ev = { onWaveEnd() {}, onAllDone() {}, onPlayerHit, onWarn, onCqc } as unknown as WaveEvents;
  const w = new Waves(scene, [], { appendChild: () => {} } as unknown as HTMLElement, () => player, () => {}, ev);
  return { w, onPlayerHit, onWarn, onCqc };
}
const step = (a: ReturnType<typeof arena>, d: Dummy, n: number, each?: (t: number) => void) => {
  for (let i = 0; i < n; i++) { d.update(DT, cam, 800, 600); a.w.update(DT); each?.((i + 1) * DT); }
};
afterEach(() => { setBlockers([]); });

describe("sabueso blindado: ficha y sonido reutilizados del sabueso", () => {
  it("mismo cuerpo y galope, algo más de vida y de daño, voz y familia de máquina, textos es/en", () => {
    expect(KINDS.houndblind.shape).toBe("hound");
    expect(KINDS.houndblind.cy).toBe(KINDS.hound.cy); expect(KINDS.houndblind.top).toBe(KINDS.hound.top);
    expect(KINDS.houndblind.health).toBeGreaterThan(KINDS.hound.health);
    expect((data.speed as Record<string, number>).houndblind).toBe((data.speed as Record<string, number>).hound);
    expect((data.damage as Record<string, number>).houndblind).toBeGreaterThan((data.damage as Record<string, number>).hound);
    expect(FOE_VOICES.houndblind).toEqual(FOE_VOICES.hound);
    expect(familia("houndblind")).toBe("maquina");
    for (const l of ["es", "en"] as const) expect(hasKey(l, "dummy.houndblind"), l).toBe(true);
  });
});

describe("sabueso blindado: aviso, embestida recta y golpe único con empuje", () => {
  it("avisa 0,6 s agachado, embiste en recta a 4,2× y al contacto pega una vez (18) con empuje", () => {
    setBlockers([]);
    const player = new THREE.Vector3(0, 0, 22), a = arena(player), d = a.w.spawnAt("houndblind", new THREE.Vector3(0, 0, 0));
    const pos = () => d.group.position.clone(); let tWarn = -1, tMove = -1, tHit = -1, vMax = 0, prev = pos(), prevDir: THREE.Vector3 | null = null, maxTurn = 0, hitsAtHit = -1;
    for (let i = 0; i < 5 * 60 && tHit < 0; i++) {
      const t = (i + 1) * DT; d.update(DT, cam, 800, 600); a.w.update(DT);
      const p = pos(), dp = p.clone().sub(prev), speed = dp.length() / DT;
      if (tWarn < 0 && a.onWarn.mock.calls.length) tWarn = t;
      if (tWarn >= 0 && tMove < 0 && speed > 1) tMove = t;
      if (tMove >= 0) {
        if (speed > 5) { vMax = Math.max(vMax, speed); const dir = dp.clone().normalize(); if (prevDir) maxTurn = Math.max(maxTurn, prevDir.angleTo(dir)); prevDir = dir; }
        if (a.onPlayerHit.mock.calls.length) { tHit = t; hitsAtHit = a.onPlayerHit.mock.calls.length; }
      }
      prev = p;
    }
    expect(tWarn).toBeGreaterThan(0);
    expect(a.onWarn.mock.calls[0][0]).toBe("charge"); expect(a.onWarn.mock.calls[0][2]).toBeCloseTo(HOUNDBLIND.wind, 5); expect(a.onWarn.mock.calls[0][3]).toBe(true);
    expect(tMove - tWarn).toBeGreaterThan(0.54); expect(tMove - tWarn).toBeLessThan(0.66); // (agachado ~0,6 s antes de salir)
    expect(tHit).toBeGreaterThan(tMove);
    expect(vMax).toBeCloseTo(HOUNDBLIND.speedK * (data.speed as Record<string, number>).houndblind, 0); // (~23,5 m/s = 4,2 × 5,6)
    expect(maxTurn).toBeLessThan(1e-3); // (recta: la dirección no cambia durante la embestida)
    expect(hitsAtHit).toBe(1);
    expect(a.onPlayerHit.mock.calls[0][0]).toBe((data.damage as Record<string, number>).houndblind);
    // (empuje por el perfil ya cableado en main.ts: onCqc de breacher)
    expect(a.onCqc).toHaveBeenCalledTimes(1);
    expect(a.onCqc.mock.calls[0][0]).toBe("cyberbreacher"); expect(a.onCqc.mock.calls[0][1]).toBe("toca"); expect(a.onCqc.mock.calls[0][2]).toBe(d); expect(a.onCqc.mock.calls[0][3]).toBe(true);
    // (un solo golpe al contacto, no daño continuo: en la recuperación inmediata no vuelve a pegar)
    step(a, d, 45);
    expect(a.onPlayerHit).toHaveBeenCalledTimes(1);
    a.w.stop();
  });
});

describe("sabueso blindado: esquiva, choque con pared, recta agotada y enfriamiento", () => {
  it("si se esquiva y choca contra una pared: no la atraviesa ni queda incrustado, se para y queda aturdido", () => {
    setBlockers([]);
    const player = new THREE.Vector3(0, 0, 22), a = arena(player), d = a.w.spawnAt("houndblind", new THREE.Vector3(0, 0, 0));
    const wall = box(0, 18, 16, 3, 0.4), r = 0.32;
    const pos = () => d.group.position.clone(); let prev = pos(), dodged = false, crashedAt = -1, prevSpeed = 0, movedAfterCrash = 0, inside = false, maxZ = -1e9, still = 0, stillAfter = 0;
    step(a, d, 330, (t) => { // (5,5 s: embestida + aturdimiento y el arranque de la persecución, aún lejos del jugador)
      const p = pos(), speed = p.distanceTo(prev) / DT;
      if (!dodged && a.onWarn.mock.calls.length) { dodged = true; player.set(10, 0, 22); setBlockers([wall]); } // (esquiva lateral al arrancar el aviso)
      if (dodged) {
        if (p.x > wall.min.x - r && p.x < wall.max.x + r && p.z > wall.min.z - r && p.z < wall.max.z + r) inside = true;
        if (crashedAt < 0) { maxZ = Math.max(maxZ, p.z); if (prevSpeed > 5 && speed < 0.05) crashedAt = t; } // (solo durante la embestida)
        if (crashedAt >= 0) { if (speed < 1e-6) still++; else { if (still > 60) stillAfter = still; } movedAfterCrash = Math.max(movedAfterCrash, p.distanceTo(prev) / DT); }
      }
      prev = p; prevSpeed = speed;
    });
    expect(dodged).toBe(true);
    expect(inside).toBe(false); // (nunca entra en la caja ensanchada por su radio)
    expect(maxZ).toBeLessThan(wall.min.z - r); // (se queda en la cara de fuera)
    expect(crashedAt).toBeGreaterThan(0);
    expect(still).toBeGreaterThan(75); // (> 1,25 s quieto: aturdido ~1,5 s)
    expect(stillAfter).toBeGreaterThan(60); // (después reanuda la persecución)
    expect(a.onPlayerHit).not.toHaveBeenCalled();
    expect(a.onCqc).not.toHaveBeenCalled();
    a.w.stop();
  });

  it("con dt grande (0,05 s: ~1,18 m por fotograma) no atraviesa un muro fino (0,3 m): choca y se aturde", () => {
    // Se prueban varios centros del muro a lo largo de la recta: sin subdividir, la fase de los fotogramas deja
    // posiciones en las que el punto final salta de un lado al otro del muro; con subpasos de 0,25 m siempre choca.
    const bigDt = 0.05, r = 0.32;
    for (let k = 0; k < 13; k++) {
      setBlockers([]);
      const zc = 16.5 + k * 0.15, wall = box(0, zc, 16, 3, 0.3), player = new THREE.Vector3(0, 0, 22), a = arena(player), d = a.w.spawnAt("houndblind", new THREE.Vector3(0, 0, 0));
      let dodged = false, crashed = false, fastSeen = false, inside = false, maxZ = -1e9, zStop = 0, prev = d.group.position.clone();
      for (let i = 0; i < 90 && !crashed; i++) {
        d.update(bigDt, cam, 800, 600); a.w.update(bigDt);
        if (!dodged && a.onWarn.mock.calls.length) { dodged = true; player.set(10, 0, 22); setBlockers([wall]); } // (esquiva lateral al arrancar el aviso)
        if (!dodged) { prev.copy(d.group.position); continue; }
        const p = d.group.position;
        if (p.distanceTo(prev) / bigDt > 10) fastSeen = true; // (ya estaba embistiendo a ~23,5 m/s)
        if (p.x > wall.min.x - r && p.x < wall.max.x + r && p.z > wall.min.z - r && p.z < wall.max.z + r) inside = true;
        maxZ = Math.max(maxZ, p.z);
        // (al chocar en un subpaso se para con el aturdimiento recién puesto y se queda en la cara de fuera)
        if (fastSeen && (d as unknown as { stunT: number }).stunT > 1.3) { crashed = true; zStop = p.z; }
        prev.copy(p);
      }
      expect(dodged, `muro z=${zc}`).toBe(true);
      expect(crashed, `muro z=${zc}`).toBe(true);
      expect(inside, `muro z=${zc}`).toBe(false);
      expect(maxZ, `muro z=${zc}`).toBeLessThan(wall.min.z - r + 1e-6); // (nunca aparece al otro lado)
      // (aturdido: sigue quieto durante los 0,4 s siguientes del aturdimiento de 1,5 s)
      for (let i = 0; i < 24; i++) { d.update(DT, cam, 800, 600); a.w.update(DT); }
      expect(d.group.position.z, `muro z=${zc}`).toBeCloseTo(zStop, 8);
      expect(a.onPlayerHit).not.toHaveBeenCalled();
      a.w.stop();
    }
  });

  it("si se esquiva en campo abierto agota su recta (10 m), se aturde, y espera el enfriamiento antes de la siguiente embestida", () => {
    setBlockers([]);
    const player = new THREE.Vector3(0, 0, 6), a = arena(player), d = a.w.spawnAt("houndblind", new THREE.Vector3(0, 0, 0));
    const pos = () => d.group.position.clone(); const warns: number[] = []; let prev = pos(), chargeStart: THREE.Vector3 | null = null, chargeEnd: THREE.Vector3 | null = null, prevSpeed = 0, still = 0;
    step(a, d, 10 * 60, (t) => {
      // (jugador a 6 m por delante: siempre fuera de alcance, la embestida pasa de largo y se agota)
      player.copy(d.group.position).add(new THREE.Vector3(0, 0, 6));
      const p = pos(), speed = p.distanceTo(prev) / DT;
      if (a.onWarn.mock.calls.length > warns.length) { warns.push(t); if (warns.length === 1) chargeStart = p.clone(); }
      if (warns.length === 1 && chargeStart && !chargeEnd && speed > 5) prevSpeed = speed;
      if (warns.length === 1 && chargeStart && !chargeEnd && prevSpeed > 5 && speed < 1e-6) chargeEnd = p.clone();
      if (chargeEnd && still >= 0 && still < 1000 && speed < 1e-6) still++;
      prev = p;
    });
    expect(warns.length).toBeGreaterThanOrEqual(2);
    expect(chargeStart && chargeEnd).toBeTruthy();
    expect(chargeEnd!.distanceTo(chargeStart!)).toBeCloseTo(HOUNDBLIND.dist, 1); // (~10 m de recta)
    expect(still).toBeGreaterThan(75); // (se aturde al agotar la recta; el contador incluye el enfriamiento)
    // (entre el 1.º y el 2.º aviso pasa la embestida, el aturdimiento y el enfriamiento; nunca embiste en bucle)
    expect(warns[1] - warns[0]).toBeGreaterThan(HOUNDBLIND.cd + HOUNDBLIND.stun - 1.0);
    expect(warns[1] - warns[0]).toBeLessThan(HOUNDBLIND.cd + HOUNDBLIND.stun + 1.5);
    expect(a.onPlayerHit).not.toHaveBeenCalled();
    a.w.stop();
  });
});

describe("sabueso blindado: dosificación en oleadas generadas y sabueso normal intacto", () => {
  it("sustituye a uno de cada tres sabuesos sin sumar sabuesos extra ni romper conteos no decrecientes", () => {
    const old = (n: number) => 2 + Math.floor(n / 2);
    let blindWaves = 0, houndWaves = 0;
    for (let n = 1; n <= 60; n++) {
      const wave = n + data.waves.length, comp = extraWave(n, wave);
      if (wave % data.bossEvery === 0) { expect(comp.houndblind).toBeUndefined(); continue; }
      const h = old(n), hb = comp.houndblind ?? 0, ho = comp.hound ?? 0;
      expect(ho + hb, `generada n=${n}`).toBe(h); // (nunca suma: mismo total de sabuesos que antes)
      expect(hb, `generada n=${n}`).toBe(Math.floor(h / 3));
      expect(ho).toBeGreaterThanOrEqual(hb);
      if (h) houndWaves++; if (hb) blindWaves++;
      for (const [k, c] of Object.entries(comp)) expect(c, `n=${n}: ${k}`).toBeGreaterThan(0);
    }
    expect(blindWaves).toBeGreaterThan(0); expect(blindWaves).toBeLessThan(houndWaves);
    expect(extraWave(2, 7).houndblind).toBe(1); expect(extraWave(2, 7).hound).toBe(2); // (primera generada con blindado: 3 → 2 + 1)
    expect(extraWave(1, 6).houndblind).toBeUndefined(); expect(extraWave(1, 6).hound).toBe(2);
  });

  it("el sabueso normal sigue con su ficha y su salto (sin blindado en su lógica)", () => {
    expect(KINDS.hound.health).toBe(340); expect(KINDS.hound.level).toBe(12);
    expect(KINDS.houndblind.health).toBeGreaterThan(KINDS.hound.health);
    setBlockers([]);
    const player = new THREE.Vector3(0, 0, 20), a = arena(player), d = a.w.spawnAt("hound", new THREE.Vector3(0, 0, 0));
    let sawLeap = false, prev = d.group.position.clone();
    step(a, d, 5 * 60, () => { const sp = d.group.position.distanceTo(prev) / DT; if (sp > 12) sawLeap = true; prev = d.group.position.clone(); });
    expect(sawLeap).toBe(true); // (4,2 × 5,6 ≈ 23,5 m/s en el salto normal)
    expect(a.onWarn.mock.calls.every((c) => c[0] === "melee")).toBe(true); // (su aviso es el mordisco, no la carga del blindado)
    a.w.stop();
  });
});
