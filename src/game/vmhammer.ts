import { Object3D, Quaternion, Vector3 } from "three";
import { easeBy } from "./vmpose";

// Coordenadas relativas al ancla charge, medidas en el armazón de cada modelo.
// El martillo pertenece a la malla del armazón y aún no tiene pivote independiente.
const spurs: Record<string, readonly [number, number, number]> = {
  "x-p3-rev-45lc": [-0.019, 0.006, -0.003],
  "x-p5-magnum": [-0.012, 0.004, -0.003],
};

export function cockPhase(seconds: number) {
  // Apoyar la yema, arrastrar hasta el clic de 220 ms y soltar sin mover la palma.
  const touch = easeBy("io", (seconds - 0.025) / 0.13);
  const pull = easeBy("i", (seconds - 0.155) / 0.065);
  const release = easeBy("io", (seconds - 0.25) / 0.17);
  return { weight: touch * (1 - release), pull };
}

/** Tras resolver el agarre de cada fotograma, solo sobre el pulgar derecho V2.
 *  La pose base se reconstruye en Arms.update, por lo que no se acumula giro. */
export function cockThumb(
  modelId: string, elapsed: number, thumb: readonly Object3D[], group: Object3D, charge: Vector3,
) {
  const offset = spurs[modelId];
  if (!offset || thumb.length !== 3 || elapsed <= 0 || elapsed >= 0.42) return;
  const { weight, pull } = cockPhase(elapsed);
  if (!weight) return;
  const target = charge.clone().add(new Vector3(...offset));
  target.x -= 0.008 * pull;
  target.y += 0.006 - 0.007 * pull;
  group.localToWorld(target);

  const [base, mid, distal] = thumb;
  // Flexionar antes de orientar la base evita que la yema rebase la cresta.
  mid.rotateX((modelId === "x-p3-rev-45lc" ? 0.67 : 0.28) * weight);
  distal.rotateX((0.32 + 0.28 * pull) * weight);
  const pivot = base.getWorldPosition(new Vector3());
  const knuckle = mid.getWorldPosition(new Vector3());
  const tip = distal.getWorldPosition(new Vector3()).lerp(knuckle, -0.79);
  const local = base.getWorldQuaternion(new Quaternion()).invert();
  const from = tip.sub(pivot).normalize().applyQuaternion(local);
  const to = target.sub(pivot).normalize().applyQuaternion(local);
  const aim = new Quaternion().setFromUnitVectors(from, to);
  base.quaternion.multiply(new Quaternion().slerp(aim, weight));
  base.updateWorldMatrix(true, true);
}
