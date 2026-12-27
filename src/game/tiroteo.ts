// Cómo pelean los que disparan (24/12). Petición: menos ir y venir, más como en Half-Life 2 y F.E.A.R., y que la
// dificultad vaya a más. Tres ideas, todas puras:
//   · Puesto: se plantan unos segundos y disparan; luego se mueven un tramo con intención (cobertura, flanco) y se
//     vuelven a plantar. Andando no disparan: les cubren los demás.
//   · Turnos: solo unos pocos aprietan el gatillo a la vez; quien acaba su turno lo suelta para otro.
//   · Escalada: en los primeros niveles, pistolas, peor puntería, menos cadencia y menos turnos.
const clamp01 = (x: number) => Math.min(1, Math.max(0, x)), lerp = (a: number, b: number, k: number) => a + (b - a) * k;

export interface Escala { /** 0 = primer nivel, 1 = dificultad completa. */ k: number; /** Parte de los rasos que sale con subfusil. */ subfusil: number; /** Dispersión y espera entre andanadas, sobre las de su ficha. */ dispersion: number; espera: number; /** Cuántos disparan a la vez. */ turnos: number; /** Cuántos pegan a la vez cuerpo a cuerpo, y segundos entre un golpe y el siguiente. */ golpes: number; entreGolpes: number; /** Segundos que tarda en reaccionar al verte. */ reaccion: number }
/** Escalada por número de oleada o nivel (`Waves.index`); por debajo de 0 (sin partida) manda la ficha tal cual. */
export function escala(index: number): Escala {
  const k = index < 0 ? 1 : clamp01(index / 12);
  return { k, subfusil: 0.5 * clamp01((k - 0.12) / 0.6), dispersion: lerp(1.9, 1, clamp01(k / 0.75)), espera: lerp(1.45, 1, clamp01(k / 0.75)), turnos: 2 + Math.round(1.4 * k), golpes: k < 0.3 ? 1 : k < 0.75 ? 2 : 3, entreGolpes: lerp(0.55, 0.15, k), reaccion: lerp(0.5, 0, clamp01(k / 0.8)) };
}

/** Segundos de turno y de descanso (mínimo + azar). */
export const TURNO = { dura: [2.2, 1.4], descansa: [1.1, 1.3], suelta: 0.9 } as const;
/** Reparto de turnos de disparo de una escuadra. */
export class Turnos {
  private de = new Map<number, { hasta: number; pide: number }>(); private no = new Map<number, number>(); /** Fin del último turno y última vez que pidió, para que le toque a quien más lleva esperando. */ private fin = new Map<number, number>(); private cola = new Map<number, number>();
  constructor(private azar: () => number = Math.random) {}
  /** ¿Puede disparar ahora? Lo pregunta cada fotograma en el que dispararía. `max`: turnos a la vez. */
  pide(num: number, t: number, max: number): boolean {
    for (const [n, x] of this.de) if (t >= x.hasta || t - x.pide > TURNO.suelta) { this.de.delete(n); this.fin.set(n, t); if (t >= x.hasta) this.no.set(n, t + TURNO.descansa[0] + this.azar() * TURNO.descansa[1]); }
    const mio = this.de.get(num); if (mio) { mio.pide = t; return true; }
    if ((this.no.get(num) ?? -1) > t) return false;
    this.cola.set(num, t); if (this.de.size >= max) return false;
    const mia = this.fin.get(num) ?? -1; for (const [n, q] of this.cola) if (t - q > 0.4) this.cola.delete(n); else if (n !== num && (this.fin.get(n) ?? -1) < mia) return false;
    this.cola.delete(num); this.no.delete(num); this.de.set(num, { hasta: t + TURNO.dura[0] + this.azar() * TURNO.dura[1], pide: t }); return true;
  }
  quita(num: number) { for (const m of [this.de, this.no, this.fin, this.cola]) m.delete(num); }
  get activos() { return this.de.size; }
  reset() { for (const m of [this.de, this.no, this.fin, this.cola]) m.clear(); }
}

/** Turnos de los que pegan de cerca: te rodean, pero no golpean todos a la vez (como en F.E.A.R.). `dura` = de levantar el arma a recuperarse. */
export class Golpes {
  private de = new Map<number, number>(); private ult = -9; private fin = new Map<number, number>(); private cola = new Map<number, number>();
  pide(num: number, t: number, max: number, entre: number, dura: number): boolean {
    for (const [n, h] of this.de) if (t >= h) { this.de.delete(n); this.fin.set(n, t); }
    this.cola.set(num, t); if (this.de.size >= max || t - this.ult < entre) return false;
    const mia = this.fin.get(num) ?? -1; for (const [n, q] of this.cola) if (t - q > 0.3) this.cola.delete(n); else if (n !== num && (this.fin.get(n) ?? -1) < mia) return false; // (primero, quien más lleva esperando)
    this.cola.delete(num); this.ult = t; this.de.set(num, t + dura); return true;
  }
  quita(num: number) { for (const m of [this.de, this.fin, this.cola]) m.delete(num); }
}

/** Segundos plantado y segundos de cada tramo (mínimo + azar). */
export const PUESTO = { planta: [3.4, 2.8], tramo: [1.3, 1.2], pierde: 0.9, cerca: 0.28, alCubrirse: 4 } as const;
export interface PuestoEnv { /** Te ve, y te tiene a tiro. */ ve: boolean; aTiro: boolean; /** Distancia y alcance (m). */ d: number; alcance: number; /** Está disparando a ciegas a tu último sitio. */ fija: boolean; /** La escuadra le manda correr, o no puede quedarse (escalera). */ corre: boolean; /** Ha llegado a donde iba (o no va a ningún sitio). */ llego: boolean; /** Va camino de una cobertura: primero llega (hasta `alCubrirse` segundos) y luego se planta. */ aCubierto?: boolean; /** Le dejan moverse (no se mueven todos a la vez). */ turno: () => boolean }
/** Plantarse y moverse a tramos. */
export class Puesto {
  fijo = false; private t = 0; private andando = 0; private sinVer = 0; /** Lado del paso corto cuando no tiene a dónde ir. */ lado: 1 | -1 = 1;
  constructor(private azar: () => number = Math.random) { this.lado = azar() < 0.5 ? -1 : 1; }
  paso(dt: number, e: PuestoEnv): boolean {
    this.t -= dt; this.andando = this.fijo ? 0 : this.andando + dt; this.sinVer = e.ve ? 0 : this.sinVer + dt;
    if (e.corre) { this.fijo = false; this.t = 0.2; return false; }
    if (this.fijo) {
      if (!e.aTiro || (this.sinVer > PUESTO.pierde && !e.fija)) this.anda(0.4);
      else if (this.t <= 0 || e.d < e.alcance * PUESTO.cerca) { if (e.turno()) this.anda(PUESTO.tramo[0] + this.azar() * PUESTO.tramo[1]); else if (this.t <= 0) this.t = 0.7; }
    } else if (e.ve && e.aTiro && (this.t <= 0 || e.llego && this.t < 0.6) && (!e.aCubierto || e.llego || this.andando > PUESTO.alCubrirse)) { this.fijo = true; this.t = PUESTO.planta[0] + this.azar() * PUESTO.planta[1]; }
    return this.fijo;
  }
  private anda(s: number) { this.fijo = false; this.t = s; this.lado = this.azar() < 0.65 ? this.lado : this.lado === 1 ? -1 : 1; }
}

/** Parte de los rasos (cibersoldado de pistola) que sale cuerpo a cuerpo: casi la mitad al principio y una cuarta parte al final. */
export const parteCqc = (k: number) => lerp(0.45, 0.25, k);
/** De los que siguen disparando, cuántos son de los frágiles (recluta y androide tirador): más de la mitad al principio, y siguen saliendo al final. */
export const parteFragil = (k: number) => lerp(0.6, 0.45, k);
/** Desde qué punto de la escalada aparece cada uno, y en qué orden se van turnando. */
export const CQC_DESDE = [["cyberblade", 0], ["cybershock", 0.15], ["cyberblade", 0], ["cyberbreacher", 0.35], ["cyberaxe", 0.55], ["cybertwin", 0.45], ["cyberhammer", 0.6]] as const;
/** Mientras dura el principio, los que llevan arma larga salen con pistola. */
const LARGAS = /^(cyberrifle|cybershotgun|cyberelite|cybercaptain|cybermarker|cybersuppress|gunner)$/, HASTA_PISTOLA = 0.12;
/**
 * Reparto de la tropa de a pie según el nivel. Va por cupos, no a suertes: en cada sala hay su parte de cuerpo a cuerpo
 * (con el azar, unas salían sin ninguno y otras con todos). `fijo`: tipo que no se toca (objetivo prioritario del nivel).
 */
export class Reparto {
  private debe = 0.5; private turno = 0; private flojos = 0.5; private nf = 0; private de = -99;
  tipo(kind: string, index: number, fijo?: string | null): string {
    if (kind === fijo || index < 0) return kind;
    if (index !== this.de) { this.de = index; this.debe = 0.5; this.turno = 0; this.flojos = 0.5; this.nf = 0; }
    const k = escala(index).k; if (LARGAS.test(kind) && k < HASTA_PISTOLA) kind = "cyberpistol";
    if (kind !== "cyberpistol") return kind;
    this.debe += parteCqc(k); if (this.debe < 1 - 1e-9) return this.tirador(k); this.debe -= 1;
    for (let i = 0; i < CQC_DESDE.length; i++) { const [q, d] = CQC_DESDE[this.turno++ % CQC_DESDE.length]; if (k >= d) return q; }
    return "cyberblade";
  }
  /** Raso que dispara: cibersoldado o uno de los frágiles, por cupo; el androide (arma larga) no sale en los primeros niveles. */
  private tirador(k: number): string {
    this.flojos += parteFragil(k); if (this.flojos < 1 - 1e-9) return "cyberpistol"; this.flojos -= 1;
    return this.nf++ % 5 % 2 === 1 && k >= HASTA_PISTOLA ? "cyberlight" : "cyberrecruit";
  }
}
