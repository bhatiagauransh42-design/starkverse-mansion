"""
Blender 4.2 Python Script: Import parsed YDR (.json + .npz) + decoded PNG textures,
build PBR Principled BSDF materials from GTA V shader definitions, save .blend,
export browser-ready .glb, and optionally render a verification preview PNG.

Usage:
  blender --background --python tools/blender/import_ydr_to_glb.py -- \
    --meta <ydr.json> \
    --tex-dirs <dir1;dir2> \
    --out-glb <out.glb> \
    [--out-blend <out.blend>] \
    [--render-png <preview.png>]
"""

import argparse
import json
import math
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector


def parse_args():
    argv = sys.argv
    if "--" in argv:
        argv = argv[argv.index("--") + 1 :]
    else:
        argv = []
    p = argparse.ArgumentParser()
    p.add_argument("--meta", required=True)
    p.add_argument("--tex-dirs", default="")
    p.add_argument("--out-glb", required=True)
    p.add_argument("--out-blend", default="")
    p.add_argument("--render-png", default="")
    p.add_argument("--image-format", default="WEBP", choices=["AUTO", "JPEG", "WEBP"])
    return p.parse_args(argv)


def build_texture_index(tex_dirs: list[Path]) -> dict[str, Path]:
    idx = {}
    for d in tex_dirs:
        if not d.exists():
            continue
        for f in d.glob("*.png"):
            k = f.stem.lower()
            if k not in idx:
                idx[k] = f.resolve()
    return idx


def load_image(path: Path, colorspace: str = "sRGB"):
    key = f"{path.name}__{colorspace}"
    if key in bpy.data.images:
        return bpy.data.images[key]
    img = bpy.data.images.load(str(path.resolve()), check_existing=False)
    img.name = key
    try:
        img.colorspace_settings.name = colorspace
    except Exception:
        pass
    img.pack()
    return img


def build_material(sh: dict, tex_index: dict[str, Path], missing_tex: set[str]):
    sname = sh.get("name", "default")
    mat = bpy.data.materials.new(name=f"mat_{sh['index']:02d}_{sname}")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    out.location = (500, 0)
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (180, 0)
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    textures = sh.get("textures", {})
    tex_list = sh.get("tex_list", [])
    params = sh.get("params", {})

    def find_tex(preferred_keys: list[str], fallback_idx: int | None = None) -> tuple[str | None, Path | None]:
        for k in preferred_keys:
            if k in textures:
                tn = textures[k]
                p = tex_index.get(tn.lower())
                if p:
                    return tn, p
                missing_tex.add(tn)
        if fallback_idx is not None and fallback_idx < len(tex_list):
            tn = tex_list[fallback_idx]["texture"]
            p = tex_index.get(tn.lower())
            if p:
                return tn, p
            missing_tex.add(tn)
        return None, None

    # 1. Albedo / Diffuse
    diff_name, diff_path = find_tex(["DiffuseSampler", "TextureSampler_layer0"], fallback_idx=0)
    if diff_path:
        tex_node = nt.nodes.new("ShaderNodeTexImage")
        tex_node.location = (-350, 260)
        tex_node.image = load_image(diff_path, "sRGB")
        nt.links.new(tex_node.outputs["Color"], bsdf.inputs["Base Color"])
        # Alpha / Glass / Cutout handling
        is_alpha = (
            sh.get("draw_bucket", 0) in (1, 2, 3)
            or any(k in sname.lower() for k in ["glass", "alpha", "cutout", "decal"])
        )
        if is_alpha and tex_node.image.channels == 4:
            nt.links.new(tex_node.outputs["Alpha"], bsdf.inputs["Alpha"])

    # 2. Normal / Bump
    bump_name, bump_path = find_tex(["BumpSampler", "BumpSampler_layer0"])
    if bump_path:
        tex_node = nt.nodes.new("ShaderNodeTexImage")
        tex_node.location = (-350, -260)
        tex_node.image = load_image(bump_path, "Non-Color")
        nrm_node = nt.nodes.new("ShaderNodeNormalMap")
        nrm_node.location = (-60, -260)
        bumpiness = params.get("bumpiness", [1.0])[0]
        nrm_node.inputs["Strength"].default_value = float(max(0.15, min(2.0, bumpiness)))
        nt.links.new(tex_node.outputs["Color"], nrm_node.inputs["Color"])
        nt.links.new(nrm_node.outputs["Normal"], bsdf.inputs["Normal"])

    # 3. Specular -> Roughness mapping
    spec_name, spec_path = find_tex(["SpecSampler"])
    if spec_path:
        tex_node = nt.nodes.new("ShaderNodeTexImage")
        tex_node.location = (-350, 0)
        tex_node.image = load_image(spec_path, "Non-Color")
        # Invert specular to roughness using a MapRange (0..1 -> 0.85..0.15)
        mr = nt.nodes.new("ShaderNodeMapRange")
        mr.location = (-60, 0)
        mr.inputs["From Min"].default_value = 0.0
        mr.inputs["From Max"].default_value = 1.0
        mr.inputs["To Min"].default_value = 0.88
        mr.inputs["To Max"].default_value = 0.14
        nt.links.new(tex_node.outputs["Color"], mr.inputs["Value"])
        nt.links.new(mr.outputs["Result"], bsdf.inputs["Roughness"])
    else:
        # Sensible PBR defaults based on shader/texture name
        lname = (sname + " " + (diff_name or "")).lower()
        if "chrome" in lname or "mirror" in lname:
            bsdf.inputs["Metallic"].default_value = 0.95
            bsdf.inputs["Roughness"].default_value = 0.08
        elif "metal" in lname or "steel" in lname or "iron" in lname or "alum" in lname:
            bsdf.inputs["Metallic"].default_value = 0.80
            bsdf.inputs["Roughness"].default_value = 0.28
        elif "glass" in lname:
            bsdf.inputs["Roughness"].default_value = 0.06
            bsdf.inputs["IOR"].default_value = 1.5
            if "Transmission Weight" in bsdf.inputs:
                bsdf.inputs["Transmission Weight"].default_value = 0.78
            bsdf.inputs["Alpha"].default_value = 0.35
        elif "water" in lname:
            bsdf.inputs["Roughness"].default_value = 0.04
            bsdf.inputs["IOR"].default_value = 1.333
            if "Transmission Weight" in bsdf.inputs:
                bsdf.inputs["Transmission Weight"].default_value = 0.85
        elif "concrete" in lname or "stone" in lname or "rock" in lname or "plaster" in lname:
            bsdf.inputs["Roughness"].default_value = 0.78
        elif "wood" in lname:
            bsdf.inputs["Roughness"].default_value = 0.52
        else:
            bsdf.inputs["Roughness"].default_value = 0.55

    # 4. Emissive shaders
    if "emissive" in sname.lower():
        if diff_path:
            tex_em = nt.nodes.new("ShaderNodeTexImage")
            tex_em.location = (-350, 500)
            tex_em.image = load_image(diff_path, "sRGB")
            nt.links.new(tex_em.outputs["Color"], bsdf.inputs["Emission Color"])
        else:
            bsdf.inputs["Emission Color"].default_value = (0.7, 0.9, 1.0, 1.0)
        em_mult = params.get("emissiveMultiplier", [1.5])[0]
        bsdf.inputs["Emission Strength"].default_value = float(max(0.5, min(6.0, em_mult)))

    return mat


def setup_render_scene(bbox_min: list[float], bbox_max: list[float], render_path: Path):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 16
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 4
    scene.render.resolution_x = 1024
    scene.render.resolution_y = 576
    scene.render.image_settings.file_format = "PNG"
    scene.render.filepath = str(render_path)
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "None"
    scene.view_settings.exposure = 0.0

    # World sky (Nishita daylight)
    world = bpy.data.worlds.new("VerificationWorld")
    scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()
    bg = nt.nodes.new("ShaderNodeBackground")
    bg.inputs["Strength"].default_value = 0.85
    sky = nt.nodes.new("ShaderNodeTexSky")
    sky.sky_type = "NISHITA"
    sky.sun_elevation = math.radians(32.0)
    sky.sun_rotation = math.radians(45.0)
    wout = nt.nodes.new("ShaderNodeOutputWorld")
    nt.links.new(sky.outputs["Color"], bg.inputs["Color"])
    nt.links.new(bg.outputs["Background"], wout.inputs["Surface"])

    # Sun + Fill light
    sun_data = bpy.data.lights.new("KeySun", type="SUN")
    sun_data.energy = 3.2
    sun_obj = bpy.data.objects.new("KeySun", sun_data)
    scene.collection.objects.link(sun_obj)
    sun_obj.rotation_euler = (math.radians(52), math.radians(15), math.radians(40))

    # Camera framed on bounding box
    bmin = Vector(bbox_min)
    bmax = Vector(bbox_max)
    center = (bmin + bmax) * 0.5
    diag = (bmax - bmin).length
    cam_pos = center + Vector((diag * 0.62, -diag * 0.72, diag * 0.32))

    cam_data = bpy.data.cameras.new("PreviewCam")
    cam_data.lens = 35
    cam_data.clip_start = 0.1
    cam_data.clip_end = max(1000.0, diag * 10.0)
    cam_obj = bpy.data.objects.new("PreviewCam", cam_data)
    scene.collection.objects.link(cam_obj)
    cam_obj.location = cam_pos
    direction = center - cam_pos
    cam_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    scene.camera = cam_obj

    bpy.ops.render.render(write_still=True)


def main():
    args = parse_args()
    meta_path = Path(args.meta)
    meta = json.loads(meta_path.read_text(encoding="utf-8"))
    npz = np.load(meta["npz_path"])

    # Clean default scene
    bpy.ops.wm.read_factory_settings(use_empty=True)

    tex_dirs = [Path(d) for d in args.tex_dirs.split(";") if d.strip()]
    if meta.get("embedded_textures_dir"):
        tex_dirs.insert(0, Path(meta["embedded_textures_dir"]))
    tex_index = build_texture_index(tex_dirs)

    missing_tex: set[str] = set()
    materials = [build_material(sh, tex_index, missing_tex) for sh in meta["shaders"]]

    root_col = bpy.context.scene.collection
    parent_empty = bpy.data.objects.new(meta["name"], None)
    root_col.objects.link(parent_empty)

    created_objs = 0
    for sm in meta["submeshes"]:
        pid = sm["id"]
        pos = npz[f"{pid}_pos"]
        idx = npz[f"{pid}_idx"]
        nrm = npz[f"{pid}_nrm"] if sm["has_normals"] else None
        uv0 = npz[f"{pid}_uv0"] if sm["has_uv0"] else None

        tris = idx.reshape((-1, 3))
        # Filter degenerate triangles (where two indices match)
        valid = (tris[:, 0] != tris[:, 1]) & (tris[:, 1] != tris[:, 2]) & (tris[:, 0] != tris[:, 2])
        tris = tris[valid]
        if len(tris) == 0:
            continue

        mesh = bpy.data.meshes.new(f"{meta['name']}_{pid}")
        mesh.vertices.add(len(pos))
        mesh.vertices.foreach_set("co", pos.astype(np.float32).ravel())

        num_tris = len(tris)
        mesh.loops.add(num_tris * 3)
        mesh.loops.foreach_set("vertex_index", tris.astype(np.int32).ravel())

        mesh.polygons.add(num_tris)
        mesh.polygons.foreach_set("loop_start", np.arange(0, num_tris * 3, 3, dtype=np.int32))
        mesh.polygons.foreach_set("loop_total", np.full(num_tris, 3, dtype=np.int32))
        mesh.polygons.foreach_set("use_smooth", np.ones(num_tris, dtype=bool))

        mesh.update(calc_edges=True)

        if uv0 is not None:
            uv_layer = mesh.uv_layers.new(name="UVMap")
            # GTA V uses DirectX V-down UVs -> flip V (1.0 - v) for Blender/glTF
            uv_flipped = uv0.copy()
            uv_flipped[:, 1] = 1.0 - uv_flipped[:, 1]
            loop_uvs = uv_flipped[tris.ravel()]
            uv_layer.data.foreach_set("uv", loop_uvs.astype(np.float32).ravel())

        if nrm is not None:
            try:
                # Normalize normals before assigning
                norms = np.linalg.norm(nrm, axis=1, keepdims=True)
                norms[norms < 1e-6] = 1.0
                nrm_unit = (nrm / norms).astype(np.float32)
                mesh.normals_split_custom_set_from_vertices(nrm_unit)
            except Exception:
                pass

        sh_idx = sm["shader_idx"]
        if 0 <= sh_idx < len(materials):
            mesh.materials.append(materials[sh_idx])

        obj = bpy.data.objects.new(f"{meta['name']}_{pid}", mesh)
        obj.parent = parent_empty
        root_col.objects.link(obj)
        created_objs += 1

    # Export GLB (glTF automatically converts Blender Z-up -> glTF Y-up!)
    out_glb = Path(args.out_glb)
    out_glb.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=str(out_glb),
        export_format="GLB",
        export_yup=True,
        export_materials="EXPORT",
        export_texcoords=True,
        export_normals=True,
        export_tangents=False,
        export_apply=True,
        export_image_format=args.image_format,
        export_image_quality=85,
    )

    if args.out_blend:
        out_blend = Path(args.out_blend)
        out_blend.parent.mkdir(parents=True, exist_ok=True)
        bpy.ops.wm.save_as_mainfile(filepath=str(out_blend))

    if args.render_png:
        setup_render_scene(meta["bbox_min"], meta["bbox_max"], Path(args.render_png).resolve())

    print(
        f"CONVERTED {meta['name']}: objects={created_objs} materials={len(materials)} "
        f"glb={out_glb.stat().st_size / (1024*1024):.2f} MB missing_textures={len(missing_tex)}"
    )
    if missing_tex:
        print("  Missing textures:", sorted(missing_tex)[:20])


if __name__ == "__main__":
    main()
