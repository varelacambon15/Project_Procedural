"""Base común de los props del hall hechos en Blender (17-12). Ver docs/ESTANDAR-PROPS-BLENDER.md.

Reutiliza `.delegaciones/blender/equipo/_comun.py` (r1) para primitivas, acabado, foto y exportación, y añade:
  - materiales Principled COMPARTIDOS por todos los props del hall (mismos nombres en cada GLB, colores del hall);
  - presupuesto duro: si la malla construida pasa del límite, el guion falla (no se decima a ciegas);
  - salida en raw/hall_v2/ (no se sirve: el juego no lo carga hasta que se integre a mano).

Convenciones (las de _comun): metros, +X = frente, Z arriba en Blender (+Y en el GLB), origen en el centro de la base
apoyado en el suelo, una malla por pieza con nombre en español.
"""
import os
import sys

import bpy

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(AQUI)))
SALIDA = os.environ.get("HALL_PROPS_DIR") or os.path.join(RAIZ, "raw", "hall_v2")
os.makedirs(SALIDA, exist_ok=True)
os.environ["EQUIPO_DIR"] = SALIDA          # _comun lee esto al importarse (fotos)

sys.path.append(os.path.join(RAIZ, ".delegaciones", "blender", "equipo"))
import _comun as C  # noqa: E402

if getattr(C, "VERSION", "") != "r1":
    raise SystemExit("_comun.py no es el esperado (VERSION r1)")

LIMITE = 2000      # triángulos por prop (brief 17-12)


def materiales():
    """Paleta común. Mismos colores que los MeshStandardMaterial de src/game/hallprops.ts (steel, dark, wood…)."""
    return {
        "acero": C.mat("hall_acero", 0x8a939c, rough=0.40, metal=0.60),
        "oscuro": C.mat("hall_oscuro", 0x23282e, rough=0.55, metal=0.40),
        "madera": C.mat("hall_madera", 0x6b4a30, rough=0.80, metal=0.0, variacion=0.08),
        "roja": C.mat("hall_pintura_roja", 0xb8342e, rough=0.50, metal=0.30, variacion=0.06),
        "caja": C.mat("hall_caja", 0x55606a, rough=0.75, metal=0.15, variacion=0.08),
        "cincha": C.mat("hall_cincha", 0xd08a2a, rough=0.60, metal=0.0),
        "goma": C.mat("hall_goma", 0x14161a, rough=0.92, metal=0.0),
        "cristal": C.mat("hall_cristal", 0x0b1218, rough=0.08, metal=0.0),
        "ambar": C.mat("hall_emisivo_ambar", 0xffb040, rough=0.30, emit=0xffb040, fuerza=4.0),
        "marfil": C.mat("hall_marfil", 0xcfc9b8, rough=0.60, metal=0.0),
    }


def pieza(o, m, b=0.004, segs=1, ang=30.0, **kw):
    return C.acabar(o, m, bisel=b, segs=segs, angulo=ang, **kw)


def tris_escena():
    mallas = [o for o in bpy.context.scene.objects if o.type == 'MESH' and o.name != 'sombra']
    return mallas, sum(C.triangulos(o) for o in mallas)


def luz(nombre, loc, energia, tam, color, objetivo=(0, 0, 0.6)):
    d = bpy.data.lights.new(nombre, 'AREA')
    d.energy, d.size, d.color = energia, tam, color
    o = bpy.data.objects.new(nombre, d)
    bpy.context.collection.objects.link(o)
    o.location = loc
    C.apuntar(o, objetivo)
    return o


def cerrar(ident, limite=LIMITE, foto=None, objetivo=(0, 0, 0.6)):
    """Presupuesto duro + foto de revisión + GLB. `foto`: kwargs de C.foto (az, el, alto, ancho)."""
    mallas, total = tris_escena()
    print("PIEZAS", len(mallas), "TRIANGULOS", total, "LIMITE", limite)
    for o in sorted(mallas, key=lambda x: -C.triangulos(x))[:10]:
        print("  TRI", o.name, C.triangulos(o))
    if total > limite:
        raise SystemExit("PRESUPUESTO EXCEDIDO: %s tiene %d triángulos (límite %d)" % (ident, total, limite))
    esc = bpy.context.scene
    esc.view_settings.exposure = -0.35
    # (la mitad que en contenedor_carga.py: con 9000/3500 W los colores salían lavados en props de colores vivos)
    luz("clave_frente", (6.0, -5.0, 3.0), 4500, 5.0, (1.0, 0.96, 0.90), objetivo)
    luz("relleno_lado", (-5.0, -6.0, 1.6), 1700, 5.0, (0.78, 0.86, 1.0), objetivo)
    C.foto(ident, **(foto or {}))
    # limite igual al presupuesto: como ya se ha comprobado arriba, exportar_glb nunca decima aquí
    return C.exportar_glb(ident, limite=limite, salida=SALIDA)
