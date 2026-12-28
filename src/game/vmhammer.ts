import { Object3D, Quaternion, Vector3 } from "three";
import { easeBy } from "./vmpose";

// Coordenadas relativas al ancla charge, medidas en el armazón de cada modelo.
// El martillo gira aparte, a la vez que el pulgar (hammer.ts).
// Referencia de respaldo para armazones sin pivote independiente.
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
  const hammer = group.getObjectByName("mov_martillo");
  if (hammer) {
    // (nota del usuario, 28/12: enganchaba con la uña y el pulgar hacía un arco alto. Apoya la yema, cerca del nudillo, y se tiende sobre la cresta)
    const YEMA = 0.22;
    // Cresta en coordenadas del pivote de A. La rotación ya viene del mecanismo.
    const tip = modelId === "x-p3-rev-45lc" ? new Vector3(-0.018, 0.024, 0) : new Vector3(-0.014, 0.017, 0);
    const target = hammer.localToWorld(tip);
    const follow = easeBy("io", (elapsed - 0.008) / 0.085) * (1 - easeBy("io", (elapsed - 0.255) / 0.165));
    const [base, mid, distal] = thumb;
    const start = base.quaternion.clone();
    const bend = mid.quaternion.clone();
    const pivot = new Vector3(), from = new Vector3(), to = new Vector3();
    const inverse = new Quaternion(), delta = new Quaternion();
    // Ajuste de alcance en dos articulaciones. Se conserva la palma y se limita la flexión.
    for (let i = 0; i < 4; i++) {
      for (const joint of [base, mid]) {
        joint.getWorldPosition(pivot);
        distal.getWorldPosition(from).lerp(mid.getWorldPosition(to), -YEMA);
        joint.getWorldQuaternion(inverse).invert();
        from.sub(pivot).normalize().applyQuaternion(inverse);
        to.copy(target).sub(pivot).normalize().applyQuaternion(inverse);
        delta.setFromUnitVectors(from, to);
        joint.quaternion.multiply(delta);
        if (joint === mid) {
          const angle = bend.angleTo(mid.quaternion);
          if (angle > 0.85) mid.quaternion.slerp(bend, 1 - 0.85 / angle);
        }
      }
    }
    distal.rotateX(0.3 * pull * follow); // (la punta cierra al tirar)
    base.quaternion.slerp(start, 1 - follow);
    mid.quaternion.slerp(bend, 1 - follow);
    base.updateWorldMatrix(true, true);
    return;
  }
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
