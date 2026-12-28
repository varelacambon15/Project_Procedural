import { segment, sampleNum, type Key, type MagKey } from "./vmpose";

/** Pulso con velocidad nula en ambos extremos. */
function pulso(t: number) {
  return t > 0 && t < 1 ? Math.sin(Math.PI * t) ** 2 : 0;
}

export function muelleMag(keys: readonly Key<MagKey>[], t: number) {
  if (!keys.length) return 0;
  const { a, b } = segment(keys, t);
  if (a.v.mode !== "well" || b.v.mode !== "well" || b.t <= a.t) return 0;
  const f = (t - a.t) / (b.t - a.t);
  const sentido = Math.sign((b.v.out ?? 0) - (a.v.out ?? 0));
  if (f <= 0 || f >= 1) return 0;
  return .0018 * sentido * pulso(f) * Math.sin(2 * Math.PI * f);
}

export function cierre(keys: readonly Key<number>[], t: number) {
  const base = sampleNum(keys, t);
  for (let i = 1; i < keys.length; i++) {
    if (keys[i].v === 0 && keys[i - 1].v > 0 && t >= keys[i].t && base === 0) {
      return .032 * pulso((t - keys[i].t) / .028);
    }
  }
  return base;
}
