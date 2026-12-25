// Campo de tiro (sala lejos del hall, se baja en ascensor): se monta la primera vez que se visita, por trozos, y solo se
// dibuja estando en él. Aquí va todo lo suyo: paredes, techo, líneas, puestos (rangekit.ts), coberturas, zona de pruebas,
// paneles de datos y la ciudad nocturna (nightcity.ts). Coordenadas del campo: línea de tiro en z = 0, blancos hacia −z.
import * as THREE from "three";
import { t } from "../i18n";
import { LumBatch } from "./lummesh";
import { mergeList, mergeStatic } from "./merge";
import { buildNightCity } from "./nightcity";
import { metricUV } from "./paintedtex";
import { tagPbr } from "./pbrmaterials";
import { buildRangeKit } from "./rangekit";
import { RANGE_DIST, rangePropsLayout, type RangePropKind } from "./rangeprops";
import { dataPanel as holoData } from "./simtex";
import { CABINA, CAMPO, puntoCampo, ZONA_PRUEBAS } from "./sitios";
import { projectUV, surfaceMat } from "./surfmaps";
import { decal, pixelTexture, type RangeData } from "./world";

export interface Campo {
  /** Todo lo del campo cuelga de aquí (también los muñecos y la galería): se enciende y se apaga entero. */ raiz: THREE.Group;
  /** Las cuatro luces de la calle, de noche (en el mundo). */ luces: { pos: THREE.Vector3; color: number; power: number }[];
  noche(on: boolean): void; update(dt: number, data: RangeData, night: boolean): void;
}
export interface CampoDeps {
  scene: THREE.Scene; colliders: THREE.Box3[]; shootables: THREE.Object3D[]; W: number; H: number;
  /** Materiales de la sala (compartidos con el hall). */ mats: Record<"wall" | "steel" | "dark" | "hazard", THREE.Material>;
  sign(text: string, color: string, w: number, h: number): THREE.Mesh; lowQ: boolean; /** Polvo del hall: el campo dibuja las mismas motas, más abiertas. */ motes: THREE.Points;
}

/** Se monta por trozos: cada `yield` deja pasar un fotograma. */
export function* construyeCampo(k: CampoDeps): Generator<void, Campo> {
  const { colliders, shootables, W, H, sign, lowQ } = k, { wall, steel, dark, hazard } = k.mats, { FRONT, BACK, RF } = CAMPO, WARM = 0xffc58a;
  const raiz = new THREE.Group(); raiz.name = "campo"; raiz.visible = false; k.scene.add(raiz);
  const rg = new THREE.Group(); rg.position.set(0, 0, RF); rg.rotation.y = Math.PI; raiz.add(rg);
  const rgMeshes: THREE.Mesh[] = [], dayOnly: THREE.Object3D[] = [], boardMats: THREE.MeshBasicMaterial[] = [], dayLum = new LumBatch();
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material, collide = true, shoot = true) => {
    const geo = new THREE.BoxGeometry(w, h, d); if (mat.userData.metricUV) metricUV(geo, mat.userData.metricUV);
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; rg.add(m); if (collide) rgMeshes.push(m); if (shoot) shootables.push(m); return m;
  };
  // ---------- Campo de tiro (sala de detrás, en el grupo `rg`; coordenadas locales como el campo original) ----------
  { // (suelo propio: hormigón de galería; con las losas del hall no se leían ni las líneas ni la cinta de distancias)
    const rfMat = surfaceMat(new THREE.MeshStandardMaterial({ color: 0x8d9192, roughness: 0.92, metalness: 0 }), "concrete", 3.2);
    const rf = new THREE.Mesh(projectUV(new THREE.PlaneGeometry(W, BACK - FRONT), 3.2), rfMat); rf.userData.surface = "hormigon"; rf.rotation.x = -Math.PI / 2; rf.position.set(0, 0, (BACK + FRONT) / 2); rf.receiveShadow = true; rg.add(rf); shootables.push(rf); }
  box(1, H, BACK - FRONT, -W / 2 - 0.5, H / 2, (BACK + FRONT) / 2, wall);
  box(1, H, BACK - FRONT, W / 2 + 0.5, H / 2, (BACK + FRONT) / 2, wall);
  box(W + 2, H, 1, 0, H / 2, FRONT - 0.5, wall);
  { // techo del campo: material propio (el `dark` compartido también viste atrezo pequeño) con PBR de techo
    const rcMat = new THREE.MeshStandardMaterial({ color: 0x80868c, roughness: 0.95 });
    tagPbr(rcMat, "techo", [25, 44]); // 50 × 88,5 m: un patrón cada 2 m
    const rc = new THREE.Mesh(new THREE.PlaneGeometry(W + 2, BACK - FRONT + 2), rcMat); rc.rotation.x = Math.PI / 2; rc.position.set(0, H, (BACK + FRONT) / 2); rg.add(rc); dayOnly.push(rc); }
  for (let z = 0; z > FRONT; z -= 8) {
    dayOnly.push(box(W, 0.3, 0.3, 0, H - 0.15, z, steel, false, false));
    for (const x of [-18, -9, 0, 9, 18]) dayLum.put("tubes", { L: 3.2, low: true }, x, H, z - 4, 0, { tint: 0xf4f6ff, k: 0.9, halo: false });
  }

  yield;
  // Líneas de distancia en el suelo (finas y claras) con su rótulo de terminal en las paredes
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xf4f4f0, transparent: true, opacity: 0.85 });
  for (const d of RANGE_DIST) {
    const ln = new THREE.Mesh(new THREE.PlaneGeometry(W, d % 25 === 0 || d === 10 ? 0.14 : 0.08), lineMat); ln.rotation.x = -Math.PI / 2; ln.position.set(0, 0.012, -d); rg.add(decal(ln));
    const tex = pixelTexture(64, 24, (g) => { g.fillStyle = "#f2f2ee"; g.fillRect(0, 0, 64, 24); g.fillStyle = "#1c1f22"; g.font = "bold 18px monospace"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(`${d}M`, 32, 14); g.fillStyle = "#e07a2a"; g.fillRect(0, 0, 64, 3); });
    for (const x of [-W / 2 + 0.02, W / 2 - 0.02]) {
      const bm = new THREE.MeshBasicMaterial({ map: tex }); boardMats.push(bm);
      const s = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.9), bm);
      s.position.set(x, 2.4, -d); s.rotation.y = x < 0 ? Math.PI / 2 : -Math.PI / 2; rg.add(decal(s));
    }
  }

  yield;
  // Puestos, dianas, cinta métrica, parabalas y zona trasera (rangekit.ts)
  const rangeKit = buildRangeKit(rg, shootables, (x0, x1, y1, z0, z1) => colliders.push(new THREE.Box3().setFromPoints([puntoCampo(x0, z0), puntoCampo(x1, z1).setY(y1)])));
  const stripe = new THREE.Mesh(new THREE.PlaneGeometry(W, 0.25), hazard); stripe.rotation.x = -Math.PI / 2; stripe.position.set(0, 0.006, 1.35); rg.add(decal(stripe));

  yield;
  // Cobertura de prueba: bloques de simulación (cajas de paneles)
  for (const [x, z, w, h] of [[-17, -18, 1.4, 1.1], [-15.6, -18.4, 1, 1.6], [17, -36, 1.4, 1.2], [-4.8, -40, 1.6, 1], [4.9, -22, 1.2, 1.3], [-19, -58, 2, 1.4], [18, -62, 1.6, 2], [-8, -68, 2.4, 1.2], [9, -74, 1.4, 1.6], [0, -60, 1, 2.2]]) box(w, h, w, x, h / 2, z, wall);

  // ---------- Atrezo del campo de tiro (06): raíles de blancos en el techo, focos emisivos por calle y línea, paneles
  // acústicos laterales con textura procedural. Solo emisivos y estáticos (sin luces reales): se fusionan en mergeStatic.
  {
    const acustTex = pixelTexture(32, 16, (g) => {
      g.fillStyle = "#2f343a"; g.fillRect(0, 0, 32, 16);
      for (let y = 0; y < 16; y += 4) for (let x = -8; x < 32; x += 8) {
        const ox = (y / 4) % 2 ? 4 : 0;
        g.fillStyle = "#3d444c"; g.beginPath(); g.moveTo(x + ox, y); g.lineTo(x + ox + 7, y + 3); g.lineTo(x + ox, y + 3); g.closePath(); g.fill();
        g.fillStyle = "#1e2227"; g.beginPath(); g.moveTo(x + ox + 7, y); g.lineTo(x + ox + 7, y + 3); g.lineTo(x + ox, y + 3); g.closePath(); g.fill();
      }
    }, [26, 1]);
    const acust = new THREE.MeshStandardMaterial({ map: acustTex, roughness: 0.95, metalness: 0.05 });
    const spotLens = new THREE.MeshStandardMaterial({ color: 0xffe9c8, emissive: 0xffd49a, emissiveIntensity: 1.35 });
    const propMats: Record<RangePropKind, THREE.Material> = { rail: steel, hanger: steel, trolley: dark, spotBody: dark, spotLens, acoustic: acust };
    for (const p of rangePropsLayout()) box(p.w, p.h, p.d, p.x, p.y, p.z, propMats[p.kind], false, false);
  }

  // ---------- Cuadros de datos y mensajes del sistema (en el campo de tiro) ----------
  const dataCanvas = document.createElement("canvas"); dataCanvas.width = 160; dataCanvas.height = 96;
  const dataTex = new THREE.CanvasTexture(dataCanvas); dataTex.colorSpace = THREE.SRGBColorSpace; dataTex.magFilter = THREE.NearestFilter; dataTex.minFilter = THREE.NearestFilter;
  const dataPanel = new THREE.Mesh(new THREE.PlaneGeometry(5, 3), new THREE.MeshBasicMaterial({ map: dataTex }));
  dataPanel.position.set(-W / 2 + 0.03, 3.8, -6); dataPanel.rotation.y = Math.PI / 2; rg.add(decal(dataPanel));
  const msgCanvas = document.createElement("canvas"); msgCanvas.width = 256; msgCanvas.height = 32;
  const msgTex = new THREE.CanvasTexture(msgCanvas); msgTex.colorSpace = THREE.SRGBColorSpace; msgTex.magFilter = THREE.NearestFilter; msgTex.minFilter = THREE.NearestFilter;
  const msgPanel = new THREE.Mesh(new THREE.PlaneGeometry(16, 2), new THREE.MeshBasicMaterial({ map: msgTex, transparent: true }));
  msgPanel.position.set(0, H - 1.25, FRONT + 0.05); rg.add(decal(msgPanel));
  let dataT = 0, blink = 0, lastMsg = "";
  const drawData = (d: RangeData) => {
    const g = dataCanvas.getContext("2d")!;
    g.fillStyle = "#0b0e10"; g.fillRect(0, 0, 160, 96);
    g.strokeStyle = "#2a5a60"; g.strokeRect(1.5, 1.5, 157, 93);
    g.fillStyle = "#3fd0d8"; g.fillRect(0, 0, 160, 3);
    g.font = "bold 11px monospace"; g.textBaseline = "top";
    const row = (y: number, k: string, v: string) => { g.fillStyle = "#6f8f93"; g.fillText(k, 8, y); g.fillStyle = "#d8f4f6"; g.textAlign = "right"; g.fillText(v, 152, y); g.textAlign = "left"; };
    g.fillStyle = "#9fe3e8"; g.fillText(t("sim.data"), 8, 8);
    row(26, "DPS", d.dps ? Math.round(d.dps).toString() : "—");
    row(42, t("sim.ttk"), d.ttk != null ? `${d.ttk.toFixed(2)} s` : "—");
    row(58, t("sim.acc"), d.accuracy != null ? `${Math.round(d.accuracy * 100)} %` : "—");
    row(74, t("sim.dist"), d.distance != null ? `${d.distance.toFixed(1)} m` : "—");
    dataTex.needsUpdate = true;
  };
  const drawMsg = (m: string, on: boolean) => {
    const g = msgCanvas.getContext("2d")!; g.clearRect(0, 0, 256, 32);
    g.fillStyle = "rgba(10,14,16,0.85)"; g.fillRect(0, 4, 256, 24);
    g.font = "bold 14px monospace"; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillStyle = on ? "#e8a040" : "#9a6a2c"; g.fillText(`> ${m}${on ? "_" : " "}`, 128, 17);
    msgTex.needsUpdate = true;
  };

  // Pared de detrás del tirador, con el hueco justo para el frente de la cabina
  { const j = CABINA.lado + 0.06, h = 3.34, w = W / 2 + 1 - j; for (const s of [-1, 1]) box(w, H, 1, s * (j + w / 2), H / 2, BACK + 0.5, wall); box(j * 2, H - h, 1, 0, (H + h) / 2, BACK + 0.5, wall, false);
    const c = sign(t("as.hall"), "#e8a040", 2.6, 0.6); c.position.set(0, h + 0.62, BACK - 0.02); c.rotation.y = Math.PI; rg.add(c); }
  yield;
  // ---------- Zona de entrenamiento y de pruebas (en el campo de tiro, pasillo lateral pasada la línea de tiro) ----------
  // Tres muñecos (dummies.ts) junto a la pared; delante, un círculo donde la súper se carga sola y el equipamiento no
  // gasta cargas (main.ts: `world.testZone`), para probarlos sin salir a una misión.
  const testZone = puntoCampo(ZONA_PRUEBAS.x, ZONA_PRUEBAS.z).setY(0);
  {
    const mat = new THREE.Mesh(new THREE.PlaneGeometry(10, 5), new THREE.MeshStandardMaterial({ color: 0x3f5a46, roughness: 0.95 }));
    mat.rotation.x = -Math.PI / 2; mat.position.copy(puntoCampo(-19.6, -8.5)).setY(0.008); raiz.add(decal(mat));
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.35, 1.55, 48), new THREE.MeshBasicMaterial({ color: 0x7fe6ff, transparent: true, opacity: 0.85 }));
    ring.rotation.x = -Math.PI / 2; ring.position.copy(testZone).setY(0.014); raiz.add(decal(ring));
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1.35, 48), new THREE.MeshBasicMaterial({ color: 0x7fe6ff, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false }));
    disc.rotation.x = -Math.PI / 2; disc.position.copy(testZone).setY(0.012); raiz.add(disc);
    // Carteles colgados del techo sobre la entrada de la zona (de cara a quien llega desde la línea de tiro)
    const hp = puntoCampo(-19.6, -3.4);
    for (const back of [false, true]) {
      const m = sign(t("sign.training"), "#e07a2a", 3.6, 0.9); m.position.set(hp.x, 4.3, hp.z + (back ? 0.02 : -0.02)); m.rotation.y = back ? 0 : Math.PI; raiz.add(m);
      const n = sign(t("sign.testzone"), "#3fb8d8", 4.4, 0.6); n.position.set(hp.x, 3.55, hp.z + (back ? 0.02 : -0.02)); n.rotation.y = back ? 0 : Math.PI; raiz.add(n);
    }
    for (const dx of [-1.6, 1.6]) { const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, H - 4.75), new THREE.MeshStandardMaterial({ color: 0x8a939c, metalness: 0.6, roughness: 0.4 })); rod.position.set(hp.x + dx, (H + 4.75) / 2, hp.z); raiz.add(rod); }
  }

  yield;
  // Paneles de datos en las paredes (de día) y lámparas del eje
    for (const [i, z] of [-20, -45, -68].entries()) for (const sx of [-1, 1]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(5, 3), new THREE.MeshBasicMaterial({ map: holoData("#3fc0d0", 40 + i * 5 + sx), transparent: true, opacity: 0.55, depthWrite: false }));
      m.position.set(sx * (W / 2 - 0.04), 4.6, z); m.rotation.y = -sx * Math.PI / 2; rg.add(m); dayOnly.push(m);
    }
  for (const z of [-8, -30, -52, -72]) dayLum.put("bar", { L: 2.4, drop: 0.42, low: lowQ }, 0, H, z, 0, { tint: WARM, k: 0.9 });
  for (const m of dayLum.finish()) { rg.add(m); dayOnly.push(m); }
  const motas = new THREE.Points(k.motes.geometry, k.motes.material); motas.position.set(0, 0, RF - BACK); motas.scale.z = 3; motas.frustumCulled = false; raiz.add(motas);
  yield;
  const city = buildNightCity(rg as unknown as THREE.Scene, { W, FRONT, BACK, H });
  yield;
  raiz.updateMatrixWorld(true); for (const m of rgMeshes) colliders.push(new THREE.Box3().setFromObject(m));
  dayOnly.splice(0, dayOnly.length, ...mergeList(dayOnly));
  mergeStatic(raiz, new Set<THREE.Object3D>([motas, city.group, ...dayOnly, ...rangeKit.live]));
  yield;
  mergeStatic(city.group);
  const luces = city.keyLights.slice(0, 4).map((l) => ({ pos: rg.localToWorld(l.pos.clone()), color: l.color, power: l.power }));
  return {
    raiz, luces,
    noche(on) { city.group.visible = on; for (const o of dayOnly) o.visible = !on; motas.visible = !on; for (const m of boardMats) m.color.setScalar(on ? 0.55 : 1); },
    update(dt, data, night) {
      if (night) city.update(dt); else dayLum.update(dt); rangeKit.update(dt); dataT -= dt; blink += dt;
      if (dataT <= 0) { dataT = 0.25; drawData(data); }
      const on = Math.floor(blink * 2) % 2 === 0; if (data.message + on !== lastMsg) { lastMsg = data.message + on; drawMsg(data.message, on); }
    },
  };
}
