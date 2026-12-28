import { expect, it, vi } from "vitest";
import * as T from "three";
import { liberaArma, shareGeometry } from "../src/game/dispose";

it("libera geometría y pantalla propias y conserva la malla de catálogo", () => {
  const modelo = new T.Mesh(new T.BoxGeometry(), new T.MeshStandardMaterial());
  shareGeometry(modelo);
  const texture = new T.CanvasTexture({} as HTMLCanvasElement);
  const pantalla = new T.Mesh(new T.PlaneGeometry(), new T.MeshBasicMaterial({ map: texture }));
  pantalla.userData.pantalla = true;
  const raiz = new T.Group().add(modelo, pantalla);
  const plantilla = vi.spyOn(modelo.geometry, "dispose");
  const lienzo = vi.spyOn(texture, "dispose");
  const quad = vi.spyOn(pantalla.geometry, "dispose");
  const mat = vi.spyOn(pantalla.material, "dispose");
  liberaArma(raiz);
  expect(plantilla).not.toHaveBeenCalled();
  expect(lienzo).toHaveBeenCalledOnce();
  expect(quad).toHaveBeenCalledOnce();
  expect(mat).toHaveBeenCalledOnce();
});
