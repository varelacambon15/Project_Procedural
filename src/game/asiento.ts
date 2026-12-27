// Peso del arma al recargar: cada golpe (sacar el cargador, encajarlo, montar, meter un cartucho) empuja un muelle
// amortiguado que se suma a la pose. Lo dispara el mismo paso que suena, así que el movimiento y el sonido van juntos.
// Solo lógica, sin Three.js. Ejes de cámara: +Y arriba, +Z hacia el jugador; giros en radianes [cabeceo, guiñada, alabeo].

export type Golpe6 = readonly [number, number, number, number, number, number];

/** Desvío máximo que busca cada golpe en un arma de peso 1 (m y rad): [x, y, z, cabeceo, guiñada, alabeo]. */
export const GOLPES: Readonly<Record<string, Golpe6>> = {
  // El cargador se agarra al salir: tira del arma hacia abajo y la ladea
  cargador_fuera: [-0.002, -0.009, 0.002, -0.022, 0.01, 0.03],
  // La palma lo asienta de un golpe: el arma salta hacia arriba y cabecea
  cargador_dentro: [0.002, 0.014, 0.003, 0.05, -0.012, -0.035],
  // Corredera, palanca o bombeo: vuelve adelante de golpe
  armar: [0.001, -0.004, -0.013, -0.034, 0.008, 0.022],
  cargar_cartucho: [0.001, 0.006, 0.001, 0.018, 0, -0.014],
  cargar: [0.001, 0.005, 0.001, 0.014, 0, -0.012],
  abrir_tambor: [-0.003, -0.004, 0, -0.012, 0.012, 0.03],
  cerrar_tambor: [0.005, 0.003, 0, 0.014, -0.02, -0.05],
  vaciar: [0, 0.007, 0.004, 0.03, 0, 0],
  abrir_tapa: [0, 0.004, 0.002, 0.014, 0, 0.01],
  cerrar_tapa: [0, -0.009, 0, -0.028, 0, -0.01],
};

/** Muelle por clase: `k` rigidez (1/s²), `z` amortiguación (<1 rebota) y `peso` (cuánto acusa el golpe). */
const CLASE: Readonly<Record<string, { k: number; z: number; peso: number }>> = {
  pistol: { k: 620, z: 0.42, peso: 1.1 }, revolver: { k: 480, z: 0.45, peso: 1 }, smg: { k: 520, z: 0.45, peso: 1 },
  rifle: { k: 420, z: 0.46, peso: 0.95 }, bullpup: { k: 440, z: 0.48, peso: 0.9 }, shotgun: { k: 380, z: 0.46, peso: 1 },
  sniper: { k: 300, z: 0.5, peso: 0.85 }, lmg: { k: 240, z: 0.52, peso: 0.8 },
};

export class Asiento {
  readonly x = [0, 0, 0, 0, 0, 0];
  private v = [0, 0, 0, 0, 0, 0];
  private c = CLASE.rifle;
  /** Hay algo que mover (en reposo no cuesta nada). */ vivo = false;

  clase(tipo: string) { this.c = CLASE[tipo] ?? CLASE.rifle; }
  reset() { this.x.fill(0); this.v.fill(0); this.vivo = false; }

  /** Golpe seco: velocidad inicial que lleva el muelle hasta el desvío pedido. */
  golpe(evento: string, fuerza = 1) {
    const g = GOLPES[evento]; if (!g) return;
    // (pico de un muelle amortiguado lanzado desde el reposo: x = v/ω · exp(−z·acos(z)/√(1−z²)))
    const { k, z, peso } = this.c, w = Math.sqrt(k), pico = Math.exp((-z * Math.acos(z)) / Math.sqrt(1 - z * z)) / w;
    for (let i = 0; i < 6; i++) this.v[i] += (g[i] * peso * fuerza) / pico;
    this.vivo = true;
  }

  /** Avanza con la solución exacta del muelle: el movimiento es el mismo a 30 que a 240 fotogramas. */
  update(dt: number) {
    if (!this.vivo || dt <= 0) return;
    const { k, z } = this.c, w = Math.sqrt(k), wd = w * Math.sqrt(1 - z * z), e = Math.exp(-z * w * dt), c = Math.cos(wd * dt), s = Math.sin(wd * dt);
    let resto = 0;
    for (let i = 0; i < 6; i++) {
      const x = this.x[i], v = this.v[i], b = (v + z * w * x) / wd;
      this.x[i] = e * (x * c + b * s);
      this.v[i] = e * (v * c - ((v * z * w + k * x) / wd) * s);
      resto = Math.max(resto, Math.abs(this.x[i]), Math.abs(this.v[i]) / w);
    }
    if (resto < 1e-5) this.reset();
  }
}
