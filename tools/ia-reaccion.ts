// Reacción/avisos enemigos: mide SOLO lo declarado en enemyai.ts (WARN_MIN, ALERT_SECONDS, fases,
// radios) y la cadena compuesta del llamador (dummies.ts:2104 meleeWind || shotWind || robotWind,
// con meleeWind exigiendo modelo GLB humanoide en dummies.ts:1491). KINDS + ranged de waves.json
// dan el `range` real de cada tipo (waves.ts:228). Excluye los sin aviso por diseño ya declarados:
// roller (pitido), medic/repairer (curan), pylon/coremod/core (sin ataque de persecución vía chase)
// y el francotirador (láser de 1,2 s en waves.ts:405, lo cumple el llamador).
// Uso: npx vite-node tools/ia-reaccion.ts [semillas=2000] [desde=1]
import "../tests/fakedom";
import data from "../src/data/waves.json";
import { KINDS } from "../src/game/dummies";
import {
  ALERT_SECONDS, KNOCKDOWN, MELEE_MAX_DY, WARN_MIN, alertGain, alertPose, chargeLevel, flankPoint,
  knockPose, meleeReach, meleeWindOf, pickHealTarget, pounceState, robotWind, rollerBeep, separation, shotWind,
} from "../src/game/enemyai";

const nums = process.argv.slice(2).filter((a) => /^\d+$/.test(a));
const N = Number(nums[0] ?? 2000), FROM = Number(nums[1] ?? 1);
const rng = (s: number) => () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
const SIN_AVISO = /^(pylon|medic|repairer|roller|coremod|core|nodule|condenser|overcharge)$/;
const ranged = data.ranged as Record<string, { range: number }>;
const damage = data.damage as Record<string, number>;
const attackers = Object.keys(damage).filter((k) => KINDS[k] && !SIN_AVISO.test(k) && KINDS[k].key !== "sniper");
const rangeStat = (k: string) => ranged[k]?.range ?? (KINDS[k].shape === "roller" ? 1.4 : KINDS[k].shape === "hound" ? 2.1 : data.attackRange);
// Cadena tal cual dummies.ts:2104 (+1491): mismo orden y mismas puertas.
const cadena = (key: string, modelHumanoid: boolean) => {
  const kind = KINDS[key], r = rangeStat(key), heals = key === "medic" || key === "repairer";
  const melee = modelHumanoid && !kind.gun && r <= 2.6 ? meleeWindOf(key) : 0;
  return melee || shotWind(kind.shape, kind.gun, r) || (heals ? 0 : robotWind(kind.shape));
};

type Cat = "avisoCadena" | "shotWind" | "meleeRobotWind" | "alerta" | "pounce" | "carga" | "flanco" | "cura" | "separacion" | "alcance" | "pitido" | "derribo";
const cats: Cat[] = ["avisoCadena", "shotWind", "meleeRobotWind", "alerta", "pounce", "carga", "flanco", "cura", "separacion", "alcance", "pitido", "derribo"];
const bad: Record<Cat, number> = Object.fromEntries(cats.map((c) => [c, 0])) as Record<Cat, number>;
const att: Record<Cat, number> = Object.fromEntries(cats.map((c) => [c, 0])) as Record<Cat, number>;
const ej: Partial<Record<Cat, string[]>> = {};
const mark = (c: Cat, s: string, fail: boolean) => { att[c]++; if (fail) { bad[c]++; (ej[c] ??= []).length < 5 && ej[c]!.push(s); } };

for (let seed = FROM; seed < FROM + N; seed++) {
  const r = rng(seed * 2654435761 >>> 0);
  // Cadena de aviso por tipo real, con y sin modelo humanoide (reserva de primitivas hasta que llega el GLB).
  for (const k of attackers) {
    const human = !KINDS[k].shape || KINDS[k].shape === "humanoid";
    for (const mh of human ? [true, false] : [false]) mark("avisoCadena", `${k} mh=${mh} r=${rangeStat(k)}`, cadena(k, mh) < WARN_MIN - 1e-9);
  }
  for (let i = 0; i < 4; i++) {
    // shotWind: a distancia humanoide sin francotirador = 0,38; robot o sniper = 0 (su aviso es otro).
    const shapes = [undefined, "humanoid", "drone", "hound", "spider", "turret", "roller", "mech"];
    const shape = shapes[Math.floor(r() * shapes.length)], gun = [undefined, "rifle", "pistol", "sniper"][Math.floor(r() * 4)];
    const range = 2.7 + r() * 40, w = shotWind(shape, gun, range);
    mark("shotWind", `${shape}/${gun}@${range.toFixed(1)}=${w}`, (shape && shape !== "humanoid" ? w === 0 : gun === "sniper" ? w === 0 : w === 0.38) === false);
    // meleeWindOf / robotWind nunca por debajo de WARN_MIN en los tipos declarados.
    const keys = ["large", "sturdy", "boss", "warden", "guardian", "small", "glitch", "elite", "commander", "basic", "caster"];
    const mw = meleeWindOf(keys[Math.floor(r() * keys.length)]);
    const rw = robotWind(["sentinel", "gunroller", "bomber", "mech", "drone", "turret", "spider", "hound", "swarmling"][Math.floor(r() * 9)]);
    mark("meleeRobotWind", `mw=${mw} rw=${rw}`, mw < WARN_MIN - 1e-9 || rw < WARN_MIN - 1e-9);
    // Alerta: exactamente ALERT_SECONDS en el flanco de subida con cool<=0; 0 en todo lo demás.
    const prev = r() < 0.5, seen = r() < 0.5, cool = [0, -0.1, 0.1, 3][Math.floor(r() * 4)];
    const ag = alertGain(prev, seen, cool), want = seen && !prev && cool <= 0 ? ALERT_SECONDS : 0;
    const pose = alertPose([0, 0.3, 0.15, -0.1, 0.31][Math.floor(r() * 5)]);
    mark("alerta", `prev=${prev} seen=${seen} cool=${cool} ag=${ag}`, ag !== want || pose < 0 || pose > 1);
    // Salto: agachado [0,0.38), salto [0.38,0.76), nada fuera.
    const t = -0.2 + r() * 1.4, ps = pounceState(t);
    mark("pounce", `t=${t.toFixed(3)} ${ps.phase}`, (t < 0 ? ps.phase === "none" : t < 0.38 ? ps.phase === "crouch" : t < 0.76 ? ps.phase === "leap" : ps.phase === "none") === false || ps.k < 0 || ps.k > 1);
    // Carga: 0 hasta entrar en la ventana `wind`, 1 al disparar, monótona en medio.
    const wind = 0.75, cd = r() * 1.5, cl = chargeLevel(cd, wind);
    mark("carga", `cd=${cd.toFixed(2)} cl=${cl.toFixed(2)}`, (cd >= wind ? cl === 0 : cl > 0 && cl <= 1) === false);
    // Flanco: cerca (<=5 m) a lo sumo 0,8 m de lado; lejos, tope 4,5 m; siempre del lado elegido.
    const d = 0.5 + r() * 40, side = r() < 0.5 ? 1 : -1;
    const fp = flankPoint({ x: 0, z: 0 }, { x: d, z: 0 }, side), off = Math.abs(fp.z);
    mark("flanco", `d=${d.toFixed(1)} side=${side} off=${off.toFixed(2)}`, off > (d <= 5 ? 0.8 + 1e-9 : 4.5 + 1e-9) || Math.sign(fp.z) !== side);
    // Cura: solo vivo, no él mismo, herido >2 % y a menos de `reach`; el más herido.
    const cands = Array.from({ length: 6 }, () => ({ x: r() * 30 - 15, z: r() * 10, hurt: r() * 0.4, alive: r() < 0.8, self: r() < 0.2 }));
    const pick = pickHealTarget({ x: 0, z: 0 }, cands);
    const okCands = cands.map((c, i) => ({ c, i })).filter(({ c }) => !c.self && c.alive && c.hurt > 0.02 && Math.hypot(c.x, c.z) < 11);
    mark("cura", `pick=${pick}`, pick === -1 ? okCands.length > 0 : !(okCands.some((o) => o.i === pick) && cands[pick].hurt >= Math.max(...okCands.map((o) => o.c.hurt)) - 1e-12));
    // Separación: empuje acotado a maxPush y 0 si todos están a >= radius.
    const others = Array.from({ length: 4 }, () => ({ x: r() * 4 - 2, z: r() * 4 - 2 }));
    const sp = separation({ x: 0, z: 0 }, others, 1.2, 0.6);
    const far = separation({ x: 0, z: 0 }, [{ x: 1.2, z: 0 }, { x: 0, z: 5 }], 1.2, 0.6);
    mark("separacion", `|p|=${Math.hypot(sp.x, sp.z).toFixed(3)}`, Math.hypot(sp.x, sp.z) > 0.6 + 1e-9 || far.x !== 0 || far.z !== 0);
    // Alcance cuerpo a cuerpo: |dy|<=1,2 y dist<=range, en la frontera exacta también.
    const dist2 = r() * 4, dy = (r() - 0.5) * 3, rng2 = 1.6;
    mark("alcance", `d=${dist2.toFixed(2)} dy=${dy.toFixed(2)}`, meleeReach(dist2, dy, rng2) !== (Math.abs(dy) <= MELEE_MAX_DY && dist2 <= rng2)
      || meleeReach(rng2, MELEE_MAX_DY, rng2) !== true || meleeReach(rng2 + 0.01, 0, rng2) !== false || meleeReach(0, MELEE_MAX_DY + 0.01, rng2) !== false);
    // Pitido del kamikaze: callado a >14 m; en [0,14] entre 0,09 y 0,59.
    const pd = r() * 20, pb = rollerBeep(pd);
    mark("pitido", `d=${pd.toFixed(1)}=${pb.toFixed(2)}`, pd > 14 ? pb !== 0 : pb < 0.09 - 1e-9 || pb > 0.59 + 1e-9);
    // Derribo: fases fall/lie/rise con sus duraciones declaradas.
    const kt = r() * 2.6 - 0.3, kp = knockPose(kt), total = KNOCKDOWN.fall + KNOCKDOWN.lie + KNOCKDOWN.rise;
    mark("derribo", `t=${kt.toFixed(2)}`, (kt < 0 || kt >= total ? kp === null : kp !== null && kp.tilt >= 0 && kp.tilt <= 1.0001 && (kt >= KNOCKDOWN.fall && kt < KNOCKDOWN.fall + KNOCKDOWN.lie ? kp.down : true)) === false);
  }
}
const out: Record<string, unknown> = { semillas: [FROM, FROM + N - 1], tiposCadena: attackers.length, categorias: {} };
for (const c of cats) (out.categorias as Record<string, unknown>)[c] = { intentos: att[c], violaciones: bad[c], por1000: +(bad[c] * 1000 / Math.max(1, att[c])).toFixed(1), ejemplos: ej[c] ?? [] };
console.log(JSON.stringify(out, null, 1));
