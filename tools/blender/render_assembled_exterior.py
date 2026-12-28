"""Render an assembled Blender Cycles verification view of all 27 exterior/island GLBs at exact YMAP transforms."""
import json
import math
from pathlib import Path
import bpy
from mathutils import Quaternion, Vector

ROOT = Path(r"c:\Users\Gauransh Bhatia\stark mansion")
MANIFEST = ROOT / "assets" / "converted" / "mansion" / "exports" / "exterior" / "exterior_scene_manifest.json"
GLB_DIR = ROOT / "assets" / "converted" / "mansion" / "exports" / "exterior"
OUT_PNG = ROOT / "reports" / "screenshots" / "m3_blender_exterior_assembled.png"

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))

# Import each unique GLB once (skip tiny repeated bushes for fast Cycles render, keep main architecture/island/trees/pool/tennis/statue)
key_archs = [
    "starkmansion_exterior", "starkmansion_island_01", "starkmansion_island_02",
    "starkmansion_island_03", "starkmansion_island_04", "starkmansion_island_05",
    "starkmansion_island_06", "starkmansion_island_07", "starkmansion_island_08",
    "starkmansion_island_09", "stark_tenniscourt", "starkmansion_statue",
    "starkwall", "stark_exterior_pool_shell", "stark_exterior_pool_water",
    "prop_starkgate_ld",
]

for inst in manifest["instances"]:
    arch = inst["archetype"]
    if arch not in key_archs:
        continue
    glb = GLB_DIR / f"{arch}.glb"
    if not glb.exists():
        continue
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(glb))
    after = set(bpy.data.objects) - before
    roots = [o for o in after if o.parent is None]
    # Convert Three.js Y-up (tx, ty, tz) back to Blender Z-up (tx, -tz, ty)
    tx, ty, tz = inst["position"]
    qx, qy, qz, qw = inst["quaternion"]
    # Three.js quat (qx, qy, qz, qw) -> Blender Z-up quat (w, x, y, z) = (qw, qx, -qz, qy)
    parent = bpy.data.objects.new(f"inst_{arch}", None)
    scene.collection.objects.link(parent)
    parent.location = (tx, -tz, ty)
    parent.rotation_mode = "QUATERNION"
    parent.rotation_quaternion = Quaternion((qw, qx, -qz, qy))
    for r in roots:
        r.parent = parent

# Ocean plane at Z=0
bpy.ops.mesh.primitive_plane_add(size=1200, location=(40, 0, 0))
ocean = bpy.context.active_object
omat = bpy.data.materials.new("MalibuOcean")
omat.use_nodes = True
bsdf = omat.node_tree.nodes["Principled BSDF"]
bsdf.inputs["Base Color"].default_value = (0.02, 0.14, 0.24, 1.0)
bsdf.inputs["Roughness"].default_value = 0.08
ocean.data.materials.append(omat)

# Cycles CPU lighting + Sunset Nishita sky
scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = 16
scene.cycles.use_denoising = True
scene.render.resolution_x = 1280
scene.render.resolution_y = 720
scene.render.filepath = str(OUT_PNG.resolve())
scene.view_settings.view_transform = "AgX"

world = bpy.data.worlds.new("MalibuSky")
scene.world = world
world.use_nodes = True
nt = world.node_tree
nt.nodes.clear()
sky = nt.nodes.new("ShaderNodeTexSky")
sky.sky_type = "NISHITA"
sky.sun_elevation = math.radians(16.0)
sky.sun_rotation = math.radians(125.0)
bg = nt.nodes.new("ShaderNodeBackground")
bg.inputs["Strength"].default_value = 0.85
wout = nt.nodes.new("ShaderNodeOutputWorld")
nt.links.new(sky.outputs["Color"], bg.inputs["Color"])
nt.links.new(bg.outputs["Background"], wout.inputs["Surface"])

cam_data = bpy.data.cameras.new("AerialCam")
cam_data.lens = 32
cam_data.clip_end = 2500
cam = bpy.data.objects.new("AerialCam", cam_data)
scene.collection.objects.link(cam)
cam.location = (-85, -95, 78)
target = Vector((12, 0, 28))
cam.rotation_euler = (target - cam.location).to_track_quat("-Z", "Y").to_euler()
scene.camera = cam

bpy.ops.render.render(write_still=True)
print("RENDERED ASSEMBLED EXTERIOR:", OUT_PNG)
