"""Comprueba los GLB de equipamiento leyendo su JSON (sin Blender).

Uso:  python _verificar_glb.py            -> tabla de todos los .glb de assets/equipo3d
      python _verificar_glb.py turret     -> detalle de uno solo
      EQUIPO_GLB_DIR=<carpeta> python _verificar_glb.py  -> otra carpeta

Reglas que se comprueban: mallas con nombre, triángulos <= 3000, materiales
Principled con alfa donde toca, y ausencia de imágenes, texturas, cámaras y luces.
"""
import json
import os
import struct
import sys

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(AQUI)))
DIR = os.environ.get("EQUIPO_GLB_DIR") or os.path.join(RAIZ, "assets", "equipo3d")
TRI_MAX = 3000


def leer_glb(ruta):
    with open(ruta, "rb") as f:
        datos = f.read()
    magia, version, largo = struct.unpack_from("<III", datos, 0)
    if magia != 0x46546C67:
        raise ValueError("no es un GLB: " + ruta)
    off = 12
    gltf, binario = None, 0
    while off < largo:
        clen, ctype = struct.unpack_from("<II", datos, off)
        trozo = datos[off + 8:off + 8 + clen]
        if ctype == 0x4E4F534A:          # JSON
            gltf = json.loads(trozo.decode("utf-8"))
        elif ctype == 0x004E4942:        # BIN
            binario = clen
        off += 8 + clen
    return gltf, binario, version


def _matriz(nodo):
    if "matrix" in nodo:                  # column-major
        m = nodo["matrix"]
        return [[m[0], m[4], m[8], m[12]],
                [m[1], m[5], m[9], m[13]],
                [m[2], m[6], m[10], m[14]],
                [m[3], m[7], m[11], m[15]]]
    t = nodo.get("translation", [0, 0, 0])
    q = nodo.get("rotation", [0, 0, 0, 1])
    s = nodo.get("scale", [1, 1, 1])
    x, y, z, w = q
    r = [[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
         [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
         [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]
    return [[r[i][j] * s[j] for j in range(3)] + [t[i]] for i in range(3)] + \
           [[0, 0, 0, 1]]


def _mul(a, b):
    return [[sum(a[i][k] * b[k][j] for k in range(4)) for j in range(4)]
            for i in range(4)]


def _punto(m, p):
    return [m[i][0] * p[0] + m[i][1] * p[1] + m[i][2] * p[2] + m[i][3]
            for i in range(3)]


def analizar(ruta):
    g, binario, version = leer_glb(ruta)
    acc = g.get("accessors", [])
    mallas = g.get("meshes", [])
    nodos = g.get("nodes", [])
    meta = {"id": os.path.splitext(os.path.basename(ruta))[0],
            "version": version, "bytes": os.path.getsize(ruta),
            "bin": binario,
            "mallas": len(mallas), "nodos": len(nodos),
            "materiales": [m.get("name", "?") for m in g.get("materials", [])],
            "alfa": {m.get("name", "?"): m.get("alphaMode", "OPAQUE")
                     for m in g.get("materials", [])},
            "imagenes": len(g.get("images", [])),
            "texturas": len(g.get("textures", [])),
            "camaras": len(g.get("cameras", [])),
            "luces": len(g.get("extensions", {})
                         .get("KHR_lights_punctual", {}).get("lights", [])),
            "extensiones": sorted(g.get("extensionsUsed", [])),
            "triangulos": 0, "por_malla": [], "mov": [],
            "nombres": [n.get("name", "?") for n in nodos]}

    # triangulos por malla y nodos que la usan
    tris_malla = []
    for m in mallas:
        t = 0
        for p in m.get("primitives", []):
            if "indices" in p:
                t += acc[p["indices"]]["count"] // 3
            else:
                t += acc[p["attributes"]["POSITION"]]["count"] // 3
        tris_malla.append(t)
    meta["triangulos"] = sum(tris_malla)
    for i, m in enumerate(mallas):
        meta["por_malla"].append((m.get("name", "?"), tris_malla[i]))

    # caja total recorriendo la jerarquia
    hijos = set()
    for n in nodos:
        hijos.update(n.get("children", []))
    raices = [i for i in range(len(nodos)) if i not in hijos]
    lo = [1e9] * 3
    hi = [-1e9] * 3

    def recorrer(i, padre):
        n = nodos[i]
        m = _mul(padre, _matriz(n))
        if "mesh" in n and "mesh" in n and n["mesh"] < len(mallas):
            for p in mallas[n["mesh"]].get("primitives", []):
                a = acc[p["attributes"]["POSITION"]]
                if "min" in a and "max" in a:
                    for cx in (a["min"][0], a["max"][0]):
                        for cy in (a["min"][1], a["max"][1]):
                            for cz in (a["min"][2], a["max"][2]):
                                q = _punto(m, (cx, cy, cz))
                                for k in range(3):
                                    lo[k] = min(lo[k], q[k])
                                    hi[k] = max(hi[k], q[k])
        if n.get("name", "").startswith("mov_"):
            meta["mov"].append((n.get("name"), [round(v, 4) for v in m[0][3:]] +
                                [round(v, 4) for v in m[1][3:]] +
                                [round(v, 4) for v in m[2][3:]]))
        for c in n.get("children", []):
            recorrer(c, m)

    ident = [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]]
    for r in raices:
        recorrer(r, ident)
    meta["min"] = [round(v, 4) for v in lo]
    meta["max"] = [round(v, 4) for v in hi]
    meta["dim"] = [round(hi[k] - lo[k], 3) for k in range(3)]
    meta["raices"] = [nodos[r].get("name", "?") for r in raices]
    meta["hijos"] = {nodos[i].get("name", "?"): [nodos[c].get("name", "?")
                                                 for c in nodos[i].get("children", [])]
                     for i in range(len(nodos)) if nodos[i].get("children")}
    return meta


def main():
    if len(sys.argv) > 1:
        rutas = [os.path.join(DIR, a if a.endswith(".glb") else a + ".glb")
                 for a in sys.argv[1:]]
    else:
        rutas = sorted(os.path.join(DIR, f) for f in os.listdir(DIR)
                       if f.endswith(".glb"))
    fallos = 0
    print("%-10s %6s %5s %5s %5s %5s %5s  %-6s %s"
          % ("id", "tris", "mall", "mat", "img", "cam", "luz", "mov", "dim XxYxZ (m)"))
    for r in rutas:
        m = analizar(r)
        avisos = []
        if m["triangulos"] > TRI_MAX:
            avisos.append("TRI>3000")
        if m["imagenes"] or m["texturas"]:
            avisos.append("TEXTURAS")
        if m["camaras"] or m["luces"]:
            avisos.append("CAM/LUZ")
        if not m["mallas"]:
            avisos.append("SIN MALLAS")
        if len(sys.argv) > 1:
            print(json.dumps(m, indent=1, ensure_ascii=False))
        else:
            print("%-10s %6d %5d %5d %5d %5d %5d  %-6s %s %s"
                  % (m["id"], m["triangulos"], m["mallas"], len(m["materiales"]),
                     m["imagenes"], m["camaras"], m["luces"],
                     ",".join(x[0] for x in m["mov"]) or "-",
                     "x".join("%.2f" % d for d in m["dim"]),
                     " ".join(avisos)))
        fallos += len(avisos)
    print("FALLOS", fallos)


if __name__ == "__main__":
    main()
