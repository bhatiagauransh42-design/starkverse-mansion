"""
GTA V RSC7 Drawable (.ydr) Geometry, Shader & Embedded Texture Parser.
Extracts meshes (vertices, normals, UVs, vertex colors, indices), shader/texture
bindings, and embedded textures into a clean intermediate (.json + .npz) package
for Blender 4.2 PBR material reconstruction and GLB export.
"""

import json
import struct
import sys
from pathlib import Path

import numpy as np

from rsc7_common import Rsc7Reader
from rsc7_ytd import extract_texture_dict


def joaat(s: str) -> int:
    """GTA V Jenkins one-at-a-time lowercase hash."""
    h = 0
    for ch in s.lower().encode("ascii", errors="ignore"):
        h = (h + ch) & 0xFFFFFFFF
        h = (h + ((h << 10) & 0xFFFFFFFF)) & 0xFFFFFFFF
        h ^= (h >> 6)
    h = (h + ((h << 3) & 0xFFFFFFFF)) & 0xFFFFFFFF
    h ^= (h >> 11)
    h = (h + ((h << 15) & 0xFFFFFFFF)) & 0xFFFFFFFF
    return h


KNOWN_SHADERS = [
    "default", "default_tnt", "default_spec", "default_detail",
    "normal", "normal_spec", "normal_spec_detail", "normal_spec_tnt",
    "normal_spec_pxm", "normal_spec_reflect", "normal_spec_reflect_decal",
    "normal_spec_reflect_emissivenight", "normal_spec_alpha", "normal_spec_decal",
    "normal_detail", "normal_tnt", "normal_alpha", "normal_cutout", "normal_decal",
    "normal_reflect", "normal_reflect_alpha", "normal_reflect_decal",
    "spec", "spec_tnt", "spec_alpha", "spec_decal", "spec_reflect", "spec_reflect_alpha",
    "spec_reflect_decal", "spec_const",
    "glass", "glass_pv", "glass_pv_env", "glass_env", "glass_spec", "glass_reflect",
    "glass_normal_spec_reflect", "glass_emissive", "glass_emissivenight", "glass_displacement",
    "emissive", "emissive_speclum", "emissive_tnt", "emissive_alpha", "emissive_additive_alpha",
    "emissivenight", "emissivenight_geomnightonly", "emissivestrong", "emissivestrong_alpha",
    "decal", "decal_tnt", "decal_normal_only", "decal_spec_only", "decal_amb_only",
    "decal_dirt", "decal_glue", "decal_shadow_only",
    "cutout", "cutout_tnt", "cutout_hard", "cutout_fence", "cutout_fence_normal",
    "mirror_default", "mirror_crack", "reflect", "reflect_alpha", "reflect_decal",
    "water_river", "water_riverocean", "water_shallow", "water_fountain", "water_poolenv",
    "trees", "trees_normal", "trees_normal_spec", "trees_normal_diffspec", "trees_lod", "trees_lod2",
    "terrain_cb_w_4lyr", "terrain_cb_w_4lyr_2tex", "terrain_cb_w_4lyr_spec",
    "cable", "wire", "cloth_default", "alpha", "default_alpha",
]
SHADER_HASH_MAP = {joaat(n): n for n in KNOWN_SHADERS}
# Also map .sps filenames
for _n in KNOWN_SHADERS:
    SHADER_HASH_MAP[joaat(_n + ".sps")] = _n

KNOWN_PARAMS = [
    "DiffuseSampler", "DiffuseSampler2", "BumpSampler", "SpecSampler",
    "DetailSampler", "EnvironmentSampler", "EnvironmentSampler2",
    "FlowSampler", "FogSampler", "FoamSampler", "HeightSampler",
    "TextureSampler_layer0", "TextureSampler_layer1", "TextureSampler_layer2", "TextureSampler_layer3",
    "BumpSampler_layer0", "BumpSampler_layer1", "BumpSampler_layer2", "BumpSampler_layer3",
    "matMaterialColorScale", "bumpiness", "specularIntensityMult", "specularFalloffMult",
    "specularFresnel", "specMapIntMask", "emissiveMultiplier", "reflectivity",
    "envEffScale", "envEffColorModCpvAdd", "hardAlphaBlend", "useTessellation",
    "wetnessMultiplier", "globalAnimUV0", "globalAnimUV1",
]
PARAM_HASH_MAP = {joaat(n): n for n in KNOWN_PARAMS}


# Vertex attribute type sizes (4-bit nibble in VertexDeclaration.Types)
# Based on GTA V Rage VertexComponentType:
# 0=Float16_2(4), 1=Float16_4(8), 2=Float(4), 3=Float2(8), 4=Float3(12), 5=Float2(8)?
# Wait: verified in starkmansion_exterior.ydr:
#   types = 0x7755555555996996, flags = 0x59 (bits 0,3,4,6), stride = 36:
#   bit 0 (Pos) = 6 -> 12 bytes (Float3)
#   bit 3 (Normal) = 6 -> 12 bytes (Float3)
#   bit 4 (Colour0) = 9 -> 4 bytes (RGBA8)
#   bit 6 (TexCoord0) = 5 -> 8 bytes (Float2)
#   bit 14/15 (Tangent) = 7 -> 16 bytes (Float4)
VTYPE_INFO = {
    0:  (2,  "h1"),   # Half1 (rare)
    1:  (4,  "h2"),   # Half2
    2:  (6,  "h3"),   # Half3
    3:  (8,  "h4"),   # Half4
    4:  (4,  "f1"),   # Float1
    5:  (8,  "f2"),   # Float2
    6:  (12, "f3"),   # Float3
    7:  (16, "f4"),   # Float4
    8:  (4,  "u4"),   # UByte4
    9:  (4,  "c4"),   # Color (RGBA8)
    10: (4,  "dec3n"),# Dec3N / packed normal
    11: (4,  "s2"),   # Short2
    12: (8,  "s4"),   # Short4
    13: (4,  "u2"),   # UShort2
    14: (8,  "u4s"),  # UShort4
    15: (4,  "c4"),   # Color / fallback
}

# Bit index -> semantic name in GTA V FVF
FVF_SEMANTICS = {
    0: "POSITION",
    1: "BLENDWEIGHT",
    2: "BLENDINDICES",
    3: "NORMAL",
    4: "COLOR0",
    5: "COLOR1",
    6: "TEXCOORD0",
    7: "TEXCOORD1",
    8: "TEXCOORD2",
    9: "TEXCOORD3",
    10: "TEXCOORD4",
    11: "TEXCOORD5",
    12: "TEXCOORD6",
    13: "TEXCOORD7",
    14: "TANGENT0",
    15: "TANGENT1",
}


def decode_vertex_buffer(buf: bytes, data_off: int, vcount: int, stride: int, fvf_flags: int, fvf_types: int) -> dict:
    """Decode a GTA V vertex buffer into numpy arrays (positions, normals, uv0, uv1, color0)."""
    raw = np.frombuffer(buf, dtype=np.uint8, count=vcount * stride, offset=data_off).reshape((vcount, stride))
    attrs = {}
    cur_off = 0
    for bit in range(16):
        if not (fvf_flags & (1 << bit)):
            continue
        tcode = (fvf_types >> (bit * 4)) & 0xF
        sz, fmt = VTYPE_INFO.get(tcode, (4, "u4"))
        sem = FVF_SEMANTICS.get(bit, f"ATTR{bit}")
        if cur_off + sz > stride:
            break
        sl = np.ascontiguousarray(raw[:, cur_off : cur_off + sz])
        if fmt == "f3":
            attrs[sem] = sl.view("<f4").reshape((vcount, 3)).astype(np.float32)
        elif fmt == "f2":
            attrs[sem] = sl.view("<f4").reshape((vcount, 2)).astype(np.float32)
        elif fmt == "f4":
            attrs[sem] = sl.view("<f4").reshape((vcount, 4)).astype(np.float32)
        elif fmt == "h2":
            attrs[sem] = sl.view("<f2").reshape((vcount, 2)).astype(np.float32)
        elif fmt == "h4":
            attrs[sem] = sl.view("<f2").reshape((vcount, 4)).astype(np.float32)
        elif fmt == "c4":
            attrs[sem] = sl.astype(np.float32) / 255.0
        cur_off += sz
    return attrs


def parse_shaders(reader: Rsc7Reader, sg_off: int) -> list[dict]:
    sh_arr = reader.ptr(sg_off + 0x10)
    sh_cnt = reader.u16(sg_off + 0x18)
    shaders = []
    if sh_arr is None or sh_cnt == 0:
        return shaders

    for i in range(sh_cnt):
        sh = reader.ptr(sh_arr + i * 8)
        if sh is None:
            shaders.append({"index": i, "name": "default", "textures": {}, "params": {}})
            continue
        params_ptr = reader.ptr(sh + 0x00)
        name_hash = reader.u32(sh + 0x08)
        param_cnt = reader.u8(sh + 0x10)
        draw_bucket = reader.u8(sh + 0x20)
        params_data_sz = reader.u16(sh + 0x14)
        file_hash = reader.u32(sh + 0x18)

        shader_name = SHADER_HASH_MAP.get(file_hash) or SHADER_HASH_MAP.get(name_hash) or f"shader_{file_hash:08x}"
        textures = {}
        tex_list = []
        float_params = {}

        if params_ptr is not None and param_cnt > 0:
            # Parameter name hashes live at params_ptr + params_data_sz
            hashes_off = params_ptr + params_data_sz
            for p in range(param_cnt):
                po = params_ptr + p * 16
                dt = reader.u8(po)
                reg = reader.u8(po + 1)
                dp = reader.ptr(po + 8)
                phash = reader.u32(hashes_off + p * 4) if (hashes_off + (p + 1) * 4 <= len(reader.buf)) else 0
                pname = PARAM_HASH_MAP.get(phash, f"param_{phash:08x}")

                if dt == 0:
                    if dp is not None:
                        tname = reader.cstr_ptr(dp + 0x28)
                        if tname:
                            textures[pname] = tname
                            tex_list.append({"param": pname, "reg": reg, "texture": tname})
                elif dt == 1 and dp is not None and dp + 16 <= len(reader.buf):
                    vals = list(reader.vec4(dp))
                    float_params[pname] = vals

        shaders.append({
            "index": i,
            "name": shader_name,
            "name_hash": f"0x{name_hash:08x}",
            "file_hash": f"0x{file_hash:08x}",
            "draw_bucket": draw_bucket,
            "textures": textures,
            "tex_list": tex_list,
            "params": float_params,
        })
    return shaders


def parse_ydr(ydr_path: Path, out_dir: Path, embedded_tex_dir: Path | None = None) -> dict:
    reader = Rsc7Reader(ydr_path)
    out_dir.mkdir(parents=True, exist_ok=True)

    drawable_name = reader.cstr_ptr(0xA8) or ydr_path.stem
    bbox_min = list(reader.vec3(0x30))
    bbox_max = list(reader.vec3(0x40))

    sg_off = reader.ptr(0x10)
    shaders = []
    embedded_textures = []
    if sg_off is not None:
        shaders = parse_shaders(reader, sg_off)
        emb_td = reader.ptr(sg_off + 0x08)
        if emb_td is not None:
            tdir = embedded_tex_dir or (out_dir / f"{ydr_path.stem}_embedded_textures")
            embedded_textures = extract_texture_dict(reader, emb_td, tdir)

    # Parse High-LOD models (0x50), fallback to Med (0x58) if High is null
    models_ptr = reader.ptr(0x50) or reader.ptr(0x58)
    submeshes = []
    npz_arrays = {}

    if models_ptr is not None:
        m_items = reader.ptr(models_ptr + 0x00)
        m_cnt = reader.u16(models_ptr + 0x08)
        mesh_idx = 0
        for mi in range(m_cnt):
            m_off = reader.ptr(m_items + mi * 8)
            if m_off is None:
                continue
            g_items = reader.ptr(m_off + 0x08)
            g_cnt = reader.u16(m_off + 0x10)
            sh_map_ptr = reader.ptr(m_off + 0x20)

            for gi in range(g_cnt):
                g_off = reader.ptr(g_items + gi * 8)
                if g_off is None:
                    continue
                shader_idx = reader.u16(sh_map_ptr + gi * 2) if sh_map_ptr is not None else 0
                vb_off = reader.ptr(g_off + 0x18)
                ib_off = reader.ptr(g_off + 0x38)
                if vb_off is None or ib_off is None:
                    continue

                vstride = reader.u16(vb_off + 0x08)
                vcount = reader.u32(vb_off + 0x18)
                vdata_off = reader.ptr(vb_off + 0x20)
                vdecl_off = reader.ptr(vb_off + 0x30)

                icount = reader.u32(ib_off + 0x08)
                idata_off = reader.ptr(ib_off + 0x10)

                if vdata_off is None or idata_off is None or vdecl_off is None or vcount == 0 or icount == 0:
                    continue

                fvf_flags = reader.u32(vdecl_off + 0x00)
                fvf_types = reader.u64(vdecl_off + 0x08)

                attrs = decode_vertex_buffer(reader.buf, vdata_off, vcount, vstride, fvf_flags, fvf_types)
                if "POSITION" not in attrs:
                    continue

                indices = np.frombuffer(reader.buf, dtype=np.uint16, count=icount, offset=idata_off).copy()

                prefix = f"m{mesh_idx}"
                npz_arrays[f"{prefix}_pos"] = attrs["POSITION"]
                npz_arrays[f"{prefix}_idx"] = indices
                if "NORMAL" in attrs:
                    npz_arrays[f"{prefix}_nrm"] = attrs["NORMAL"]
                if "TEXCOORD0" in attrs:
                    npz_arrays[f"{prefix}_uv0"] = attrs["TEXCOORD0"]
                if "TEXCOORD1" in attrs:
                    npz_arrays[f"{prefix}_uv1"] = attrs["TEXCOORD1"]
                if "COLOR0" in attrs:
                    npz_arrays[f"{prefix}_col0"] = attrs["COLOR0"]

                submeshes.append({
                    "id": prefix,
                    "model_idx": mi,
                    "geom_idx": gi,
                    "shader_idx": shader_idx,
                    "vertex_count": int(vcount),
                    "triangle_count": int(icount // 3),
                    "has_normals": "NORMAL" in attrs,
                    "has_uv0": "TEXCOORD0" in attrs,
                    "has_uv1": "TEXCOORD1" in attrs,
                    "has_color0": "COLOR0" in attrs,
                })
                mesh_idx += 1

    npz_path = out_dir / f"{ydr_path.stem}.npz"
    np.savez_compressed(npz_path, **npz_arrays)

    meta = {
        "source": str(ydr_path),
        "name": drawable_name,
        "bbox_min": bbox_min,
        "bbox_max": bbox_max,
        "shader_count": len(shaders),
        "submesh_count": len(submeshes),
        "total_vertices": sum(s["vertex_count"] for s in submeshes),
        "total_triangles": sum(s["triangle_count"] for s in submeshes),
        "embedded_texture_count": len(embedded_textures),
        "embedded_textures_dir": str(embedded_tex_dir or (out_dir / f"{ydr_path.stem}_embedded_textures")) if embedded_textures else None,
        "npz_path": str(npz_path),
        "shaders": shaders,
        "submeshes": submeshes,
    }
    json_path = out_dir / f"{ydr_path.stem}.json"
    json_path.write_text(json.dumps(meta, indent=2), encoding="utf-8")
    return meta


def main():
    if len(sys.argv) < 3:
        print("Usage: python rsc7_ydr.py <input.ydr> <output_dir> [embedded_tex_dir]")
        sys.exit(1)
    in_path = Path(sys.argv[1])
    out_dir = Path(sys.argv[2])
    emb_dir = Path(sys.argv[3]) if len(sys.argv) > 3 else None
    meta = parse_ydr(in_path, out_dir, emb_dir)
    print(
        f"{in_path.name}: name={meta['name']!r} submeshes={meta['submesh_count']} "
        f"verts={meta['total_vertices']:,} tris={meta['total_triangles']:,} "
        f"shaders={meta['shader_count']} embedded_tex={meta['embedded_texture_count']}"
    )


if __name__ == "__main__":
    main()
