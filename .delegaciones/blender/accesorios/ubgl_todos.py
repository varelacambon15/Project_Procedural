# -*- coding: utf-8 -*-
"""93a: lanzadores bajo el cañón (lanzagranadas, escopeta auxiliar, lanzabolas).

Uso:  blender.exe -b --python ubgl_todos.py -- [granada|escopeta|plasma]   (sin argumento: los tres)

Convención (la del ensamblador, `buildUbglFallback`): Blender X = frente (boca), Y = lado,
Z = arriba (sale +Y en el GLB). ORIGEN = cara superior de la abrazadera (z = 0), que toca
la cara inferior del guardamanos; todo cuelga por debajo (z < 0). La abrazadera es larga y
plana (14 cm) para apoyar entera bajo el arma.

Pivotes que anima el juego (`gun.ts`), con el origen del objeto en el eje de giro:
  - mov_tubo      (granada): gira sobre Z del GLB desde la bisagra trasera; -0,61 rad = tubo caído.
  - mov_corredera (escopeta): se desliza 6 cm hacia -X.
  - mov_nucleo    (plasma): gira sobre Z del GLB (media vuelta al recargar).
"""
import math
import os
import sys

import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _comun_acc as C

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
QUE = ARGS or ["granada", "escopeta", "plasma"]


def acabar(o, m, w=0.0012, ang=40.0):
    C.bisel(o, w=w, ang=ang)
    C.suavizar(o)
    C.poner(o, m)
    return o


def abrazadera(m_metal, m_tornillo, largo=0.14, x0=-0.02):
    """Abrazadera plana: cara superior en z=0, con dos mordazas laterales y pernos."""
    xc = x0 + largo / 2
    base = C.caja("abrazadera", (largo, 0.040, 0.012), (xc, 0, -0.006))
    # rebaje superior (canal en el que entra el guardamanos), deja dos labios de 4 mm
    C.bool(base, C.caja("canal", (largo + 0.01, 0.030, 0.004), (xc, 0, -0.001)))
    piezas = [acabar(base, m_metal, w=0.0010)]
    for k, x in enumerate((x0 + 0.025, x0 + largo - 0.025)):
        mord = C.caja("mordaza", (0.022, 0.046, 0.010), (x, 0, -0.008))
        piezas.append(acabar(mord, m_metal))
        for s in (-1, 1):
            t = C.tornillo("perno", 'y', (x, s * 0.024, -0.008), 0.0042, 0.006, verts=6)
            piezas.append(acabar(t, m_tornillo, w=0.0006))
    return piezas


def guardamonte(m, x, z_top, largo=0.050):
    """Guardamonte y cola de disparador colgando del cuerpo."""
    g = C.caja("guardamonte", (largo, 0.010, 0.026), (x, 0, z_top - 0.013))
    C.bool(g, C.caja("hueco", (largo - 0.012, 0.02, 0.018), (x, 0, z_top - 0.011)))
    gat = C.caja("gatillo", (0.006, 0.006, 0.014), (x - 0.004, 0, z_top - 0.008), rot=(0, math.radians(-12), 0))
    return [acabar(g, m), acabar(gat, m, w=0.0006)]


def con_origen(o, punto):
    C.origen_en(punto, [o])
    return o


# =============================================================== lanzagranadas (tipo M203)
def granada():
    C.limpiar()
    acero = C.mat("acero_osc")
    negro = C.mat("negro")
    caucho = C.mat("caucho")
    naranja = C.mat("naranja")
    objs = abrazadera(negro, acero)
    # cajón: bajo la abrazadera, aloja la bisagra y el percutor
    caj = C.caja("cajon", (0.085, 0.042, 0.050), (0.012, 0, -0.012 - 0.025))
    C.bool(caj, C.caja("ventana", (0.030, 0.050, 0.020), (0.045, 0, -0.045)))   # hueco de carga a la vista
    objs.append(acabar(caj, negro))
    # tapa trasera con el selector de seguro naranja
    tapa = C.caja("culata_lgr", (0.012, 0.040, 0.044), (-0.036, 0, -0.036))
    objs.append(acabar(tapa, acero))
    seg = C.caja("seguro", (0.010, 0.006, 0.008), (-0.026, 0.023, -0.030))
    objs.append(acabar(seg, naranja, w=0.0008))
    objs += guardamonte(negro, -0.010, -0.062)
    # bisagra (perno lateral en la parte trasera superior del tubo)
    Z = -0.046                     # eje del tubo
    R = 0.0245                     # 40 mm + pared
    PIV = (0.040, 0, Z + R)        # eje de giro: arriba y atrás del tubo
    bis = C.tornillo("bisagra", 'y', PIV, 0.006, 0.050, verts=10)
    objs.append(acabar(bis, acero, w=0.0006))
    # tubo móvil: revolución con ánima (sin booleanos), anillos y guardamanos de caucho
    x0, x1 = 0.040, 0.270
    perfil = [(x0, 0.0200), (x0, R), (x0 + 0.010, R), (x0 + 0.010, R - 0.0015), (x1 - 0.012, R - 0.0015),
              (x1 - 0.012, R + 0.0010), (x1, R + 0.0010), (x1, 0.0200)]
    tubo = C.revolucion("tubo", perfil, segs=28)
    tubo.location = (0, 0, Z)
    C._sel(tubo)
    bpy.ops.object.transform_apply(location=True, rotation=False, scale=True)
    acabar(tubo, acero, w=0.0008, ang=50)
    fund = C.revolucion("funda", [(0.100, R - 0.0012), (0.100, R + 0.0040), (0.215, R + 0.0040), (0.215, R - 0.0012)], segs=28)
    fund.location = (0, 0, Z)
    C._sel(fund)
    bpy.ops.object.transform_apply(location=True, rotation=False, scale=True)
    # estrías de agarre en la funda
    for k in range(6):
        C.bool(fund, C.caja("estria", (0.004, 0.08, 0.004), (0.115 + k * 0.018, 0, Z - R - 0.004)))
    acabar(fund, caucho, w=0.0008)
    # alza plegable sobre el tubo, delante (referencia visual de lanzagranadas)
    alza = C.caja("alza", (0.006, 0.020, 0.010), (0.245, 0, Z + R + 0.004))
    acabar(alza, acero, w=0.0006)
    mov = C.unir([tubo, fund, alza], "mov_tubo")
    con_origen(mov, PIV)
    objs.append(mov)
    return "ubgl_granada", objs


# =============================================================== escopeta auxiliar (tipo Masterkey)
def escopeta():
    C.limpiar()
    acero = C.mat("acero_osc")
    negro = C.mat("negro")
    caucho = C.mat("caucho")
    laton = C.mat("laton")
    objs = abrazadera(negro, acero)
    caj = C.caja("cajon", (0.110, 0.034, 0.048), (0.020, 0, -0.012 - 0.024))
    C.bool(caj, C.caja("expulsion", (0.034, 0.02, 0.014), (0.030, 0.012, -0.030)))  # ventana de expulsión (lado derecho)
    objs.append(acabar(caj, negro))
    cart = C.cyl_x("cartucho", 0.0085, 0.018, verts=12, loc=(0.030, 0.010, -0.030))
    objs.append(acabar(cart, laton, w=0.0006))
    objs += guardamonte(negro, -0.012, -0.060)
    # cañón y tubo-depósito, hasta 30 cm
    ZB, ZM = -0.032, -0.058
    can = C.tubo_x("canon", 0.074, 0.300, 0.0115, 0.0090, verts=20, z=ZB)
    objs.append(acabar(can, acero, w=0.0006, ang=50))
    dep = C.cyl_x("deposito", 0.0115, 0.200, verts=20, loc=(0.174, 0, ZM))
    objs.append(acabar(dep, acero, w=0.0006, ang=50))
    tapon = C.cyl_x("tapon", 0.0125, 0.010, verts=20, loc=(0.278, 0, ZM))
    objs.append(acabar(tapon, negro, w=0.0008, ang=50))
    abr = C.caja("abrazadera_canon", (0.014, 0.028, 0.046), (0.292, 0, (ZB + ZM) / 2))
    objs.append(acabar(abr, negro))
    # corredera móvil alrededor del depósito
    PIV = (0.180, 0, (ZB + ZM) / 2 - 0.004)
    cor = C.caja("corredera", (0.090, 0.036, 0.034), (0.180, 0, ZM + 0.002))
    C.bool(cor, C.cyl_x("paso", 0.0118, 0.12, verts=20, loc=(0.180, 0, ZM)))
    for k in range(7):
        C.bool(cor, C.caja("estria", (0.004, 0.05, 0.004), (0.150 + k * 0.010, 0, ZM - 0.016)))
    acabar(cor, caucho, w=0.0010)
    mov = C.unir([cor], "mov_corredera")
    con_origen(mov, PIV)
    objs.append(mov)
    return "ubgl_escopeta", objs


# =============================================================== lanzabolas (ciencia ficción)
def plasma():
    C.limpiar()
    blanco = C.mat("carcasa", color=(0.55, 0.57, 0.60), metal=0.3, rough=0.45)
    negro = C.mat("negro")
    acero = C.mat("acero_osc")
    nucleo = bpy.data.materials.new("mat_nucleo")
    nucleo.use_nodes = True
    b = next(n for n in nucleo.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (0.11, 0.29, 0.32, 1)
    b.inputs['Emission Color'].default_value = (0.21, 0.88, 1.0, 1)
    b.inputs['Emission Strength'].default_value = 3.0
    objs = abrazadera(negro, acero, largo=0.15, x0=-0.03)
    # carcasa: cuerpo afilado con canal abierto por los lados en la zona del núcleo
    perfil = [(-0.045, 0.0), (-0.045, 0.020), (-0.020, 0.026), (0.190, 0.026), (0.225, 0.017), (0.225, 0.0)]
    car = C.revolucion("carcasa", perfil, segs=20)
    car.scale = (1, 0.85, 1)
    car.location = (0, 0, -0.042)
    C._sel(car)
    bpy.ops.object.transform_apply(location=True, rotation=False, scale=True)
    for s in (-1, 1):
        C.bool(car, C.caja("ventana", (0.060, 0.030, 0.022), (0.120, s * 0.020, -0.042)))
    acabar(car, blanco, w=0.0010, ang=35)
    objs.append(car)
    # anillos guía (bobinas) y emisor frontal
    for x in (0.080, 0.160):
        anillo = C.tubo_x("bobina", x - 0.005, x + 0.005, 0.0285, 0.0230, verts=20, z=-0.042)
        objs.append(acabar(anillo, acero, w=0.0006, ang=50))
    emi = C.tubo_x("emisor", 0.215, 0.240, 0.018, 0.012, verts=20, z=-0.042)
    objs.append(acabar(emi, negro, w=0.0006, ang=50))
    lente = C.cyl_x("lente", 0.0125, 0.004, verts=20, loc=(0.230, 0, -0.042))
    C.poner(lente, nucleo)
    objs.append(lente)
    objs += guardamonte(negro, 0.000, -0.064, largo=0.045)
    # núcleo giratorio: esfera facetada visible por las ventanas
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=0.016, location=(0.120, 0, -0.042))
    nuc = bpy.context.active_object
    nuc.name = "mov_nucleo"
    C.poner(nuc, nucleo)
    con_origen(nuc, (0.120, 0, -0.042))
    objs.append(nuc)
    return "ubgl_plasma", objs


for q in QUE:
    ident, objs = {"granada": granada, "escopeta": escopeta, "plasma": plasma}[q]()
    # el origen (punto de la ranura) queda hacia el centro del lanzador, no en su cola: así no asoma por la boca
    for o in objs:
        o.location.x -= 0.06
    t = C.finalizar(ident, objs, dir_cam=(0.35, -0.75, 0.35), lens=70.0, fill=1.15)
    print("GLB", ident, "PIEZAS", len(objs), "TRIANGULOS", t)
    if t > 3000:
        raise SystemExit("PRESUPUESTO EXCEDIDO " + ident)
