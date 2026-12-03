# -*- coding: utf-8 -*-
"""
Comun del encargo 77a (accesorios de boca + bipode).

NOTA: el `.delegaciones/blender/equipo/_comun.py` que cita el encargo ya no
existe en el repo (ni en disco ni en el historial de git), asi que aqui va el
metodo completo: materiales Principled, primitivas, booleanos, biseles, sombreado,
render 640x320 transparente y exportacion GLB.

Convencion del proyecto: metros, +X frente (hacia la boca), +Y arriba EN EL GLB,
ORIGEN en el punto de montaje, una malla por pieza (salvo el bipode, que lleva
las patas como mallas `mov_*`), Principled, sin texturas/luces/camara en el GLB.

Se modela en Blender con +Z arriba (nativo) y se exporta con `export_yup`
(por defecto en el exportador glTF), que convierte +Z -> +Y. El resultado en el
archivo es identico a los GLB existentes del juego (verificado midiendo
`assets/weapons/misc/m-m1911.glb`: largo en X, alto en Y).
"""
import bpy
import bmesh
import math
import os

from mathutils import Vector

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(
    os.path.abspath(__file__))))), "assets", "weapons", "misc", "acc")
os.makedirs(OUT, exist_ok=True)

# --------------------------------------------------------------------------
# Materiales
# --------------------------------------------------------------------------
_PALETA = {
    # nombre       (color RGB)                     metal  rough
    "acero":     ((0.62, 0.63, 0.65),              1.0,   0.30),
    "acero_osc": ((0.21, 0.22, 0.24),              1.0,   0.42),
    "negro":     ((0.030, 0.030, 0.035),           0.85,  0.50),
    "laton":     ((0.74, 0.56, 0.22),              1.0,   0.28),
    "caucho":    ((0.045, 0.045, 0.050),           0.0,   0.90),
    "naranja":   ((0.86, 0.33, 0.06),              0.65,  0.36),
    "verde":     ((0.14, 0.56, 0.20),              0.35,  0.42),
    "amarillo":  ((0.88, 0.72, 0.10),              0.35,  0.42),
    "rojo":      ((0.78, 0.13, 0.11),              0.35,  0.42),
    "azul":      ((0.12, 0.34, 0.72),              0.35,  0.42),
}


def mat(nombre, color=None, metal=None, rough=None):
    """Material Principled cacheado por nombre (se llama `mat_<nombre>`)."""
    clave = "mat_" + nombre
    ya = bpy.data.materials.get(clave)
    if ya is not None:
        return ya
    c, m, r = _PALETA.get(nombre, ((0.5, 0.5, 0.5), 1.0, 0.40))
    if color is not None:
        c = color
    if metal is not None:
        m = metal
    if rough is not None:
        r = rough
    mtl = bpy.data.materials.new(clave)
    mtl.use_nodes = True
    # se busca por TIPO, nunca por nombre (los nombres estan localizados)
    b = next(n for n in mtl.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (c[0], c[1], c[2], 1.0)
    b.inputs['Metallic'].default_value = m
    b.inputs['Roughness'].default_value = r
    mtl.diffuse_color = (c[0], c[1], c[2], 1.0)
    return mtl


# --------------------------------------------------------------------------
# Utilidades base
# --------------------------------------------------------------------------
def limpiar():
    """Escena vacia de fabrica (borra todo lo anterior del proceso)."""
    bpy.ops.wm.read_factory_settings(use_empty=True)


def _sel(o):
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o


def cyl_x(nombre, r, largo, verts=24, loc=(0, 0, 0)):
    """Cilindro con el eje en +X."""
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=verts, radius=r, depth=largo,
        location=loc, rotation=(0.0, math.pi / 2.0, 0.0))
    o = bpy.context.active_object
    o.name = nombre
    return o


def cyl_y(nombre, r, largo, verts=24, loc=(0, 0, 0)):
    """Cilindro con el eje en +Y."""
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=verts, radius=r, depth=largo,
        location=loc, rotation=(math.pi / 2.0, 0.0, 0.0))
    o = bpy.context.active_object
    o.name = nombre
    return o


def cyl_z(nombre, r, largo, verts=24, loc=(0, 0, 0)):
    """Cilindro con el eje en +Z."""
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=verts, radius=r, depth=largo, location=loc)
    o = bpy.context.active_object
    o.name = nombre
    return o


def caja(nombre, size, loc, rot=(0, 0, 0)):
    """Caja con dimensiones exactas `size` (tupla x,y,z) centrada en `loc`."""
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = nombre
    o.scale = (size[0], size[1], size[2])
    _sel(o)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return o


def bool(obj, cutter, op='DIFFERENCE'):
    """Booleano inmediato; el cutter se consume."""
    _sel(obj)
    md = obj.modifiers.new(name='b', type='BOOLEAN')
    md.operation = op
    md.object = cutter
    for s in ('EXACT', 'MANIFOLD', 'FAST'):
        try:
            md.solver = s
            break
        except Exception:
            pass
    bpy.ops.object.modifier_apply(modifier=md.name)
    bpy.data.objects.remove(cutter, do_unlink=True)
    return obj


def revolucion(nombre, perfil, segs=24):
    """Rota un perfil 2D `(x, r)` alrededor del eje X -> malla cerrada.

    `perfil` se recorre en orden y se cierra solo (el ultimo punto se enlaza con
    el primero). Si el perfil ya incluye el taladro (vuelta atras por el eje
    interior) se obtiene un tubo listo SIN booleanos: cero retriangulacion, que
    es lo que mantiene el recuento de triangulos bajo.

    Orden del perfil para un tubo: cara trasera (de dentro a fuera), exterior
    hacia delante, cara delantera (de fuera a dentro) y vuelta por el interior.
    """
    import bmesh
    me = bpy.data.meshes.new(nombre)
    bm = bmesh.new()
    n = len(perfil)
    anillos = []
    for i in range(segs):
        a = 2.0 * math.pi * i / segs
        ca, sa = math.cos(a), math.sin(a)
        anillos.append([bm.verts.new((x, r * ca, r * sa)) for (x, r) in perfil])
    for i in range(segs):
        A = anillos[i]
        B = anillos[(i + 1) % segs]
        for j in range(n):
            k = (j + 1) % n
            r0, r1 = perfil[j][1], perfil[k][1]
            if r0 < 1e-9 and r1 < 1e-9:
                continue          # arista sobre el eje: no genera cara
            if r0 < 1e-9:
                bm.faces.new((A[j], A[k], B[k]))
            elif r1 < 1e-9:
                bm.faces.new((A[j], A[k], B[j]))
            else:
                bm.faces.new((A[j], A[k], B[k], B[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(nombre, me)
    bpy.context.collection.objects.link(o)
    return o


def cortar(obj, cutters):
    """Aplica los `cutters` como booleanos SECUENCIALES (uno a uno).

    Por que no se unen en una sola malla: si dos cortadores se tocan cara a
    cara (mismo plano con solape coplanar), unirlos produce una malla degenerada
    y el solver EXACT devuelve los propios cortadores en vez de restarlos
    (medido: 7 islas, volumen casi nulo). Secuencialmente funciona siempre y
    el coste en triangulos es aceptable (~660 con 7 cortes sobre un perfil de
    160 caras).
    """
    for c in list(cutters):
        bool(obj, c)
    return obj


def tubo_x(nombre, x0, x1, r_out, r_in, verts=32, y=0.0, z=0.0, v_bore=None):
    """Tubo a lo largo de X (x0..x1) taladrado por dentro con radio r_in."""
    c = (x0 + x1) / 2.0
    o = cyl_x(nombre, r_out, x1 - x0, verts=verts, loc=(c, y, z))
    if r_in and r_in > 0:
        broca = cyl_x(nombre + "_bq", r_in, (x1 - x0) + 0.03,
                      verts=(v_bore or verts), loc=(c, y, z))
        bool(o, broca)
    return o


def bisel(o, w=0.0011, seg=1, ang=42.0):
    """Bisel por angulo. `seg=1` da un chaflan limpio y barato."""
    _sel(o)
    md = o.modifiers.new(name='bis', type='BEVEL')
    md.width = w
    md.segments = seg
    md.limit_method = 'ANGLE'
    md.angle_limit = math.radians(ang)
    md.use_clamp_overlap = True
    bpy.ops.object.modifier_apply(modifier=md.name)
    return o


def suavizar(o, ang=38.0):
    """Sombreado suave con aislado por angulo (bordes duros donde toca)."""
    _sel(o)
    bpy.ops.object.shade_smooth()
    for nombre_op in ('shade_auto_smooth', 'shade_smooth_by_angle'):
        try:
            getattr(bpy.ops.object, nombre_op)(angle=math.radians(ang))
            return o
        except Exception:
            continue
    return o


def poner(o, m):
    """Un solo material por malla (limpia los slots previos)."""
    o.data.materials.clear()
    o.data.materials.append(m)
    return o


def unir(objs, nombre):
    """Une varias mallas en una sola (conserva los slots de material)."""
    objs = list(objs)
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    r = bpy.context.active_object
    r.name = nombre
    return r


def origen_en(punto, objs=None):
    """Pone el origen de TODAS las mallas dadas en `punto` sin mover la geome."""
    bpy.context.scene.cursor.location = punto
    objs = list(objs) if objs else [bpy.context.active_object]
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
    return objs


def tornillo(nombre, eje, centro, radio, largo, verts=6):
    """Tornillo/prisa: prisma de `verts` caras con el eje en 'x'|'y'|'z'."""
    rot = {'x': (0.0, math.pi / 2.0, 0.0),
           'y': (math.pi / 2.0, 0.0, 0.0),
           'z': (0.0, 0.0, 0.0)}[eje]
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=verts, radius=radio, depth=largo,
        location=centro, rotation=rot)
    o = bpy.context.active_object
    o.name = nombre
    return o


# --------------------------------------------------------------------------
# Recuento, exportacion y render
# --------------------------------------------------------------------------
def triangulos(objs):
    """Triangulos reales de las mallas (los modificadores ya estan aplicados)."""
    t = 0
    for o in objs:
        t += sum(max(0, len(p.vertices) - 2) for p in o.data.polygons)
    return t


def exportar(id_pieza, objs):
    """GLB con SOLO las mallas dadas (sin camaras ni luces)."""
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    ruta = os.path.join(OUT, id_pieza + ".glb")
    kwargs = dict(
        filepath=ruta,
        export_format='GLB',
        use_selection=True,
        export_apply=True,
        export_cameras=False,
        export_lights=False,
    )
    try:
        bpy.ops.export_scene.gltf(**kwargs)
    except Exception as e:
        # reintento sin los argumentos que pudieran haber cambiado de nombre
        print("AVISO exportacion, reintento simple:", e)
        bpy.ops.export_scene.gltf(filepath=ruta, export_format='GLB',
                                  use_selection=True, export_apply=True)
    return ruta


def _encuadre(objs, dir_cam, lens, fill):
    """Coloca la camara para que la pieza llene el 640x320."""
    esquinas = []
    mn = Vector((1e9, 1e9, 1e9))
    mx = Vector((-1e9, -1e9, -1e9))
    for o in objs:
        for c in o.bound_box:
            w = o.matrix_world @ Vector(c)
            esquinas.append(w)
            for i in range(3):
                if w[i] < mn[i]:
                    mn[i] = w[i]
                if w[i] > mx[i]:
                    mx[i] = w[i]
    C = (mn + mx) / 2.0
    rad = (mx - mn).length / 2.0

    d = Vector(dir_cam).normalized()
    # se trabaja con el cuaternion: Euler @ Vector no esta soportado en bpy.
    # IMPORTANTE: la camara mira a lo largo de su -Z local, asi que hay que
    # alinear -Z con el vector que va DE la camara HACIA la pieza, es decir -d.
    q = (-d).to_track_quat('-Z', 'Y')
    rot = q.to_euler()
    der = q @ Vector((1.0, 0.0, 0.0))
    arr = q @ Vector((0.0, 1.0, 0.0))
    hw = max(abs((v - C).dot(der)) for v in esquinas)
    hh = max(abs((v - C).dot(arr)) for v in esquinas)

    aspect = 640.0 / 320.0
    tan_h = (36.0 / 2.0) / lens
    tan_v = (36.0 / 2.0 / aspect) / lens
    dist = max(hw / tan_h, hh / tan_v) * fill
    dist = max(dist, rad * 1.25)
    return C, rad, d, rot, dist


def render(id_pieza, objs, dir_cam=(0.42, 0.50, 0.75), lens=62.0, fill=1.18,
           muestras=64, base_luz=1.0):
    """PNG 640x320 con fondo transparente. La camara y las luces NO se
    exportan al GLB porque `exportar()` se llama antes."""
    esc = bpy.context.scene
    esc.render.engine = 'CYCLES'
    esc.cycles.device = 'CPU'
    esc.cycles.samples = muestras
    esc.cycles.use_denoising = True
    esc.render.resolution_x = 640
    esc.render.resolution_y = 320
    esc.render.resolution_percentage = 100
    esc.render.film_transparent = True
    esc.render.image_settings.file_format = 'PNG'
    esc.render.image_settings.color_mode = 'RGBA'
    esc.render.image_settings.compression = 15
    try:
        esc.view_settings.view_transform = 'Standard'
    except Exception:
        pass

    # mundo suave: el metal necesita algo que reflejar aunque el fondo sea alfa
    if esc.world is None:
        esc.world = bpy.data.worlds.new("Mundo")
    esc.world.use_nodes = True
    bg = next(n for n in esc.world.node_tree.nodes if n.type == 'BACKGROUND')
    bg.inputs['Color'].default_value = (0.24, 0.26, 0.30, 1.0)
    # fuerza 0.13: calibrado contra assets/equipo/ammo.png (p50 0.224,
    # p90 0.461, CLIP 0.0%). Con 0.22 salian p90 1.0 y hasta 15% quemado.
    bg.inputs['Strength'].default_value = 0.13

    C, rad, d, rot, dist = _encuadre(objs, dir_cam, lens, fill)

    cd = bpy.data.cameras.new("Cam")
    cd.lens = lens
    # piezas pequenas: el plano de recorte por defecto (0.1) se come la escena
    cd.clip_start = 0.001
    cd.clip_end = 100.0
    cam = bpy.data.objects.new("Cam", cd)
    esc.collection.objects.link(cam)
    cam.location = C + d * dist
    cam.rotation_euler = rot
    esc.camera = cam

    def luz(nombre, direccion, vat, color):
        ld = Vector(direccion).normalized()
        ldat = bpy.data.lights.new(nombre, 'AREA')
        L = rad * 5.0 + 0.14
        ldat.energy = vat * base_luz * (L / 0.35) ** 2
        ldat.color = color
        ldat.size = max(rad * 2.4, 0.05)
        lo = bpy.data.objects.new(nombre, ldat)
        esc.collection.objects.link(lo)
        lo.location = C + ld * L
        lo.rotation_euler = (-ld).to_track_quat('-Z', 'Y').to_euler()
        return lo

    # clave calida arriba-delantera, relleno frio a la derecha, contra luz detras
    # calibrado midiendo el PNG: con 36/13/28 salia 39% de pixeles quemados;
    # 13/5/10 deja la mediana en ~0.3 y casi sin clipping
    # escalado ~0.6 para igualar la exposicion de ammo.png (ver Strength)
    luz("clave", (0.45, 0.80, 0.55), 3.3, (1.0, 0.94, 0.85))
    luz("relleno", (0.75, -0.20, 0.70), 1.2, (0.78, 0.86, 1.0))
    luz("contraluz", (-0.70, 0.55, -0.60), 2.4, (1.0, 1.0, 1.0))

    ruta = os.path.join(OUT, id_pieza + ".png")
    esc.render.filepath = ruta
    bpy.ops.render.render(write_still=True)
    return ruta


def finalizar(id_pieza, objs, dir_cam=(0.42, 0.50, 0.75), lens=62.0,
              fill=1.18, muestras=64, base_luz=1.0):
    """Orden segura: recuento -> exportar (escena limpia) -> render."""
    objs = list(objs)
    t = triangulos(objs)
    print("TRIS  %-30s %5d   mallas=%d" % (id_pieza, t, len(objs)))
    glb = exportar(id_pieza, objs)
    print("GLB   " + glb)
    png = render(id_pieza, objs, dir_cam=dir_cam, lens=lens, fill=fill,
                 muestras=muestras, base_luz=base_luz)
    print("PNG   " + png)
    return t
