// Reglas del desmembramiento (15/12): categorización de daño, umbral de estallido de cabeza, que la bala NO corta,
// que el filo y la explosión SÍ, y los topes de partículas por muerte. Todo puro, sin three ni DOM.
import { describe, expect, it } from "vitest";
import {
  DEATH_BIT_BUDGET, DEATH_CHUNK_BUDGET, HEAD_EXPLODE_MIN_DAMAGE, HEAVY_BULLET_MIN_DAMAGE,
  categorize, deathBitCount, deathChunkCount, decideDeathKind, isHeavyHit, seversMember, shouldExplodeHead,
} from "../src/game/dismember";

// Vida de referencia: un básico del juego (~300 × ENEMY_HEALTH_SCALE 0.8 = 240).
const HP = 240;

describe("categorizar el daño recibido", () => {
  it("bala normal, bala pesada y cuerpo a cuerpo contundente", () => {
    expect(categorize({ element: null, dmg: 40, maxHp: HP })).toBe("bullet"); // tiro flojo
    expect(categorize({ element: null, dmg: 120, maxHp: HP })).toBe("heavyBullet"); // ≥ mínimo absoluto
    expect(categorize({ element: null, dmg: 100, maxHp: HP })).toBe("heavyBullet"); // ≥ 35% de la vida (84)
    expect(categorize({ element: null, dmg: 60, melee: true, maxHp: HP })).toBe("blunt"); // puños: no cuenta daño
  });

  it("respeta la etiqueta del elemento", () => {
    expect(categorize({ element: "fuego", dmg: 30, maxHp: HP })).toBe("fire");
    expect(categorize({ element: "electrico", dmg: 30, maxHp: HP })).toBe("electric");
    expect(categorize({ element: "explosive", dmg: 10, maxHp: HP })).toBe("explosion");
    expect(categorize({ element: "cortante", dmg: 30, maxHp: HP })).toBe("slash");
  });
});

describe("umbral de estallido de cabeza", () => {
  it("isHeavyHit y shouldExplodeHead usan fracción de vida y suelo absoluto", () => {
    expect(isHeavyHit(90, HP)).toBe(true); // suelo absoluto
    expect(isHeavyHit(80, 200)).toBe(true); // 80 ≥ 0,35·200=70 → pesada por fracción
    expect(isHeavyHit(60, 200)).toBe(false); // ni 90 ni 70 → ligera
    expect(isHeavyHit(60, 40)).toBe(true); // suelo relativo 0,35·40=14 → 60 cuenta (vida muy baja)
    expect(shouldExplodeHead(140, HP)).toBe(true); // suelo absoluto (140)
    expect(shouldExplodeHead(120, HP)).toBe(true); // 120 ≥ 0,5·240=120
    expect(shouldExplodeHead(100, HP)).toBe(false); // ni 140 ni 120 → no estalla
  });
});

describe("decidir la baja (decideDeathKind)", () => {
  it("un disparo NO corta: la cabeza floja cae, la fuerte estalla, y una bala a un brazo no lo separa", () => {
    expect(decideDeathKind("bullet", "head", 60, HP)).toBe("fall"); // cabeza, tiro flojo → cae, no corta
    expect(decideDeathKind("heavyBullet", "head", HEAD_EXPLODE_MIN_DAMAGE, HP)).toBe("headExplode"); // estalla
    expect(decideDeathKind("bullet", "limb", 200, HP)).toBe("fall"); // bala muy fuerte a brazo → NO corta
    expect(decideDeathKind("heavyBullet", "limb", 200, HP)).toBe("fall"); // ni la pesada corta extremidades
    expect(decideDeathKind("heavyBullet", "body", 300, HP)).toBe("fall"); // torso: solo cae
    // incluso bala pesada a la cabeza por debajo del umbral de estallido: cae sin decapitar
    expect(decideDeathKind("heavyBullet", "head", HEAVY_BULLET_MIN_DAMAGE, 1000)).toBe("fall");
  });

  it("el filo sí corta: cabeza = decapitar, miembro/torso = segar pieza", () => {
    expect(decideDeathKind("slash", "head", 260, HP)).toBe("decapitate");
    expect(decideDeathKind("slash", "limb", 260, HP)).toBe("limbSever");
    expect(decideDeathKind("slash", "body", 260, HP)).toBe("limbSever");
  });

  it("la explosión despedaza; fuego carboniza; eléctrico deja tieso", () => {
    expect(decideDeathKind("explosion", "body", 300, HP)).toBe("blowApart");
    expect(decideDeathKind("explosion", "head", 300, HP)).toBe("blowApart");
    expect(decideDeathKind("fire", "body", 50, HP)).toBe("char");
    expect(decideDeathKind("electric", "head", 50, HP)).toBe("stiff"); // eléctrico manda aunque sea cabeza
    expect(decideDeathKind("blunt", "head", 400, HP)).toBe("fall"); // un puñetazo NUNCA decapita
  });

  it("seversMember: solo las bajas que restan geometría", () => {
    expect(seversMember("headExplode")).toBe(true);
    expect(seversMember("decapitate")).toBe(true);
    expect(seversMember("limbSever")).toBe(true);
    expect(seversMember("blowApart")).toBe(true);
    expect(seversMember("char")).toBe(false);
    expect(seversMember("stiff")).toBe(false);
    expect(seversMember("fall")).toBe(false);
  });
});

describe("topes de partículas por muerte", () => {
  it("deathBitCount respeta el presupuesto fijo y suelta 0 con violencia reducida", () => {
    expect(deathBitCount("headExplode", 999, false)).toBe(DEATH_BIT_BUDGET.headExplode); // recortado al tope
    expect(deathBitCount("headExplode", 10, false)).toBe(10); // por debajo del tope, lo pedido
    expect(deathBitCount("slash", 999, false)).toBe(DEATH_BIT_BUDGET.slash);
    expect(deathBitCount("explosion", 999, false)).toBe(DEATH_BIT_BUDGET.explosion);
    expect(deathBitCount("headExplode", 40, true)).toBe(0); // reducido → sin restos (se desvanece)
    expect(deathBitCount("explosion", 40, true)).toBe(0);
    expect(deathBitCount("slash", -5, false)).toBe(0); // nunca negativo
  });

  it("deathChunkCount limita las piezas sueltas por muerte y anula con reducido", () => {
    expect(deathChunkCount("explosion", 99, false)).toBe(DEATH_CHUNK_BUDGET.explosion);
    expect(deathChunkCount("headExplode", 99, false)).toBe(DEATH_CHUNK_BUDGET.headExplode);
    expect(deathChunkCount("explosion", 99, true)).toBe(0);
    expect(DEATH_CHUNK_BUDGET.explosion).toBeLessThan(8); // muy por debajo del tope global de piezas (24)
  });
});
