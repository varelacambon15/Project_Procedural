// SHAFT// — simulación económica Monte Carlo (tarea 5, 18/12). Reproducible: semilla fija, sin código del juego.
//   node tools/sim-shaft-economia.mjs            → tablas en Markdown (diseño actual y propuesta)
//   node tools/sim-shaft-economia.mjs --json     → resultados en JSON
//   node tools/sim-shaft-economia.mjs --n 3000   → más partidas (comprobar estabilidad)
//   node tools/sim-shaft-economia.mjs --sens     → sensibilidad a los supuestos (muerte, ritmo)
// Modela 300 partidas (100 por perfil: cauto, consumista, codicioso) en los estratos 1–2 (plantas 1–10) con las cifras
// de DISENO_SHAFT_TORRE.md §4, §6 y §10 (bloque DISENO). Lo que el diseño no fija (tiempos, riesgo de muerte, cómo
// juega cada perfil) va en SUPUESTOS, separado, para poder discutirlo sin tocar el diseño. No cambia datos del juego.

// ---------------- cifras del diseño (§4, §6, §10) ----------------
export const DISENO = {
  fg: { normal: 2, grande: 6, elite: 20, sala: 10, plantaBase: 30, plantaPaso: 5, gris: [25, 40], eco: 4, jefe: 150, porEstrato: 1.1 },
  codicia: 0.8, // multiplicador de botín = 1 + corrupción × 0,8
  corr: { segPorPct: 3, porEstrato: 1.06, topeVel: 2, limpiar: 2, elite: 5, arrastre: 15, arrastreDesde: 70, ecoDesde: 40, ecoCadaSeg: 30 },
  conversion: { tramo: 4000, salir: [1, 1 / 2], morir: [1 / 2, 1 / 3] },
  precios: { consumible: [20, 40], llave: 45, modComun: 70, modRaro: 160, armaRara: 120, armaEpica: 280, vida: 140, porEstrato: 1.15 },
  transportador: { poco: 120, rara: 300, epica: 700, legendaria: 1600, porEstrato: 1.15, porEnvio: 1.25, prob: 1 / 3 },
  tiendaProb: 0.6, // «1 tienda cada planta o cada dos» + garantizada en la planta 4 del estrato
  enemigosPorSala: [3, 4],
};
export const SUPERVIVENCIA_CR_MIN = 35; // docs/ECONOMIA.md (referencia del diseño, §6.6)

// ---------------- supuestos (lo que el diseño no fija) ----------------
export const SUPUESTOS = {
  salas: [5, 9], // §3.1
  especiales: [1, 2], // salas sin combate por planta (tienda, cofre, transportador…)
  mezcla: { normal: 0.8, grande: 0.15, elite: 0.05 },
  grisPorPlanta: [1, 2],
  cofreVerdeProb: 0.5, // arma del pozo poco común/rara o módulo
  cofresCerrados: [0, 2], // azul/morado/naranja por planta (necesitan llave)
  llaves: { garantizada: 1, porElite: 0.3, porGris: 0.2 },
  segSala: 38, // segundos por sala de combate (±30 %), antes del perfil
  segViaje: 8, segJefe: [90, 150], segTienda: 25,
  // Riesgo de morir por sala de combate según la fase de corrupción y el estrato, y en el jefe; lo baja el equipo
  // comprado (gasto en combate). Con estos valores muere ~1 de cada 5 partidas en los estratos 1–2 (sin datos de juego: es la cifra más discutible).
  muerte: { sala: 0.006, fase: [1, 1.6, 2.6, 4], estrato: [1, 1.5], jefe: [0.08, 0.14], purgadorMin: 0.45, equipo: 700 },
};
/** Cómo juega cada perfil. */
export const PERFILES = {
  cauto: { salirCorr: [40, 55], ritmo: 1.1, gasto: 0.35, salasMin: 0.6, saleTrasJefe1: 0.7, transporta: true },
  consumista: { salirCorr: [55, 70], ritmo: 1.0, gasto: 0.8, salasMin: 0.8, saleTrasJefe1: 0.3, transporta: false },
  codicioso: { salirCorr: [85, 100], ritmo: 0.9, gasto: 0.45, salasMin: 1.0, saleTrasJefe1: 0.15, transporta: true, merodea: true },
};

// ---------------- RNG ----------------
function mulberry(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const entre = (r, [a, b]) => a + r() * (b - a);
const entero = (r, [a, b]) => a + Math.floor(r() * (b - a + 1));

/** Créditos de una partida según cómo termina (§6.6). */
export function convertir(fg, salir, D = DISENO) {
  const [t1, t2] = salir ? D.conversion.salir : D.conversion.morir, c = D.conversion.tramo;
  return Math.floor(Math.min(fg, c) * t1 + Math.max(0, fg - c) * t2);
}

/** Una partida. Devuelve FG ganados/gastados/sobrantes, minutos, final, planta, armas extraídas y llaves. */
export function partida(seed, perfil, D = DISENO, S = SUPUESTOS) {
  const r = mulberry(seed), P = PERFILES[perfil];
  let fg = 0, ganado = 0, gastado = 0, seg = 0, equipo = 0, corrIni = 0, transportes = 0;
  const armas = []; // rarezas de armas del pozo encima
  let enviadas = 0, llavesGanadas = 0, plantas = 0, murio = false, salio = false, purgadores = 0;
  const gana = (x, corr) => { const v = x * (1 + (corr / 100) * D.codicia); fg += v; ganado += v; };
  const gasta = (x) => { const v = Math.min(fg, x); fg -= v; gastado += v; return v; };
  const riesgo = (corr, e) => {
    const fase = corr >= 90 ? 3 : corr >= 70 ? 2 : corr >= 40 ? 1 : 0;
    return S.muerte.sala * S.muerte.fase[fase] * S.muerte.estrato[e - 1] / (1 + equipo / S.muerte.equipo);
  };
  const tienda = (e, planta) => {
    seg += S.segTienda;
    const k = Math.pow(D.precios.porEstrato, e - 1), presupuesto = fg * P.gasto;
    let gast = 0;
    // (compra por artículos: vida/módulos/armas/consumibles hasta el presupuesto)
    const carta = [D.precios.modRaro, D.precios.modComun, D.precios.armaRara, entre(r, D.precios.consumible), D.precios.vida, D.precios.armaEpica].map((p) => p * k);
    for (const p of carta) if (gast + p <= presupuesto) { gast += gasta(p); equipo += p; if (p === D.precios.armaRara * k) armas.push("rara"); if (p === D.precios.armaEpica * k) armas.push("epica"); }
    if (perfil === "consumista" && r() < 0.5 && fg > D.precios.llave * k) { gasta(D.precios.llave * k); llavesGanadas++; }
    return planta;
  };
  for (let e = 1; e <= 2 && !murio && !salio; e++) {
    const mulE = Math.pow(D.fg.porEstrato, e - 1), velE = Math.min(D.corr.topeVel, Math.pow(D.corr.porEstrato, e - 1));
    for (let p = 1; p <= 5 && !murio; p++) {
      const planta = (e - 1) * 5 + p; plantas = planta;
      seg += S.segViaje;
      if (p === 5) { // jefe: corrupción congelada
        seg += entre(r, S.segJefe);
        if (r() < S.muerte.jefe[e - 1] / (1 + equipo / S.muerte.equipo)) { murio = true; break; }
        gana(D.fg.jefe * mulE, 0); gana((D.fg.plantaBase + D.fg.plantaPaso * planta) * mulE, 0);
        armas.push(e === 1 ? "rara" : "epica"); // cofre del estrato (§10)
        if (e === 2 || r() < P.saleTrasJefe1) { salio = true; break; }
        continue;
      }
      let corr = corrIni, t = 0, ecoT = 0;
      const nSalas = entero(r, S.salas), nEsp = entero(r, S.especiales), nCombate = nSalas - nEsp;
      const limite = entre(r, P.salirCorr), minSalas = Math.ceil(nCombate * P.salasMin * 0.6);
      let llaves = S.llaves.garantizada;
      const avanza = (s) => {
        t += s; seg += s; corr = Math.min(100, corr + (s / D.corr.segPorPct) * velE);
        if (corr >= D.corr.ecoDesde) { ecoT += s; while (ecoT >= D.corr.ecoCadaSeg) { ecoT -= D.corr.ecoCadaSeg; gana(D.fg.eco * mulE, corr); } }
      };
      for (let s = 0; s < nCombate; s++) {
        if (s >= minSalas && corr >= limite) break;
        avanza(S.segSala * P.ritmo * entre(r, [0.7, 1.3]));
        if (corr >= 100) { purgadores++; if (r() < S.muerte.purgadorMin) { murio = true; break; } }
        if (r() < riesgo(corr, e)) { murio = true; break; }
        const n = entero(r, D.enemigosPorSala);
        for (let k = 0; k < n; k++) {
          const x = r(), tipo = x < S.mezcla.elite ? "elite" : x < S.mezcla.elite + S.mezcla.grande ? "grande" : "normal";
          gana(D.fg[tipo] * mulE, corr);
          if (tipo === "elite") { corr = Math.max(0, corr - D.corr.elite); if (r() < S.llaves.porElite) llaves++; }
        }
        gana(D.fg.sala * mulE, corr); corr = Math.max(0, corr - D.corr.limpiar);
      }
      // El codicioso no baja al acabar las salas: merodea cazando ecos hasta su umbral (y a veces llega el Purgador)
      if (!murio && P.merodea) while (corr < limite) {
        avanza(15);
        if (corr >= 100) { purgadores++; if (r() < S.muerte.purgadorMin) murio = true; break; }
        if (r() < riesgo(corr, e) * 0.4) { murio = true; break; }
      }
      if (murio) break;
      for (let g = entero(r, S.grisPorPlanta); g > 0; g--) { gana(entero(r, D.fg.gris) * mulE, corr); if (r() < S.llaves.porGris) llaves++; }
      if (r() < S.cofreVerdeProb) { armas.push(r() < 0.6 ? "poco" : "rara"); equipo += 80; }
      const cerrados = entero(r, S.cofresCerrados), abiertos = Math.min(cerrados, llaves);
      for (let c = 0; c < abiertos; c++) { equipo += 160; if (r() < 0.5) armas.push(r() < 0.7 ? "rara" : "epica"); }
      llavesGanadas += llaves;
      if (p === 4 || r() < D.tiendaProb) tienda(e, planta);
      // Transportador (§2): desde la planta 2, ~1 de cada 3 plantas; envía la mejor arma si lo puede pagar sin vaciarse
      if (P.transporta && planta >= 2 && r() < D.transportador.prob) {
        const mejor = ["epica", "rara"].find((x) => armas.includes(x));
        if (mejor) {
          const precio = D.transportador[mejor] * Math.pow(D.transportador.porEstrato, e - 1) * Math.pow(D.transportador.porEnvio, transportes);
          if (fg >= precio * 1.5) { gasta(precio); armas.splice(armas.indexOf(mejor), 1); enviadas++; transportes++; }
        }
      }
      gana((D.fg.plantaBase + D.fg.plantaPaso * planta) * mulE, corr);
      corrIni = corr >= D.corr.arrastreDesde ? D.corr.arrastre : 0;
    }
  }
  const sobrante = Math.floor(fg), cr = convertir(sobrante, salio, D);
  const extraidas = enviadas + (salio && armas.length ? 1 : 0);
  return { perfil, salio, murio, planta: plantas, min: seg / 60, ganado, gastado, sobrante, cr, extraidas, enviadas, llavesPorPlanta: llavesGanadas / Math.max(1, plantas - Math.floor(plantas / 5)), purgadores };
}

// ---------------- agregados ----------------
const media = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
export function simular(n = 300, D = DISENO, S = SUPUESTOS, semilla = 1812) {
  const porPerfil = {};
  const nombres = Object.keys(PERFILES);
  const runs = [];
  for (let i = 0; i < n; i++) runs.push(partida(semilla * 1000 + i, nombres[i % nombres.length], D, S));
  const resumen = (rs) => {
    const sal = rs.filter((x) => x.salio), mur = rs.filter((x) => x.murio);
    const crMin = (xs) => (xs.length ? xs.reduce((a, x) => a + x.cr, 0) / xs.reduce((a, x) => a + x.min, 0) : 0);
    return {
      n: rs.length, muertes: mur.length / rs.length, planta: media(rs.map((x) => x.planta)), min: media(rs.map((x) => x.min)),
      fgGanMin: rs.reduce((a, x) => a + x.ganado, 0) / rs.reduce((a, x) => a + x.min, 0),
      fgGasMin: rs.reduce((a, x) => a + x.gastado, 0) / rs.reduce((a, x) => a + x.min, 0),
      crMinSalir: crMin(sal), crMinMorir: crMin(mur), crHoraSalir: crMin(sal) * 60, crHoraMorir: crMin(mur) * 60,
      crSalir: media(sal.map((x) => x.cr)), crMorir: media(mur.map((x) => x.cr)),
      armasSalir: media(sal.map((x) => x.extraidas)), armasMorir: media(mur.map((x) => x.extraidas)),
      llavesPorPlanta: media(rs.map((x) => x.llavesPorPlanta)), purgadores: media(rs.map((x) => x.purgadores)),
    };
  };
  for (const p of nombres) porPerfil[p] = resumen(runs.filter((x) => x.perfil === p));
  return { todos: resumen(runs), porPerfil };
}

// ---------------- propuesta de ajuste (ver docs/SIM-SHAFT-ECONOMIA-17-12.md) ----------------
/** A: salir convierte a 1,2 CR por FG (y 0,6 pasado el tramo). Solo toca §6.6; morir no cambia. */
export const PROPUESTA_A = structuredClone(DISENO); PROPUESTA_A.conversion.salir = [1.2, 0.6];
/** B: el jefe del estrato da 250 FG en vez de 150 (paga llegar al punto seguro; lo cobra también quien sigue y muere). */
export const PROPUESTA_B = structuredClone(DISENO); PROPUESTA_B.fg.jefe = 250;

// ---------------- salida ----------------
const f0 = (x) => Math.round(x).toLocaleString("es-ES"), f1 = (x) => x.toFixed(1).replace(".", ","), pc = (x) => `${Math.round(x * 100)} %`;
function tabla(titulo, R) {
  const filas = [["", "todos", ...Object.keys(R.porPerfil)]];
  const col = (k, fmt) => [k, fmt(R.todos), ...Object.values(R.porPerfil).map(fmt)];
  filas.push(
    col("muertes", (x) => pc(x.muertes)), col("planta media", (x) => f1(x.planta)), col("minutos", (x) => f1(x.min)),
    col("FG ganados/min", (x) => f1(x.fgGanMin)), col("FG gastados/min", (x) => f1(x.fgGasMin)),
    col("CR/min saliendo", (x) => f1(x.crMinSalir)), col("CR/min muriendo", (x) => f1(x.crMinMorir)),
    col("CR/hora saliendo", (x) => f0(x.crHoraSalir)), col("CR/hora muriendo", (x) => f0(x.crHoraMorir)),
    col("morir / salir (CR/min)", (x) => (x.crMinSalir ? pc(x.crMinMorir / x.crMinSalir) : "—")),
    col("CR por partida saliendo", (x) => f0(x.crSalir)), col("CR por partida muriendo", (x) => f0(x.crMorir)),
    col("armas extraídas saliendo", (x) => f1(x.armasSalir)), col("armas extraídas muriendo", (x) => f1(x.armasMorir)),
    col("llaves por planta", (x) => f1(x.llavesPorPlanta)), col("Purgadores por partida", (x) => f1(x.purgadores)),
  );
  return `### ${titulo}\n\n| ${filas[0].join(" | ")} |\n|${filas[0].map(() => "---").join("|")}|\n${filas.slice(1).map((f) => `| ${f.join(" | ")} |`).join("\n")}\n`;
}

/** Cuánto dependen las conclusiones de los supuestos más discutibles (3.000 partidas por caso). */
export function sensibilidad(n = 3000) {
  const v = (f) => { const S = structuredClone(SUPUESTOS); f(S); return S; };
  const casos = {
    base: SUPUESTOS,
    "muerte ×0,5": v((S) => { S.muerte.sala *= 0.5; S.muerte.jefe = S.muerte.jefe.map((x) => x * 0.5); S.muerte.purgadorMin *= 0.5; }),
    "muerte ×2": v((S) => { S.muerte.sala *= 2; S.muerte.jefe = S.muerte.jefe.map((x) => x * 2); S.muerte.purgadorMin = Math.min(0.9, S.muerte.purgadorMin * 2); }),
    "salas 25 % más lentas": v((S) => { S.segSala *= 1.25; }),
    "salas 25 % más rápidas": v((S) => { S.segSala *= 0.75; }),
  };
  const out = ["| supuesto | muertes | diseño: salir CR/min | diseño: morir/salir | A: salir CR/min | A: morir/salir | B: salir CR/min | B: morir/salir |", "|---|---|---|---|---|---|---|---|"];
  for (const [k, S] of Object.entries(casos)) {
    const d = simular(n, DISENO, S).todos, a = simular(n, PROPUESTA_A, S).todos, b = simular(n, PROPUESTA_B, S).todos;
    out.push(`| ${k} | ${pc(d.muertes)} | ${f1(d.crMinSalir)} | ${pc(d.crMinMorir / d.crMinSalir)} | ${f1(a.crMinSalir)} | ${pc(a.crMinMorir / a.crMinSalir)} | ${f1(b.crMinSalir)} | ${pc(b.crMinMorir / b.crMinSalir)} |`);
  }
  return out.join("\n");
}

if (process.argv[1] && process.argv[1].replace(/\\/g, "/").endsWith("sim-shaft-economia.mjs")) {
  const i = process.argv.indexOf("--n"), n = i > 0 ? Number(process.argv[i + 1]) : 300;
  if (process.argv.includes("--sens")) { console.log(sensibilidad()); process.exit(0); }
  const antes = simular(n, DISENO), a = simular(n, PROPUESTA_A), b = simular(n, PROPUESTA_B);
  if (process.argv.includes("--json")) console.log(JSON.stringify({ n, antes, propuestaA: a, propuestaB: b }, null, 2));
  else console.log([tabla(`Diseño actual (§6), ${n} partidas`, antes), tabla(`Propuesta A — salir a 1,2 CR/FG, ${n} partidas`, a), tabla(`Propuesta B — jefe 250 FG, ${n} partidas`, b)].join("\n"));
}
