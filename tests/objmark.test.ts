import { describe, expect, it } from "vitest";
import { MARK_MARGIN, objMarkAt } from "../src/game/objmark";

const W = 1280, H = 720;

describe("marcador de objetivo: posición en pantalla (E07)", () => {
  it("sobre el objetivo cuando se ve dentro del margen", () => {
    const s = objMarkAt(640, 360, false, W, H);
    expect(s).toEqual({ x: 640, y: 360, off: false });
  });
  it("fuera de cámara: se queda en el borde más cercano", () => {
    expect(objMarkAt(-50, 360, false, W, H)).toMatchObject({ x: MARK_MARGIN.left, off: true });
    expect(objMarkAt(2000, 360, false, W, H)).toMatchObject({ x: W - MARK_MARGIN.right, off: true });
    expect(objMarkAt(640, -10, false, W, H)).toMatchObject({ y: MARK_MARGIN.top, off: true });
    expect(objMarkAt(640, 900, false, W, H)).toMatchObject({ y: H - MARK_MARGIN.bottom, off: true });
    // dentro del margen en un eje y fuera en el otro: solo se sujeta el eje que sale
    expect(objMarkAt(640, 10, false, W, H)).toEqual({ x: 640, y: MARK_MARGIN.top, off: true });
  });
  it("objetivo detrás de la cámara: el borde corresponde a su lado real (no al espejo)", () => {
    // proyectado a la izquierda-arriba por estar detrás a la derecha-abajo: debe salir a la derecha-abajo
    expect(objMarkAt(100, 100, true, W, H)).toEqual({ x: W - 100, y: H - 100, off: true });
    expect(objMarkAt(W / 2, H / 2, true, W, H)).toEqual({ x: W / 2, y: H / 2, off: true });
  });
});
