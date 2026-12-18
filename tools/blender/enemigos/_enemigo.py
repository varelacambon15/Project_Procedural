"""Utilidades para ENEMIGOS humanoides de Blender (estándar 18/12, piloto: humanoide_granadero).

Uso:  import _enemigo as E ; E.escena() ; ...segmentos con E.loft/E.capsula/E.placa... ; E.montar(...) ;
      E.clips(POSES) ; E.exportar("humanoide_granadero", limite=4000)

Contrato con el juego (src/game/enemymodels.ts + dummies.ts), que NO se toca:
  - metros, +X = frente, +Z arriba en Blender (+Y arriba en el GLB), izquierda del personaje = +Y en Blender (−Z GLB);
    origen entre los pies, en el suelo;
  - 11 segmentos rígidos con su pivote en la articulación y rotación de reposo IDENTIDAD (el juego gira cada nodo
    sobre su eje local Z del GLB = −Y de Blender): `pelvis`, `mov_torso`, `mov_cabeza`, `mov_brazo_{der,izq}`,
    `mov_antebrazo_{der,izq}`, `mov_muslo_{der,izq}`, `mov_espinilla_{der,izq}`;
  - jerarquía = la que deja `wrap()`: brazos bajo el torso, antebrazo bajo el brazo, espinilla bajo el muslo; pelvis,
    torso, cabeza y muslos son raíces (así `wrap()` no tiene que reparentar nada);
  - malla del segmento EN el propio nodo; piezas especiales `pieza_<enemigo>_<parte>` como hijas del segmento que las
    mueve (se pueden quitar sin reexportar);
  - materiales Principled con nombre fijo (dummies.ts los funde y tiñe por nombre): mat_traje, mat_oscuro,
    mat_chaleco, mat_acento y mat_visor (emisivo, sin sombra);
  - sin texturas, luces ni cámaras. Sin skinning: el ragdoll y el desmembramiento cortan por segmento.
Por qué segmentos y no un esqueleto con piel: el ragdoll (dummies.ragdollParts) y los cortes (cabeza, junturas) mueven
y ocultan NODOS `mov_*`; una malla con skin no se puede partir así. La «continuidad» se consigue con volumen, no con
pesos: cada segmento entra dentro del siguiente (bola de codo/rodilla, cuello en la gola, cintura bajo el chaleco,
hombro bajo la hombrera), de modo que al doblar no se abre ninguna rendija.
"""
import bpy
import bmesh
import math
import os
import sys
from mathutils import Matrix, Quaternion, Vector

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(AQUI)))
sys.path.insert(0, os.path.join(RAIZ, ".delegaciones", "blender", "equipo"))
import _comun as C  # noqa: E402  (materiales Principled y biselado; VERSION r1, sin modificar)
assert C.VERSION == "r1", "_comun.py ha cambiado: revisa mat()/acabar() antes de seguir"

FPS = 30
SEGMENTOS = ["pelvis", "mov_torso", "mov_cabeza", "mov_brazo_der", "mov_brazo_izq", "mov_antebrazo_der",
             "mov_antebrazo_izq", "mov_muslo_der", "mov_muslo_izq", "mov_espinilla_der", "mov_espinilla_izq"]
# Padre REAL en el GLB (lo que deja wrap()) y padre VIRTUAL para la cinemática de los clips (cuerpo entero).
PADRE_GLB = {"mov_brazo_der": "mov_torso", "mov_brazo_izq": "mov_torso", "mov_antebrazo_der": "mov_brazo_der",
             "mov_antebrazo_izq": "mov_brazo_izq", "mov_espinilla_der": "mov_muslo_der", "mov_espinilla_izq": "mov_muslo_izq"}
PADRE_FK = dict(PADRE_GLB, mov_torso="pelvis", mov_cabeza="mov_torso", mov_muslo_der="pelvis", mov_muslo_izq="pelvis")
CLIPS = ["idle", "andar", "atacar", "recibir_dano", "caer"]


def escena():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = FPS


def materiales(traje, oscuro, chaleco, acento, visor):
    """Los 5 materiales del contrato (colores en hex). Devuelve dict por nombre corto."""
    return {
        "traje": C.mat("mat_traje", traje, rough=0.62, metal=0.05),
        "oscuro": C.mat("mat_oscuro", oscuro, rough=0.5, metal=0.35),
        "chaleco": C.mat("mat_chaleco", chaleco, rough=0.48, metal=0.25),
        "acento": C.mat("mat_acento", acento, rough=0.4, metal=0.3, emit=acento, fuerza=0.6),
        "visor": C.mat("mat_visor", 0x1a0a04, rough=0.2, metal=0.0, emit=visor, fuerza=3.0),
    }


# ------------------------------------------------------------------ geometría
def _obj(nombre, bm, material, suave=True, corte=50.0):
    me = bpy.data.meshes.new(nombre)
    bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(nombre, me)
    bpy.context.scene.collection.objects.link(o)
    me.materials.append(material)
    for p in me.polygons:
        p.use_smooth = suave
    if suave and corte:
        bpy.context.view_layer.objects.active = o
        m = o.modifiers.new("Split", 'EDGE_SPLIT'); m.split_angle = math.radians(corte)
        C.aplicar(o, m)
    return o


def _anillo(z, cx, cy, w, d, p, n):
    pts = []
    for i in range(n):
        a = 2 * math.pi * i / n
        c, s = math.cos(a), math.sin(a)
        x = cx + (d / 2) * math.copysign(abs(c) ** (2 / p), c)
        y = cy + (w / 2) * math.copysign(abs(s) ** (2 / p), s)
        pts.append((x, y, z))
    return pts


def loft(nombre, secciones, material, n=12, tapas=True, corte=50.0):
    """Volumen continuo por secciones horizontales (z, cx, cy, ancho Y, fondo X, potencia superelipse 2=elipse..4=caja
    redondeada), de abajo arriba. Una sección con ancho/fondo ~0 cierra en punta redondeada."""
    bm = bmesh.new()
    anillos = [[bm.verts.new(v) for v in _anillo(z, cx, cy, w, d, p, n)] for (z, cx, cy, w, d, p) in secciones]
    for a, b in zip(anillos, anillos[1:]):
        for i in range(n):
            bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    if tapas:
        bm.faces.new(list(reversed(anillos[0])))
        bm.faces.new(anillos[-1])
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return _obj(nombre, bm, material, corte=corte)


def capsula(nombre, p0, p1, r0, r1, material, n=10, casquete=2):
    """Tubo cónico de p0 a p1 con casquetes semiesféricos (extremidades, cañones, granadas). casquete=0: puntas."""
    a, b = Vector(p0), Vector(p1)
    eje = (b - a); largo = eje.length; eje.normalize()
    rot = eje.to_track_quat('Z', 'X').to_matrix().to_4x4()
    secs = []
    for k in range(casquete, 0, -1):  # casquete inferior
        t = (k / (casquete + 1)) * math.pi / 2
        secs.append((-r0 * math.sin(t), r0 * math.cos(t)))
    secs += [(0.0, r0), (largo, r1)]
    for k in range(1, casquete + 1):
        t = (k / (casquete + 1)) * math.pi / 2
        secs.append((largo + r1 * math.sin(t), r1 * math.cos(t)))
    bm = bmesh.new()
    anillos = []
    for z, r in secs:
        anillos.append([bm.verts.new((rot @ Vector((r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n), z))) + a) for i in range(n)])
    for x, y in zip(anillos, anillos[1:]):
        for i in range(n):
            bm.faces.new((x[i], x[(i + 1) % n], y[(i + 1) % n], y[i]))
    bot = bm.verts.new(rot @ Vector((0, 0, -r0)) + a); top = bm.verts.new(rot @ Vector((0, 0, largo + r1)) + a)
    for i in range(n):
        bm.faces.new((anillos[0][(i + 1) % n], anillos[0][i], bot))
        bm.faces.new((anillos[-1][i], anillos[-1][(i + 1) % n], top))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return _obj(nombre, bm, material, corte=0)


def cilindro(nombre, p0, p1, r, material, n=12, bisel=0.006):
    """Cilindro con tapas planas y biselado (tambores, boquillas, aros)."""
    a, b = Vector(p0), Vector(p1)
    eje = b - a; largo = eje.length
    bpy.ops.mesh.primitive_cylinder_add(vertices=n, radius=r, depth=largo, location=(a + b) / 2,
                                        rotation=eje.to_track_quat('Z', 'X').to_euler())
    o = bpy.context.active_object; o.name = nombre
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return C.acabar(o, material, bisel=bisel, segs=1, angulo=40.0, split=40.0)


def placa(nombre, tam, loc, material, rot=(0, 0, 0), bisel=0.008):
    """Placa de blindaje: caja biselada (un segmento de bisel: luz en el canto sin gastar triángulos)."""
    o = C.caja(nombre, tam, loc, rot)
    return C.acabar(o, material, bisel=bisel, segs=1, angulo=30.0, split=35.0)


def hornear(o):
    """Lleva la transformación del objeto a la malla (queda en el origen, sin giro ni escala)."""
    o.data.transform(o.matrix_world)
    o.matrix_world = Matrix.Identity(4)
    return o


def unir(nombre, objs):
    """Une varias piezas en una malla (un nodo por segmento; varias ranuras de material = varias primitivas)."""
    objs = [hornear(o) for o in objs if o]
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    o = bpy.context.active_object; o.name = nombre; o.data.name = nombre
    return o


# ------------------------------------------------------------------ rig por segmentos
PIVOTES = {}


def montar(pivotes, piezas):
    """`pivotes`: {segmento: (x,y,z) de la articulación}; `piezas`: {pieza_*: segmento}. Lleva el origen de cada malla a
    su pivote (rotación de reposo identidad) y emparenta como en el GLB."""
    PIVOTES.clear(); PIVOTES.update({k: Vector(v) for k, v in pivotes.items()})
    falta = [s for s in SEGMENTOS if s not in PIVOTES or bpy.data.objects.get(s) is None]
    if falta:
        raise SystemExit("FALTAN SEGMENTOS: %s" % falta)
    for nombre, seg in list(piezas.items()) + [(s, s) for s in SEGMENTOS]:
        o = hornear(bpy.data.objects[nombre])
        o.data.transform(Matrix.Translation(-PIVOTES[seg]))
        o.location = (0, 0, 0); o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = (1, 0, 0, 0)
    for s in SEGMENTOS:
        o = bpy.data.objects[s]
        p = PADRE_GLB.get(s)
        o.parent = bpy.data.objects[p] if p else None
        o.matrix_parent_inverse = Matrix.Identity(4)
        o.location = PIVOTES[s] - (PIVOTES[p] if p else Vector((0, 0, 0)))
    for nombre, seg in piezas.items():
        o = bpy.data.objects[nombre]
        o.parent = bpy.data.objects[seg]; o.matrix_parent_inverse = Matrix.Identity(4); o.location = (0, 0, 0)


def _mundo(pose):
    """Cinemática directa sobre la jerarquía VIRTUAL (cuerpo entero). pose: {seg: (rx, ry, rz, dx, dy, dz)} en radianes
    / metros, giros sobre el pivote en ejes de Blender (Y = cabeceo: negativo lleva la pierna/brazo adelante)."""
    W = {}

    def w(s):
        if s in W:
            return W[s]
        rx, ry, rz, dx, dy, dz = pose.get(s, (0, 0, 0, 0, 0, 0))
        R = (Matrix.Rotation(rz, 4, 'Z') @ Matrix.Rotation(ry, 4, 'Y') @ Matrix.Rotation(rx, 4, 'X'))
        p = PADRE_FK.get(s)
        rel = PIVOTES[s] - (PIVOTES[p] if p else Vector((0, 0, 0)))
        L = Matrix.Translation(rel + Vector((dx, dy, dz))) @ R
        W[s] = (w(p) @ L) if p else L
        return W[s]
    for s in SEGMENTOS:
        w(s)
    return W


def clips(poses, inicio=100, hueco=20):
    """`poses`: {clip: (duración_s, función t→pose)}. Hornea cada clip a 30 fps como acción por segmento y la deja en
    una pista NLA con el nombre del clip (el exportador junta las pistas del mismo nombre en una animación)."""
    marco = inicio
    for clip in CLIPS:
        dur, f = poses[clip]
        n = max(2, round(dur * FPS))
        for s in SEGMENTOS:
            o = bpy.data.objects[s]
            o.animation_data_create(); o.animation_data.action = None
        for k in range(n + 1):
            W = _mundo(f(min(dur, k / FPS)))
            for s in SEGMENTOS:
                o = bpy.data.objects[s]; p = PADRE_GLB.get(s)
                L = (W[p].inverted() @ W[s]) if p else W[s]
                loc, q, _ = L.decompose()
                o.location = loc; o.rotation_quaternion = q
                o.keyframe_insert("location", frame=marco + k); o.keyframe_insert("rotation_quaternion", frame=marco + k)
        for s in SEGMENTOS:
            o = bpy.data.objects[s]; act = o.animation_data.action
            act.name = "%s__%s" % (clip, s)
            tr = o.animation_data.nla_tracks.new(); tr.name = clip
            st = tr.strips.new(clip, marco, act)
            if hasattr(st, "action_slot") and hasattr(act, "slots") and len(act.slots):
                st.action_slot = act.slots[0]
            st.extrapolation = 'NOTHING'
            o.animation_data.action = None
        marco += n + hueco
    # reposo: con pistas NLA, los canales animados fuera de una tira valen su valor por defecto (0): se silencian las
    # pistas (el exportador las activa una a una al muestrear) y se fija el reposo (identidad + pivote)
    for s in SEGMENTOS:
        for tr in bpy.data.objects[s].animation_data.nla_tracks:
            tr.mute = True
    bpy.context.scene.frame_set(0)
    for s in SEGMENTOS:
        o = bpy.data.objects[s]; p = PADRE_GLB.get(s)
        o.location = PIVOTES[s] - (PIVOTES[p] if p else Vector((0, 0, 0))); o.rotation_quaternion = (1, 0, 0, 0)


# ------------------------------------------------------------------ presupuesto y exportación
def triangulos(o):
    return sum(len(p.vertices) - 2 for p in o.data.polygons)


def informe(limite, por_segmento=None):
    mallas = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    total = sum(triangulos(o) for o in mallas)
    for o in sorted(mallas, key=lambda x: x.name):
        print("  TRI %-34s %5d" % (o.name, triangulos(o)))
    print("TRI_TOTAL", total, "/", limite)
    if total > limite:
        raise SystemExit("PRESUPUESTO EXCEDIDO: %d > %d triángulos" % (total, limite))
    for seg, tope in (por_segmento or {}).items():
        t = sum(triangulos(o) for o in mallas if o.name == seg or (o.parent and o.parent.name == seg and o.name.startswith("pieza_")))
        if t > tope:
            raise SystemExit("PRESUPUESTO DE SEGMENTO EXCEDIDO: %s %d > %d" % (seg, t, tope))
    return total


def exportar(nombre, limite, por_segmento=None, salida=None):
    total = informe(limite, por_segmento)
    for o in bpy.context.scene.objects:
        if o.type == 'MESH' and o.data.validate(verbose=False):
            print("  AVISO: malla corregida", o.name)
    C._preparar_materiales([o for o in bpy.context.scene.objects if o.type == 'MESH'])
    ruta = os.path.join(salida or os.path.join(RAIZ, "raw", "enemigos_v2"), nombre + ".glb")
    os.makedirs(os.path.dirname(ruta), exist_ok=True)
    kw = dict(filepath=ruta, export_format='GLB', use_selection=False, export_yup=True, export_apply=True,
              export_cameras=False, export_lights=False, export_extras=False, export_image_format='NONE',
              export_animations=True, export_animation_mode='NLA_TRACKS', export_anim_slide_to_zero=True,
              export_force_sampling=True, export_optimize_animation_size=False, export_optimize_animation_keep_anim_object=True, export_def_bones=False,
              export_skins=False, export_morph=False)
    validos = set(bpy.ops.export_scene.gltf.get_rna_type().properties.keys())
    ignorados = [k for k in kw if k not in validos]
    if ignorados:
        print("  AVISO: el exportador no conoce", ignorados)
    bpy.ops.export_scene.gltf(**{k: v for k, v in kw.items() if k in validos})
    print("GLB", ruta, "TRIANGULOS", total)
    return ruta
