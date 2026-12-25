/** Desplazamiento vertical del arma en metros. Se integra la bajada desde el punto más alto. */
export class JumpOffset {
  private fall = 0;
  private impact = 0;
  private elapsed = 1;
  private offset = 0;

  update(dt: number, grounded: boolean, vy: number): number {
    let target = 0;
    if (!grounded) {
      this.elapsed = 1;
      this.fall = vy >= 0 ? 0 : this.fall - vy * dt;
      target = Math.max(-0.018, Math.min(0.005, -vy * 0.0035));
    } else {
      if (this.fall > 0) {
        this.impact = Math.min(1, Math.sqrt(this.fall / 3));
        this.fall = 0;
        this.elapsed = 0;
      }
      if (this.elapsed < 0.48) {
        this.elapsed += dt;
        // Compresión, rebote más pequeño y vuelta a reposo.
        const t = Math.min(1, this.elapsed / 0.48);
        target = -0.024 * this.impact * Math.sin(2 * Math.PI * t) * (1 - t);
      }
    }
    const limit = 0.072 * dt;
    this.offset += Math.max(-limit, Math.min(limit, target - this.offset));
    return this.offset;
  }
}
