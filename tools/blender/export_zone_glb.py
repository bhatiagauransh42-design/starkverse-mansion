"""
Single-Process Headless Blender 4.2 Zone Assembler & WebP GLB Exporter.
Reads interior_zones_plan.json and exports all 7 deduplicated, multi-object zone GLBs
in one fast Blender run, preserving exact GTA V object names, hierarchies, PBR materials,
and sub-millimeter world coordinates anchored at Malibu sea level (Y=0 in glTF/Three.js).
"""

import argparse
import json
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Quaternion, Vector


def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    p = argparse.ArgumentParser()
    p.add_argument("--plan", required=True)
    p.add_argument("--out-dir", required=True)
    return p.parse_args(argv)


def build_tex_index(cache_dir: Path) -> dict[str, Path]:
    idx = {}
    for f in cache_dir.glob("*.png"):
        idx[f.stem.lower()] = f.resolve()
    return idx


def get_or_load_image(path: Path, colorspace: str):
    key = f"{path.name}__{colorspace}"
    if key in bpy.data.images:
        return bpy.data.images[key]
    img = bpy.data.images.load(str(path), check_existing=False)
    img.name = key
    try:
        img.colorspace_settings.name = colorspace
    except Exception:
        pass
    img.pack()
    return img


def get_or_build_material(arch: str, sh: dict, tex_index: dict[str, Path], mat_cache: dict):
    sname = sh.get("name", "default")
    textures = sh.get("textures", {})
    tex_list = sh.get("tex_list", [])
    params = sh.get("params", {})

    def resolve_tex(keys, fb=None):
        for k in keys:
            if k in textures:
                tn = textures[k]
                if tn.lower() in tex_index:
                    return tn, tex_index[tn.lower()]
        if fb is not None and fb < len(tex_list):
            tn = tex_list[fb]["texture"]
            if tn.lower() in tex_index:
                return tn, tex_index[tn.lower()]
        return None, None

    diff_name, diff_path = resolve_tex(["DiffuseSampler", "TextureSampler_layer0"], 0)
    bump_name, bump_path = resolve_tex(["BumpSampler", "BumpSampler_layer0"])
    spec_name, spec_path = resolve_tex(["SpecSampler"])

    # Deduplicate identical materials across props inside the same zone!
    sig = (sname, diff_name or "", bump_name or "", spec_name or "", sh.get("draw_bucket", 0))
    if sig in mat_cache:
        return mat_cache[sig]

    mat = bpy.data.materials.new(name=f"{sname}__{diff_name or arch}")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    is_alpha = (
        sh.get("draw_bucket", 0) in (1, 2, 3)
        or any(k in (sname + " " + (diff_name or "")).lower() for k in ["glass", "alpha", "cutout", "decal"])
    )

    if diff_path:
        tnode = nt.nodes.new("ShaderNodeTexImage")
        tnode.image = get_or_load_image(diff_path, "sRGB")
        nt.links.new(tnode.outputs["Color"], bsdf.inputs["Base Color"])
        if is_alpha and tnode.image.channels == 4:
            nt.links.new(tnode.outputs["Alpha"], bsdf.inputs["Alpha"])
            try:
                mat.surface_render_method = "BLENDED"
            except Exception:
                pass

    if bump_path:
        tnode = nt.nodes.new("ShaderNodeTexImage")
        tnode.image = get_or_load_image(bump_path, "Non-Color")
        nrm = nt.nodes.new("ShaderNodeNormalMap")
        bumpiness = params.get("bumpiness", [1.0])[0]
        nrm.inputs["Strength"].default_value = float(max(0.15, min(2.0, bumpiness)))
        nt.links.new(tnode.outputs["Color"], nrm.inputs["Color"])
        nt.links.new(nrm.outputs["Normal"], bsdf.inputs["Normal"])

    lname = (sname + " " + (diff_name or "") + " " + arch).lower()
    if spec_path:
        tnode = nt.nodes.new("ShaderNodeTexImage")
        tnode.image = get_or_load_image(spec_path, "Non-Color")
        mr = nt.nodes.new("ShaderNodeMapRange")
        mr.inputs["From Min"].default_value = 0.0
        mr.inputs["From Max"].default_value = 1.0
        mr.inputs["To Min"].default_value = 0.85
        mr.inputs["To Max"].default_value = 0.14
        nt.links.new(tnode.outputs["Color"], mr.inputs["Value"])
        nt.links.new(mr.outputs["Result"], bsdf.inputs["Roughness"])
        if any(k in lname for k in ["mk2", "mk3", "mk4", "mk5", "mk42", "iron", "gold", "chrome", "metal", "shield", "gauntlet", "scepter", "loki"]):
            bsdf.inputs["Metallic"].default_value = 0.82
    else:
        if any(k in lname for k in ["chrome", "mirror"]):
            bsdf.inputs["Metallic"].default_value = 0.95
            bsdf.inputs["Roughness"].default_value = 0.08
        elif any(k in lname for k in ["mk2", "mk3", "mk4", "mk5", "mk42", "metal", "steel", "gold", "titanium", "shield", "gauntlet"]):
            bsdf.inputs["Metallic"].default_value = 0.85
            bsdf.inputs["Roughness"].default_value = 0.24
        elif "glass" in lname:
            bsdf.inputs["Roughness"].default_value = 0.05
            bsdf.inputs["Alpha"].default_value = 0.28
            try:
                mat.surface_render_method = "BLENDED"
            except Exception:
                pass
        elif "marble" in lname or "tile" in lname:
            bsdf.inputs["Roughness"].default_value = 0.22
        elif "wood" in lname:
            bsdf.inputs["Roughness"].default_value = 0.48
        else:
            bsdf.inputs["Roughness"].default_value = 0.55

    if "emissive" in sname.lower() or "arc_reactor" in arch or "jarvis" in arch:
        if diff_path:
            tem = nt.nodes.new("ShaderNodeTexImage")
            tem.image = get_or_load_image(diff_path, "sRGB")
            nt.links.new(tem.outputs["Color"], bsdf.inputs["Emission Color"])
        else:
            bsdf.inputs["Emission Color"].default_value = (0.35, 0.85, 1.0, 1.0)
        em_mult = params.get("emissiveMultiplier", [1.8])[0]
        bsdf.inputs["Emission Strength"].default_value = float(max(0.8, min(5.0, em_mult)))

    mat_cache[sig] = mat
    return mat


def build_archetype_meshes(arch: str, raw_dir: Path, tex_index: dict[str, Path], mat_cache: dict):
    # Match case-insensitively in raw_dir
    matches = [p for p in raw_dir.glob("*.json") if p.stem.lower() == arch]
    if not matches:
        return []
    meta = json.loads(matches[0].read_text(encoding="utf-8"))
    npz = np.load(meta["npz_path"])
    mats = [get_or_build_material(arch, sh, tex_index, mat_cache) for sh in meta["shaders"]]

    meshes = []
    for sm in meta["submeshes"]:
        pid = sm["id"]
        pos = npz[f"{pid}_pos"]
        idx = npz[f"{pid}_idx"]
        nrm = npz[f"{pid}_nrm"] if sm["has_normals"] else None
        uv0 = npz[f"{pid}_uv0"] if sm["has_uv0"] else None

        tris = idx.reshape((-1, 3))
        valid = (tris[:, 0] != tris[:, 1]) & (tris[:, 1] != tris[:, 2]) & (tris[:, 0] != tris[:, 2])
        tris = tris[valid]
        if len(tris) == 0:
            continue

        mesh = bpy.data.meshes.new(f"{arch}_{pid}")
        mesh.vertices.add(len(pos))
        mesh.vertices.foreach_set("co", pos.astype(np.float32).ravel())

        ntris = len(tris)
        mesh.loops.add(ntris * 3)
        mesh.loops.foreach_set("vertex_index", tris.astype(np.int32).ravel())

        mesh.polygons.add(ntris)
        mesh.polygons.foreach_set("loop_start", np.arange(0, ntris * 3, 3, dtype=np.int32))
        mesh.polygons.foreach_set("loop_total", np.full(ntris, 3, dtype=np.int32))
        mesh.polygons.foreach_set("use_smooth", np.ones(ntris, dtype=bool))
        mesh.update(calc_edges=True)

        if uv0 is not None:
            uv_layer = mesh.uv_layers.new(name="UVMap")
            uvf = uv0.copy()
            uvf[:, 1] = 1.0 - uvf[:, 1]
            uv_layer.data.foreach_set("uv", uvf[tris.ravel()].astype(np.float32).ravel())

        if nrm is not None:
            try:
                norms = np.linalg.norm(nrm, axis=1, keepdims=True)
                norms[norms < 1e-6] = 1.0
                mesh.normals_split_custom_set_from_vertices((nrm / norms).astype(np.float32))
            except Exception:
                pass

        sh_idx = sm["shader_idx"]
        if 0 <= sh_idx < len(mats):
            mesh.materials.append(mats[sh_idx])
        meshes.append(mesh)
    return meshes


def main():
    args = parse_args()
    plan = json.loads(Path(args.plan).read_text(encoding="utf-8"))
    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    raw_dir = Path(plan["raw_dir"])
    ax, ay, az = plan["anchor_gta"]

    tex_1k = build_tex_index(Path(plan["tex_cache_1k"]))
    tex_2k = build_tex_index(Path(plan["tex_cache_2k"]))

    runtime_zones = []
    for zid, zinfo in plan["zones"].items():
        if zinfo["entity_count"] == 0:
            continue
        bpy.ops.wm.read_factory_settings(use_empty=True)
        root_col = bpy.context.scene.collection
        tex_idx = tex_2k if zinfo["tex_tier"] == "2k" else tex_1k

        mat_cache = {}
        arch_mesh_cache = {}

        zone_root = bpy.data.objects.new(zid, None)
        root_col.objects.link(zone_root)

        for ent in zinfo["entities"]:
            arch = ent["archetype"]
            if arch not in arch_mesh_cache:
                arch_mesh_cache[arch] = build_archetype_meshes(arch, raw_dir, tex_idx, mat_cache)
            meshes = arch_mesh_cache[arch]
            if not meshes:
                continue

            # Place in Blender Z-up centered at anchor_gta; export_yup=True converts to Three.js Y-up!
            gx, gy, gz = ent["gta_world_pos"]
            qx, qy, qz, qw = ent["gta_world_quat"]
            sx, sy, sz = ent["gta_scale"]

            ent_obj = bpy.data.objects.new(ent["id"], None)
            ent_obj.parent = zone_root
            ent_obj.location = (gx - ax, gy - ay, gz - az)
            ent_obj.rotation_mode = "QUATERNION"
            ent_obj.rotation_quaternion = Quaternion((qw, qx, qy, qz))
            ent_obj.scale = (sx, sy, sz)
            # Custom glTF extras for interaction system!
            ent_obj["archetype"] = arch
            ent_obj["kind"] = ent["kind"]
            root_col.objects.link(ent_obj)

            for mi, mesh in enumerate(meshes):
                mobj = bpy.data.objects.new(f"{ent['id']}_m{mi}", mesh)
                mobj.parent = ent_obj
                root_col.objects.link(mobj)

        out_glb = out_dir / zinfo["glb_filename"]
        bpy.ops.export_scene.gltf(
            filepath=str(out_glb),
            export_format="GLB",
            export_yup=True,
            export_materials="EXPORT",
            export_texcoords=True,
            export_normals=True,
            export_tangents=False,
            export_extras=True,
            export_image_format="WEBP",
            export_image_quality=88,
            export_draco_mesh_compression_enable=True,
            export_draco_mesh_compression_level=6,
            export_draco_position_quantization=14,
            export_draco_normal_quantization=10,
            export_draco_texcoord_quantization=12,
        )
        sz_mb = out_glb.stat().st_size / (1024 * 1024)
        print(f"EXPORTED ZONE {zid:26s}: entities={zinfo['entity_count']:3d} mats={len(mat_cache):3d} size={sz_mb:6.2f} MB")
        runtime_zones.append({
            "id": zid,
            "url": f"/models/interior/{zinfo['glb_filename']}",
            "entities": zinfo["entity_count"],
            "size_mb": round(sz_mb, 2),
        })

    runtime_manifest = {
        "zones": runtime_zones,
        "rooms": plan["rooms"],
    }
    (out_dir / "interior_runtime_manifest.json").write_text(json.dumps(runtime_manifest, indent=2), encoding="utf-8")
    print("ALL ZONES EXPORTED SUCCESSFULLY!")


if __name__ == "__main__":
    main()
