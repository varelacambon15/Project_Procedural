// Cuentas de la medida de memoria: qué partidas se juegan, la tabla y cuándo se considera que algo crece.

/** Una vuelta: los 7 modos, varios temas, ganando, muriendo y saliendo. En la segunda vuelta cambian las semillas. */
export const PLAN = ["incursion:0:ganar", "supervivencia:1:morir", "defensa:2:morir", "ascensor:3:morir", "campana:4:ganar", "hack:5:morir", "caceria:6:ganar", "incursion:7:morir", "campana:8:morir", "supervivencia:9:salir"];

/** Medidas que no deben crecer, con la holgura por partida que se admite (ruido: lo que cambia por el botín o el tema). */
export const HOLGURA = { memMB: 0.5, geoGPU: 1, texGPU: 0.5, matGPU: 1, programas: 0.5, bufGL: 5, vaoGL: 2, geoVivas: 2, matVivos: 2, texVivas: 0.5, dianasVivas: 0.1, objEscena: 2, hijosEscena: 0.2, luces: 0, sombras: 0, colisionadores: 0, disparables: 0, enemigos: 0, enSuelo: 0.3, cuerpos: 0.2, cajasFis: 0.2, domVivo: 1, nodosDOM: 2, oyentes: 0.1, oyentesDOM: 0.5, nodosAudio: 0.5, espera: 0.2, cadaTanto: 0 };

const media = (v) => v.reduce((a, x) => a + x, 0) / v.length;
/** Pendiente de la recta que mejor se ajusta (cuánto sube por partida). */
export const pendiente = (y) => { const n = y.length, mx = (n - 1) / 2, my = media(y); let a = 0, b = 0; for (let i = 0; i < n; i++) { a += (i - mx) * (y[i] - my); b += (i - mx) ** 2; } return b ? a / b : 0; };

/**
 * Lo que crece de una partida a otra. Las cachés se llenan en la primera mitad (la primera vez que sale cada enemigo o
 * cada tema), así que solo se mira la segunda: una caché ya está llena y una fuga sigue subiendo.
 * Con dos vueltas del plan se compara cada partida con la del MISMO modo y final de la vuelta anterior (de la segunda
 * mitad de cada vuelta): una supervivencia deja su arena montada y una incursión no, y eso no es crecer.
 */
export function crecimiento(filas, holgura = HOLGURA, vuelta = PLAN.length) {
  const n = filas.length, pares = [];
  for (let i = Math.max(vuelta, n - Math.ceil(vuelta / 2)); i < n; i++) if (filas[i].modo === filas[i - vuelta].modo && filas[i].final === filas[i - vuelta].final) pares.push([filas[i - vuelta], filas[i]]);
  const seg = filas.slice(Math.floor(n / 2)); if (pares.length < 3 && seg.length < 3) return [];
  return Object.entries(holgura).flatMap(([que, h]) => {
    if (pares.length >= 3) {
      if (pares.some((p) => p.some((f) => typeof f[que] !== "number"))) return [];
      const antes = media(pares.map((p) => p[0][que])), despues = media(pares.map((p) => p[1][que])), s = (despues - antes) / vuelta;
      return s > h + 1e-9 ? [{ que, antes: +antes.toFixed(1), despues: +despues.toFixed(1), porPartida: +s.toFixed(2) }] : [];
    }
    const y = seg.map((f) => f[que]); if (y.some((v) => typeof v !== "number")) return [];
    const s = pendiente(y); return s > h + 1e-9 && y[y.length - 1] > y[0] ? [{ que, antes: y[0], despues: y[y.length - 1], porPartida: +s.toFixed(2) }] : [];
  });
}

const COLS = ["memMB", "geoGPU", "texGPU", "matGPU", "programas", "bufGL", "geoVivas", "matVivos", "texVivas", "objEscena", "colisionadores", "disparables", "enemigos", "enSuelo", "cuerpos", "nodosDOM", "oyentesDOM", "nodosAudio", "espera"];
export const tabla = (filas) => [`| # | partida | ${COLS.join(" | ")} |`, `|${"---|".repeat(COLS.length + 2)}`, ...filas.map((f) => `| ${f.partida} | ${f.modo} ${f.fin} | ${COLS.map((c) => f[c]).join(" | ")} |`)].join("\n");
