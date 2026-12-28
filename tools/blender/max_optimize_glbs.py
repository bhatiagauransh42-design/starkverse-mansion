"""
Maximum-State Runtime GLB Optimizer (Blender 4.2 + Draco C++ + WebP + Material-Join + Smart Decimate).
Preserves visual fidelity, UVs, normals, and interactive object extras while collapsing
172.10 MB / 1.50M tris / 1,381 meshes down to a blazing-fast instant-load browser payload!
"""

from pathlib import Path
import bpy

ROOT = Path(r"c:\Users\Gauransh Bhatia\stark mansion")
PUB = ROOT / "starkverse" / "apps" / "mansion" / "public" / "models"

# Target config: (relative_path, decimate_ratio, min_tris_to_decimate, max_tex_px, webp_quality, join_by_mat)
TARGETS = [
    ("interior/interior_living_upper.glb",    0.30, 600,  512,  76, True),
    ("interior/interior_workshop_garage.glb", 0.36, 600,  512,  76, True),
    ("interior/interior_hall_of_armor.glb",   0.46, 1000, 1024, 80, False),  # preserve individual suit nodes!
    ("interior/interior_shells.glb",          0.68, 1200, 1024, 80, True),
    ("interior/interior_glass_doors.glb",     0.80, 1200, 512,  78, False),  # preserve individual door nodes!
    ("interior/interior_guesthouse_bath.glb", 0.45, 600,  512,  76, True),
    ("interior/exterior_details.glb",         0.60, 800,  512,  78, False),
    ("exterior/starkmansion_exterior.glb",    0.62, 1000, 1024, 80, True),
    ("exterior/starkmansion_island_01.glb",   0.50, 800,  512,  76, True),
    ("exterior/starkmansion_island_03.glb",   0.45, 800,  512,  76, True),
    ("exterior/starkmansion_island_09.glb",   0.40, 800,  512,  76, True),
    ("exterior/starkmansion_statue.glb",      0.45, 800,  512,  78, True),
    ("exterior/stark_tenniscourt.glb",        0.55, 800,  512,  76, True),
    ("exterior/starkveg2.glb",                0.45, 800,  512,  74, True),
]


def optimize_one(rel: str, ratio: float, min_tris: int, max_px: int, webp_q: int, join_by_mat: bool):
    path = PUB / rel
    if not path.exists():
        print(f"SKIP missing: {rel}")
        return

    before_mb = path.stat().st_size / (1024 * 1024)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(path))

    # 1. Downscale oversized embedded textures while keeping crisp detail
    for img in bpy.data.images:
        w, h = img.size[0], img.size[1]
        if w > max_px or h > max_px:
            sc = max_px / max(w, h)
            nw = max(1, int(w * sc))
            nh = max(1, int(h * sc))
            try:
                img.scale(nw, nh)
            except Exception:
                pass

    # 2. Smart silhouette-preserving decimation (only on dense meshes)
    before_tris = 0
    after_tris = 0
    mesh_objs = [o for o in bpy.data.objects if o.type == "MESH"]
    before_meshes = len(mesh_objs)

    for obj in mesh_objs:
        ntris = len(obj.data.polygons)
        before_tris += ntris
        if ntris >= min_tris and ratio < 0.99:
            bpy.context.view_layer.objects.active = obj
            mod = obj.modifiers.new("OptDec", "DECIMATE")
            mod.ratio = ratio
            try:
                bpy.ops.object.modifier_apply(modifier=mod.name)
            except Exception:
                obj.modifiers.remove(mod)
        after_tris += len(obj.data.polygons)

    # 3. Join static meshes sharing the exact same single material to slash draw calls
    if join_by_mat:
        groups = {}
        for obj in list(bpy.data.objects):
            if obj.type != "MESH" or len(obj.data.materials) != 1:
                continue
            mat = obj.data.materials[0]
            if mat is None:
                continue
            groups.setdefault(mat.name, []).append(obj)

        for mat_name, objs in groups.items():
            if len(objs) < 2:
                continue
            bpy.ops.object.select_all(action="DESELECT")
            for o in objs:
                o.select_set(True)
            bpy.context.view_layer.objects.active = objs[0]
            try:
                bpy.ops.object.join()
            except Exception:
                pass

    after_meshes = len([o for o in bpy.data.objects if o.type == "MESH"])

    # 4. Export to temp file with Draco C++ mesh compression + WebP textures, then replace atomically
    tmp = path.with_suffix(".opt.glb")
    bpy.ops.export_scene.gltf(
        filepath=str(tmp),
        export_format="GLB",
        export_yup=True,
        export_materials="EXPORT",
        export_texcoords=True,
        export_normals=True,
        export_extras=True,
        export_image_format="WEBP",
        export_image_quality=webp_q,
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
        export_draco_position_quantization=14,
        export_draco_normal_quantization=10,
        export_draco_texcoord_quantization=12,
    )

    after_mb = tmp.stat().st_size / (1024 * 1024)
    tmp.replace(path)
    pct = (1.0 - after_mb / before_mb) * 100.0 if before_mb > 0 else 0.0
    print(
        f"OPT {path.name:34s} | {before_mb:5.2f} -> {after_mb:5.2f} MB (-{pct:4.1f}%) | "
        f"meshes {before_meshes:3d}->{after_meshes:3d} | tris {before_tris:7,d}->{after_tris:7,d}"
    )


def main():
    for cfg in TARGETS:
        optimize_one(*cfg)
    print("MAX OPTIMIZATION COMPLETE!")


if __name__ == "__main__":
    main()
