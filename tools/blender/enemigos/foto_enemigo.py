"""Hoja de revisión de un enemigo exportado: importa el GLB y renderiza 4 vistas (frente, 3/4, perfil, y 3/4 en un
instante de un clip) con Cycles CPU a pocas muestras. Solo para revisar silueta y juntas; no entra en el juego.

  blender -b -P tools/blender/enemigos/foto_enemigo.py -- raw/enemigos_v2/humanoide_granadero.glb docs/img/granadero_proto atacar 0.3
"""
import bpy
import math
import os
import sys
from mathutils import Vector

args = sys.argv[sys.argv.index("--") + 1:]
glb, salida = os.path.abspath(args[0]), os.path.abspath(args[1])
clip, instante = (args[2], float(args[3])) if len(args) > 3 else (None, 0.0)

bpy.ops.wm.read_factory_settings(use_empty=True)
esc = bpy.context.scene
esc.render.engine = 'CYCLES'; esc.cycles.device = 'CPU'; esc.cycles.samples = 24; esc.cycles.use_denoising = True
esc.render.resolution_x, esc.render.resolution_y = 420, 620
esc.render.film_transparent = False
esc.world = bpy.data.worlds.new("fondo"); esc.world.use_nodes = True
esc.world.node_tree.nodes["Background"].inputs[0].default_value = (0.32, 0.34, 0.37, 1)
esc.world.node_tree.nodes["Background"].inputs[1].default_value = 0.6
bpy.ops.import_scene.gltf(filepath=glb)
bpy.ops.mesh.primitive_plane_add(size=8, location=(0, 0, 0))
suelo = bpy.context.active_object; m = bpy.data.materials.new("suelo"); m.diffuse_color = (0.2, 0.2, 0.22, 1); suelo.data.materials.append(m)
for rot, fuerza in (((math.radians(50), 0, math.radians(30)), 3.2), ((math.radians(65), 0, math.radians(200)), 1.4)):
    bpy.ops.object.light_add(type='SUN', rotation=rot); bpy.context.active_object.data.energy = fuerza
bpy.ops.object.camera_add(); cam = bpy.context.active_object; esc.camera = cam; cam.data.lens = 50


def fotografiar(nombre, az, frame=None):
    if frame is not None:
        esc.frame_set(frame)
    d = 4.6; ob = Vector((0, 0, 0.98))
    cam.location = ob + Vector((d * math.cos(math.radians(az)), d * math.sin(math.radians(az)), 0.55))
    cam.rotation_euler = (ob - cam.location).to_track_quat('-Z', 'Y').to_euler()
    esc.render.filepath = "%s_%s.png" % (salida, nombre)
    bpy.ops.render.render(write_still=True)
    print("FOTO", esc.render.filepath)


# Reposo: sin acción activa (el importador deja la primera animación puesta: se quita)
for o in esc.objects:
    if o.animation_data:
        o.animation_data.action = None
fotografiar("frente", 0)
fotografiar("tres_cuartos", -38)
fotografiar("perfil", -90)
if clip:
    # (el importador crea UNA acción por animación con una ranura por objeto, y la deja también en pistas NLA)
    acc = bpy.data.actions[clip]
    for o in esc.objects:
        ad = o.animation_data
        if ad is None:
            continue
        for t in ad.nla_tracks:
            t.mute = True
        ad.action = acc
        ranura = next((r for r in acc.slots if r.name_display == o.name), None)
        if ranura is not None:
            ad.action_slot = ranura
    fotografiar("%s_%.2f" % (clip, instante), -38, frame=round(acc.frame_range[0] + instante * esc.render.fps))
