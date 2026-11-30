"""Parche 91f sobre brazo_v2_*.glb: la almohadilla de la base del pulgar (isla del guante con huesos hand + thumb_1)
se levantaba como un cuenco al girar el pulgar. Le baja el peso de thumb_1 y tapa su borde abierto y el del tubo.
Uso: python parche_tenar.py fichero.glb [...]   (repetible: si ya está puesto no hace nada)"""
import collections, json, struct, sys
KEEP = 0.4
for f in sys.argv[1:]:
    raw = open(f, "rb").read(); n = struct.unpack("<I", raw[12:16])[0]
    g = json.loads(raw[20:20 + n]); bi = bytearray(raw[28 + n:])
    if g.get("extras", {}).get("tenar91f"): print(f, "ya estaba"); continue
    FM = {5126: "f", 5123: "H", 5121: "B", 5125: "I"}; CN = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}
    def info(i):
        a = g["accessors"][i]; v = g["bufferViews"][a["bufferView"]]; c = CN[a["type"]]; t = FM[a["componentType"]]
        return v.get("byteOffset", 0) + a.get("byteOffset", 0), v.get("byteStride", c * struct.calcsize(t)), "<%d%s" % (c, t), a["count"]
    def acc(i):
        o, st, fm, cnt = info(i); return [struct.unpack_from(fm, bi, o + k * st) for k in range(cnt)]
    J = [g["nodes"][j]["name"] for j in g["skins"][0]["joints"]]; hand, th = J.index("hand"), J.index("thumb_1")
    p = next(p for m in g["meshes"] for p in m["primitives"] if g["materials"][p["material"]]["name"] == "guante")
    P = acc(p["attributes"]["POSITION"]); js = acc(p["attributes"]["JOINTS_0"]); ws = acc(p["attributes"]["WEIGHTS_0"])
    ix = [x[0] for x in acc(p["indices"])]; T = [ix[k:k + 3] for k in range(0, len(ix), 3)]
    key = lambda i: tuple(round(x, 5) for x in P[i])
    par = {}
    def fd(x):
        while par.setdefault(x, x) != x: x = par[x]
        return x
    for t in T:
        a, b, c = map(key, t); par[fd(a)] = fd(b); par[fd(b)] = fd(c)
    isl = collections.defaultdict(list)
    for t in T: isl[fd(key(t[0]))].append(t)
    extra = []
    for ts in isl.values():
        vs = {i for t in ts for i in t}
        bones = {j for i in vs for j, w in zip(js[i], ws[i]) if w > 0.02}
        pad = bones == {hand, th}; tube = J.index("thumb_2") in bones
        if not (pad or tube): continue
        E = {}
        for t in ts:
            for k in range(3): E[(key(t[k]), key(t[(k + 1) % 3]))] = t[k]
        nxt = {a: b for (a, b) in E if (b, a) not in E}; idx = {a: i for (a, b), i in E.items() if (b, a) not in E}
        s = next(iter(nxt)); L = [s]
        while nxt[L[-1]] != s: L.append(nxt[L[-1]])
        L = [idx[q] for q in L][::-1]                      # (borde al revés: la tapa mira hacia fuera)
        # tiras en zigzag: menos estirada que un abanico
        a, b = 0, len(L) - 1
        while b - a > 1:
            extra += [L[a], L[a + 1], L[b]]; a += 1
            if b - a > 1: extra += [L[a], L[b - 1], L[b]]; b -= 1
        if pad:
            oj, sj, fj, _ = info(p["attributes"]["JOINTS_0"]); ow, sw, fw, _ = info(p["attributes"]["WEIGHTS_0"])
            assert fw.endswith("f")
            for i in vs:
                w = sum(x for j, x in zip(js[i], ws[i]) if j == th) * KEEP
                struct.pack_into(fj, bi, oj + i * sj, hand, th, 0, 0); struct.pack_into(fw, bi, ow + i * sw, 1 - w, w, 0, 0)
        print("pad" if pad else "tubo", len(ts), "borde", len(L))
    while len(bi) % 4: bi.append(0)
    o = len(bi); allix = ix + extra; bi += struct.pack("<%dI" % len(allix), *allix)
    g["bufferViews"].append({"buffer": 0, "byteOffset": o, "byteLength": len(allix) * 4, "target": 34963})
    g["accessors"].append({"bufferView": len(g["bufferViews"]) - 1, "componentType": 5125, "count": len(allix), "type": "SCALAR"})
    p["indices"] = len(g["accessors"]) - 1; g["buffers"][0]["byteLength"] = len(bi); g.setdefault("extras", {})["tenar91f"] = 1
    js_ = json.dumps(g, separators=(",", ":")).encode(); js_ += b" " * (-len(js_) % 4)
    open(f, "wb").write(struct.pack("<4sII", b"glTF", 2, 28 + len(js_) + len(bi)) + struct.pack("<I4s", len(js_), b"JSON") + js_ + struct.pack("<I4s", len(bi), b"BIN\0") + bytes(bi))
    print(f, "+%d tri" % (len(extra) // 3))
