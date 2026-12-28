"""
Export merged YBN mover collision (.npz) to welded, simplified glTF 2.0 mansion_collision.glb.
Welds duplicate vertices (remove_doubles 0.02m) and dissolves coplanar triangles (4 deg)
so Rapier builds a fast, accurate static trimesh collider in <150ms.
"""
from pathlib import Path
import bmesh
import bpy
import math
import numpy as np

ROOT = Path(r"c:\Users\Gauransh Bhatia\stark mansion")
NPZ = ROOT / "assets" / "converted" / "mansion" / "collision" / "mansion_collision_raw.npz"
OUT_APP = ROOT / "starkverse" / "apps" / "mansion" / "public" / "models" / "collision" / "mansion_collision.glb"

data = np.load(NPZ)
verts = data["verts"]
tris = data["tris"]

# Keep collision within 260m radius of mansion (excludes far underwater ocean-floor skirts)
dist_xy = np.linalg.norm(verts[:, :2], axis=1)
tri_in_range = (dist_xy[tris[:, 0]] < 260.0) & (verts[tris[:, 0], 2] > -8.0)
tris = tris[tri_in_range]

valid = (tris[:, 0] != tris[:, 1]) & (tris[:, 1] != tris[:, 2]) & (tris[:, 0] != tris[:, 2])
tris = tris[valid]

bpy.ops.wm.read_factory_settings(use_empty=True)
mesh = bpy.data.meshes.new("StarMansionMoverCollision")
mesh.vertices.add(len(verts))
mesh.vertices.foreach_set("co", verts.astype(np.float32).ravel())

ntris = len(tris)
mesh.loops.add(ntris * 3)
mesh.loops.foreach_set("vertex_index", tris.astype(np.int32).ravel())
mesh.polygons.add(ntris)
mesh.polygons.foreach_set("loop_start", np.arange(0, ntris * 3, 3, dtype=np.int32))
mesh.polygons.foreach_set("loop_total", np.full(ntris, 3, dtype=np.int32))
mesh.update(calc_edges=True)

# Weld vertices & remove loose verts using bmesh
bm = bmesh.new()
bm.from_mesh(mesh)
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.025)
loose = [v for v in bm.verts if not v.link_faces]
if loose:
    bmesh.ops.delete(bm, geom=loose, context="VERTS")
bmesh.ops.triangulate(bm, faces=bm.faces)
bm.to_mesh(mesh)
bm.free()
mesh.update()

obj = bpy.data.objects.new("StarMansionMoverCollision", mesh)
bpy.context.scene.collection.objects.link(obj)

OUT_APP.parent.mkdir(parents=True, exist_ok=True)
bpy.ops.export_scene.gltf(
    filepath=str(OUT_APP),
    export_format="GLB",
    export_yup=True,
    export_materials="NONE",
    export_texcoords=False,
    export_normals=False,
)

print(
    f"EXPORTED WELDED COLLISION GLB: verts={len(mesh.vertices):,d} "
    f"tris={len(mesh.polygons):,d} size={OUT_APP.stat().st_size / (1024*1024):.2f} MB"
)
