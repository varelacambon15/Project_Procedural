// Dibujo de los eventos de sala (roomevent.ts): la máquina que lo corta con su piloto y su aro de avance, las balizas rojas
// del apagón, la nube de gas, la baliza de los refuerzos, el puesto del mercader y la marca del élite. Todo emisivo o
// transparente: ninguna luz nueva.
import { toneOr } from "./colorblind";
import { settings } from "./settings";
import * as THREE from "three";
import { Ring, flat, glow, lamp, model, own } from "./goalview";
import { STALLS } from "./props/eventparts";
import { EV, type RoomEvent } from "./roomevent";

const ok = () => toneOr("safe", 0x5cffb0), warn = () => toneOr("goal", 0xffa63a), bad = () => toneOr("danger", 0xff4a3a);
let puff: THREE.CanvasTexture | null = null;
/** Bocanada de humo: borde blando y grumos. */
function puffTex() {
  if (puff) return puff; const c = document.createElement("canvas"); c.width = c.height = 96; const x = c.getContext("2d")!;
  for (let i = 0; i < 26; i++) { const a = i * 2.4, r = Math.sqrt(i / 26) * 26, g = x.createRadialGradient(48 + Math.cos(a) * r, 48 + Math.sin(a) * r, 0, 48 + Math.cos(a) * r, 48 + Math.sin(a) * r, 20); g.addColorStop(0, "rgba(255,255,255,0.16)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(0, 0, 96, 96); }
  puff = new THREE.CanvasTexture(c); puff.userData.shared = true; return puff;
}
const PUFFS = 34;

export class EventView {
  readonly g = new THREE.Group(); private t = 0; private end = 0;
  private lamp: ReturnType<typeof lamp> | null = null; private ring: Ring | null = null; private lever: THREE.Group | null = null; private wheel: THREE.Group | null = null; private beam: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> | null = null;
  private beacons: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[] = []; private puffs: THREE.Sprite[] = []; private edge: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial> | null = null;
  private kiosk: THREE.Group | null = null; private stalls: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[] = []; private mark: THREE.Mesh | null = null; private foot: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial> | null = null;
  /** `walls`: sitios de las balizas de emergencia (x, z y giro), en las paredes. */
  constructor(readonly ev: RoomEvent, accent: number, walls: readonly { x: number; z: number; yaw: number }[]) {
    this.g.name = "evento"; const s = ev.spot;
    if (s) {
      const m = model(s.kind as "breaker", accent); m.position.set(s.x, 0, s.z); m.rotation.y = (s.q * Math.PI) / 2; this.g.add(m);
      if (ev.kind === "merchant") { this.kiosk = m; m.visible = false; STALLS.forEach((x) => { const l = lamp(0.03, x, 0.66, 0.59, true); m.add(l); this.stalls.push(l); }); }
      else {
        this.lamp = s.kind === "breaker" ? lamp(0.05, 0.3, 1.66, 0.2, true) : s.kind === "relay" ? lamp(0.05, 0.12, 1.37, -0.05) : lamp(0.045, -0.12, 0.62, 0.09, true); m.add(this.lamp);
        if (s.kind === "breaker") { this.lever = model("lever", accent); this.lever.position.set(0.3, 1.18, 0.23); m.add(this.lever); }
        if (s.kind === "valve") { this.wheel = model("wheel", accent); this.wheel.position.set(0, 1.02, 0.29); m.add(this.wheel); }
        this.ring = new Ring(EV.reach, s.x, s.z); this.ring.set(0, warn(), false); this.g.add(this.ring.g);
      }
    }
    if (ev.kind === "blackout") for (const w of walls) {
      const b = new THREE.Group(); b.position.set(w.x, 2.35, w.z); b.rotation.y = w.yaw;
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.2, 0.08), new THREE.MeshStandardMaterial({ color: 0x2a2d31, metalness: 0.6, roughness: 0.5 })), dome = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 0.13, 14), glow(0x4a100c)); dome.position.set(0, 0, 0.1); dome.rotation.x = Math.PI / 2;
      const halo = new THREE.Mesh(new THREE.CircleGeometry(1.5, 32), new THREE.MeshBasicMaterial({ map: puffTex(), color: bad(), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); halo.position.z = 0.05;
      b.add(base, dome, halo); this.g.add(own(b)); this.beacons.push(dome as never, halo as never);
    }
    if (ev.kind === "squad" && s) { this.beam = own(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.22, 7, 14, 1, true), new THREE.MeshBasicMaterial({ color: bad(), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }))); this.beam.position.set(s.x, 5, s.z); this.g.add(this.beam); }
    if (ev.kind === "gas" && ev.leak) {
      const l = ev.leak, m = model("leak", accent); m.position.set(l.x, 0, l.z); m.rotation.y = (l.q * Math.PI) / 2; this.g.add(m);
      for (let i = 0; i < PUFFS; i++) { const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex(), color: i % 3 ? 0x9fb84a : 0xc3cf7a, transparent: true, opacity: 0, depthWrite: false, rotation: i * 1.7 })); p.userData.k = i / PUFFS; p.visible = false; this.g.add(own(p)); this.puffs.push(p); }
      this.edge = own(new THREE.Mesh(new THREE.RingGeometry(0.97, 1, 64), flat(0xd6e05a, 0))); this.edge.rotation.x = -Math.PI / 2; this.edge.position.set(l.x, 0.05, l.z); this.g.add(this.edge);
    }
    if (ev.kind === "champion") {
      this.mark = own(new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), new THREE.MeshBasicMaterial({ color: 0xffc23a, depthTest: false, transparent: true, opacity: 0.9 }))); this.mark.renderOrder = 10; this.mark.visible = false;
      this.foot = own(new THREE.Mesh(new THREE.RingGeometry(0.62, 0.72, 40), flat(0xffc23a, 0.7))); this.foot.rotation.x = -Math.PI / 2; this.foot.visible = false; this.g.add(this.mark, this.foot);
    }
  }
  update(dt: number, foe?: { x: number; y: number; z: number; top: number } | null) {
    this.t += dt; const e = this.ev, live = e.phase === "warn" || e.phase === "on", blink = Math.sin(this.t * 7) > 0; if (e.phase === "done") this.end += dt;
    if (this.lamp) this.lamp.material.color.setHex(live ? bad() : e.cut ? ok() : e.phase === "done" ? 0x35505a : warn()).multiplyScalar(live && settings.reduceFlash ? 0.75 + 0.25 * Math.sin(this.t * 3) : live && !blink ? 0.25 : 1);
    this.ring?.set(e.use / e.useT, warn(), live); const k = e.cut ? 1 : Math.min(1, e.use / e.useT);
    if (this.lever) this.lever.rotation.x = 0.25 + (e.cut ? 0 : live ? 2.4 * (1 - k) : e.phase === "done" ? 2.4 : 0); if (this.wheel) this.wheel.rotation.z = -k * Math.PI * 3;
    // Balizas de emergencia: destello que gira (sube deprisa y cae despacio)
    if (this.beacons.length) { const on = e.dark > 0; for (let i = 0; i < this.beacons.length; i += 2) { const a = (this.t * 1.1 + i * 0.13) % 1, v = on ? Math.pow(1 - a, 2) : 0; this.beacons[i].material.color.setRGB(0.16 + 1.5 * v, 0.03 + 0.12 * v, 0.02 + 0.08 * v); this.beacons[i + 1].material.opacity = 0.75 * v; } }
    if (this.beam) this.beam.material.opacity = live ? 0.35 + 0.25 * Math.sin(this.t * 12) : 0;
    if (this.puffs.length) {
      const r = e.cloud || EV.gas.r1, fade = e.phase === "on" ? Math.min(1, e.since) : Math.max(0, 1 - this.end / 2.5), l = e.leak!;
      for (const p of this.puffs) {
        p.visible = e.phase !== "idle" && e.phase !== "warn" && fade > 0; if (!p.visible) continue; const q = p.userData.k as number, a = q * 47 + this.t * 0.12 * (q > 0.5 ? 1 : -1), life = (q * 7 + this.t * (0.16 + q * 0.08)) % 1, d = r * Math.sqrt(life) * (0.35 + 0.65 * ((q * 13) % 1));
        p.position.set(l.x + Math.cos(a) * d, 0.45 + life * (0.9 + q * 0.8), l.z + Math.sin(a) * d); p.scale.setScalar(1.1 + life * 2.6); p.material.opacity = 0.5 * Math.sin(Math.PI * life) * fade;
      }
      this.edge!.scale.setScalar(r); this.edge!.material.opacity = e.phase === "on" ? 0.55 : 0;
    }
    if (this.kiosk) { this.kiosk.visible = e.phase === "on"; const h = Math.min(1, e.since / 0.9); this.kiosk.position.y = 5 * (1 - h) * (1 - h); this.stalls.forEach((m, i) => m.material.color.setHex(e.sold.has((["heal", "ammo", "weapon"] as const)[i]) ? bad() : ok())); }
    if (this.mark && this.foot) { const on = !!foe && e.phase === "on"; this.mark.visible = this.foot.visible = on; if (foe) { this.mark.position.set(foe.x, foe.y + foe.top + 0.6 + Math.sin(this.t * 3) * 0.06, foe.z); this.mark.rotation.y = this.t * 2; this.foot.position.set(foe.x, foe.y + 0.05, foe.z); } }
  }
}
