"""Generate a 0.24 ratio decimated LOD1 GLB directly from starkmansion_exterior.glb for distant >165m rendering."""
from pathlib import Path
import bpy

ROOT = Path(r"c:\Users\Gauransh Bhatia\stark mansion")
SRC = ROOT / "starkverse" / "apps" / "mansion" / "public" / "models" / "exterior" / "starkmansion_exterior.glb"
OUT = ROOT / "starkverse" / "apps" / "mansion" / "public" / "models" / "lods" / "starkmansion_exterior_lod1.glb"

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(SRC))

before_tris = 0
after_tris = 0
for obj in list(bpy.data.objects):
    if obj.type != "MESH":
        continue
    before_tris += len(obj.data.polygons)
    mod = obj.modifiers.new(name="LODDecimate", type="DECIMATE")
    mod.ratio = 0.24
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=mod.name)
    after_tris += len(obj.data.polygons)

OUT.parent.mkdir(parents=True, exist_ok=True)
bpy.ops.export_scene.gltf(
    filepath=str(OUT),
    export_format="GLB",
    export_yup=True,
    export_materials="EXPORT",
    export_image_format="WEBP",
    export_image_quality=72,
)
print(f"LOD1 GENERATED: {before_tris:,d} -> {after_tris:,d} tris | size={OUT.stat().st_size/(1024*1024):.2f} MB")
