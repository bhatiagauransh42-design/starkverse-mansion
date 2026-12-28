"""
Render two Blender Cycles verification screenshots of the assembled Milestone 4 interiors:
1. Main Living Area / Rotunda (with exterior + cliffs visible outside the glass!)
2. Underground Hall of Armor / Workshop (MK2-MK5 Iron Man suits, hub, garage)
"""

import json
import math
from pathlib import Path
import bpy
from mathutils import Vector

ROOT = Path(r"c:\Users\Gauransh Bhatia\stark mansion")
EXT_DIR = ROOT / "assets" / "converted" / "mansion" / "exports" / "exterior"
INT_DIR = ROOT / "assets" / "converted" / "mansion" / "exports" / "interior"
SHOTS_DIR = ROOT / "reports" / "screenshots"

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

# Import exterior shell + interior zones (already positioned in centered world space!)
for zname in [
    "interior_shells.glb",
    "interior_hall_of_armor.glb",
    "interior_living_upper.glb",
    "interior_workshop_garage.glb",
]:
    p = INT_DIR / zname
    if p.exists():
        bpy.ops.import_scene.gltf(filepath=str(p))

# Configure Cycles CPU
scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = 16
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 4
scene.render.resolution_x = 1280
scene.render.resolution_y = 720
scene.view_settings.view_transform = "AgX"

world = bpy.data.worlds.new("InteriorWorld")
scene.world = world
world.use_nodes = True
nt = world.node_tree
nt.nodes.clear()
bg = nt.nodes.new("ShaderNodeBackground")
bg.inputs["Color"].default_value = (0.55, 0.72, 0.92, 1.0)
bg.inputs["Strength"].default_value = 1.2
wout = nt.nodes.new("ShaderNodeOutputWorld")
nt.links.new(bg.outputs["Background"], wout.inputs["Surface"])


def add_point_light(name, loc_blender, energy, color=(1.0, 0.95, 0.88)):
    ld = bpy.data.lights.new(name, type="POINT")
    ld.energy = energy
    ld.color = color
    ld.shadow_soft_size = 0.6
    lo = bpy.data.objects.new(name, ld)
    scene.collection.objects.link(lo)
    lo.location = loc_blender
    return lo


# Find exact world positions of stark_mk3 and stark_main_floor in Blender space!
mk3_obj = next((o for o in bpy.data.objects if "stark_mk3" in o.name.lower() and not o.name.endswith("_m0")), None)
main_obj = next((o for o in bpy.data.objects if "stark_main_floor" in o.name.lower() and not o.name.endswith("_m0")), None)
arc_obj = next((o for o in bpy.data.objects if "arc_reactor" in o.name.lower() and not o.name.endswith("_m0")), None)

cam_data = bpy.data.cameras.new("IntCam")
cam_data.lens = 24
cam_data.clip_start = 0.1
cam_data.clip_end = 500
cam = bpy.data.objects.new("IntCam", cam_data)
scene.collection.objects.link(cam)
scene.camera = cam

# Shot 1: Underground Hall of Armor (MK2..MK5)
if mk3_obj:
    t = mk3_obj.matrix_world.translation
    print("MK3 Blender world pos:", tuple(t))
    add_point_light("ArmorLight1", t + Vector((0, -3.5, 2.2)), 650, (0.78, 0.92, 1.0))
    add_point_light("ArmorLight2", t + Vector((-4.0, -3.5, 2.2)), 550, (0.78, 0.92, 1.0))
    add_point_light("ArmorLight3", t + Vector((4.0, -3.5, 2.2)), 550, (1.0, 0.92, 0.82))
    cam.location = t + Vector((-3.8, -5.8, 1.55))
    look = t + Vector((0.4, 0.0, 0.95))
    cam.rotation_euler = (look - cam.location).to_track_quat("-Z", "Y").to_euler()
    scene.render.filepath = str((SHOTS_DIR / "m4_blender_hall_of_armor.png").resolve())
    bpy.ops.render.render(write_still=True)

# Shot 2: Main Living Area
if main_obj:
    t = main_obj.matrix_world.translation
    print("Main floor Blender world pos:", tuple(t))
    add_point_light("LivingLight1", t + Vector((0, 0, 3.2)), 1200, (1.0, 0.93, 0.84))
    add_point_light("LivingLight2", t + Vector((6, 5, 3.2)), 900, (1.0, 0.93, 0.84))
    cam.location = t + Vector((-7.5, -7.5, 1.9))
    look = t + Vector((4.0, 3.5, 1.2))
    cam.rotation_euler = (look - cam.location).to_track_quat("-Z", "Y").to_euler()
    scene.render.filepath = str((SHOTS_DIR / "m4_blender_living_area.png").resolve())
    bpy.ops.render.render(write_still=True)

if arc_obj:
    print("Arc Reactor Blender world pos:", tuple(arc_obj.matrix_world.translation))

print("INTERIOR RENDERS COMPLETE!")
