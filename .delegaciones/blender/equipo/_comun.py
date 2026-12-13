"""Utilidades comunes para las fotos de equipamiento (Blender 5.3, Cycles).

Cada guion de objeto hace:  import _comun as C ; C.limpiar() ; ... piezas ... ; C.foto("turret")

Convenciones: el objeto se construye apoyado en z=0, centrado en x=y=0, a escala ~0.6-1.0 m.
Salida: assets/equipo/<id>.png, 640x320, fondo transparente, vista tres cuartos desde
arriba-izquierda con sombra de contacto suave (shadow catcher).
"""
import bpy
import math
import os
import re
from mathutils import Matrix, Vector
from bpy_extras.object_utils import world_to_camera_view

VERSION = "r1"          # los guiones comprueban esto: si cambia, _comun.py fue sobreescrito

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(AQUI)))
# EQUIPO_DIR permite renderizar a una carpeta de trabajo y copiar el lote al final
SALIDA = os.environ.get("EQUIPO_DIR") or os.path.join(RAIZ, "assets", "equipo")
GLB_DIR = os.path.join(RAIZ, "raw", "pack9_equipo")
TRI_MAX = 3000

TAU = math.tau


# ---------------------------------------------------------------- color

def s2l(c):
    """sRGB 0..1 -> lineal."""
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def col(h, a=1.0):
    """0xRRGGBB (sRGB) -> RGBA lineal para Blender."""
    return (s2l((h >> 16 & 255) / 255.0), s2l((h >> 8 & 255) / 255.0), s2l((h & 255) / 255.0), a)


# ---------------------------------------------------------------- escena

def limpiar(muestras=96, resolucion=(640, 320)):
    """Escena vacía + render Cycles con denoise y fondo transparente."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    esc = bpy.context.scene
    esc.render.engine = 'CYCLES'
    ci = esc.cycles
    ci.device = 'CPU'
    ci.samples = muestras
    ci.use_adaptive_sampling = True
    ci.adaptive_threshold = 0.02
    ci.use_denoising = True
    for nombre in ('OPENIMAGEDENOISE', 'OPTIX'):
        try:
            ci.denoiser = nombre
            break
        except TypeError:
            continue
    ci.max_bounces = 8
    ci.diffuse_bounces = 3
    ci.glossy_bounces = 4
    ci.transmission_bounces = 8
    ci.transparent_max_bounces = 24
    ci.caustics_reflective = False
    ci.caustics_refractive = False
    ci.use_light_tree = True
    esc.render.resolution_x, esc.render.resolution_y = resolucion
    esc.render.resolution_percentage = 100
    esc.render.threads_mode = 'AUTO'
    esc.render.film_transparent = True
    aj = esc.render.image_settings
    aj.file_format = 'PNG'
    aj.color_mode = 'RGBA'
    aj.color_depth = '8'
    aj.compression = 15
    esc.view_settings.view_transform = 'AgX'
    for look in ('AgX - Medium High Contrast', 'AgX - Punchy', 'None'):
        try:
            esc.view_settings.look = look
            break
        except TypeError:
            continue
    esc.view_settings.exposure = -1.0
    return esc


# ---------------------------------------------------------------- materiales

_CACHE = {}


def mat(nombre, base, rough=0.45, metal=0.0, emit=None, fuerza=0.0, alpha=1.0,
        transmision=0.0, ior=1.45, variacion=0.0, barniz=0.0):
    """Material Principled. `variacion` añade ruido a la rugosidad (pintura usada)."""
    if nombre in _CACHE:
        return _CACHE[nombre]
    m = bpy.data.materials.new(nombre)
    m.use_nodes = True
    nt = m.node_tree
    b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')

    def si(clave, valor):
        if clave in b.inputs:
            b.inputs[clave].default_value = valor

    si("Base Color", col(base))
    si("Roughness", rough)
    si("Metallic", metal)
    si("Alpha", alpha)
    si("IOR", ior)
    if transmision:
        si("Transmission Weight", transmision)
    if barniz:
        si("Coat Weight", barniz)
        si("Coat Roughness", 0.06)
    if emit is not None:
        si("Emission Color", col(emit))
        si("Emission Strength", fuerza)
    if variacion > 0.0:
        tex = nt.nodes.new("ShaderNodeTexNoise")
        tex.inputs["Scale"].default_value = 14.0
        tex.inputs["Detail"].default_value = 5.0
        tex.inputs["Roughness"].default_value = 0.6
        mr = nt.nodes.new("ShaderNodeMapRange")
        mr.inputs["From Min"].default_value = 0.25
        mr.inputs["From Max"].default_value = 0.75
        mr.inputs["To Min"].default_value = max(0.0, rough - variacion)
        mr.inputs["To Max"].default_value = min(1.0, rough + variacion)
        nt.links.new(tex.outputs["Fac"], mr.inputs["Value"])
        nt.links.new(mr.outputs["Result"], b.inputs["Roughness"])
    m.diffuse_color = col(base)
    m["rugosidad"] = rough          # el GLB no lleva el ruido: se queda este valor
    _CACHE[nombre] = m
    return m


# ---------------------------------------------------------------- acabado

def aplicar(obj, mod):
    """Aplica (bakea) un modificador concreto."""
    bpy.context.view_layer.objects.active = obj
    for o in bpy.context.selected_objects:
        o.select_set(False)
    obj.select_set(True)
    try:
        bpy.ops.object.modifier_apply(modifier=mod.name)
    except RuntimeError as e:
        print("AVISO: no se pudo aplicar", mod.name, e)
        obj.modifiers.remove(mod)


def acabar(obj, material, bisel=0.0025, segs=2, angulo=25.0, borde=None, split=45.0):
    """Asigna material, bisela TODAS las aristas vivas y suaviza caras curvas.

    `borde`: segundo material en las caras generadas por el bisel (desgaste de metal).
    """
    obj.data.materials.clear()
    obj.data.materials.append(material)
    if borde is not None:
        obj.data.materials.append(borde)
    if bisel > 0:
        m = obj.modifiers.new("Bevel", 'BEVEL')
        m.width = bisel
        m.segments = segs
        m.limit_method = 'ANGLE'
        m.angle_limit = math.radians(angulo)
        m.miter_outer = 'MITER_ARC'
        m.use_clamp_overlap = True
        if borde is not None:
            m.material = 1
        aplicar(obj, m)
    for p in obj.data.polygons:
        p.use_smooth = True
    if split > 0:
        e = obj.modifiers.new("Split", 'EDGE_SPLIT')
        e.use_edge_angle = True
        e.split_angle = math.radians(split)
        aplicar(obj, e)
    return obj


# ---------------------------------------------------------------- primitivas

def _nuevo(nombre):
    o = bpy.context.active_object
    o.name = nombre
    return o


def caja(nombre, tam, loc=(0, 0, 0), rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    o = _nuevo(nombre)
    o.scale = tam
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return o


def cil(nombre, r, h, loc=(0, 0, 0), rot=(0, 0, 0), verts=48):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=h,
                                       location=loc, rotation=rot)
    return _nuevo(nombre)


def esfera(nombre, r, loc=(0, 0, 0), rot=(0, 0, 0), seg=32, anillos=16):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=anillos, radius=r,
                                        location=loc, rotation=rot)
    return _nuevo(nombre)


def cono(nombre, r1, r2, h, loc=(0, 0, 0), rot=(0, 0, 0), verts=32):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=h,
                                   location=loc, rotation=rot)
    return _nuevo(nombre)


def toro(nombre, R, r, loc=(0, 0, 0), rot=(0, 0, 0), seg=64, seg_min=16):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r,
                                    major_segments=seg, minor_segments=seg_min,
                                    location=loc, rotation=rot)
    return _nuevo(nombre)


def _curva(nombre, puntos, r, tipo='BEZIER', cerrado=False, resolucion=16):
    cu = bpy.data.curves.new(nombre, 'CURVE')
    cu.dimensions = '3D'
    cu.bevel_depth = r
    cu.bevel_resolution = 4
    cu.resolution_u = resolucion
    if tipo == 'BEZIER':
        sp = cu.splines.new('BEZIER')
        sp.bezier_points.add(len(puntos) - 1)
        for i, p in enumerate(puntos):
            bp = sp.bezier_points[i]
            bp.co = p
            bp.handle_left_type = bp.handle_right_type = 'AUTO'
    else:
        sp = cu.splines.new('POLY')
        sp.points.add(len(puntos) - 1)
        for i, p in enumerate(puntos):
            sp.points[i].co = (p[0], p[1], p[2], 1.0)
    sp.use_cyclic_u = cerrado
    o = bpy.data.objects.new(nombre, cu)
    bpy.context.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o
    for x in bpy.context.selected_objects:
        x.select_set(False)
    o.select_set(True)
    bpy.ops.object.convert(target='MESH')
    o = bpy.context.active_object
    o.name = nombre
    return o


def tubo(nombre, puntos, r=0.006, cerrado=False):
    """Tubo suave (bézier) por una lista de puntos: cables, asas, nervios."""
    return _curva(nombre, puntos, r, 'BEZIER', cerrado)


def poli(nombre, puntos, r=0.006, cerrado=False):
    """Tubo de tramos rectos (aristas vivas) por una lista de puntos."""
    return _curva(nombre, puntos, r, 'POLY', cerrado)


def helice(nombre, r, alto, vueltas, grosor=0.004, z0=0.0, fase=0.0):
    pasos = max(12, int(vueltas * 24))
    puntos = []
    for i in range(pasos + 1):
        t = i / pasos
        a = fase + t * vueltas * TAU
        puntos.append((r * math.cos(a), r * math.sin(a), z0 + alto * t))
    return poli(nombre, puntos, grosor)


# ---------------------------------------------------------------- ayudas de colocación

def local(x, y, z, ang):
    """Punto (x,y,z) girado `ang` radianes sobre Z (para piezas de un grupo girado)."""
    c, s = math.cos(ang), math.sin(ang)
    return (x * c - y * s, x * s + y * c, z)


def en_circulo(n, radio, fase=0.0):
    """Lista de (x, y, ángulo) repartidos en un círculo en Z."""
    return [(radio * math.cos(fase + TAU * i / n),
             radio * math.sin(fase + TAU * i / n),
             fase + TAU * i / n) for i in range(n)]


# ---------------------------------------------------------------- luces, cámara, render

def apuntar(obj, objetivo):
    d = Vector(objetivo) - Vector(obj.location)
    obj.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()


def _limites(objs):
    pts = []
    for o in objs:
        for c in o.bound_box:
            pts.append(o.matrix_world @ Vector(c))
    lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    return lo, hi


def _objetos_malla():
    return [o for o in bpy.context.scene.objects
            if o.type == 'MESH' and o.name != 'sombra']


def suelo(objs=None):
    """Plano invisible que solo recoge la sombra (contacto suave, sin suelo visible)."""
    objs = objs or _objetos_malla()
    lo, _ = _limites(objs)
    bpy.ops.mesh.primitive_plane_add(size=24, location=(0, 0, lo.z - 0.0002))
    p = bpy.context.active_object
    p.name = 'sombra'
    try:
        p.is_shadow_catcher = True
    except AttributeError:
        print("AVISO: is_shadow_catcher no disponible")
    return p


def estudio(centro, escala=1.0):
    """Entorno tenue + luz principal arriba-izquierda, relleno frío y contorno cálido."""
    w = bpy.data.worlds.new("estudio")
    w.use_nodes = True
    bpy.context.scene.world = w
    bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND')
    bg.inputs[0].default_value = (0.075, 0.080, 0.093, 1.0)
    bg.inputs[1].default_value = 1.0

    def area(nombre, desp, energia, tam, color):
        d = bpy.data.lights.new(nombre, 'AREA')
        d.energy = energia * escala ** 2
        d.shape = 'SQUARE'
        d.size = tam * escala
        d.color = color
        o = bpy.data.objects.new(nombre, d)
        bpy.context.collection.objects.link(o)
        o.location = Vector(centro) + Vector(desp) * escala
        apuntar(o, centro)
        return o

    area("clave", (-1.35, -1.10, 1.60), 120, 0.95, (1.0, 0.955, 0.90))
    area("relleno", (1.70, -0.80, 0.50), 10, 2.1, (0.70, 0.82, 1.0))
    area("contorno", (0.55, 1.60, 1.15), 110, 0.95, (1.0, 0.72, 0.46))
    area("trasera", (-1.4, 1.0, 0.35), 18, 1.6, (0.85, 0.9, 1.0))


def camara(objs=None, alto=0.80, ancho=0.91, az=-38.0, el=21.0, lente=58.0):
    """Cámara en tres cuartos (arriba-izquierda), centrada y encuadrando el objeto.

    `alto`/`ancho` son la fracción del lienzo que ocupa la caja del objeto. Se ajusta por
    iteraciones midiendo la proyección real para que el objeto quede centrado.
    """
    objs = objs or _objetos_malla()
    lo, hi = _limites(objs)
    centro = (lo + hi) / 2
    radio = max((hi - lo).length / 2, 1e-3)
    azr, elr = math.radians(az), math.radians(el)
    # dirección objeto -> cámara (izquierda, delante, arriba)
    dv = Vector((math.sin(azr) * math.cos(elr),
                 -math.cos(azr) * math.cos(elr),
                 math.sin(elr))).normalized()
    mira = -dv                                     # la cámara mira a lo largo de -Z
    derecha = mira.cross(Vector((0, 0, 1))).normalized()
    arriba = derecha.cross(mira).normalized()

    esc = bpy.context.scene
    sx, sy = esc.render.resolution_x, esc.render.resolution_y
    lado = 36.0
    sw, sh = (lado, lado * sy / sx) if sx >= sy else (lado * sx / sy, lado)
    tan_h = (sw / 2) / lente
    tan_v = (sh / 2) / lente

    dist = 0.0
    for o in objs:
        for c in o.bound_box:
            p = (o.matrix_world @ Vector(c)) - centro
            z = p.dot(dv)
            dist = max(dist,
                       z + abs(p.dot(derecha)) / (ancho * tan_h),
                       z + abs(p.dot(arriba)) / (alto * tan_v))
    dist = max(dist, radio * 1.2)

    cd = bpy.data.cameras.new("camara")
    cd.lens = lente
    cd.sensor_width = lado
    cd.sensor_fit = 'AUTO'
    cam = bpy.data.objects.new("camara", cd)
    bpy.context.collection.objects.link(cam)
    esc.camera = cam
    giro = mira.to_track_quat('-Z', 'Y').to_euler()
    objetivo = Vector(centro)

    def colocar():
        cam.location = objetivo + dv * dist
        cam.rotation_euler = giro

    # encuadre fino: centra la caja proyectada y ajusta la distancia
    for _ in range(5):
        colocar()
        bpy.context.view_layer.update()
        xs, ys = [], []
        for o in objs:
            for c in o.bound_box:
                pv = world_to_camera_view(esc, cam, o.matrix_world @ Vector(c))
                xs.append(pv.x)
                ys.append(pv.y)
        cx, cy = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
        fx, fy = max(xs) - min(xs), max(ys) - min(ys)
        objetivo += derecha * ((cx - 0.5) * 2 * dist * tan_h) + arriba * ((cy - 0.5) * 2 * dist * tan_v)
        k = max(fx / ancho, fy / alto)
        if abs(k - 1.0) > 0.004:
            dist *= k
        elif abs(cx - 0.5) < 0.004 and abs(cy - 0.5) < 0.004:
            break
    colocar()
    return cam


def foto(nombre, muestras=None, escala_luz=1.0, **kw):
    """Monta luces/cámara/sombra alrededor de lo ya modelado y guarda <SALIDA>/<nombre>.png."""
    objs = _objetos_malla()
    if not objs:
        raise RuntimeError("No hay malla que fotografiar")
    lo, hi = _limites(objs)
    centro = (lo + hi) / 2
    centro.z = lo.z + (hi.z - lo.z) * 0.48
    escala = max(hi.x - lo.x, hi.y - lo.y, hi.z - lo.z, 0.2)
    estudio(centro, escala * escala_luz)
    suelo(objs)
    camara(objs, **kw)
    if muestras:
        bpy.context.scene.cycles.samples = muestras
    os.makedirs(SALIDA, exist_ok=True)
    ruta = os.path.join(SALIDA, nombre + ".png")
    bpy.context.scene.render.filepath = ruta
    bpy.ops.render.render(write_still=True)
    print("LISTO", ruta)
    return ruta


# ---------------------------------------------------------------- GLB para el juego

def triangulos(obj):
    """Triángulos que aporta una malla (los n-gonos cuentan como abanico)."""
    return sum(len(p.vertices) - 2 for p in obj.data.polygons)


def _mallas_escena():
    return [o for o in bpy.context.scene.objects
            if o.type == 'MESH' and o.name != 'sombra']


def _preparar_materiales(mallas):
    """Deja los materiales listos para glTF: fuera el ruido (el GLB no lleva mapas).

    `mat(..., variacion=...)` conecta un nodo Noise a la rugosidad para el render;
    el exportador no puede llevarlo sin texturas, así que se corta y queda el
    valor constante guardado en el material.
    """
    usados = set()
    for o in mallas:
        for ranura in o.material_slots:
            if ranura.material is not None:
                usados.add(ranura.material)
    for m in usados:
        if not m.use_nodes:
            continue
        b = next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
        if b is None:
            continue
        ent = b.inputs.get("Roughness")
        if ent is not None and ent.is_linked:
            for enlace in list(ent.links):
                m.node_tree.links.remove(enlace)
            ent.default_value = float(m.get("rugosidad", 0.5))
        # el cristal va con alfa, no con transmisión (KHR_materials_transmission
        # no la soportan todos los runtimes)
        trans = b.inputs.get("Transmission Weight")
        if trans is not None and trans.default_value > 0.0:
            trans.default_value = 0.0
            alfa = b.inputs.get("Alpha")
            if alfa is not None and not alfa.is_linked and alfa.default_value >= 0.999:
                alfa.default_value = 0.35


def _renombrar(objs):
    """Quita los sufijos `.001` y numera las piezas repetidas: `pata_1`, `pata_2`."""
    grupos, orden = {}, []
    for o in objs:
        m = re.match(r"^(.*?)\.\d{3}$", o.name)
        base = m.group(1) if m else o.name
        if base not in grupos:
            grupos[base] = []
            orden.append(base)
        grupos[base].append(o)
    for base in orden:
        grupo = grupos[base]
        for i, o in enumerate(grupo, 1):
            o.name = base if len(grupo) == 1 else "%s_%d" % (base, i)
            o.data.name = o.name


def _decimar(mallas, limite):
    """Baja el recuento a `limite` repartiendo el presupuesto entre las piezas.

    Las piezas pequeñas conservan una cuota mínima (unos 14 triángulos) para que
    no desaparezcan; el resto del presupuesto se reparte en proporción al tamaño.
    """
    def total(objs):
        return sum(triangulos(o) for o in objs)

    for ronda in range(5):
        t = total(mallas)
        if t <= limite:
            return
        # k por biseccion; las piezas pequeñas conservan un minimo de triángulos
        # (baja si hay muchísimas piezas, como los eslabones de la cadena)
        piso = max(8.0, min(14.0, limite * 0.95 / max(1, len(mallas))))
        lo, hi = 0.0, 1.0
        for _ in range(28):
            k = (lo + hi) / 2.0
            est = sum(min(triangulos(o), max(piso, triangulos(o) * k))
                      for o in mallas)
            if est > limite * 0.95:
                hi = k
            else:
                lo = k
        k = lo
        for o in mallas:
            t0 = triangulos(o)
            objetivo = int(min(t0, max(piso, t0 * k)))
            if objetivo >= t0 or t0 < 18:
                continue
            mod = o.modifiers.new("Decimate", 'DECIMATE')
            mod.decimate_type = 'COLLAPSE'
            mod.ratio = max(0.02, float(objetivo) / t0)
            mod.use_collapse_triangulate = True
            aplicar(o, mod)
        print("  DECIMATE ronda %d: %d -> %d (k %.3f, piezas %d, piso %.1f)"
              % (ronda + 1, t, total(mallas), k, len(mallas), piso))


def _recortar_resto(mallas, limite):
    """Quita el último exceso de las mallas más grandes (las pequeñas ya no dan más)."""
    for _ in range(6):
        total = sum(triangulos(o) for o in mallas)
        if total <= limite:
            return
        exceso = total - limite
        for o in sorted(mallas, key=triangulos, reverse=True):
            if exceso <= 0:
                break
            t0 = triangulos(o)
            if t0 < 9:
                continue
            quitar = min(t0 - 8, exceso)
            mod = o.modifiers.new("Decimate", 'DECIMATE')
            mod.decimate_type = 'COLLAPSE'
            mod.ratio = max(0.05, float(t0 - quitar) / t0)
            mod.use_collapse_triangulate = True
            aplicar(o, mod)
            exceso -= t0 - triangulos(o)


def exportar_glb(nombre, giro=0.0, moviles=None, padres=None, centro=False,
                 limite=TRI_MAX, salida=None, giratorios=None):
    """Exporta las mallas de la escena a `raw/pack9_equipo/<nombre>.glb`.

    Llamar DESPUÉS de `foto()`: no toca el PNG (las luces, la cámara y el plano
    de sombra se quedan fuera). Reglas del GLB:
      - metros reales, +X = frente, +Y arriba (el exportador pasa de Z-up);
      - origen del objeto en el centro de la base apoyada en el suelo
        (`centro=True` lo pone en el centro de la caja: orbe, cuchillo, cadena, arpón);
      - una malla por pieza con nombre en español;
      - `giro`: grados sobre Z para que el frente del modelo mire a +X;
      - `moviles`: {nombre: pivote} con pivote `"yaw"` (centro XY de su caja, z mínima),
        `"centro"` (centro de su caja) o una tupla (x, y, z) en el espacio construido;
      - `padres`: {hijo: padre} para que las piezas móviles hereden el giro;
      - `giratorios`: bases de pieza (`jaula`, `anillo_nucleo`) que pasan a llamarse
        `mov_<base>` y giran sobre su propio eje (pivote en el centro de su caja);
      - sin texturas, luces ni cámaras; máximo `limite` triángulos.
    """
    mallas = _mallas_escena()
    if not mallas:
        raise RuntimeError("No hay malla que exportar")

    giro_r = math.radians(giro)
    if abs(giro_r) > 1e-9:
        M = Matrix.Rotation(giro_r, 4, 'Z')
        for o in mallas:
            o.matrix_world = M @ o.matrix_world

    bpy.ops.object.select_all(action='DESELECT')
    for o in mallas:
        o.select_set(True)
    bpy.context.view_layer.objects.active = mallas[0]
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    _renombrar(mallas)

    lo, hi = _limites(mallas)
    if centro:
        desplaz = (lo + hi) / 2
    else:
        # los guiones construyen el objeto centrado en x=y=0 (ver _comun.py):
        # el origen queda en el centro de la base, apoyado en el suelo.
        desplaz = Vector((0.0, 0.0, lo.z))
    trasladar = Matrix.Translation(-desplaz)
    for o in mallas:
        o.data.transform(trasladar)
        o.location = (0.0, 0.0, 0.0)
        o.rotation_euler = (0.0, 0.0, 0.0)
        o.scale = (1.0, 1.0, 1.0)

    for base in (giratorios or []):
        patron = re.compile(r"^%s(_\d+)?$" % re.escape(base))
        for o in [x for x in mallas if patron.match(x.name)]:
            if not o.name.startswith("mov_"):
                o.name = "mov_" + o.name
                o.data.name = o.name
            l2, h2 = _limites([o])
            bpy.context.scene.cursor.location = (l2 + h2) / 2
            bpy.ops.object.select_all(action='DESELECT')
            o.select_set(True)
            bpy.context.view_layer.objects.active = o
            bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
    bpy.context.scene.cursor.location = (0.0, 0.0, 0.0)

    for nom, piv in (moviles or {}).items():
        o = bpy.data.objects.get(nom)
        if o is None:
            print("AVISO: pieza móvil inexistente", nom)
            continue
        if piv == "yaw":
            l2, h2 = _limites([o])
            p = Vector(((l2.x + h2.x) / 2, (l2.y + h2.y) / 2, l2.z))
        elif piv == "centro":
            l2, h2 = _limites([o])
            p = (l2 + h2) / 2
        else:
            p = Matrix.Rotation(giro_r, 4, 'Z') @ Vector(piv) - desplaz
        bpy.context.scene.cursor.location = p
        bpy.ops.object.select_all(action='DESELECT')
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
    bpy.context.scene.cursor.location = (0.0, 0.0, 0.0)

    for hijo, padre in (padres or {}).items():
        h, p = bpy.data.objects.get(hijo), bpy.data.objects.get(padre)
        if h is None or p is None:
            print("AVISO: no se pudo emparentar", hijo, "->", padre)
            continue
        h.parent = p
        h.matrix_parent_inverse = p.matrix_world.inverted()

    total = sum(triangulos(o) for o in mallas)
    print("TRI_BUILD", nombre, total)
    if total > limite:
        _decimar(mallas, limite)
        total = sum(triangulos(o) for o in mallas)
    if total > limite:
        _recortar_resto(mallas, limite)
        total = sum(triangulos(o) for o in mallas)
    if total > limite:
        raise SystemExit("PRESUPUESTO EXCEDIDO: %s tiene %d triángulos" % (nombre, total))

    for o in mallas:
        if o.data.validate(verbose=False):
            print("  AVISO: malla corregida", o.name)
        o.data.update()

    _preparar_materiales(mallas)

    bpy.ops.object.select_all(action='DESELECT')
    for o in _mallas_escena():
        o.select_set(True)
    bpy.context.view_layer.objects.active = _mallas_escena()[0]

    ruta = os.path.join(salida or GLB_DIR, nombre + ".glb")
    os.makedirs(os.path.dirname(ruta), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=ruta, export_format='GLB',
                              use_selection=True, export_apply=True,
                              export_yup=True, export_cameras=False,
                              export_lights=False, export_extras=False,
                              export_image_format='NONE', export_animations=False)
    print("GLB", ruta, "PIEZAS", len(mallas), "TRIANGULOS", total)
    return ruta
