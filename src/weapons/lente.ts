import type { MeshStandardMaterial } from "three";

/** Recubrimiento fino del cristal. Depende de la incidencia en coordenadas
 * de vista. Sin mapas de entorno, texturas, luces o pases adicionales. */
export function recubrir(m: MeshStandardMaterial) {
  m.roughness = .14;
  m.metalness = .08;
  m.opacity = Math.min(.28, m.opacity);
  m.depthWrite = false;
  m.forceSinglePass = true;
  m.customProgramCacheKey = () => "cristal-1";
  m.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace("#include <opaque_fragment>", `
      vec3 ojo = normalize(vViewPosition);
      float sesgo = 1.0 - abs(dot(normal, ojo));
      vec3 reflejo = reflect(-ojo,normal);
      float cielo = smoothstep(-.10,.18,reflejo.y+.24*reflejo.x);
      float franja = 1.0 - smoothstep(.01,.08,abs(reflejo.y+.24*reflejo.x-.10));
      outgoingLight = outgoingLight*.55 + mix(vec3(.026,.05,.058),vec3(.09,.24,.29),cielo)
        + vec3(.12,.17,.19)*franja;
      diffuseColor.a = min(.55,diffuseColor.a + sesgo*sesgo*.26);
      #include <opaque_fragment>`);
  };
}
