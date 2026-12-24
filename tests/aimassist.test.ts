// Apuntado con mando: respuesta del stick, reglas de la ayuda y jugador simulado (tiempo hasta el blanco y tiempo sobre él).
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { ASSIST, AimAssist, AimGuide, HALO, LookStick, lookCurve, radialStick, wrap, type AimBody, type AimTarget, type AssistLevel } from "../src/game/aimassist";
import { stick } from "../src/game/input";

const DT = 1 / 60, G = Math.PI / 180;
const target = (o: Partial<AimTarget> = {}): AimTarget => ({ id: 1, yaw: 0, pitch: 0, w: 0.016, h: 0.028, dist: 15, ...o });
const input = (o: object) => ({ dt: DT, yaw: 0, pitch: 0, lookX: 0, lookY: 0, n: 0, move: 0, aim: false, aimT: 0, tune: ASSIST.normal, targets: [target()], visible: () => true, ...o });

describe("stick de mirar", () => {
  it("la zona muerta es redonda: la diagonal conserva su dirección", () => {
    const s = radialStick(0.3, 0.12, 0.16); expect(Math.atan2(s.y, s.x)).toBeCloseTo(Math.atan2(0.12, 0.3), 10);
    expect(stick(0.12, 1, 0.16)).toBe(0); // (por ejes, el corto se perdía)
    expect(radialStick(0.1, 0.1, 0.16).n).toBe(0); expect(radialStick(0.96, 0, 0.16).n).toBe(1); expect(radialStick(0.75, 0.75, 0.16).n).toBe(1);
    expect(radialStick(0, 0, 0)).toEqual({ x: 0, y: 0, n: 0 });
  });
  it("la curva siempre sube, responde al principio y acaba en 1", () => {
    for (let n = 0; n < 1; n += 0.02) expect(lookCurve(n + 0.02)).toBeGreaterThan(lookCurve(n));
    expect(lookCurve(1)).toBeCloseTo(1); expect(lookCurve(0.1)).toBeGreaterThan(3 * Math.pow(0.1, 2.2));
  });
  it("a fondo acelera poco a poco, y no si no hay sitio", () => {
    const s = new LookStick(); expect(s.read(1, 0, 0.16, DT).x).toBeCloseTo(1); let v = 0; for (let i = 0; i < 40; i++) v = s.read(1, 0, 0.16, DT).x; expect(v).toBeCloseTo(1.55, 2);
    expect(s.read(0.5, 0, 0.16, DT).x).toBeLessThan(0.5); for (let i = 0; i < 40; i++) v = s.read(1, 0, 0.16, DT, 0).x; expect(v).toBeCloseTo(1);
  });
});

describe("reglas de la ayuda", () => {
  it("sin ayuda no hace nada", () => {
    const a = new AimAssist(); for (let i = 0; i < 20; i++) expect(a.step(input({ tune: ASSIST.off, aim: true, n: 0.4, lookX: 0.4, yaw: 0.03 }))).toEqual({ scale: 1, yaw: 0, pitch: 0, id: -1 });
  });
  it("frena más cuanto más cerca y suelta al marcharse", () => {
    const at = (yaw: number, lookX: number, n: number) => { const a = new AimAssist(); let s = 1; for (let i = 0; i < 30; i++) s = a.step(input({ yaw, lookX, n })).scale; return s; };
    expect(at(0, 0.3, 0.3)).toBeCloseTo(1 - ASSIST.normal.slow, 2);
    expect(at(0.03, 0.3, 0.3)).toBeGreaterThan(at(0, 0.3, 0.3)); expect(at(0.016 + HALO + 0.01, 0.3, 0.3)).toBe(1);
    // (mira a la izquierda del enemigo —guiñada positiva—: a la derecha se vuelve a él, a la izquierda se va)
    expect(at(0.02, -0.7, 0.7)).toBeGreaterThan(at(0.02, 0.7, 0.7));
  });
  it("sigue al enemigo solo si el jugador mueve algo, nunca del todo, y no contra él", () => {
    const follow = (o: object) => { const a = new AimAssist(); let y = 0, sum = 0; for (let i = 0; i < 30; i++) { y += 0.3 * DT; const r = a.step(input({ yaw: y, targets: [target({ yaw: y })], ...o })); sum += r.yaw; } return sum / (0.3 * DT * 29); };
    expect(follow({})).toBe(0);
    const k = follow({ move: 1 }); expect(k).toBeGreaterThan(0.25); expect(k).toBeLessThan(0.75);
    expect(follow({ n: 0.6, lookX: 0.6 })).toBeLessThan(0.02); // (el enemigo va a la izquierda y el jugador empuja a la derecha)
  });
  it("tira al empezar a apuntar, se queda dentro del cuerpo y se calla con el stick en contra", () => {
    const go = (o: object) => { const a = new AimAssist(); a.step(input({ yaw: 0.07 })); let y = 0.07; for (let i = 0; i < 40; i++) y += a.step(input({ yaw: y, aim: true, ...o })).yaw; return y; };
    expect(Math.abs(go({}))).toBeLessThan(0.016); expect(go({})).toBeGreaterThan(0.004); // (no clava el centro)
    expect(go({ lookX: -0.6, n: 0.6 })).toBeCloseTo(0.07, 3);
    const lejos = new AimAssist(); lejos.step(input({ yaw: 0.2 })); expect(lejos.step(input({ yaw: 0.2, aim: true })).yaw).toBe(0);
  });
  it("con apuntar mantenido no vuelve a tirar", () => {
    const a = new AimAssist(); for (let i = 0; i < 40; i++) a.step(input({ yaw: 0.5, aim: true }));
    expect(a.step(input({ yaw: 0.05, aim: true })).yaw).toBe(0);
  });
  it("tapado no ayuda, y elige al que se ve", () => {
    const a = new AimAssist(), ts = [target({ id: 1 }), target({ id: 2, yaw: 0.03 })];
    expect(a.step(input({ targets: ts, visible: () => false })).id).toBe(-1); expect(a.step(input({ targets: ts, visible: (id: number) => id === 2 })).id).toBe(2);
  });
});

describe("puente con el nivel", () => {
  const body = (num: number, x: number, z: number, o: object = {}): AimBody => ({ num, alive: true, ally: false, group: { visible: true, position: new THREE.Vector3(x, 0, z) }, center: new THREE.Vector3(x, 1.4, z), kind: {}, ...o });
  const step = (g: AimGuide, bodies: AimBody[], level: AssistLevel = "normal") => g.step({ dt: DT, eye: new THREE.Vector3(0, 1.65, 0), yaw: 0, pitch: -0.02, bodies, level, amount: 1, lookX: 0, lookY: 0, n: 0, move: 1, aim: false, aimT: 0 });
  it("nunca a través de una pared, ni a aliados, muertos u ocultos", () => {
    const wall = new THREE.Box3(new THREE.Vector3(-2, 0, -6), new THREE.Vector3(2, 3, -5.8)), low = new THREE.Box3(new THREE.Vector3(-2, 0, -6), new THREE.Vector3(2, 1.4, -5.8));
    expect(step(new AimGuide(() => []), [body(1, 0, -12)]).id).toBe(1);
    expect(step(new AimGuide(() => [wall]), [body(1, 0, -12)]).id).toBe(-1);
    expect(step(new AimGuide(() => [low]), [body(1, 0, -12)]).id).toBe(1); // (asoma la cabeza por encima de la cobertura)
    for (const o of [{ ally: true }, { alive: false }, { group: { visible: false, position: new THREE.Vector3(0, 0, -12) } }]) expect(step(new AimGuide(() => []), [body(1, 0, -12, o)]).id).toBe(-1);
  });
  it("con treinta enemigos no pasa de una comprobación de pared por fotograma", () => {
    const g = new AimGuide(() => []), all = Array.from({ length: 30 }, (_, i) => body(i + 1, (i - 15) * 0.05, -12));
    for (let i = 0; i < 120; i++) step(g, all); expect(g.tests).toBeLessThanOrEqual(60);
  });
});

// ---------- Jugador simulado ----------
// Ve la pantalla con 0,2 s de retraso, estima hacia dónde se mueve el blanco (acierta un 75 %) y pide un giro: esa
// velocidad más una corrección proporcional al error. Lo traduce a inclinación conociendo la curva de su stick (con un error
// de pulso del 20 % que cambia despacio), el pulgar recorre como mucho 6 unidades por segundo y tiembla. A cada sistema se
// le deja su mejor corrección: se prueban varias y vale la mejor (una persona se adapta a su mando).
type Sys = "antes" | AssistLevel;
const RATE = 3.2, DEAD = 0.16, LAG = 12;
/** Inclinación que da ese giro (fracción de la velocidad máxima) en cada curva. */
const tilt = (v: number, curve: (n: number) => number, edge: number) => { if (v < 0.002) return 0; let a = 0, b = 1; for (let i = 0; i < 20; i++) { const m = (a + b) / 2; if (curve(m) < v) a = m; else b = m; } return DEAD + a * (edge - DEAD); };
const OLD = (n: number) => Math.pow(n, 2.2);
function sim(sys: Sys, gain: number, seed: number, o: { from: [number, number]; dist: number; speed: number; ads: boolean; secs: number }) {
  let r = seed * 7919 + 13; const rnd = () => { r = (r * 1103515245 + 12345) & 0x7fffffff; return r / 0x7fffffff; };
  let yaw = o.from[0], pitch = o.from[1], sx = 0, sy = 0, tx = 0, dir = rnd() < 0.5 ? 1 : -1, turn = 0.8 + rnd(), on = 0, first = -1, pulse = 1, free = 1, shakeX = 0, shakeY = 0, iy = 0;
  const a = new AimAssist(), ls = new LookStick(), seen: { ey: number; ep: number; ty: number }[] = [], w = Math.atan(0.24 / o.dist), h = Math.atan(0.42 / o.dist), frames = Math.round(o.secs / DT), zoom = o.ads ? 1 / 1.5 : 1;
  for (let i = 0; i < frames; i++) {
    turn -= DT; if (turn < 0) { dir = -dir; turn = 0.8 + rnd() * 1.2; } tx += dir * o.speed * DT;
    const ty = Math.atan2(tx, o.dist); seen.push({ ey: wrap(ty - yaw), ep: -pitch, ty });
    const s = seen[Math.max(0, seen.length - 1 - LAG)], s0 = seen[Math.max(0, seen.length - 1 - LAG - 6)], vel = seen.length > LAG + 6 ? ((s.ty - s0.ty) / (6 * DT)) * 0.75 : 0;
    if (i % 15 === 0) pulse = 0.8 + rnd() * 0.4;
    const calm = Math.abs(s.ey) < w * 0.5 && Math.abs(s.ep) < h * 0.5 ? 0.3 : 1; // (encima del blanco no corrige de más)
    iy = Math.abs(s.ey) < 0.12 ? Math.max(-0.6, Math.min(0.6, iy + s.ey * gain * 0.6 * DT)) : 0; // (si se queda corto o largo, va corrigiendo el pulso)
    const wy = -(gain * s.ey * calm + vel + iy) * pulse, wp = -(gain * s.ep * calm) * pulse, lim = 6 * DT;
    let gx: number, gy: number;
    if (sys === "antes") { gx = Math.sign(wy) * tilt(Math.min(1, Math.abs(wy) / (RATE * zoom)), OLD, 1); gy = Math.sign(wp) * tilt(Math.min(1, Math.abs(wp) / (RATE * 0.75 * zoom)), OLD, 1); }
    else { const vx = wy / (RATE * zoom), vy = wp / (RATE * 0.75 * zoom), v = Math.hypot(vx, vy), t = tilt(Math.min(1, v), lookCurve, 0.96); gx = v ? (vx / v) * t : 0; gy = v ? (vy / v) * t : 0; }
    sx += Math.max(-lim, Math.min(lim, gx - sx)); sy += Math.max(-lim, Math.min(lim, gy - sy));
    shakeX += (rnd() - 0.5) * 0.02 - shakeX * 0.2; shakeY += (rnd() - 0.5) * 0.02 - shakeY * 0.2;
    const m = Math.max(1, Math.hypot(sx, sy)), px = sx / m + shakeX, py = sy / m + shakeY;
    if (sys === "antes") {
      // Como estaba: zona muerta por eje, potencia 2,2 y freno fijo (0,45) con la mira cerca del centro del cuerpo
      const k = Math.hypot(wrap(ty - yaw), pitch) < Math.max(0.03, 0.6 / o.dist) ? 0.45 : 1;
      yaw -= stick(px, 2.2, DEAD) * RATE * k * zoom * DT; pitch -= stick(py, 2.2, DEAD) * RATE * 0.75 * k * zoom * DT;
    } else {
      const v = ls.read(px, py, DEAD, DT, free);
      const q = a.step({ dt: DT, yaw, pitch, lookX: v.x, lookY: -v.y, n: v.n, move: 0, aim: o.ads && i > 0, aimT: o.ads ? Math.min(1, i / 12) : 0, tune: ASSIST[sys], targets: [{ id: 1, yaw: ty, pitch: 0, w, h, dist: o.dist }], visible: () => true });
      free = q.id >= 0 || o.ads ? 0 : 1;
      yaw += q.yaw - v.x * RATE * q.scale * zoom * DT; pitch += q.pitch - v.y * RATE * 0.75 * q.scale * zoom * DT;
    }
    const inside = Math.abs(wrap(ty - yaw)) < w && Math.abs(pitch) < h;
    if (inside && first < 0) first = i * DT; if (first >= 0 && inside) on++;
  }
  return { first: first < 0 ? o.secs : first, on: first < 0 ? 0 : on / (frames - Math.round(first / DT)) };
}
function best(sys: Sys, o: Omit<Parameters<typeof sim>[3], "from">, deg: number) {
  let top = { first: 9, on: 0, score: -9 };
  for (const gain of [1, 1.6, 2.4, 3.4, 4.6, 6]) {
    let first = 0, on = 0; const N = 40;
    for (let k = 0; k < N; k++) { const an = (k / N) * Math.PI * 2, q = sim(sys, gain, k + 1, { ...o, from: [Math.cos(an) * deg * G, Math.sin(an) * deg * G * 0.35] }); first += q.first / N; on += q.on / N; }
    const score = on - first * 0.5; if (score > top.score) top = { first, on, score };
  }
  return { ms: Math.round(top.first * 1000), pct: Math.round(top.on * 100) };
}

describe("jugador simulado", () => {
  const CASES = { "cadera, 12 m, quieto, a 25°": [{ dist: 12, speed: 0, ads: false, secs: 3 }, 25], "cadera, 12 m, 2,5 m/s, a 15°": [{ dist: 12, speed: 2.5, ads: false, secs: 5 }, 15], "apuntando, 20 m, 2,5 m/s, a 5°": [{ dist: 20, speed: 2.5, ads: true, secs: 5 }, 5], "apuntando, 30 m, 3,5 m/s, a 4°": [{ dist: 30, speed: 3.5, ads: true, secs: 5 }, 4] } as const;
  const table = Object.fromEntries(Object.entries(CASES).map(([name, [o, deg]]) => [name, Object.fromEntries((["antes", "off", "soft", "normal", "strong"] as Sys[]).map((s) => [s, best(s, o, deg)]))])) as Record<string, Record<Sys, { ms: number; pct: number }>>;
  it("llega antes al blanco y se mantiene más tiempo encima", () => {
    console.table(Object.fromEntries(Object.entries(table).map(([n, r]) => [n, Object.fromEntries(Object.entries(r).map(([s, v]) => [s, `${v.ms} ms · ${v.pct} %`]))])));
    for (const r of Object.values(table)) { expect(r.normal.ms).toBeLessThan(r.antes.ms); expect(r.normal.pct).toBeGreaterThanOrEqual(Math.min(90, r.antes.pct)); }
    for (const r of Object.values(table).slice(1)) expect(r.normal.pct).toBeGreaterThan(r.antes.pct * 1.5); // (blanco en movimiento)
  });
  it("cada nivel ayuda más que el anterior, sin apuntar solo", () => {
    for (const r of Object.values(table).slice(1)) { expect(r.strong.pct).toBeGreaterThanOrEqual(r.normal.pct); expect(r.normal.pct).toBeGreaterThanOrEqual(r.soft.pct); expect(r.normal.pct).toBeGreaterThan(r.off.pct); expect(r.strong.pct).toBeLessThan(97); }
  });
});
