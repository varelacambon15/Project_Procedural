import { GADGET_RARITY } from "./gadgets";
// Foto 2D del equipamiento (inventario, ranura de Gear): cada tipo se compone con volumen real (biseles, aros,
// tornillos) y se dibuja una vez con el estudio común de las miniaturas. Solo interfaz: el modelo del juego es el GLB.
import * as THREE from "three";
import { GADGET_KINDS, type GadgetKind, type GadgetRarity } from "./gadgets";
import { bolts, cone, cyl, cyl2, disc, extrude, palette, put, rarityBase, rbox, sph, torus } from "./iconkit";
import { flatIcon } from "./iconstudio";
import { hacha } from "./hacha";
import { loadGadgetModel } from "./gadgetmodel";

/** Icono de cada tipo: silueta reconocible a 64 px con un único acento emisivo. */
export function gadgetIcon(kind: GadgetKind, rarity: GadgetRarity = "rara"): THREE.Group {
  const p = palette(GADGET_KINDS[kind].color);
  const g = new THREE.Group();
  const rarityTone = new THREE.Color({ comun: 0xc9c9c9, poco: 0x5fc26a, rara: 0x4a90e8, epica: 0xa35cf0, legendaria: 0xf2a541 }[rarity]);

  const tripod = (h = 0.34, spread = 0.26) => {
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      put(g, new THREE.Mesh(cyl(0.02, h, 10), p.mid), Math.cos(a) * spread, -h / 2, Math.sin(a) * spread, Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35);
      put(g, new THREE.Mesh(sph(0.028, 10, 8), p.dark), Math.cos(a) * spread * 1.25, -h + 0.02, Math.sin(a) * spread * 1.25);
    }
  };

  switch (kind) {
    case "turret": {
      // Trípode, pedestal giratorio, torreta con dos cañones y sensor.
      tripod(0.32, 0.24);
      put(g, new THREE.Mesh(cyl2(0.18, 0.24, 0.1, 28), p.dark), 0, -0.05, 0);
      put(g, new THREE.Mesh(torus(0.2, 0.018, 40), p.light), 0, -0.09, 0, Math.PI / 2);
      put(g, new THREE.Mesh(rbox(0.34, 0.24, 0.3, 0.06), p.mid), 0, 0.13, 0);
      put(g, new THREE.Mesh(sph(0.11, 18, 12), p.dark), 0, 0.2, 0.1);
      put(g, new THREE.Mesh(sph(0.05, 12, 8), p.glow), 0, 0.22, 0.19);
      for (const x of [-0.07, 0.07]) {
        put(g, new THREE.Mesh(cyl(0.028, 0.34, 14), p.light), x, 0.16, 0.3, Math.PI / 2, 0, 0);
        put(g, new THREE.Mesh(cyl(0.034, 0.05, 14), p.dark), x, 0.16, 0.47, Math.PI / 2, 0, 0);
      }
      put(g, new THREE.Mesh(rbox(0.3, 0.03, 0.04, 0.01), p.glow), 0, 0.02, 0.16);
      break;
    }
    case "shield": {
      // Panel de energía con marco, dos patas de apoyo y costillas.
      put(g, new THREE.Mesh(rbox(0.56, 0.72, 0.06, 0.03), p.mid), 0, 0.06, 0);
      put(g, new THREE.Mesh(rbox(0.46, 0.62, 0.03, 0.02), p.glass), 0, 0.06, 0.045);
      for (const x of [-0.24, 0.24]) put(g, new THREE.Mesh(rbox(0.05, 0.74, 0.1, 0.02), p.dark), x, 0.06, 0);
      for (const y of [0.4, -0.28]) put(g, new THREE.Mesh(rbox(0.52, 0.05, 0.1, 0.02), p.dark), 0, y, 0);
      for (const x of [-0.17, 0, 0.17]) put(g, new THREE.Mesh(rbox(0.012, 0.5, 0.01, 0.004), p.glow), x, 0.06, 0.065);
      for (const s of [-1, 1]) put(g, new THREE.Mesh(rbox(0.05, 0.34, 0.05, 0.02), p.light), s * 0.26, -0.34, -0.12, 0.5 * s, 0, 0);
      bolts(g, [[-0.24, 0.38, 0.055], [0.24, 0.38, 0.055], [-0.24, -0.26, 0.055], [0.24, -0.26, 0.055]], 0.013);
      g.rotation.y = 0.18;
      break;
    }
    case "dome": {
      // Emisor con cúpula translúcida y costillas.
      put(g, new THREE.Mesh(cyl2(0.3, 0.34, 0.12, 32), p.dark), 0, -0.2, 0);
      put(g, new THREE.Mesh(torus(0.3, 0.02, 44), p.glow), 0, -0.14, 0, Math.PI / 2);
      put(g, new THREE.Mesh(new THREE.SphereGeometry(0.36, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2), p.glass), 0, -0.12, 0);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        put(g, new THREE.Mesh(torus(0.36, 0.012, 32, Math.PI), p.mid), 0, -0.12, 0, 0, a, 0);
      }
      put(g, new THREE.Mesh(cyl(0.035, 0.2, 12), p.light), 0, -0.02, 0);
      bolts(g, [[0.22, -0.19, 0.18], [-0.22, -0.19, 0.18], [0.22, -0.19, -0.18], [-0.22, -0.19, -0.18]], 0.012);
      break;
    }
    case "orb": {
      put(g, new THREE.Mesh(sph(0.2, 26, 18), p.glow), 0, 0, 0);
      put(g, new THREE.Mesh(torus(0.28, 0.02, 56), p.mid), 0, 0, 0);
      put(g, new THREE.Mesh(torus(0.28, 0.02, 56), p.mid), 0, 0, 0, Math.PI / 2, 0, 0);
      put(g, new THREE.Mesh(torus(0.28, 0.02, 56), p.mid), 0, 0, 0, 0, Math.PI / 2, 0);
      put(g, new THREE.Mesh(disc(0.08, 0.05, 20), p.dark), 0, 0.28, 0);
      put(g, new THREE.Mesh(disc(0.08, 0.05, 20), p.dark), 0, -0.28, 0);
      break;
    }
    case "hook": {
      // Garfio de tres uñas, eje y cable enrollado.
      put(g, new THREE.Mesh(cyl2(0.055, 0.08, 0.3, 16), p.mid), 0, 0.02, 0);
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        put(g, new THREE.Mesh(torus(0.13, 0.026, 28, Math.PI * 1.15), p.light), Math.cos(a) * 0.11, 0.23, Math.sin(a) * 0.11, Math.PI / 2, -a, 0.4);
        put(g, new THREE.Mesh(cone(0.03, 0.09, 10), p.light), Math.cos(a) * 0.22, 0.22, Math.sin(a) * 0.22, 0, 0, -0.5);
      }
      put(g, new THREE.Mesh(torus(0.13, 0.022, 32), p.mid), 0, -0.16, 0, Math.PI / 2);
      put(g, new THREE.Mesh(torus(0.1, 0.018, 28), p.mid), 0, -0.22, 0, Math.PI / 2);
      put(g, new THREE.Mesh(torus(0.07, 0.014, 24), p.mid), 0, -0.27, 0, Math.PI / 2);
      put(g, new THREE.Mesh(sph(0.03, 10, 8), p.glow), 0, 0.2, 0);
      break;
    }
    case "mine": {
      put(g, new THREE.Mesh(disc(0.3, 0.09, 36), p.dark), 0, 0, 0);
      put(g, new THREE.Mesh(torus(0.28, 0.022, 48), p.mid), 0, 0.02, 0, Math.PI / 2);
      put(g, new THREE.Mesh(disc(0.2, 0.1, 28), p.mid), 0, 0.08, 0);
      put(g, new THREE.Mesh(sph(0.1, 16, 12), p.glass), 0, 0.16, 0);
      put(g, new THREE.Mesh(sph(0.045, 12, 8), p.glow), 0, 0.2, 0);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        put(g, new THREE.Mesh(cyl(0.018, 0.2, 10), p.light), Math.cos(a) * 0.28, -0.08, Math.sin(a) * 0.28, Math.sin(a) * 0.55, 0, -Math.cos(a) * 0.55);
        put(g, new THREE.Mesh(sph(0.03, 10, 8), p.dark), Math.cos(a) * 0.33, -0.18, Math.sin(a) * 0.33);
      }
      bolts(g, [[0.18, 0.05, 0.18], [-0.18, 0.05, 0.18], [0.18, 0.05, -0.18], [-0.18, 0.05, -0.18]], 0.012);
      break;
    }
    case "gravity": {
      // Emisor con núcleo brillante y anillos de contención concéntricos.
      put(g, new THREE.Mesh(cyl2(0.16, 0.24, 0.12, 28), p.dark), 0, -0.34, 0);
      put(g, new THREE.Mesh(cyl(0.035, 0.22, 12), p.light), 0, -0.22, 0);
      put(g, new THREE.Mesh(sph(0.14, 24, 16), p.glow), 0, 0, 0);
      for (const [r, rx, ry] of [[0.25, 0.4, 0.2], [0.33, 1.2, 0.5], [0.41, -0.4, 1.1]] as const) {
        put(g, new THREE.Mesh(torus(r, 0.021, 48), p.light), 0, 0, 0, rx, ry, 0);
      }
      put(g, new THREE.Mesh(torus(0.19, 0.014, 40), p.glow), 0, 0, 0, 0.3, 0.7, 0);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        put(g, new THREE.Mesh(sph(0.02, 8, 6), p.glow), Math.cos(a) * 0.32, Math.sin(a) * 0.12, Math.sin(a) * 0.28);
      }
      break;
    }
    case "slowfield": {
      put(g, new THREE.Mesh(cyl2(0.16, 0.24, 0.26, 28), p.dark), 0, -0.24, 0);
      put(g, new THREE.Mesh(sph(0.42, 26, 18), p.glass), 0, 0, 0);
      put(g, new THREE.Mesh(torus(0.42, 0.014, 48), p.glow), 0, 0, 0, Math.PI / 2);
      put(g, new THREE.Mesh(torus(0.32, 0.012, 44), p.mid), 0, 0, 0, Math.PI / 2);
      put(g, new THREE.Mesh(cyl(0.03, 0.3, 12), p.light), 0, -0.05, 0);
      put(g, new THREE.Mesh(sph(0.035, 10, 8), p.glow), 0, 0.12, 0);
      bolts(g, [[0.12, -0.35, 0.12], [-0.12, -0.35, 0.12], [0.12, -0.35, -0.12], [-0.12, -0.35, -0.12]], 0.011);
      break;
    }
    case "jump": {
      // Plataforma de lanzamiento con rejillas y dos flechas de impulso.
      put(g, new THREE.Mesh(cyl2(0.34, 0.38, 0.12, 36), p.dark), 0, -0.2, 0);
      put(g, new THREE.Mesh(torus(0.34, 0.024, 48), p.mid), 0, -0.14, 0, Math.PI / 2);
      put(g, new THREE.Mesh(cyl(0.28, 0.05, 32), p.glow), 0, -0.13, 0);
      for (const s of [-1, 1]) {
        const arrow = extrude([[-0.12, 0], [0.12, 0], [0.12, 0.1], [0, 0.2], [-0.12, 0.1]], 0.03, 0.006);
        put(g, new THREE.Mesh(arrow, p.light), s * 0.1, 0.0, 0, 0, 0, 0);
        put(g, new THREE.Mesh(extrude([[-0.08, 0], [0.08, 0], [0.08, 0.07], [0, 0.14], [-0.08, 0.07]], 0.03, 0.005), p.glow), s * 0.1, 0.24, 0, 0, 0, 0);
      }
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        put(g, new THREE.Mesh(cyl(0.012, 0.08, 8), p.mid), Math.cos(a) * 0.24, -0.1, Math.sin(a) * 0.24, Math.PI / 2, 0, 0);
      }
      break;
    }
    case "beacon": {
      // Baliza con trípode, mástil y emisor luminoso con corona de aros.
      tripod(0.3, 0.18);
      put(g, new THREE.Mesh(cyl(0.035, 0.68, 12), p.mid), 0, 0.12, 0);
      put(g, new THREE.Mesh(sph(0.13, 20, 14), p.light), 0, 0.5, 0);
      put(g, new THREE.Mesh(sph(0.075, 14, 10), p.glow), 0, 0.53, 0.07);
      for (const y of [0.43, 0.57]) put(g, new THREE.Mesh(torus(0.13, 0.018, 36), p.mid), 0, y, 0, Math.PI / 2);
      put(g, new THREE.Mesh(cyl(0.012, 0.26, 8), p.light), 0, 0.68, 0);
      put(g, new THREE.Mesh(cone(0.14, 0.18, 18), p.mid), 0, -0.04, 0);
      put(g, new THREE.Mesh(cyl2(0.14, 0.18, 0.06, 20), p.dark), 0, -0.14, 0);
      bolts(g, [[0.1, 0.0, 0.1], [-0.1, 0.0, 0.1]], 0.01);
      break;
    }
    case "axe": { const h = hacha(); h.scale.setScalar(2.2); h.rotation.z = -0.5; g.add(h); break; }
    case "knife": {
      const blade = extrude([[0, 0.055], [0.36, 0.05], [0.52, 0.015], [0.45, -0.045], [0, -0.05]], 0.028, 0.007);
      put(g, new THREE.Mesh(blade, p.light), 0.04, 0.02, -0.014);
      put(g, new THREE.Mesh(rbox(0.44, 0.016, 0.012, 0.005), p.glow), 0.27, -0.045, 0);
      put(g, new THREE.Mesh(rbox(0.03, 0.15, 0.075, 0.012), p.dark), 0.02, 0.02, 0);
      put(g, new THREE.Mesh(rbox(0.22, 0.1, 0.06, 0.02), p.dark), -0.12, 0.02, 0);
      for (const x of [-0.06, -0.12, -0.18]) put(g, new THREE.Mesh(rbox(0.012, 0.09, 0.065, 0.004), p.mid), x, 0.02, 0);
      put(g, new THREE.Mesh(sph(0.045, 14, 10), p.light), -0.25, 0.02, 0);
      g.rotation.z = 0.42;
      break;
    }
    case "chain": {
      for (const x of [-0.31, 0.31]) {
        put(g, new THREE.Mesh(sph(0.16, 22, 16), p.dark), x, 0, 0);
        put(g, new THREE.Mesh(torus(0.155, 0.016, 36), p.glow), x, 0, 0, Math.PI / 2);
        put(g, new THREE.Mesh(cyl(0.05, 0.1, 14), p.light), x, 0.16, 0);
      }
      for (let i = 0; i < 5; i++) {
        const x = -0.2 + i * 0.1;
        put(g, new THREE.Mesh(torus(0.05, 0.016, 24), i % 2 ? p.mid : p.light), x, 0, 0, i % 2 ? Math.PI / 2 : 0, 0, 0);
      }
      break;
    }
    case "harpoon": {
      put(g, new THREE.Mesh(cyl(0.018, 0.86, 12), p.light), 0, 0, 0, 0, 0, Math.PI / 2);
      put(g, new THREE.Mesh(cone(0.065, 0.2, 16), p.light), 0.5, 0, 0, 0, 0, -Math.PI / 2);
      put(g, new THREE.Mesh(sph(0.03, 10, 8), p.glow), 0.62, 0, 0);
      for (const s of [-1, 1]) put(g, new THREE.Mesh(cone(0.045, 0.2, 12), p.glow), 0.32, s * 0.1, 0, 0, 0, s * 1.1);
      put(g, new THREE.Mesh(rbox(0.2, 0.06, 0.06, 0.02), p.dark), -0.2, 0, 0);
      put(g, new THREE.Mesh(torus(0.09, 0.018, 32), p.mid), -0.36, 0, 0, Math.PI / 2);
      put(g, new THREE.Mesh(torus(0.07, 0.015, 28), p.mid), -0.42, 0, 0, Math.PI / 2);
      put(g, new THREE.Mesh(torus(0.05, 0.012, 24), p.mid), -0.48, 0, 0, Math.PI / 2);
      g.rotation.z = 0.38;
      break;
    }
    case "decoy": {
      // Proyector con trípode y holograma translúcido encima.
      tripod(0.24, 0.16);
      put(g, new THREE.Mesh(cyl2(0.1, 0.16, 0.12, 24), p.dark), 0, -0.04, 0);
      put(g, new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.3, 4, 14), p.glass), 0, 0.22, 0);
      put(g, new THREE.Mesh(sph(0.11, 16, 12), p.glass), 0, 0.5, 0);
      put(g, new THREE.Mesh(torus(0.16, 0.014, 36), p.glow), 0, 0.02, 0, Math.PI / 2);
      bolts(g, [[0.09, -0.05, 0.09], [-0.09, -0.05, 0.09]], 0.01);
      break;
    }
    case "glitch": {
      // Esfera oscura con barras de interferencia.
      put(g, new THREE.Mesh(sph(0.27, 24, 18), new THREE.MeshStandardMaterial({ color: 0x14161c, metalness: 0.8, roughness: 0.25 })), 0, 0, 0);
      for (const [y, w, x] of [[0.13, 0.44, 0.05], [-0.02, 0.32, -0.08], [-0.16, 0.26, 0.06]] as const) {
        put(g, new THREE.Mesh(rbox(w, 0.03, 0.02, 0.006), p.glow), x, y, 0.26);
      }
      for (const [x, y] of [[0.2, 0.22], [-0.18, -0.1], [0.14, -0.24]] as const) put(g, new THREE.Mesh(rbox(0.09, 0.03, 0.02, 0.005), p.glow), x, y, 0.2);
      break;
    }
    case "ammo": {
      // Caja de munición con tapa, asa y cartuchos asomando.
      put(g, new THREE.Mesh(rbox(0.56, 0.36, 0.42, 0.03), p.mid), 0, -0.02, 0);
      put(g, new THREE.Mesh(rbox(0.58, 0.1, 0.44, 0.03), p.dark), 0, 0.18, 0);
      put(g, new THREE.Mesh(torus(0.14, 0.02, 30, Math.PI), p.light), 0, 0.28, 0, 0, Math.PI / 2, 0);
      put(g, new THREE.Mesh(rbox(0.5, 0.05, 0.02, 0.01), p.glow), 0, -0.06, 0.22);
      for (const x of [-0.16, 0, 0.16]) {
        put(g, new THREE.Mesh(cyl(0.035, 0.14, 12), new THREE.MeshStandardMaterial({ color: 0xc8a050, metalness: 0.85, roughness: 0.3 })), x, 0.28, 0);
        put(g, new THREE.Mesh(cone(0.035, 0.06, 12), p.light), x, 0.37, 0);
      }
      bolts(g, [[-0.24, 0.13, 0.22], [0.24, 0.13, 0.22], [-0.24, -0.16, 0.22], [0.24, -0.16, 0.22]], 0.012);
      break;
    }
    case "inject": {
      // Autoinyector: cuerpo de cristal, émbolo, aguja y tapón.
      put(g, new THREE.Mesh(cyl(0.09, 0.5, 20), p.glass), 0, 0.02, 0, 0, 0, 0.35);
      put(g, new THREE.Mesh(cyl(0.055, 0.42, 16), p.glow), 0, 0.02, 0, 0, 0, 0.35);
      put(g, new THREE.Mesh(cyl(0.11, 0.1, 20), p.dark), -0.11, 0.27, 0, 0, 0, 0.35);
      put(g, new THREE.Mesh(cyl(0.02, 0.1, 8), p.light), 0.02, 0.37, 0, 0, 0, 0.35);
      put(g, new THREE.Mesh(rbox(0.05, 0.16, 0.16, 0.02), p.mid), -0.2, 0.38, 0, 0, 0, 0.35);
      put(g, new THREE.Mesh(cyl(0.008, 0.2, 8), p.light), 0.08, -0.2, 0, 0, 0, 0.35);
      put(g, new THREE.Mesh(cyl(0.1, 0.03, 20), p.glow), 0.01, 0.14, 0, 0, 0, 0.35);
      break;
    }
    case "thrust": {
      // Tobera: cuerpo, anillo de admisión y llama de escape.
      put(g, new THREE.Mesh(cyl2(0.14, 0.2, 0.44, 24), p.mid), 0, 0.06, 0);
      put(g, new THREE.Mesh(torus(0.16, 0.03, 36), p.light), 0, 0.28, 0, Math.PI / 2);
      put(g, new THREE.Mesh(cyl2(0.11, 0.2, 0.1, 24), p.dark), 0, -0.17, 0);
      put(g, new THREE.Mesh(cone(0.13, 0.3, 20), p.glow), 0, -0.36, 0, Math.PI, 0, 0);
      put(g, new THREE.Mesh(cone(0.08, 0.22, 18), p.glow), 0, -0.5, 0, Math.PI, 0, 0);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        put(g, new THREE.Mesh(rbox(0.02, 0.3, 0.02, 0.006), p.dark), Math.cos(a) * 0.15, 0.06, Math.sin(a) * 0.15);
      }
      bolts(g, [[0.12, 0.29, 0.12], [-0.12, 0.29, 0.12], [0.12, 0.29, -0.12], [-0.12, 0.29, -0.12]], 0.01);
      break;
    }
    case "teleport": {
      // Anillo de portal con compuerta de energía y baliza central.
      put(g, new THREE.Mesh(torus(0.34, 0.05, 56), p.mid), 0, 0, 0);
      put(g, new THREE.Mesh(torus(0.28, 0.02, 48), p.glow), 0, 0, 0);
      put(g, new THREE.Mesh(new THREE.CircleGeometry(0.27, 36), p.glass), 0, 0, 0.01);
      put(g, new THREE.Mesh(sph(0.08, 16, 12), p.glow), 0, 0, 0.05);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        put(g, new THREE.Mesh(rbox(0.06, 0.14, 0.08, 0.015), p.light), Math.cos(a) * 0.34, Math.sin(a) * 0.34, 0, 0, 0, a);
      }
      g.rotation.y = 0.1;
      break;
    }
    case "chrono": {
      // Cronómetro con corona, bisel y agujas.
      put(g, new THREE.Mesh(cyl(0.32, 0.1, 40), p.dark), 0, 0, 0, Math.PI / 2, 0, 0);
      put(g, new THREE.Mesh(torus(0.32, 0.03, 48), p.mid), 0, 0, 0.02);
      put(g, new THREE.Mesh(cyl(0.27, 0.03, 40), p.light), 0, 0, 0.055, Math.PI / 2, 0, 0);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        put(g, new THREE.Mesh(rbox(0.012, 0.035, 0.01, 0.003), p.dark), Math.cos(a) * 0.23, Math.sin(a) * 0.23, 0.072, 0, 0, a);
      }
      put(g, new THREE.Mesh(rbox(0.012, 0.16, 0.012, 0.004), p.glow), 0, 0.07, 0.075, 0, 0, 0.35);
      put(g, new THREE.Mesh(rbox(0.012, 0.11, 0.012, 0.004), p.light), 0.04, -0.02, 0.078, 0, 0, -1.2);
      put(g, new THREE.Mesh(cyl(0.04, 0.08, 16), p.mid), 0, 0.34, 0, 0, 0, 0);
      put(g, new THREE.Mesh(cyl(0.03, 0.06, 12), p.mid), 0.34, 0, 0, 0, 0, Math.PI / 2);
      g.rotation.x = -0.08;
      break;
    }
    case "drone": {
      // Dron centinela: cuerpo central, cuatro rotores y cañón bajo el morro.
      put(g, new THREE.Mesh(rbox(0.32, 0.16, 0.24, 0.06), p.mid), 0, 0.05, 0);
      for (const [x, z] of [[-0.3, -0.22], [0.3, -0.22], [-0.3, 0.22], [0.3, 0.22]] as const) {
        put(g, new THREE.Mesh(cyl(0.012, 0.26, 10), p.dark), x * 0.65, 0.02, z * 0.65, Math.sin(z) * 0.5, 0, -Math.sign(x) * 0.5);
        put(g, new THREE.Mesh(rbox(0.26, 0.02, 0.05, 0.01), p.light), x, 0.12, z);
        put(g, new THREE.Mesh(torus(0.075, 0.012, 28), p.glow), x, 0.13, z, Math.PI / 2);
      }
      put(g, new THREE.Mesh(sph(0.06, 14, 10), p.glow), 0, 0.06, 0.15);
      put(g, new THREE.Mesh(cyl(0.026, 0.2, 12), p.light), 0, -0.08, 0.14, Math.PI / 2, 0, 0);
      break;
    }
    case "healgen": {
      // Generador de vida: columna con cruz médica luminosa y base con patas.
      put(g, new THREE.Mesh(cyl2(0.14, 0.18, 0.5, 26), p.mid), 0, 0, 0);
      put(g, new THREE.Mesh(cyl2(0.18, 0.2, 0.08, 26), p.dark), 0, -0.28, 0);
      put(g, new THREE.Mesh(torus(0.15, 0.016, 36), p.glow), 0, 0.12, 0, Math.PI / 2);
      put(g, new THREE.Mesh(rbox(0.07, 0.26, 0.03, 0.01), p.glow), 0, 0.3, 0);
      put(g, new THREE.Mesh(rbox(0.24, 0.07, 0.03, 0.01), p.glow), 0, 0.3, 0);
      for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; put(g, new THREE.Mesh(rbox(0.03, 0.24, 0.05, 0.01), p.light), Math.cos(a) * 0.18, -0.34, Math.sin(a) * 0.18, Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4); }
      break;
    }
    case "dampener": {
      // Amortiguador: placa hexagonal con membrana y discos de absorción.
      put(g, new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.09, 6), p.mid), 0, 0, 0, Math.PI / 2, 0, 0);
      put(g, new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 6), p.glass), 0, 0, 0.06, Math.PI / 2, 0, 0);
      for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + Math.PI / 4; put(g, new THREE.Mesh(cyl(0.05, 0.1, 14), p.light), Math.cos(a) * 0.18, Math.sin(a) * 0.18, 0.09, Math.PI / 2, 0, 0); }
      put(g, new THREE.Mesh(sph(0.06, 14, 10), p.glow), 0, 0, 0.12);
      break;
    }
    case "magshield": {
      // Escudo magnético: guantelete emisor con dos polos enfrentados y las líneas de campo entre ellos.
      put(g, new THREE.Mesh(cyl2(0.2, 0.24, 0.1, 40), p.dark), 0, 0, -0.06, Math.PI / 2); put(g, new THREE.Mesh(torus(0.215, 0.022, 48), p.light), 0, 0, 0); put(g, new THREE.Mesh(cyl2(0.12, 0.16, 0.08, 32), p.mid), 0, 0, 0.02, Math.PI / 2); put(g, new THREE.Mesh(sph(0.075, 20, 14), p.glow), 0, 0, 0.06);
      for (const s of [-1, 1]) {
        put(g, new THREE.Mesh(rbox(0.2, 0.09, 0.12, 0.022), p.mid), 0, s * 0.31, 0); put(g, new THREE.Mesh(rbox(0.13, 0.05, 0.13, 0.014), p.light), 0, s * 0.265, 0.01); put(g, new THREE.Mesh(rbox(0.05, 0.12, 0.05, 0.012), p.dark), 0, s * 0.215, -0.05);
        for (const [r, op] of [[0.24, 0.016], [0.33, 0.013], [0.42, 0.01]] as const) { const o = put(g, new THREE.Mesh(torus(r, op, 48, Math.PI), p.glow), s * 0.03, 0, 0.02, 0, 0, s > 0 ? -Math.PI / 2 : Math.PI / 2); o.scale.y = 0.78; }
      }
      bolts(g, [[0.075, 0.31, 0.065], [-0.075, 0.31, 0.065], [0.075, -0.31, 0.065], [-0.075, -0.31, 0.065]], 0.012);
      break;
    }
    case "hook2": {
      // Gancho doble: dos uñas gemelas sobre un tambor de cable.
      put(g, new THREE.Mesh(cyl2(0.16, 0.2, 0.2, 26), p.dark), 0, 0, 0, Math.PI / 2, 0, 0);
      put(g, new THREE.Mesh(torus(0.17, 0.02, 36), p.mid), 0, 0, 0);
      for (const s of [-1, 1]) {
        put(g, new THREE.Mesh(rbox(0.04, 0.3, 0.04, 0.012), p.light), s * 0.09, 0.22, 0, 0, 0, s * 0.35);
        put(g, new THREE.Mesh(cone(0.05, 0.12, 14), p.glow), s * 0.16, 0.38, 0, 0, 0, s * 0.9);
        put(g, new THREE.Mesh(torus(0.06, 0.012, 24, Math.PI), p.light), s * 0.13, 0.42, 0, 0, 0, s * 0.4);
      }
      put(g, new THREE.Mesh(cyl(0.03, 0.24, 12), p.light), 0, -0.28, 0);
      break;
    }
    case "barrier": {
      // Escudo desplegable: marco robusto con doble capa y anclajes al suelo.
      put(g, new THREE.Mesh(rbox(0.6, 0.78, 0.08, 0.03), p.dark), 0, 0.04, 0);
      put(g, new THREE.Mesh(rbox(0.5, 0.68, 0.04, 0.02), p.glass), 0, 0.04, 0.06);
      for (const x of [-0.27, 0.27]) put(g, new THREE.Mesh(rbox(0.06, 0.82, 0.11, 0.02), p.mid), x, 0.04, 0);
      for (const y of [0.44, -0.36]) put(g, new THREE.Mesh(rbox(0.58, 0.06, 0.11, 0.02), p.mid), 0, y, 0);
      for (const s of [-1, 1]) put(g, new THREE.Mesh(rbox(0.09, 0.3, 0.16, 0.02), p.light), s * 0.3, -0.4, 0.02, 0, 0, s * 0.3);
      put(g, new THREE.Mesh(rbox(0.4, 0.02, 0.02, 0.006), p.glow), 0, 0.2, 0.075);
      break;
    }
    case "suppress": {
      // Torreta de supresión: cañón largo, caja de munición y bípode.
      tripod(0.3, 0.22);
      put(g, new THREE.Mesh(rbox(0.26, 0.2, 0.28, 0.05), p.mid), 0, 0.08, 0);
      put(g, new THREE.Mesh(cyl(0.035, 0.52, 14), p.light), 0, 0.12, 0.28, Math.PI / 2, 0, 0);
      put(g, new THREE.Mesh(cyl(0.05, 0.08, 14), p.dark), 0, 0.12, 0.54, Math.PI / 2, 0, 0);
      put(g, new THREE.Mesh(rbox(0.12, 0.16, 0.12, 0.02), p.dark), 0.16, 0.02, 0);
      put(g, new THREE.Mesh(sph(0.05, 12, 8), p.glow), 0, 0.2, 0.12);
      put(g, new THREE.Mesh(rbox(0.2, 0.02, 0.02, 0.006), p.glow), 0, 0.12, 0.32);
      break;
    }
  }
  rarityBase(g, rarityTone);
  g.userData.owned = true; // (icono procedural: `palette` y las primitivas de iconkit crean geo/material por llamada, sin caché de módulo: todo propio)
  return g;
}

const cache = new Map<string, Promise<string>>();
/** El modelo del juego tal cual; si no tiene (o no carga), la figura de volumen de arriba. Dibujada una sola vez en el color de su rareza; el de la ficha (`flat` = false), más grande. */
export function gadgetThumb(kind: GadgetKind, rarity: GadgetRarity = "rara", flat = false): Promise<string> {
  const key = `${kind}:${rarity}:${flat}`, color = GADGET_RARITY[rarity].color, grande = !flat;
  if (!cache.has(key)) cache.set(key, loadGadgetModel(kind).catch(() => null).then((m) => { if (!m) return flatIcon(gadgetIcon(kind, rarity), color, { grande }); const g = new THREE.Group(); g.add(m); return flatIcon(g, color, { grande, yaw: -0.6, pitch: 0.3 }); }).catch(() => ""));
  return cache.get(key)!;
}

/** Pone la foto en cada <img data-gadgetthumb="tipo">. */
export function fillGadgetThumbs(root: HTMLElement) {
  root.querySelectorAll<HTMLImageElement>("img[data-gadgetthumb]").forEach((img) => {
    const [k, r] = img.dataset.gadgetthumb!.split(":") as [GadgetKind, GadgetRarity | undefined];
    void gadgetThumb(k, r ?? "rara", !img.closest(".nadebig")).then((url) => { img.src = url; img.classList.add("ready"); }).catch(() => undefined);
  });
}
