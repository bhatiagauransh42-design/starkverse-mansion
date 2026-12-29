"""
Native 4K UHD (3840x2160) Blender 4.2 Cycles Renderer.
Reads our restored ZERO-DECIMATION GLBs from starkverse/apps/mansion/public/models/
and renders true native 3840x2160 PNG frames straight to E:\\stark_4k_renders\\
(leaving C:\\ completely untouched).
"""

import json
import math
import sys
from pathlib import Path
import bpy
from mathutils import Quaternion, Vector

ROOT = Path(r"c:\Users\Gauransh Bhatia\stark mansion")
PUB = ROOT / "starkverse" / "apps" / "mansion" / "public" / "models"
EXT_DIR = PUB / "exterior"
INT_DIR = PUB / "interior"
MANIFEST = EXT_DIR / "exterior_scene_manifest.json"
OUT_DIR = Path(r"E:\stark_4k_renders")
OUT_DIR.mkdir(parents=True, exist_ok=True)


def setup_cycles(samples: int = 24):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 4
    scene.render.resolution_x = 3840
    scene.render.resolution_y = 2160
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.view_settings.view_transform = "AgX"
    return scene


def load_exterior_scene(scene, sun_elevation_deg: float = 15.0, sun_rotation_deg: float = 125.0, bg_strength: float = 0.85):
    manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))

    key_archs = {
        "starkmansion_exterior", "starkmansion_island_01", "starkmansion_island_02",
        "starkmansion_island_03", "starkmansion_island_04", "starkmansion_island_05",
        "starkmansion_island_06", "starkmansion_island_07", "starkmansion_island_08",
        "starkmansion_island_09", "stark_tenniscourt", "starkmansion_statue",
        "starkwall", "stark_exterior_pool_shell", "stark_exterior_pool_water",
        "prop_starkgate_ld",
    }

    for inst in manifest["instances"]:
        arch = inst["archetype"]
        if arch not in key_archs:
            continue
        glb = EXT_DIR / f"{arch}.glb"
        if not glb.exists():
            continue
        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=str(glb))
        after = set(bpy.data.objects) - before
        roots = [o for o in after if o.parent is None]
        tx, ty, tz = inst["position"]
        qx, qy, qz, qw = inst["quaternion"]
        parent = bpy.data.objects.new(f"inst_{arch}", None)
        scene.collection.objects.link(parent)
        parent.location = (tx, -tz, ty)
        parent.rotation_mode = "QUATERNION"
        parent.rotation_quaternion = Quaternion((qw, qx, -qz, qy))
        for r in roots:
            r.parent = parent

    # Ocean plane at Z=0
    bpy.ops.mesh.primitive_plane_add(size=1800, location=(40, 0, 0))
    ocean = bpy.context.active_object
    omat = bpy.data.materials.new("MalibuOcean")
    omat.use_nodes = True
    bsdf = omat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (0.015, 0.13, 0.24, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.06
    ocean.data.materials.append(omat)

    world = bpy.data.worlds.new("MalibuSky4K")
    scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()
    sky = nt.nodes.new("ShaderNodeTexSky")
    sky.sky_type = "NISHITA"
    sky.sun_elevation = math.radians(sun_elevation_deg)
    sky.sun_rotation = math.radians(sun_rotation_deg)
    bg = nt.nodes.new("ShaderNodeBackground")
    bg.inputs["Strength"].default_value = bg_strength
    wout = nt.nodes.new("ShaderNodeOutputWorld")
    nt.links.new(sky.outputs["Color"], bg.inputs["Color"])
    nt.links.new(bg.outputs["Background"], wout.inputs["Surface"])


def render_exterior_4k():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = setup_cycles(samples=24)
    load_exterior_scene(scene, sun_elevation_deg=15.0, sun_rotation_deg=125.0, bg_strength=0.85)

    cam_data = bpy.data.cameras.new("AerialCam4K")
    cam_data.lens = 32
    cam_data.clip_end = 3000
    cam = bpy.data.objects.new("AerialCam4K", cam_data)
    scene.collection.objects.link(cam)
    cam.location = (-85, -95, 78)
    target = Vector((12, 0, 28))
    cam.rotation_euler = (target - cam.location).to_track_quat("-Z", "Y").to_euler()
    scene.camera = cam

    out_png = OUT_DIR / "exterior_4k.png"
    scene.render.filepath = str(out_png)
    bpy.ops.render.render(write_still=True)
    print(f"RENDERED_4K {out_png} ({out_png.stat().st_size/1024/1024:.2f} MB)")


def render_infinity_pool_4k():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = setup_cycles(samples=24)
    # Crisp Malibu daylight overlooking the infinity pool & Pacific Ocean
    load_exterior_scene(scene, sun_elevation_deg=36.0, sun_rotation_deg=210.0, bg_strength=0.95)

    cam_data = bpy.data.cameras.new("PoolCam4K")
    cam_data.lens = 24
    cam_data.clip_end = 3000
    cam = bpy.data.objects.new("PoolCam4K", cam_data)
    scene.collection.objects.link(cam)
    cam.location = (-26.0, 52.0, 39.5)
    target = Vector((12.0, 14.0, 30.5))
    cam.rotation_euler = (target - cam.location).to_track_quat("-Z", "Y").to_euler()
    scene.camera = cam

    out_png = OUT_DIR / "infinity_pool_4k.png"
    scene.render.filepath = str(out_png)
    bpy.ops.render.render(write_still=True)
    print(f"RENDERED_4K {out_png} ({out_png.stat().st_size/1024/1024:.2f} MB)")


def load_interior_scene(scene):
    for zname in [
        "interior_shells.glb",
        "interior_hall_of_armor.glb",
        "interior_living_upper.glb",
        "interior_workshop_garage.glb",
    ]:
        p = INT_DIR / zname
        if p.exists():
            bpy.ops.import_scene.gltf(filepath=str(p))

    world = bpy.data.worlds.new("InteriorWorld4K")
    scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()
    bg = nt.nodes.new("ShaderNodeBackground")
    bg.inputs["Color"].default_value = (0.55, 0.72, 0.92, 1.0)
    bg.inputs["Strength"].default_value = 1.2
    wout = nt.nodes.new("ShaderNodeOutputWorld")
    nt.links.new(bg.outputs["Background"], wout.inputs["Surface"])

    # Hide obstructive overhead slab in Vision Medical Lab
    for o in bpy.data.objects:
        if "under_props04" in o.name.lower():
            o.hide_render = True
            o.hide_viewport = True


def add_pt(scene, name, loc, energy, color, radius=0.6):
    ld = bpy.data.lights.new(name, type="POINT")
    ld.energy = energy
    ld.color = color
    ld.shadow_soft_size = radius
    lo = bpy.data.objects.new(name, ld)
    scene.collection.objects.link(lo)
    lo.location = loc


def render_interiors_4k():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = setup_cycles(samples=24)
    load_interior_scene(scene)

    mk3_obj = next((o for o in bpy.data.objects if "stark_mk3" in o.name.lower() and not o.name.endswith("_m0")), None)
    main_obj = next((o for o in bpy.data.objects if "stark_main_floor" in o.name.lower() and not o.name.endswith("_m0")), None)

    cam_data = bpy.data.cameras.new("IntCam4K")
    cam_data.lens = 24
    cam_data.clip_start = 0.1
    cam_data.clip_end = 500
    cam = bpy.data.objects.new("IntCam4K", cam_data)
    scene.collection.objects.link(cam)
    scene.camera = cam

    if mk3_obj:
        t = mk3_obj.matrix_world.translation
        add_pt(scene, "ArmorL1", t + Vector((0, -3.5, 2.2)), 680, (0.78, 0.92, 1.0))
        add_pt(scene, "ArmorL2", t + Vector((-4.0, -3.5, 2.2)), 580, (0.78, 0.92, 1.0))
        add_pt(scene, "ArmorL3", t + Vector((4.0, -3.5, 2.2)), 580, (1.0, 0.92, 0.82))
        cam.location = t + Vector((-3.8, -5.8, 1.55))
        look = t + Vector((0.4, 0.0, 0.95))
        cam.rotation_euler = (look - cam.location).to_track_quat("-Z", "Y").to_euler()
        out_png = OUT_DIR / "hall_of_armor_4k.png"
        scene.render.filepath = str(out_png)
        bpy.ops.render.render(write_still=True)
        print(f"RENDERED_4K {out_png} ({out_png.stat().st_size/1024/1024:.2f} MB)")

    if main_obj:
        t = main_obj.matrix_world.translation
        add_pt(scene, "LivingL1", t + Vector((0, 0, 3.2)), 1200, (1.0, 0.93, 0.84))
        add_pt(scene, "LivingL2", t + Vector((6, 5, 3.2)), 900, (1.0, 0.93, 0.84))
        cam.location = t + Vector((-7.5, -7.5, 1.9))
        look = t + Vector((4.0, 3.5, 1.2))
        cam.rotation_euler = (look - cam.location).to_track_quat("-Z", "Y").to_euler()
        out_png = OUT_DIR / "living_area_4k.png"
        scene.render.filepath = str(out_png)
        bpy.ops.render.render(write_still=True)
        print(f"RENDERED_4K {out_png} ({out_png.stat().st_size/1024/1024:.2f} MB)")


def render_extra_interiors_4k():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = setup_cycles(samples=24)
    load_interior_scene(scene)

    cam_data = bpy.data.cameras.new("ExtraIntCam4K")
    cam_data.lens = 24
    cam_data.clip_start = 0.1
    cam_data.clip_end = 500
    cam = bpy.data.objects.new("ExtraIntCam4K", cam_data)
    scene.collection.objects.link(cam)
    scene.camera = cam

    # 1. Vision Medical Lab (Three.js [9.815, 21.728, -5.882] -> Blender (9.815, 5.882, 21.728))
    vision_obj = next((o for o in bpy.data.objects if "under_props05" in o.name.lower() and not o.name.endswith("_m0")), None)
    vt = vision_obj.matrix_world.translation if vision_obj else Vector((9.815, 5.882, 21.728))
    add_pt(scene, "VisionMindStone", vt + Vector((0.45, -0.15, 1.15)), 480, (1.0, 0.78, 0.25), radius=0.35)
    add_pt(scene, "VisionMedKey", vt + Vector((-2.2, -3.2, 2.4)), 920, (0.76, 0.90, 1.0), radius=0.9)
    add_pt(scene, "VisionRim", vt + Vector((2.6, 2.2, 2.1)), 540, (0.38, 0.80, 1.0), radius=0.8)
    cam.location = vt + Vector((-0.6, -3.2, 1.35))
    look = vt + Vector((0.1, 0.0, 0.65))
    cam.rotation_euler = (look - cam.location).to_track_quat("-Z", "Y").to_euler()
    out_png = OUT_DIR / "vision_lab_4k.png"
    scene.render.filepath = str(out_png)
    bpy.ops.render.render(write_still=True)
    print(f"RENDERED_4K {out_png} ({out_png.stat().st_size/1024/1024:.2f} MB)")

    # 2. Workshop & Garage R&D Bay (suit_hub Three.js [-7.5, 22.38, -8.5] -> Blender (-7.5, 8.5, 22.38))
    ws_cam_pos = Vector((-7.5, 8.5, 23.15))
    ws_look = Vector((2.5, 2.0, 22.15))
    add_pt(scene, "WorkshopKey1", Vector((-3.5, 5.0, 24.8)), 1100, (0.86, 0.94, 1.0), radius=1.0)
    add_pt(scene, "WorkshopKey2", Vector((2.5, 1.5, 24.8)), 1050, (1.0, 0.92, 0.82), radius=1.0)
    add_pt(scene, "WorkshopAccent", Vector((-6.0, 1.0, 23.6)), 420, (0.28, 0.78, 1.0), radius=0.7)
    cam.location = ws_cam_pos
    cam.rotation_euler = (ws_look - cam.location).to_track_quat("-Z", "Y").to_euler()
    out_png = OUT_DIR / "workshop_garage_4k.png"
    scene.render.filepath = str(out_png)
    bpy.ops.render.render(write_still=True)
    print(f"RENDERED_4K {out_png} ({out_png.stat().st_size/1024/1024:.2f} MB)")


def main():
    valid = ("exterior", "interior", "extra_exterior", "extra_interior", "extra", "all")
    mode = sys.argv[-1] if len(sys.argv) > 1 and sys.argv[-1] in valid else "all"
    if mode in ("exterior", "all"):
        render_exterior_4k()
    if mode in ("interior", "all"):
        render_interiors_4k()
    if mode in ("extra_exterior", "extra", "all"):
        render_infinity_pool_4k()
    if mode in ("extra_interior", "extra", "all"):
        render_extra_interiors_4k()
    print("NATIVE 4K RENDER PASS COMPLETE!")


if __name__ == "__main__":
    main()
