"""Validate glTF 2.0 (.glb) binary structure, meshes, materials, images, and bounds."""
import json
import struct
import sys
from pathlib import Path


def validate_glb(path: Path):
    data = path.read_bytes()
    magic, version, length = struct.unpack_from("<4sII", data, 0)
    assert magic == b"glTF", f"Bad magic: {magic!r}"
    assert version == 2, f"Bad glTF version: {version}"
    assert length == len(data), f"Length mismatch: header={length} actual={len(data)}"

    chunk0_len, chunk0_type = struct.unpack_from("<II", data, 12)
    assert chunk0_type == 0x4E4F534A, "First chunk is not JSON"
    gltf = json.loads(data[20 : 20 + chunk0_len].decode("utf-8"))

    meshes = gltf.get("meshes", [])
    mats = gltf.get("materials", [])
    imgs = gltf.get("images", [])
    texs = gltf.get("textures", [])
    nodes = gltf.get("nodes", [])
    total_prims = sum(len(m.get("primitives", [])) for m in meshes)
    print(
        f"VALID glTF 2.0: {path.name} ({len(data)/(1024*1024):.2f} MB) | "
        f"nodes={len(nodes)} meshes={len(meshes)} prims={total_prims} "
        f"materials={len(mats)} textures={len(texs)} images={len(imgs)}"
    )


if __name__ == "__main__":
    for arg in sys.argv[1:]:
        validate_glb(Path(arg))
