// Cielos de los escenarios al aire libre (azoteas, arena, nexo y ciudad de la cacería). Una sola esfera con un sombreado
// propio pinta degradado, sol o luna, nubes que se mueven, estrellas, tres planos de siluetas lejanas y, mirando hacia
// abajo, la ciudad (o la rejilla) del fondo perdiéndose en la bruma: así no hay borde del mundo en ninguna dirección.
// Sin luces, sin texturas y con dos llamadas de dibujo (cielo y partículas del aire).
import * as THREE from "three";

export interface SkyLook {
  /** Colores del cenit, media altura y horizonte; `haze` es la bruma del fondo (igual que la niebla de la escena). */
  top: number; mid: number; haze: number;
  sun?: { dir: [number, number, number]; color: number; size: number; glow: number };
  clouds?: { cover: number; light: number; dark: number; wind: number };
  /** 0 a 1. */ stars?: number;
  /** Plató: el cielo es una cúpula de pantallas. Se ven juntas, paneles descolgados o averiados, la pasarela de servicio con su puerta y la luna, que es un foco. `yaw`: hacia dónde cae la puerta (vueltas, 0 a 1). */
  plato?: { yaw: number };
  /** Siluetas: color de cerca, alto (tangente del ángulo) y ventanas encendidas (0 a 1, color). `slab`: monolitos sin ventanas y con canto. */
  far: { color: number; height: number; lit: number; window: number; slab?: boolean };
  /** Lo que hay abajo: metros por debajo del suelo, color y si es ciudad o rejilla. */
  below: { depth: number; color: number; line: number; grid?: boolean };
  /** Partículas del aire: color, tamaño (m), cantidad y deriva (m/s). */
  air?: { color: number; size: number; count: number; drift: [number, number, number]; glow?: boolean };
}

/** Mientras una partida tiene su propio cielo, el vestíbulo no toca ni el fondo ni la niebla (world.ts). */
export const skyOwner = { on: false };

const V = /* glsl */`varying vec3 vD; void main(){ vD = position; gl_Position = (projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0)).xyww; }`;
const F = /* glsl */`
precision highp float; varying vec3 vD;
uniform float uDoor, uT, uStars, uCover, uWind, uFarH, uLit, uDepth, uSunSize, uSunGlow; uniform vec3 uTop, uMid, uHaze, uSunDir, uSun, uCloudL, uCloudD, uFar, uWin, uLow, uLine;
float h1(float n){ return fract(sin(n * 91.345) * 47453.5453); }
float h2(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + vec2(1., 1.)), f.x), f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < OCT; i++) { s += a * vn(p); p = p * 2.03 + 17.1; a *= .5; } return s; }
// Un plano de edificios: n por vuelta, base y amplitud en tangente del ángulo; devuelve color y cobertura
vec4 row(float az, float el, float n, float base, float amp, float haze, float seed, float px){
  float c = floor(az * n), f = fract(az * n), r = h1(c + seed), w = .5 + .5 * h1(c * 1.7 + seed), H = base + amp * r * r;
  float in1 = step(abs(f - .5), w * .5); H *= mix(.62, 1., in1);
  float step2 = step(abs(f - .5), w * .22) * step(.55, r); H += step2 * amp * .16;
  float mast = step(abs(f - .5), .018) * step(.72, r); H += mast * amp * .3;
  float a = 1. - smoothstep(H - px, H + px, el); if (a <= 0.) return vec4(0.);
  vec3 col = mix(uFar * (.75 + .5 * h1(c * 3.1 + seed)), uHaze, haze);
  #ifdef SLAB
    float edge = (1. - smoothstep(0., .035, abs(abs(f - .5) - w * .5))) + (1. - smoothstep(0., px * 5., H - el)); col += uWin * edge * uLit * (1. - haze);
  #else
    vec2 g = vec2(f * floor(8. + 10. * h1(c + 4.)), el * 1.0 / (.0085 * (1.6 - haze))), gi = floor(g), gf = fract(g);
    float on = step(1. - uLit, h2(gi + c * 7.3)) * step(.22, gf.x) * step(gf.x, .8) * step(.3, gf.y) * step(gf.y, .8) * step(el, H - .012);
    col = mix(col, mix(uWin, uWin.zyx, step(.8, h1(c * 5.)) * .6), on * (1. - haze) * .85);
  #endif
  return vec4(col, a);
}
void main(){
  vec3 d = normalize(vD); float hz = max(length(d.xz), 1e-4), el = d.y / hz, y = max(d.y, 0.);
  vec3 col = mix(uHaze, uMid, smoothstep(0., .26, y)); col = mix(col, uTop, smoothstep(.16, .85, y));
  float s = max(dot(d, uSunDir), 0.);
  col += uSun * uSunGlow * (pow(s, 6.) * .14 + pow(s, 48.) * .3);
  if (uStars > 0. && y > .03) { vec2 q = vec2(atan(d.x, d.z) * 46., asin(d.y) * 46.), i = floor(q), f = fract(q) - .5; float r = h2(i), tw = .7 + .3 * sin(uT * (1. + r * 3.) + r * 40.); vec2 o = (vec2(h2(i + 3.1), h2(i + 7.7)) - .5) * .7; col += vec3(.8, .9, 1.) * uStars * step(.8, r) * tw * smoothstep(.09 * r, 0., length((f - o) * vec2(cos(asin(d.y)), 1.))) * smoothstep(.03, .25, y); }
  float disco = smoothstep(cos(uSunSize), cos(uSunSize * .82), s) * step(1e-4, uSunSize);
  #ifdef PLATO
    if (disco > 0.) { vec3 U = normalize(cross(uSunDir, vec3(0., 1., 0.))), W = cross(U, uSunDir); vec2 q = vec2(dot(d, U), dot(d, W)) / uSunSize * 5.; q.x += .5 * mod(floor(q.y), 2.); disco *= .5 + .62 * smoothstep(.52, .2, length(fract(q) - .5)); } // (la luna es un foco de muchos emisores)
  #endif
  col = mix(col, uSun * 1.6, disco);
  if (uCover > 0. && y > .015) {
    vec2 p = d.xz / (d.y + .16) * 1.15 + vec2(uT * uWind, uT * uWind * .35); float n = fbm(p * 1.3), c = smoothstep(1. - uCover, 1.42 - uCover, n + .12 * fbm(p * 5.));
    float sh = clamp(.55 + (n - fbm(p * 1.3 + uSunDir.xz * .22)) * 2.6, 0., 1.);
    col = mix(col, mix(uCloudD, uCloudL, sh) + uSun * pow(s, 10.) * .25 * uSunGlow, c * smoothstep(.015, .2, y) * .92);
  }
  float az = atan(d.x, d.z) / 6.2831853 + .5, px = max(fwidth(el), 1e-4); if (az < 0.) az += 1.;
  if (el > -.02 && el < uFarH * 1.9) {
    vec4 r;
    r = row(az, el, 120., uFarH * .16, uFarH * .62, .82, 11., px); col = mix(col, r.rgb, r.a);
    r = row(az, el, 74., uFarH * .1, uFarH * .85, .6, 37., px); col = mix(col, r.rgb, r.a);
    r = row(az, el, 46., uFarH * .03, uFarH * .72, .32, 71., px); col = mix(col, r.rgb, r.a);
    col = mix(col, uHaze, exp(-max(el, 0.) * 26.) * .85); // (bruma por alturas: pesa abajo y deja libres las cimas)
  }
  #ifdef PLATO
  // La cúpula: paneles de pantalla. De lejos cuela; si te fijas, el cielo tiene juntas y alguna pieza no va
  if (d.y > .0) {
    float lat = asin(clamp(d.y, 0., 1.)) / .155, fil = floor(lat), n = fil < 5. ? 44. : fil < 8. ? 22. : 11., u = az * n + fil * .5, col1 = floor(u); vec2 pf = vec2(fract(u), fract(lat));
    vec2 aw = vec2(n / (6.2831853 * max(hz, .15)), 1. / .155) * .0016; vec2 e = min(pf, 1. - pf); float junta = 1. - min(smoothstep(aw.x * .5, aw.x * 1.6, e.x), smoothstep(aw.y * .5, aw.y * 1.6, e.y));
    float r = h2(vec2(col1, fil) + 5.3), b = h2(vec2(fil, col1) + 91.7); col *= .95 + .1 * r; // (cada panel, con su calibrado)
    col = mix(col, col.brg * 1.1 + .006, step(.965, r) * .28); // (descolgado de color)
    float tic = h2(vec2(floor(uT * 9.), 3.)), turno = floor(uT / 7.), elegido = step(.97, h2(vec2(col1 + turno * 7., fil + turno))) * step(fract(uT / 7.), .06); col = mix(col, col * (.35 + 1.5 * tic) + uSun * .05 * step(.5, fract(d.y * 140.)), elegido); // (parpadeo de uno o dos paneles cada 7 s)
    float roto = step(.982, b) * step(1.5, fil) * step(fil, 6.5); // (apagado: se ve la celosía que hay detrás y un piloto)
    if (roto > 0.) { vec2 q = abs(fract(pf * vec2(3., 2.)) - .5); float cel = smoothstep(.05, .035, abs(q.x - q.y)) + smoothstep(.46, .475, max(q.x, q.y)); vec3 tr = vec3(.006, .008, .011) + vec3(.045, .05, .06) * min(cel, 1.); tr += vec3(1., .12, .06) * smoothstep(.02, .008, length((pf - vec2(.9, .12)) * vec2(1., .7))) * (.4 + .6 * step(.5, fract(uT * .5 + b * 9.))); col = mix(col, tr, step(.02, e.x) * step(.02, e.y)); }
    col *= 1. - .5 * junta;
    // Pasarela de servicio pegada a la pantalla, con una puerta entreabierta: por ahí se sale del cielo
    float da = (fract(az - uDoor + .5) - .5) * 6.2831853 * hz, y0 = .335, dy = d.y - y0; float arco = smoothstep(.62, .56, abs(da));
    if (arco > 0.) {
      vec3 hierro = vec3(.012, .014, .018); float piso = step(abs(dy), .0032), baranda = step(abs(dy - .03), .0011) + step(abs(dy - .016), .0008), pie = step(abs(fract(da * 22.) - .5), .03) * step(0., dy) * step(dy, .031), esc = step(abs(fract(da * 5.5) - .5), .018) * step(dy, 0.) * step(-.05, dy);
      col = mix(col, hierro, min(1., piso + baranda + pie + esc) * arco);
      vec2 p = vec2(da, dy); float marco = step(abs(p.x), .0205) * step(.003, p.y) * step(p.y, .068), hueco = step(abs(p.x), .0165) * step(.003, p.y) * step(p.y, .064), luz = step(p.x, -.004);
      col = mix(col, hierro * 1.6, marco); col = mix(col, mix(vec3(.05, .055, .06), vec3(1.25, 1.02, .68), luz), hueco);
      col += vec3(1., .78, .48) * (.05 * exp(-dot(p - vec2(-.01, .03), p - vec2(-.01, .03)) * 900.)) * (1. - hueco);
    }
  }
  #endif
  if (el < 0.) {
    float D = uDepth + max(cameraPosition.y, 0.), k = D / max(-d.y, 1e-3), dist = k * hz; vec2 p = cameraPosition.xz + d.xz * k; vec3 g;
    #ifdef GRID
      vec2 q = abs(fract(p / 9.) - .5) * 9., w = vec2(.05 + dist * .0035); vec2 l = 1. - smoothstep(w * .4, w, .5 * 9. - q); float pulse = .5 + .5 * sin(p.x * .05 + p.y * .03 - uT * 1.2);
      g = uLow + uLine * max(l.x, l.y) * (.3 + .7 * pulse * pulse);
      vec2 cell = floor(p / 9.); g += uLine * .22 * step(.93, h2(cell)) * (.6 + .4 * sin(uT * 2. + h2(cell + 2.) * 30.));
    #else
      vec2 c = floor(p / 34.), q = fract(p / 34.) * 34.; float st = max(step(q.x, 7.), step(q.y, 7.)); vec2 sub = floor(q / 9.), sf = fract(q / 9.); float r = h2(c * 4. + sub);
      vec3 roof = uLow * (.6 + .75 * r) * (.82 + .18 * step(.12, sf.x) * step(.12, sf.y)); roof *= 1. - .35 * step(sf.x + sf.y, .55) * step(.5, r); // (cubiertas con pretil y sombra del vecino)
      g = mix(roof, uLow * .42, st);
      float lane = step(abs(abs(q.x - 3.5) - 1.5), .5) * step(7., q.y) + step(abs(abs(q.y - 3.5) - 1.5), .5) * step(7., q.x), along = q.x < 7. ? p.y : p.x, car = step(.72, h2(vec2(floor((along + uT * 7.) / 6.), c.x + c.y * 3.)));
      g += uLine * lane * (.12 + car * .5);
    #endif
    float fogK = 1. - exp(-dist * .0065 - D * .003); col = mix(col, mix(g, uHaze, fogK), smoothstep(0., .035, -el));
  }
  gl_FragColor = vec4(col, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const AV = /* glsl */`uniform float uT, uSize; uniform vec3 uDrift; attribute float r; varying float vA;
void main(){ const vec3 B = vec3(36., 16., 36.); vec3 p = position * B + uDrift * uT * (.6 + .8 * r) + vec3(sin(uT * .7 + r * 40.), sin(uT * .5 + r * 90.) * .6, cos(uT * .6 + r * 70.)) * .35;
  p = mod(p - cameraPosition + B * .5, B) - B * .5; float d = length(p); vA = smoothstep(18., 10., d) * smoothstep(.5, 2., d) * (.45 + .55 * r); p += cameraPosition;
  vec4 m = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * m; gl_PointSize = clamp(uSize * (.5 + r) * projectionMatrix[1][1] * 400. / max(-m.z, .1), 1., 14.); }`;
const AF = /* glsl */`uniform vec3 uC; uniform float uA; varying float vA; void main(){ float d = length(gl_PointCoord - .5); if (d > .5) discard; gl_FragColor = vec4(uC, vA * uA * smoothstep(.5, .1, d));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class Sky {
  readonly group = new THREE.Group();
  private mats: THREE.ShaderMaterial[] = []; private geos: THREE.BufferGeometry[] = []; private t = 0;
  constructor(private scene: THREE.Scene, look: SkyLook, low = false) {
    const c = (h: number) => new THREE.Color(h), u = (value: unknown) => ({ value });
    const sun = look.sun, cl = look.clouds, defines: Record<string, unknown> = { OCT: low ? 2 : 4 };
    if (look.plato) defines.PLATO = 1; if (look.far.slab) defines.SLAB = 1; if (look.below.grid) defines.GRID = 1;
    const dome = new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: F, defines, side: THREE.BackSide, depthWrite: false, fog: false, uniforms: {
      uDoor: u(look.plato?.yaw ?? 0), uT: u(0), uTop: u(c(look.top)), uMid: u(c(look.mid)), uHaze: u(c(look.haze)), uStars: u(look.stars ?? 0),
      uSunDir: u(new THREE.Vector3(...(sun?.dir ?? [0, 1, 0])).normalize()), uSun: u(c(sun?.color ?? 0)), uSunSize: u(sun?.size ?? 0), uSunGlow: u(sun?.glow ?? 0),
      uCover: u(cl?.cover ?? 0), uWind: u(cl?.wind ?? 0), uCloudL: u(c(cl?.light ?? 0)), uCloudD: u(c(cl?.dark ?? 0)),
      uFar: u(c(look.far.color)), uFarH: u(look.far.height), uLit: u(look.far.lit), uWin: u(c(look.far.window)), uDepth: u(look.below.depth), uLow: u(c(look.below.color)), uLine: u(c(look.below.line)),
    } });
    const g = new THREE.SphereGeometry(1, 32, 24), m = new THREE.Mesh(g, dome); this.geos.push(g); this.mats.push(dome);
    // (se dibuja al final de lo opaco, a la profundidad máxima: solo cuesta en los píxeles que de verdad son cielo)
    m.renderOrder = 900; m.frustumCulled = false; m.raycast = () => {}; m.name = "cielo"; this.group.add(m);
    if (look.air) {
      const n = low ? Math.round(look.air.count / 2) : look.air.count, p = new Float32Array(n * 3), r = new Float32Array(n); let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
      for (let i = 0; i < n; i++) { p.set([rnd(), rnd(), rnd()], i * 3); r[i] = rnd(); }
      const pg = new THREE.BufferGeometry(); pg.setAttribute("position", new THREE.BufferAttribute(p, 3)); pg.setAttribute("r", new THREE.BufferAttribute(r, 1));
      const am = new THREE.ShaderMaterial({ vertexShader: AV, fragmentShader: AF, transparent: true, depthWrite: false, fog: false, blending: look.air.glow ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { uT: u(0), uSize: u(look.air.size), uDrift: u(new THREE.Vector3(...look.air.drift)), uC: u(c(look.air.color)), uA: u(look.air.glow ? 0.9 : 0.55) } });
      const pts = new THREE.Points(pg, am); pts.frustumCulled = false; pts.raycast = () => {}; pts.name = "aire"; this.geos.push(pg); this.mats.push(am); this.group.add(pts);
    }
    this.group.userData.noMerge = true; scene.add(this.group); skyOwner.on = true;
  }
  update(dt: number) { this.t += dt; for (const m of this.mats) m.uniforms.uT.value = this.t; }
  dispose() { this.scene.remove(this.group); for (const g of this.geos) g.dispose(); for (const m of this.mats) m.dispose(); skyOwner.on = false; }
}

// ---------- Los cuatro cielos ----------
export const SKIES: Record<"skyline" | "arena" | "nexus" | "hunt" | "noche" | "ocaso" | "alba" | "tormenta", SkyLook> = {
  // Azoteas (24/12): de noche y de mentira. La ciudad de neón de la cacería, pero proyectada en una cúpula de pantallas
  skyline: { top: 0x060c18, mid: 0x142a3e, haze: 0x23434f, sun: { dir: [-0.55, 0.5, -0.6], color: 0xd6e6f6, size: 0.05, glow: 0.4 }, clouds: { cover: 0.5, light: 0x5e4a74, dark: 0x0f1d2c, wind: 0.008 }, stars: 0.7, plato: { yaw: 0.62 },
    far: { color: 0x0a121c, height: 0.34, lit: 0.36, window: 0x8fdcff }, below: { depth: 70, color: 0x10181f, line: 0xffb070 }, air: { color: 0xaed4e0, size: 0.02, count: 180, drift: [1.5, -0.05, 0.5] } },
  // Arena: noche de combate, resplandor rosa de la ciudad y estrellas arriba
  arena: { top: 0x070611, mid: 0x1c1232, haze: 0x3a2044, sun: { dir: [0.5, 0.5, 0.62], color: 0xdfe4ff, size: 0.028, glow: 0.35 }, clouds: { cover: 0.42, light: 0x5a3466, dark: 0x1d1430, wind: 0.004 }, stars: 0.9,
    far: { color: 0x120c20, height: 0.26, lit: 0.34, window: 0xffc27a }, below: { depth: 26, color: 0x1a1524, line: 0xff9a4a }, air: { color: 0xffc070, size: 0.026, count: 200, drift: [0.25, 0.35, 0.1], glow: true } },
  // Nexo: vacío de datos; monolitos con el canto encendido y una rejilla infinita abajo
  nexus: { top: 0x01030a, mid: 0x06222e, haze: 0x0b3a44, clouds: { cover: 0.5, light: 0x1a7f86, dark: 0x062630, wind: 0.01 }, stars: 0.55,
    far: { color: 0x04121a, height: 0.4, lit: 0.55, window: 0x39c8d8, slab: true }, below: { depth: 34, color: 0x02090e, line: 0x2fc4d4, grid: true }, air: { color: 0x7ff0e0, size: 0.03, count: 260, drift: [0, 0.55, 0], glow: true } },
  // Cacería: nubes bajas teñidas por el neón, sobre la lluvia que ya había
  hunt: { top: 0x07101c, mid: 0x15303f, haze: 0x1c3f4b, clouds: { cover: 0.8, light: 0x6a4a74, dark: 0x0e1b28, wind: 0.014 },
    far: { color: 0x050a10, height: 0.42, lit: 0.34, window: 0x7fd8ff }, below: { depth: 1.5, color: 0x070c10, line: 0x000000 } },
  // Raid: el patio de un edificio en mitad de la ciudad, a cuatro horas distintas
  noche: { top: 0x050a14, mid: 0x12233a, haze: 0x2a3f52, sun: { dir: [-0.5, 0.55, -0.55], color: 0xdbe8f8, size: 0.03, glow: 0.4 }, clouds: { cover: 0.46, light: 0x46566c, dark: 0x0d1826, wind: 0.006 }, stars: 0.8,
    far: { color: 0x0a1420, height: 0.3, lit: 0.36, window: 0xffcf8a }, below: { depth: 6, color: 0x10171f, line: 0xffb070 } },
  ocaso: { top: 0x1c2f52, mid: 0x8a5a64, haze: 0xd08a5c, sun: { dir: [-0.8, 0.16, -0.5], color: 0xffc27a, size: 0.05, glow: 1.1 }, clouds: { cover: 0.5, light: 0xf0a878, dark: 0x5a4256, wind: 0.005 },
    far: { color: 0x3a2f40, height: 0.28, lit: 0.12, window: 0xffd9a0 }, below: { depth: 6, color: 0x2c2630, line: 0xffb070 } },
  alba: { top: 0x3f5f80, mid: 0x8fa9b8, haze: 0xb9c6c8, sun: { dir: [0.7, 0.25, 0.6], color: 0xfff0d6, size: 0.03, glow: 0.6 }, clouds: { cover: 0.62, light: 0xdfe4e4, dark: 0x8397a4, wind: 0.007 },
    far: { color: 0x5c707c, height: 0.26, lit: 0.05, window: 0xfff2d0 }, below: { depth: 6, color: 0x55636a, line: 0xd8d8c8 }, air: { color: 0xe8eeee, size: 0.03, count: 160, drift: [0.4, -0.05, 0.2] } },
  tormenta: { top: 0x1a222b, mid: 0x36444f, haze: 0x55636c, clouds: { cover: 0.9, light: 0x66757f, dark: 0x232d36, wind: 0.02 },
    far: { color: 0x1f2a33, height: 0.27, lit: 0.24, window: 0xd6e6ee }, below: { depth: 6, color: 0x1c242a, line: 0xc0ccd0 }, air: { color: 0xc4d4de, size: 0.022, count: 420, drift: [1.8, -9, 0.6] } },
};
