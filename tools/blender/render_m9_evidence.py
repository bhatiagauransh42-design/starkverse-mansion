"""
Milestone 9 Visual Evidence Renderer (Blender 4.2 Cycles CPU).
Loads the EXACT converted runtime GLBs served by the browser app
(`starkverse/apps/mansion/public/models/`) and renders all 8 required
visual verification views under `reports/screenshots/`:
  1. exterior_daytime.png
  2. exterior_nighttime.png
  3. main_living_area.png
  4. garage.png
  5. workshop.png
  6. hall_of_armor.png
  7. jarvis_laboratory.png
  8. third_person_exploration.png
"""

import json
import math
from pathlib import Path
import bpy
from mathutils import Quaternion, Vector

ROOT = Path(r"c:\Users\Gauransh Bhatia\stark mansion")
PUBLIC = ROOT / "starkverse" / "apps" / "mansion" / "public" / "models"
EXT_DIR = PUBLIC / "exterior"
INT_DIR = PUBLIC / "interior"
SHOTS = ROOT / "reports" / "screenshots"
SHOTS.mkdir(parents=True, exist_ok=True)


def three_to_blender_pos(p):
    # Three.js Y-up (x, y, z) -> Blender Z-up (x, -z, y)
    return Vector((p[0], -p[2], p[1]))


def setup_world(scene, mode="day"):
    world = bpy.data.worlds.new(f"M9World_{mode}")
    scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()
    bg = nt.nodes.new("ShaderNodeBackground")
    wout = nt.nodes.new("ShaderNodeOutputWorld")
    if mode == "day":
        sky = nt.nodes.new("ShaderNodeTexSky")
        sky.sky_type = "NISHITA"
        sky.sun_elevation = math.radians(34.0)
        sky.sun_rotation = math.radians(48.0)
        bg.inputs["Strength"].default_value = 0.88
        nt.links.new(sky.outputs["Color"], bg.inputs["Color"])
    elif mode == "night":
        bg.inputs["Color"].default_value = (0.015, 0.03, 0.065, 1.0)
        bg.inputs["Strength"].default_value = 0.65
    else:
        bg.inputs["Color"].default_value = (0.45, 0.58, 0.78, 1.0)
        bg.inputs["Strength"].default_value = 0.8
    nt.links.new(bg.outputs["Background"], wout.inputs["Surface"])


def add_point(scene, name, loc, energy, color=(1.0, 0.94, 0.86), radius=0.5):
    ld = bpy.data.lights.new(name, type="POINT")
    ld.energy = energy
    ld.color = color
    ld.shadow_soft_size = radius
    lo = bpy.data.objects.new(name, ld)
    scene.collection.objects.link(lo)
    lo.location = loc
    return lo


def configure_cycles(scene, out_path, res=(1024, 576), samples=14):
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 4
    scene.render.resolution_x = res[0]
    scene.render.resolution_y = res[1]
    scene.render.image_settings.file_format = "PNG"
    scene.render.filepath = str(out_path.resolve())
    scene.view_settings.view_transform = "AgX"


def aim_camera(cam, loc, target, lens=28):
    cam.data.lens = lens
    cam.data.clip_start = 0.1
    cam.data.clip_end = 3000.0
    cam.location = loc
    cam.rotation_euler = (target - loc).to_track_quat("-Z", "Y").to_euler()


def build_exterior_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    manifest = json.loads((EXT_DIR / "exterior_scene_manifest.json").read_text(encoding="utf-8"))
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

    bpy.ops.mesh.primitive_plane_add(size=1400, location=(40, 0, 0))
    ocean = bpy.context.active_object
    omat = bpy.data.materials.new("MalibuOcean")
    omat.use_nodes = True
    bsdf = omat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (0.015, 0.12, 0.22, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.08
    ocean.data.materials.append(omat)

    cam_data = bpy.data.cameras.new("Cam")
    cam = bpy.data.objects.new("Cam", cam_data)
    scene.collection.objects.link(cam)
    scene.camera = cam

    # 1. Exterior Daytime
    setup_world(scene, "day")
    aim_camera(cam, Vector((-82, -92, 74)), Vector((10, 0, 29)), lens=30)
    configure_cycles(scene, SHOTS / "exterior_daytime.png")
    bpy.ops.render.render(write_still=True)
    print("SAVED exterior_daytime.png")

    # 2. Exterior Nighttime
    setup_world(scene, "night")
    add_point(scene, "NightAccent1", Vector((0, 0, 36)), 18000, (1.0, 0.84, 0.62), 1.5)
    add_point(scene, "NightAccent2", Vector((-12, 22, 34)), 14000, (0.45, 0.85, 1.0), 1.5)
    add_point(scene, "NightAccent3", Vector((18, -16, 36)), 16000, (1.0, 0.82, 0.58), 1.5)
    add_point(scene, "NightAccent4", Vector((-8, -4, 29)), 12000, (0.0, 0.78, 0.92), 1.2)
    aim_camera(cam, Vector((-82, -92, 74)), Vector((10, 0, 29)), lens=30)
    configure_cycles(scene, SHOTS / "exterior_nighttime.png")
    bpy.ops.render.render(write_still=True)
    print("SAVED exterior_nighttime.png")


def build_interior_shots():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    for zname in [
        "interior_shells.glb",
        "interior_glass_doors.glb",
        "interior_hall_of_armor.glb",
        "interior_living_upper.glb",
        "interior_workshop_garage.glb",
        "interior_guesthouse_bath.glb",
    ]:
        p = INT_DIR / zname
        if p.exists():
            bpy.ops.import_scene.gltf(filepath=str(p))

    setup_world(scene, "interior")
    cam_data = bpy.data.cameras.new("IntCam")
    cam = bpy.data.objects.new("IntCam", cam_data)
    scene.collection.objects.link(cam)
    scene.camera = cam

    # Add core architectural lighting matching InteriorMansion.tsx
    add_point(scene, "Living1", three_to_blender_pos((-2.9, 36.2, -6.1)), 1400, (1.0, 0.94, 0.86))
    add_point(scene, "Living2", three_to_blender_pos((22.4, 36.6, -10.5)), 1200, (1.0, 0.93, 0.84))
    add_point(scene, "Trophy1", three_to_blender_pos((10.2, 40.8, -1.5)), 1200, (1.0, 0.95, 0.88))
    add_point(scene, "Armor1", three_to_blender_pos((-4.8, 28.6, -7.2)), 1100, (0.86, 0.95, 1.0))
    add_point(scene, "ArmorCyan", three_to_blender_pos((-0.6, 28.2, -7.3)), 700, (0.0, 0.78, 0.92))
    add_point(scene, "Hub1", three_to_blender_pos((-5.8, 25.2, -9.7)), 1200, (0.62, 0.91, 1.0))
    add_point(scene, "Guest1", three_to_blender_pos((-18.0, 37.5, 39.5)), 1200, (1.0, 0.92, 0.82))

    # 3. Main Living Area
    aim_camera(cam, three_to_blender_pos((-8.5, 34.8, -1.5)), three_to_blender_pos((0.5, 34.2, -8.5)), lens=24)
    configure_cycles(scene, SHOTS / "main_living_area.png")
    bpy.ops.render.render(write_still=True)
    print("SAVED main_living_area.png")

    # 4. Garage (Underground 6-Bay Vehicle Area)
    aim_camera(cam, three_to_blender_pos((-12.5, 27.2, -13.0)), three_to_blender_pos((-4.2, 26.2, -8.5)), lens=24)
    configure_cycles(scene, SHOTS / "garage.png")
    bpy.ops.render.render(write_still=True)
    print("SAVED garage.png")

    # 5. Workshop (Sub-Basement MK42 Rotary Suit Hub)
    aim_camera(cam, three_to_blender_pos((-9.5, 24.4, -7.0)), three_to_blender_pos((-5.2, 23.0, -10.2)), lens=24)
    configure_cycles(scene, SHOTS / "workshop.png")
    bpy.ops.render.render(write_still=True)
    print("SAVED workshop.png")

    # 6. Hall of Armor (MK2-MK5 alcoves)
    aim_camera(cam, three_to_blender_pos((-5.6, 27.5, -6.2)), three_to_blender_pos((-0.4, 27.0, -7.4)), lens=24)
    configure_cycles(scene, SHOTS / "hall_of_armor.png")
    bpy.ops.render.render(write_still=True)
    print("SAVED hall_of_armor.png")

    # 7. JARVIS Laboratory / Guest Lounge
    aim_camera(cam, three_to_blender_pos((-20.8, 36.8, 36.2)), three_to_blender_pos((-15.0, 35.8, 40.3)), lens=24)
    configure_cycles(scene, SHOTS / "jarvis_laboratory.png")
    bpy.ops.render.render(write_still=True)
    print("SAVED jarvis_laboratory.png")

    # 8. Third-Person Exploration (simple explorer silhouette matching StarkAvatar at Living Room spawn)
    bpy.ops.mesh.primitive_cylinder_add(radius=0.2, depth=0.9, location=three_to_blender_pos((-3.0, 33.9, -6.0)))
    torso = bpy.context.active_object
    tmat = bpy.data.materials.new("ExplorerBody")
    tmat.use_nodes = True
    tmat.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.09, 0.13, 0.17, 1.0)
    torso.data.materials.append(tmat)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.12, location=three_to_blender_pos((-3.0, 34.55, -6.0)))
    head = bpy.context.active_object
    head.data.materials.append(tmat)
    aim_camera(cam, three_to_blender_pos((-5.4, 34.9, -3.8)), three_to_blender_pos((-2.6, 34.1, -6.4)), lens=28)
    configure_cycles(scene, SHOTS / "third_person_exploration.png")
    bpy.ops.render.render(write_still=True)
    print("SAVED third_person_exploration.png")


if __name__ == "__main__":
    build_exterior_scene()
    build_interior_shots()
    print("ALL 8 M9 VISUAL EVIDENCE SCREENSHOTS COMPLETE!")
