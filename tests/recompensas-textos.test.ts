// Recompensas textos (carril D): los tipos de recompensa con nombre propio pintado al cobrar —
// contratos (7), desafíos de campaña (14) y buffs de hack (5) — están declarados una vez con su
// cantidad, y sus textos existen ES+EN con los huecos que el llamador suministra. La economía
// (importes en el tiempo) es de economia-100h/precio-con-sentido/desguace-justo: no se reabre.
import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { claimAll, refreshContracts, type ContractKind } from "../src/game/contracts";
import { CHALLENGE_BASE_REWARD, CHALLENGE_LEVEL_SCALE, CHALLENGE_STAGE_SCALE, CHALLENGE_TYPES, rollChallenge, type CampaignLevel, type ChallengeType } from "../src/game/campaign";
import { HACK_BUFFS, HACK_BUFF_VALUE } from "../src/game/hackgen";
import { getLang, hasKey, setLang, t } from "../src/i18n";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const read = (p: string) => readFileSync(join(ROOT, p), "utf8");
const ph = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((x) => x[1]).sort().join(",");
const KINDS: ContractKind[] = ["kills", "headshots", "longKills", "fistKills", "wave", "waveClean", "bossKills"];
const TEMPLATES: Record<string, string> = { "ct.done": "c,what", "ct.paid": "c", "cp.chStart": "c,r", "cp.chWon": "c,r", "hk.gotBuff": "b", "streak.reached": "c,n", "ch.paid": "c,s", "ch.weekPaid": "c,n" };

function dicts() {
  const i18n = read("src/i18n.ts");
  const block = (from: string, to: string) => i18n.slice(i18n.indexOf(from), i18n.indexOf(to, i18n.indexOf(from)));
  const dict = (b: string) => new Map([...b.matchAll(/"([\w.]+)": "([^"]*)"/g)].map((x) => [x[1], x[2]]));
  return { EN: dict(block("const en: Dict", "const es: Dict")), ES: dict(block("const es: Dict", "Object.assign(en, MENUS_EN)")) };
}

describe("recompensas textos: catálogos declarados = cantidades cobradas", () => {
  it("contratos: los 7 kinds se generan en 120 días con goal/reward positivos y claimAll paga lo declarado", () => {
    const seen = new Set<string>();
    for (let d = 0; d < 120; d++) {
      const date = new Date(2026, 0, 1 + d);
      const st = refreshContracts(null, date);
      expect(st.list).toHaveLength(5); // 3 diarios + 2 semanales (contracts.ts:56-58)
      for (const c of st.list) {
        expect(KINDS, c.kind).toContain(c.kind);
        expect(c.goal, c.kind).toBeGreaterThan(0);
        expect(c.reward, c.kind).toBeGreaterThan(0);
        seen.add(c.kind);
      }
    }
    expect([...seen].sort()).toEqual([...KINDS].sort()); // todo kind declarado llega a generarse
    const st = refreshContracts(null, new Date(2026, 5, 15));
    for (const c of st.list) c.done = true;
    const total = st.list.reduce((a, c) => a + c.reward, 0);
    expect(claimAll(st)).toBe(total); // contracts.ts:89-92 suma el reward declarado
    expect(claimAll(st)).toBe(0);
  });

  it("desafíos de campaña: 14 tipos = recompensas base positivas, y rollChallenge cobra la fórmula declarada", () => {
    expect(Object.keys(CHALLENGE_BASE_REWARD)).toEqual([...CHALLENGE_TYPES]);
    for (const ty of CHALLENGE_TYPES) expect(CHALLENGE_BASE_REWARD[ty], ty).toBeGreaterThan(0);
    const level = { id: "e2-l3", objectives: [], rooms: 5, difficulty: 1, kind: "normal" } as unknown as CampaignLevel;
    const seen = new Set<ChallengeType>();
    for (let seed = 1; seed <= 300; seed++) {
      const ch = rollChallenge(level, seed);
      if (!ch) continue;
      seen.add(ch.type);
      const expected = Math.round(CHALLENGE_BASE_REWARD[ch.type] * (1 + CHALLENGE_STAGE_SCALE * (2 - 1)) * (1 + CHALLENGE_LEVEL_SCALE * (3 - 1))); // campaign.ts:499
      expect(ch.reward, `${ch.type} seed ${seed}`).toBe(expected);
      expect(ch.goal, ch.type).toBeGreaterThanOrEqual(0);
    }
    expect(seen.size).toBeGreaterThan(5); // el sorteo reparte de verdad entre tipos del catálogo
  });

  it("buffs de hack: HACK_BUFFS = claves de HACK_BUFF_VALUE, todos en (0,1) para pintarse como +N %", () => {
    expect(Object.keys(HACK_BUFF_VALUE)).toEqual([...HACK_BUFFS]);
    for (const b of HACK_BUFFS) {
      expect(HACK_BUFF_VALUE[b], b).toBeGreaterThan(0);
      expect(HACK_BUFF_VALUE[b], b).toBeLessThan(1);
    }
  });
});

describe("recompensas textos: textos ES+EN", () => {
  it("cada tipo tiene su clave ES+EN no vacía, con huecos dentro de lo que suministra el llamador", () => {
    const { EN, ES } = dicts();
    const check = (k: string, allowed: string[]) => {
      expect(EN.has(k), `${k} EN`).toBe(true);
      expect(ES.has(k), `${k} ES`).toBe(true);
      expect(EN.get(k)!.trim(), k).toBeTruthy();
      expect(ph(EN.get(k)!), k).toBe(ph(ES.get(k)!));
      for (const h of ph(EN.get(k)!).split(",").filter(Boolean)) expect(allowed, `${k} {${h}}`).toContain(h);
    };
    for (const k of KINDS) check(`ct.${k}`, ["d", "n", "w"]); // main.ts:525 suministra {n,w,d}
    for (const ty of CHALLENGE_TYPES) check(`cp.ch.${ty}`, ["n"]); // main.ts:1929 suministra {n}
    for (const b of HACK_BUFFS) check(`hk.buff.${b}`, []); // sin params (main.ts:2593,2616)
    for (const [k, want] of Object.entries(TEMPLATES)) {
      check(k, want.split(",").filter(Boolean));
      expect(ph(EN.get(k)!), k).toBe(want);
    }
    // Ninguna clave de tipo sin tipo en las familias propias (cp.ch.hud y ct.* de pago no son tipos)
    for (const k of EN.keys()) {
      const cm = k.match(/^cp\.ch\.(\w+)$/);
      if (cm && cm[1] !== "hud") expect(CHALLENGE_TYPES, k).toContain(cm[1] as ChallengeType);
      const bm = k.match(/^hk\.buff\.(\w+)$/);
      if (bm) expect(HACK_BUFFS, k).toContain(bm[1]);
    }
  });

  it("t() resuelve nombre y pago en ambos idiomas sin huecos vivos", () => {
    const prev = getLang();
    for (const lang of ["en", "es"] as const) {
      setLang(lang);
      for (const k of KINDS) {
        expect(hasKey(lang, `ct.${k}`), `${k} ${lang}`).toBe(true);
        expect(t(`ct.${k}`, { n: 7, w: "x", d: 35 }), `${k} ${lang}`).not.toMatch(/\{(n|w|d)\}/);
      }
      for (const ty of CHALLENGE_TYPES) {
        expect(hasKey(lang, `cp.ch.${ty}`), `${ty} ${lang}`).toBe(true);
        expect(t(`cp.ch.${ty}`, { n: 9 }), `${ty} ${lang}`).not.toMatch(/\{n\}/);
      }
      for (const b of HACK_BUFFS) expect(t(`hk.buff.${b}`), `${b} ${lang}`).not.toBe(`hk.buff.${b}`);
      expect(t("ct.paid", { c: 42 })).toContain("42");
      expect(t("cp.chWon", { c: t("cp.ch.time", { n: 90 }), r: 140 })).toContain("140");
      expect(t("hk.gotBuff", { b: t("hk.buff.damage") })).toContain(t("hk.buff.damage"));
    }
    setLang(prev);
  });

  it("consumidores citados en main.ts (solo lectura): los tres patrones dinámicos y los pagos", () => {
    const main = read("src/game/main.ts");
    for (const needle of ["t(`ct.${c.kind}`", 't("ct.done"', 't("ct.paid"', "t(`cp.ch.${c.type}`", 't("cp.chStart"', 't("cp.chWon"', "t(`hk.buff.${b}`)", "t(`hk.buff.${id}`)", 't("hk.gotBuff"', 't("streak.reached"', "claimAll(contracts)"])
      expect(main, needle).toContain(needle);
  });

  it("barrido src/**: todo literal de pago fuera de i18n resuelve en algún idioma", () => {
    const corpus: string[] = [];
    const walk = (d: string) => {
      for (const e of readdirSync(join(ROOT, d), { withFileTypes: true })) {
        const p = join(d, e.name).replaceAll("\\", "/");
        if (e.isDirectory()) walk(p);
        else if (e.name.endsWith(".ts") && p !== "src/i18n.ts" && p !== "src/i18n-menus.ts") corpus.push(read(p));
      }
    };
    walk("src");
    const all = corpus.join("\n");
    for (const m of all.matchAll(/"(ct\.done|ct\.paid|cp\.chStart|cp\.chWon|hk\.gotBuff|streak\.reached|ch\.paid|ch\.weekPaid)"/g))
      expect(hasKey("en", m[1]) || hasKey("es", m[1]), m[1]).toBe(true);
    for (const pat of ["ct.${c.kind}", "cp.ch.${c.type}", "hk.buff.${"]) expect(all, pat).toContain(pat);
  });
});
