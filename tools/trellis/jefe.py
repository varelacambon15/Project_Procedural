"""Convierte un modelo de TRELLIS.2 (GLB de una sola pieza, 100.000-200.000 triángulos) en un jefe articulado del juego.
  python3 tools/trellis/jefe.py raw/trellis/<id>.json modelo.glb assets/jefes/<id>.glb [hoja.jpg]
Necesita numpy, scipy y Pillow. Pasos: reparte los triángulos en huesos según la receta (medidas en fracción de la altura; el modelo mira a +Z),
afina cada hueso si la receta lo pide, simplifica cada uno y vuelve a cocer el color en una sola textura. Receta:
  huesos: en orden, el primero que casa se lo queda. cond = lista de alternativas; cada una, lista de [a, b, c, d] que exige a·|x| + b·y + c·z < d.
          de = padre, eje = pivote [x, y, z], escala = [x, y, z], par = hay izquierdo (+x) y derecho. «fuera»: true descarta lo que cae ahí."""
import sys, json, struct, io, os, subprocess, tempfile, numpy as np
from PIL import Image; from scipy.spatial import cKDTree; from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
rec, src, dst = sys.argv[1:4]; R = json.load(open(rec)); rng = np.random.default_rng(1)
def lee(f):
    d = open(f, "rb").read(); n = struct.unpack("<I", d[12:16])[0]; j = json.loads(d[20:20 + n]); B = d[28 + n:]; T = {5121: np.uint8, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}; C = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}
    def acc(i): a = j["accessors"][i]; v = j["bufferViews"][a["bufferView"]]; c = C[a["type"]]; return np.frombuffer(B, T[a["componentType"]], a["count"] * c, v.get("byteOffset", 0) + a.get("byteOffset", 0)).reshape(-1, c)
    p = j["meshes"][0]["primitives"][0]; q = j["materials"][p["material"]]["pbrMetallicRoughness"]
    def img(k): s = j["textures"][k]; s = s.get("extensions", {}).get("EXT_texture_webp", s)["source"]; v = j["bufferViews"][j["images"][s]["bufferView"]]; o = v.get("byteOffset", 0); return np.asarray(Image.open(io.BytesIO(B[o:o + v["byteLength"]])).convert("RGB"))
    return acc(p["attributes"]["POSITION"]).astype(float), acc(p["attributes"]["NORMAL"]).astype(float), acc(p["attributes"]["TEXCOORD_0"]).astype(float), acc(p["indices"]).reshape(-1, 3).astype(int), img(q["baseColorTexture"]["index"])
P, NV, U, I, C = lee(src); H = np.ptp(P[:, 1]); P = (P - [(P[:, 0].min() + P[:, 0].max()) / 2, P[:, 1].min(), 0]) / H
W = np.unique(np.round(P, 5), axis=0, return_inverse=True); PW, IW = W[0], W[1].reshape(-1)[I]
c = P[I].mean(1); libre = np.ones(len(I), bool); piezas = {}; banda = R.get("solape", 0.012)
def casa(q, cond, m=0.0): X = np.c_[np.abs(q[:, 0]), q[:, 1:]]; r = np.zeros(len(q), bool); [r.__ior__(np.all([X @ np.array(k[:3]) < k[3] + m * np.linalg.norm(k[:3]) for k in alt], 0)) for alt in cond]; return r
for h in R["huesos"]:
    e = casa(c, h["cond"]) & libre; libre &= ~e
    if h.get("fuera"): continue
    cerca = casa(c, h["cond"], banda) & ~e & (np.linalg.norm(c * [0, 1, 1] + np.c_[np.abs(c[:, 0]), c[:, 0] * 0, c[:, 0] * 0] - np.array(h["eje"]), axis=1) < R.get("junta", 0.09))
    for L, s in ((("_izq", 1), ("_der", -1)) if h.get("par") else (("", 0),)): lado = c[:, 0] * s >= 0; piezas[h["id"] + L] = (np.where((e | cerca) & lado)[0], h, s)
print("sin hueso:", int(libre.sum()), {k: len(v[0]) for k, v in piezas.items()})
for k, (t, h, s) in piezas.items(): # trocitos sueltos (p. ej. lo que queda de una pieza descartada)
    if not h.get("islas"): continue
    f = IW[t]; n = len(PW); _, l = connected_components(coo_matrix((np.ones(len(f) * 2), (np.r_[f[:, 0], f[:, 1]], np.r_[f[:, 1], f[:, 2]])), (n, n)), directed=False); l = l[f[:, 0]]; q = PW[f]; a = np.linalg.norm(np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]), axis=1); A = np.bincount(l, a); piezas[k] = (t[A[l] > A.sum() * h["islas"]], h, s)
# La imagen de la que salió el modelo (vista de frente) tiene mucho más detalle que la textura de TRELLIS: se proyecta sobre lo que mira al frente
foto = None
if R.get("foto"):
    F0 = np.asarray(Image.open(os.path.join(os.path.dirname(rec), R["foto"]["img"])).convert("RGB")).astype(float); lum = F0.mean(2); m = lum < R["foto"].get("fondo", 120); xs, ys = np.where(m.sum(0) > 3)[0], np.where(m.sum(1) > 3)[0]; X0, X1, Y0, Y1 = R["foto"].get("caja") or (xs[0], xs[-1], ys[0], ys[-1]); print("silueta", X0, X1, Y0, Y1, F0.shape)
    ax, bx = P[:, 0].min(), P[:, 0].max(); aP = lambda q: (X0 + (q[:, 0] - ax) / (bx - ax) * (X1 - X0), Y1 - q[:, 1] * (Y1 - Y0)); DZ = 256; t0 = rng.choice(len(I), 1500000, p=area0 / area0.sum()) if (area0 := np.linalg.norm(np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]), axis=1)) is not None else None
    w0 = rng.dirichlet((1, 1, 1), len(t0)); q0 = (P[I[t0]] * w0[:, :, None]).sum(1); zb = np.full((DZ, DZ), -9.0); np.maximum.at(zb, (np.clip((q0[:, 1] * DZ).astype(int), 0, DZ - 1), np.clip(((q0[:, 0] - ax) / (bx - ax) * DZ).astype(int), 0, DZ - 1)), q0[:, 2])
    def foto(q, n):
        u, v = aP(q); u = np.clip(u, 0, F0.shape[1] - 1.01); v = np.clip(v, 0, F0.shape[0] - 1.01); i, j = u.astype(int), v.astype(int); a, b = (u - i)[:, None], (v - j)[:, None]; c = (F0[j, i] * (1 - a) + F0[j, i + 1] * a) * (1 - b) + (F0[j + 1, i] * (1 - a) + F0[j + 1, i + 1] * a) * b
        ve = np.asarray(q)[:, 2] > zb[np.clip((q[:, 1] * DZ).astype(int), 0, DZ - 1), np.clip(((q[:, 0] - ax) / (bx - ax) * DZ).astype(int), 0, DZ - 1)] - 0.035; k = np.clip((n[:, 2] - 0.3) / 0.35, 0, 1) * ve * (c.mean(1) < R["foto"].get("tope", 999)); return c, k[:, None]
# Ejes y escalas encadenados
nuevo, viejo, esc, padre = {}, {}, {}, {}
def sube(k):
    if k in nuevo: return
    _, h, s = piezas[k]; d = h.get("de"); d = d if d is None or d in piezas else d + ("_izq" if s > 0 else "_der"); d is None or sube(d)
    padre[k] = d; e = np.array(h["eje"], float); e[0] *= s if s else 1; viejo[k] = e; esc[k] = np.array(h.get("escala", [1, 1, 1]), float); nuevo[k] = e if d is None else nuevo[d] + esc[d] * (e - viejo[d]) + np.array(h.get("mueve", [0, 0, 0])) * [s or 1, 1, 1]
for k in piezas: sube(k)
tr = lambda k, q: nuevo[k] + esc[k] * (q - viejo[k])
area = lambda q: np.linalg.norm(np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]), axis=1) / 2
A = {k: area(tr(k, PW[IW[t]])).sum() ** 0.6 * h.get("peso", 1) for k, (t, h, _) in piezas.items()}; tot = sum(A.values()); T = R["triangulos"]; low = {}
with tempfile.TemporaryDirectory() as d:
    N = list(piezas)
    for n, k in enumerate(N): f = IW[piezas[k][0]]; f = f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2])]; u, inv = np.unique(f, return_inverse=True); tr(k, PW[u]).astype(np.float32).tofile(f"{d}/{n}.pos"); inv.reshape(-1).astype(np.uint32).tofile(f"{d}/{n}.idx"); open(f"{d}/{n}.txt", "w").write(str(int(T * A[k] / tot)))
    subprocess.run(["node", os.path.join(os.path.dirname(os.path.abspath(__file__)), "simplifica.mjs"), d], check=True)
    for n, k in enumerate(N): low[k] = np.fromfile(f"{d}/{n}.pos", np.float32).reshape(-1, 3)[np.fromfile(f"{d}/{n}.out", np.uint32)].reshape(-1, 3, 3)
print("triángulos", {k: len(v) for k, v in low.items()}, sum(map(len, low.values())))
# Atlas: dos triángulos por celda, celdas de varios tamaños según lo que ocupa cada uno
Z = R.get("textura", 1024); tri = np.concatenate([low[k] for k in low]); de = np.concatenate([np.full(len(low[k]), n) for n, k in enumerate(low)]); lar = np.sqrt(area(tri)) + 1e-6; tam = np.array([8, 12, 16, 24, 32, 48, 64])
def reparte(f):
    s = tam[np.clip(np.searchsorted(tam, lar * f), 0, len(tam) - 1)]; uv = np.zeros((len(tri), 3, 2)); y = 0
    for t in tam[::-1]:
        q = np.where(s == t)[0]; q = q[np.lexsort((tri[q, 0, 1], de[q]))]; por = Z // t; cel = np.arange(len(q)) // 2; x0 = cel % por * t; y0 = y + cel // por * t; a, b = 1.5, t - 2.5
        par = np.arange(len(q)) % 2 == 0; L = np.where(par[:, None, None], [[a, a], [b - 1, a], [a, b - 1]], [[b, b], [a + 1, b], [b, a + 1]]); uv[q] = L + np.c_[x0, y0][:, None]; y += -(-((len(q) + 1) // 2) // por) * t
    return uv, s, y
lo, hi = 10, 4000
for _ in range(30): m = (lo + hi) / 2; lo, hi = (m, hi) if reparte(m)[2] <= Z else (lo, m)
uv, tams, alto = reparte(lo); tex = np.zeros((Z, Z, 3), np.uint8); luz = np.zeros((Z, Z, 3), np.uint8); nor = np.full((Z, Z, 3), (128, 128, 255), np.uint8)
cos = np.cos(np.radians(R.get("arista", 50)))
def alisa(q):
    fn = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]); un = fn / np.maximum(np.linalg.norm(fn, axis=1, keepdims=True), 1e-12); _, inv = np.unique(np.round(q.reshape(-1, 3), 5), axis=0, return_inverse=True); inv = inv.reshape(-1); f = np.repeat(np.arange(len(q)), 3); nn = np.zeros((len(f), 3)); o = np.argsort(inv)
    for g in np.split(o, np.cumsum(np.bincount(inv))[:-1]): ff = f[g]; D = un[ff] @ un[ff].T > cos; nn[g] = D @ fn[ff]
    return (nn / np.maximum(np.linalg.norm(nn, axis=1, keepdims=True), 1e-12)).reshape(-1, 3, 3)
suaves = np.concatenate([alisa(low[k]) for k in low])
gris = lambda q: np.clip(255 * (q / 255.0) ** R.get("gamma", 1) * R.get("claro", 1), 0, 255)
for n, k in enumerate(low):
    t = piezas[k][0]; a = area(PW[IW[t]]); m = rng.choice(len(t), int(R.get("muestras", 260000)), p=a / a.sum()); w = rng.random((len(m), 2)); w = np.where(w.sum(1, keepdims=True) > 1, 1 - w, w); w = np.c_[1 - w.sum(1), w]; f = I[t[m]]; q1 = (P[f] * w[:, :, None]).sum(1); q = tr(k, q1); n1 = (NV[f] * w[:, :, None]).sum(1); u = (U[f] * w[:, :, None]).sum(1) % 1; col = C[(u[:, 1] * (C.shape[0] - 1)).astype(int), (u[:, 0] * (C.shape[1] - 1)).astype(int)]; K = cKDTree(q); hn = (NV[f] * w[:, :, None]).sum(1) / esc[k]; hn /= np.maximum(np.linalg.norm(hn, axis=1, keepdims=True), 1e-9)
    for i in np.where(de == n)[0]:
        x0, y0 = np.floor(uv[i].min(0) - 1.5).astype(int); s = tams[i]; gx, gy = np.meshgrid(np.arange(s) + x0, np.arange(s) + y0); g = np.c_[gx.ravel(), gy.ravel()] + 0.5; M = np.array([uv[i, 1] - uv[i, 0], uv[i, 2] - uv[i, 0]]).T; b = np.linalg.solve(M, (g - uv[i, 0]).T).T; ok = b.sum(1) < 1 + 1.6 / s; ok &= (b > -3.0 / s).all(1); b = np.clip(b[ok], 0, 1); p3 = tri[i, 0] + b[:, :1] * (tri[i, 1] - tri[i, 0]) + b[:, 1:] * (tri[i, 2] - tri[i, 0]); _, j = K.query(p3, k=6); jj = j; cc = col[j[:, :3]].mean(1); ln = np.cross(tri[i, 1] - tri[i, 0], tri[i, 2] - tri[i, 0]); ln /= max(np.linalg.norm(ln), 1e-12)
        # relieve en la base que usa three sin tangentes: T y B son los gradientes de u y v (escalados por el mayor) y N la normal suave
        ga = np.linalg.pinv(np.array([tri[i, 1] - tri[i, 0], tri[i, 2] - tri[i, 0]])); gu, gv = (ga @ np.array([uv[i, 1] - uv[i, 0], uv[i, 2] - uv[i, 0]])).T; m2 = max(np.linalg.norm(gu), np.linalg.norm(gv), 1e-12); gu, gv = gu / m2, gv / m2; vn = suaves[i]; Nn = vn[0] * (1 - b.sum(1))[:, None] + vn[1] * b[:, :1] + vn[2] * b[:, 1:]; Nn /= np.maximum(np.linalg.norm(Nn, axis=1, keepdims=True), 1e-9); hh = hn[j]; pe = np.maximum(hh @ ln, 0)[..., None]; D = (hh * pe).sum(1) + Nn * 0.15; D /= np.linalg.norm(D, axis=1, keepdims=True); base = np.stack([np.broadcast_to(gu, D.shape), np.broadcast_to(gv, D.shape), Nn], 2); xyz = np.linalg.solve(base + np.eye(3) * 1e-6, D[..., None])[..., 0]; xyz[:, 2] = np.maximum(xyz[:, 2], 0.15); xyz /= np.maximum(np.linalg.norm(xyz, axis=1, keepdims=True), 1e-9)
        nq = np.clip((xyz * [1, -1, 1] * 0.5 + 0.5) * 255, 0, 255); gx, gy = gx.ravel()[ok], gy.ravel()[ok]; v = (gx >= 0) & (gx < Z) & (gy >= 0) & (gy < Z)
        E = R["luz"]; g3 = gris(cc)
        if foto: o3 = viejo[k] + (p3 - nuevo[k]) / esc[k]; n3 = n1[jj[:, :3]].mean(1); fc, fk = foto(o3, n3); cc = cc * (1 - fk) + fc * fk; g3 = g3 * (1 - fk) + np.clip(fc * R["foto"].get("claro", 1), 0, 255) * fk
        es = (np.dot(cc, E["pesos"]) > E["min"]) & (k in E.get("huesos", [k])); tex[gy[v], gx[v]] = g3[v]; nor[gy[v], gx[v]] = nq[v]; luz[gy[v], gx[v]] = np.where(es[:, None], cc, 0)[v]
# GLB: un nodo por hueso (posición relativa al padre), en metros y con el origen en el suelo
esala = R["alto"]; bajo = min(v[:, :, 1].min() for v in low.values()); topo = max(v[:, :, 1].max() for v in low.values()); K = esala / (topo - bajo); buf = bytearray(); views, accs, nodes, meshes = [], [], [], []
def mete(b, tgt=None):
    while len(buf) % 4: buf.append(0)
    views.append({"buffer": 0, "byteOffset": len(buf), "byteLength": len(b), **({"target": tgt} if tgt else {})}); buf.extend(b); return len(views) - 1
def ac(a, tipo, ct=5126, **x): accs.append({"bufferView": mete(a.tobytes(), 34962 if tipo != "SCALAR" else 34963), "componentType": ct, "count": len(a), "type": tipo, **x}); return len(accs) - 1
ids = {k: i for i, k in enumerate(low)}
for n, k in enumerate(low):
    q = low[k]; nn = suaves[de == n].reshape(-1, 3); pos = ((q.reshape(-1, 3) - nuevo[k]) * K).astype(np.float32); meshes.append({"name": k, "primitives": [{"attributes": {"POSITION": ac(pos, "VEC3", min=pos.min(0).tolist(), max=pos.max(0).tolist()), "NORMAL": ac(nn.astype(np.float32), "VEC3"), "TEXCOORD_0": ac((uv[de == n].reshape(-1, 2) / Z).astype(np.float32), "VEC2")}, "material": 0}]})
    p = padre[k]; t = (nuevo[k] - (nuevo[p] if p else [0, bajo, 0])) * K; nodes.append({"name": k, "mesh": n, "translation": t.tolist(), "children": [ids[x] for x in low if padre[x] == k]})
    if not nodes[-1]["children"]: del nodes[-1]["children"]
def webp(a, q): b = io.BytesIO(); Image.fromarray(a).save(b, "WEBP", quality=q, method=6); return b.getvalue()
im = [{"bufferView": mete(webp(tex, 88)), "mimeType": "image/webp"}, {"bufferView": mete(webp(luz, 80)), "mimeType": "image/webp"}, {"bufferView": mete(webp(nor, 90)), "mimeType": "image/webp"}]
G = {"asset": {"version": "2.0", "generator": "tools/trellis/jefe.py"}, "extensionsUsed": ["EXT_texture_webp"], "extensionsRequired": ["EXT_texture_webp"], "scene": 0, "scenes": [{"nodes": [ids[k] for k in low if padre[k] is None]}], "nodes": nodes, "meshes": meshes, "accessors": accs, "bufferViews": views, "images": im, "samplers": [{"magFilter": 9729, "minFilter": 9987, "wrapS": 33071, "wrapT": 33071}], "textures": [{"sampler": 0, "extensions": {"EXT_texture_webp": {"source": i}}} for i in (0, 1, 2)],
     "materials": [{"name": R["id"], "doubleSided": True, "pbrMetallicRoughness": {"baseColorTexture": {"index": 0}, "metallicFactor": R.get("metal", 0.5), "roughnessFactor": R.get("rugoso", 0.55)}, "normalTexture": {"index": 2}, "emissiveTexture": {"index": 1}, "emissiveFactor": [1, 1, 1]}]}
while len(buf) % 4: buf.append(0)
G["buffers"] = [{"byteLength": len(buf)}]; js = json.dumps(G, separators=(",", ":")).encode(); js += b" " * (-len(js) % 4); os.makedirs(os.path.dirname(dst), exist_ok=True)
open(dst, "wb").write(struct.pack("<III", 0x46546C67, 2, 28 + len(js) + len(buf)) + struct.pack("<II", len(js), 0x4E4F534A) + js + struct.pack("<II", len(buf), 0x004E4942) + bytes(buf)); print(dst, os.path.getsize(dst) // 1000, "KB; atlas", alto, "de", Z)
if len(sys.argv) > 4: Image.fromarray(np.hstack([tex, luz, nor])).save(sys.argv[4])
