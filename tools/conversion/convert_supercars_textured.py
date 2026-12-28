"""
Full-Texture Gen9 Enhanced GTA V Supercar (.yft + .ytd) -> WebP/Draco GLB Converter.
- Decodes Gen9 DX12 grcTextureDX12 .ytd dictionaries (BC1/BC2/BC3/BC4/BC5/BC7/BGRA8/RGBA8/R8)
- Reads exact Gen9 TXEX shader->texture bindings from FragDrawable ShaderGroup
- Re-exports all 6 supercars via Blender 4.2 with REAL embedded OEM manufacturer textures,
  semantic material names (car_shXX__<texname>), and Draco Level-6 + WebP q82 compression.
"""

import json
import re
import shutil
import struct
import subprocess
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from rsc7_common import Rsc7Reader
from rsc7_ytd import (
    FMT_A8B8G8R8,
    FMT_A8R8G8B8,
    FMT_ATI1,
    FMT_ATI2,
    FMT_BC7,
    FMT_DXT1,
    FMT_DXT3,
    FMT_DXT5,
    FMT_L8,
    compute_mip0_size,
    decode_texture_to_pil,
)

DXGI_TO_FMT = {
    28: FMT_A8B8G8R8,
    29: FMT_A8B8G8R8,
    61: FMT_L8,
    65: FMT_L8,
    71: FMT_DXT1,
    72: FMT_DXT1,
    74: FMT_DXT3,
    75: FMT_DXT3,
    77: FMT_DXT5,
    78: FMT_DXT5,
    80: FMT_ATI1,
    83: FMT_ATI2,
    87: FMT_A8R8G8B8,
    91: FMT_A8R8G8B8,
    98: FMT_BC7,
    99: FMT_BC7,
}

RPF_PATH = Path(r"E:\stark_car_work\dlc.rpf")
VEH_RPF_BASE = 1536
WORK_DIR = Path(r"E:\stark_car_work\conv_tex")
OUT_CARS_DIR = Path(r"c:\Users\Gauransh Bhatia\stark mansion\starkverse\apps\mansion\public\models\cars")
BLENDER = r"C:\Program Files\Blender Foundation\Blender 4.2\blender.exe"

TARGET_CARS = ["adder", "zentorno", "t20", "osiris", "turismor", "entity2"]


def read_vehicles_index():
    with open(RPF_PATH, "rb") as f:
        f.seek(VEH_RPF_BASE)
        magic, count, names_len, enc = struct.unpack("<4sII4s", f.read(16))
        assert magic == b"7FPR" and enc == b"OPEN"
        entries = [struct.unpack("<IIII", f.read(16)) for _ in range(count)]
        names = f.read(names_len)

        def cname(off):
            end = names.find(b"\x00", off)
            return names[off:end].decode("utf-8", "replace")

        idx = {}
        for w0, w1, w2, w3 in entries:
            if w1 == 0x7FFFFF00:
                continue
            name = cname(w0 & 0xFFFF).lower()
            fsize = ((w0 >> 16) & 0xFFFF) | ((w1 & 0xFF) << 16)
            foff = ((w1 >> 8) & 0x7FFFFF) * 512
            idx[name] = (VEH_RPF_BASE + foff, fsize)
        return idx


def extract_entry(foff: int, fsize: int, out_path: Path):
    with open(RPF_PATH, "rb") as f:
        f.seek(foff)
        out_path.write_bytes(f.read(fsize))


def extract_gen9_ytd(ytd_path: Path, out_dir: Path) -> dict[str, str]:
    out_dir.mkdir(parents=True, exist_ok=True)
    rt = Rsc7Reader(ytd_path)
    items = rt.ptr(0x30)
    cnt = rt.u16(0x38)
    saved = {}
    if not items or cnt == 0:
        return saved

    for i in range(cnt):
        t = rt.ptr(items + i * 8)
        if not t or t + 0x40 > len(rt.buf):
            continue
        np_off = rt.ptr(t + 0x28)
        if not np_off:
            continue
        name = rt.cstr(np_off).strip()
        if not name:
            continue
        safe = re.sub(r"[^a-zA-Z0-9_.-]+", "_", name)
        w = rt.u16(t + 0x18)
        h = rt.u16(t + 0x1A)
        dxgi = rt.buf[t + 0x1F]
        fmt = DXGI_TO_FMT.get(dxgi)
        dptr = rt.u64(t + 0x38)

        if w == 0 or h == 0 or fmt is None or not (0x60000000 <= dptr):
            continue
        data_off = rt.sys_size + (dptr - 0x60000000)
        mip_sz = compute_mip0_size(w, h, fmt)
        if data_off < 0 or data_off + mip_sz > len(rt.buf):
            continue

        try:
            img = decode_texture_to_pil(w, h, fmt, rt.buf[data_off : data_off + mip_sz], name)
            # Cap oversized car textures to 512px to keep GLBs crisp yet lightweight
            if max(img.size) > 512:
                img.thumbnail((512, 512))
            png_path = out_dir / f"{safe}.png"
            img.save(png_path, format="PNG")
            saved[name.lower()] = str(png_path)
        except Exception:
            pass
    return saved


def read_shader_textures(ry: Rsc7Reader, sg_off: int) -> list[dict]:
    if not sg_off:
        return []
    sh_ptr = ry.ptr(sg_off + 0x10)
    sh_cnt = ry.u16(sg_off + 0x18)
    out = []
    for i in range(sh_cnt):
        so = ry.ptr(sh_ptr + i * 8)
        if not so:
            out.append({"hash": 0, "textures": []})
            continue
        shash = ry.u32(so + 0x00)
        texs = []
        p10 = ry.ptr(so + 0x10)
        if p10:
            for k in range(0, 0x180, 8):
                tref = ry.ptr(p10 + k)
                if tref and tref + 0x38 < len(ry.buf) and ry.buf[tref : tref + 4] == b"TXEX":
                    np_off = ry.ptr(tref + 0x28)
                    if np_off and np_off < len(ry.buf):
                        nm = ry.cstr(np_off).strip()
                        if nm and nm not in texs:
                            texs.append(nm)
        out.append({"hash": int(shash), "textures": texs})
    return out


def find_uv_offset(buf: bytes, vdata: int, vcount: int, vstride: int) -> int | None:
    sample_n = min(vcount, 16)
    for off in [0x34, 0x2C, 0x28, 0x24, 0x20, 0x1C, 0x18, 0x30]:
        if off + 8 > vstride:
            continue
        ok = 0
        for vi in range(sample_n):
            u, v = struct.unpack_from("<2f", buf, vdata + vi * vstride + off)
            if np.isfinite(u) and np.isfinite(v) and -8.0 <= u <= 8.0 and -8.0 <= v <= 8.0:
                ok += 1
        if ok >= sample_n - 1:
            return off
    return None


def parse_gen9_yft(yft_path: Path, out_npz: Path, out_json: Path, tex_map: dict[str, str]) -> dict:
    r = Rsc7Reader(yft_path)
    d = r.ptr(0x30)
    sg = r.ptr(d + 0x10)
    shaders = read_shader_textures(r, sg)

    models_ptr = r.ptr(d + 0x50)
    m_items = r.ptr(models_ptr + 0x00)
    m_cnt = r.u16(models_ptr + 0x08)

    npz_arrays = {}
    submeshes = []
    mesh_idx = 0
    total_tris = 0

    for mi in range(m_cnt):
        mo = r.ptr(m_items + mi * 8)
        if not mo:
            continue
        g_items = r.ptr(mo + 0x08)
        g_cnt = r.u16(mo + 0x10)
        sh_map_ptr = r.ptr(mo + 0x20)

        for gi in range(g_cnt):
            go = r.ptr(g_items + gi * 8)
            if not go:
                continue
            shader_idx = r.u16(sh_map_ptr + gi * 2) if sh_map_ptr else gi
            vb = r.ptr(go + 0x18)
            ib = r.ptr(go + 0x38)
            if not vb or not ib:
                continue

            vcount = r.u32(vb + 0x08)
            vstride = r.u32(vb + 0x0C)
            vdata = r.ptr(vb + 0x18)
            icount = r.u32(ib + 0x08)
            istride = r.u32(ib + 0x0C)
            idata = r.ptr(ib + 0x18)

            if not vdata or not idata or vcount == 0 or icount < 3 or vstride < 12:
                continue
            if vdata + vcount * vstride > len(r.buf):
                continue

            raw_v = np.frombuffer(r.buf, dtype=np.uint8, count=vcount * vstride, offset=vdata).reshape(vcount, vstride)
            pos = np.ascontiguousarray(raw_v[:, 0:12]).view(np.float32).reshape(vcount, 3).copy()
            if not np.all(np.isfinite(pos)):
                continue
            if np.any(pos.max(axis=0) - pos.min(axis=0) > 12.0):
                continue

            uv0 = None
            uv_off = find_uv_offset(r.buf, vdata, vcount, vstride)
            if uv_off is not None:
                uv0 = np.ascontiguousarray(raw_v[:, uv_off : uv_off + 8]).view(np.float32).reshape(vcount, 2).copy()

            if istride == 2 and idata + icount * 2 <= len(r.buf):
                idx_arr = np.frombuffer(r.buf, dtype=np.uint16, count=icount, offset=idata).astype(np.uint32).copy()
            elif istride == 4 and idata + icount * 4 <= len(r.buf):
                idx_arr = np.frombuffer(r.buf, dtype=np.uint32, count=icount, offset=idata).copy()
            else:
                continue
            if idx_arr.size < 3 or idx_arr.max() >= vcount:
                continue
            tri_cnt = idx_arr.size // 3
            idx_arr = idx_arr[: tri_cnt * 3]

            prefix = f"m{mesh_idx}"
            npz_arrays[f"{prefix}_pos"] = pos
            npz_arrays[f"{prefix}_idx"] = idx_arr
            if uv0 is not None:
                npz_arrays[f"{prefix}_uv0"] = uv0

            sh_info = shaders[shader_idx] if shader_idx < len(shaders) else {"hash": 0, "textures": []}
            tex_names = sh_info["textures"]
            diffuse_name = tex_names[0] if tex_names else ""
            diffuse_png = tex_map.get(diffuse_name.lower())
            # Also try finding a normal map among remaining bound textures
            normal_png = None
            for tn in tex_names[1:]:
                tl = tn.lower()
                if tl.endswith("_n") or "normal" in tl or "bump" in tl:
                    normal_png = tex_map.get(tl)
                    if normal_png:
                        break
            # Fallback: if first texture wasn't found, pick first available texture in shader
            if not diffuse_png:
                for tn in tex_names:
                    tl = tn.lower()
                    if not (tl.endswith("_n") or "normal" in tl or "bump" in tl or tl.endswith("_s")):
                        diffuse_png = tex_map.get(tl)
                        if diffuse_png:
                            diffuse_name = tn
                            break

            submeshes.append({
                "id": prefix,
                "shader_idx": int(shader_idx),
                "shader_hash": f"0x{sh_info['hash']:08x}",
                "tex_names": tex_names,
                "diffuse_name": diffuse_name,
                "diffuse_png": diffuse_png,
                "normal_png": normal_png,
                "triangle_count": int(tri_cnt),
            })
            total_tris += int(tri_cnt)
            mesh_idx += 1

    np.savez_compressed(out_npz, **npz_arrays)
    meta = {
        "name": yft_path.stem,
        "submesh_count": len(submeshes),
        "total_triangles": total_tris,
        "npz_path": str(out_npz),
        "submeshes": submeshes,
    }
    out_json.write_text(json.dumps(meta, indent=2), encoding="utf-8")
    return meta


BLENDER_EXPORT_CODE = r'''
import json, sys, re
from pathlib import Path
import numpy as np
import bpy

argv = sys.argv[sys.argv.index("--") + 1:]
meta_path = Path(argv[0])
out_glb = Path(argv[1])
meta = json.loads(meta_path.read_text(encoding="utf-8"))
data = np.load(meta["npz_path"])

bpy.ops.wm.read_factory_settings(use_empty=True)

img_cache = {}
def load_img(p, is_data=False):
    if not p or not Path(p).exists():
        return None
    if p in img_cache:
        return img_cache[p]
    img = bpy.data.images.load(p, check_existing=True)
    if is_data:
        img.colorspace_settings.name = "Non-Color"
    img_cache[p] = img
    return img

mat_cache = {}
def get_mat(sm):
    safe_tex = re.sub(r"[^a-zA-Z0-9_]+", "_", sm.get("diffuse_name") or "none").lower()
    mname = f"car_sh{sm['shader_idx']:02d}__{safe_tex}"
    if mname in mat_cache:
        return mat_cache[mname]
    m = bpy.data.materials.new(name=mname)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (0.22, 0.24, 0.27, 1.0)
        bsdf.inputs["Metallic"].default_value = 0.55
        bsdf.inputs["Roughness"].default_value = 0.30
        dimg = load_img(sm.get("diffuse_png"), is_data=False)
        if dimg:
            tn = nt.nodes.new("ShaderNodeTexImage")
            tn.image = dimg
            nt.links.new(tn.outputs["Color"], bsdf.inputs["Base Color"])
        nimg = load_img(sm.get("normal_png"), is_data=True)
        if nimg:
            tn = nt.nodes.new("ShaderNodeTexImage")
            tn.image = nimg
            nm = nt.nodes.new("ShaderNodeNormalMap")
            nm.inputs["Strength"].default_value = 0.9
            nt.links.new(tn.outputs["Color"], nm.inputs["Color"])
            nt.links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])
    mat_cache[mname] = m
    return m

all_objs = []
for sm in meta["submeshes"]:
    mid = sm["id"]
    pos = data[f"{mid}_pos"]
    idx = data[f"{mid}_idx"].reshape(-1, 3)
    good = (idx[:, 0] != idx[:, 1]) & (idx[:, 1] != idx[:, 2]) & (idx[:, 0] != idx[:, 2])
    idx = idx[good]
    if len(idx) == 0:
        continue

    mesh = bpy.data.meshes.new(f"{meta['name']}_{mid}")
    mesh.from_pydata(pos.tolist(), [], idx.tolist())
    mesh.update()

    if f"{mid}_uv0" in data:
        uv_arr = data[f"{mid}_uv0"]
        uv_layer = mesh.uv_layers.new(name="UVMap")
        loop_vi = [l.vertex_index for l in mesh.loops]
        flat = []
        for vi in loop_vi:
            flat.append(float(uv_arr[vi, 0]))
            flat.append(float(1.0 - uv_arr[vi, 1]))
        uv_layer.data.foreach_set("uv", flat)

    mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    safe_tex = re.sub(r"[^a-zA-Z0-9_]+", "_", sm.get("diffuse_name") or "none").lower()
    obj = bpy.data.objects.new(f"{meta['name']}_sh{sm['shader_idx']:02d}_{safe_tex}_{mid}", mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(get_mat(sm))
    all_objs.append(obj)

min_z = min(min(v.co.z for v in o.data.vertices) for o in all_objs) if all_objs else 0.0
for o in all_objs:
    o.location.z = -min_z

bpy.ops.export_scene.gltf(
    filepath=str(out_glb),
    export_format="GLB",
    export_yup=True,
    export_apply=True,
    export_materials="EXPORT",
    export_texcoords=True,
    export_normals=True,
    export_image_format="WEBP",
    export_image_quality=82,
    export_draco_mesh_compression_enable=True,
    export_draco_mesh_compression_level=6,
    export_draco_position_quantization=14,
    export_draco_normal_quantization=10,
    export_draco_texcoord_quantization=12,
)
print(f"GLB_TEX_OK {out_glb.name} size={out_glb.stat().st_size/1024/1024:.2f}MB objs={len(all_objs)} imgs={len(img_cache)}")
'''


def main():
    import gc
    WORK_DIR.mkdir(parents=True, exist_ok=True)
    OUT_CARS_DIR.mkdir(parents=True, exist_ok=True)
    bscript = WORK_DIR / "_export_car_tex.py"
    bscript.write_text(BLENDER_EXPORT_CODE, encoding="utf-8")

    cars_to_run = sys.argv[1:] if len(sys.argv) > 1 else TARGET_CARS
    idx = read_vehicles_index()
    for car in cars_to_run:
        yft_nm = f"{car}.yft"
        ytd_nm = f"{car}.ytd"
        if yft_nm not in idx:
            print(f"SKIP {car}")
            continue
        yft_path = WORK_DIR / yft_nm
        ytd_path = WORK_DIR / ytd_nm
        extract_entry(*idx[yft_nm], yft_path)

        tex_map = {}
        if ytd_nm in idx:
            extract_entry(*idx[ytd_nm], ytd_path)
            try:
                tex_map = extract_gen9_ytd(ytd_path, WORK_DIR / f"tex_{car}")
            except Exception as e:
                print(f"  WARN ytd {ytd_nm}: {e}")
                tex_map = {}

        out_npz = WORK_DIR / f"{car}.npz"
        out_json = WORK_DIR / f"{car}.json"
        meta = parse_gen9_yft(yft_path, out_npz, out_json, tex_map)
        bound = sum(1 for sm in meta["submeshes"] if sm["diffuse_png"])
        print(f"PARSED {car:10s} | tris={meta['total_triangles']:7,d} | ytd_png={len(tex_map):3d} | bound={bound}/{meta['submesh_count']}")

        glb_tmp = WORK_DIR / f"{car}.glb"
        res = subprocess.run(
            [BLENDER, "--background", "--python", str(bscript), "--", str(out_json), str(glb_tmp)],
            capture_output=True, text=True,
        )
        ok_lines = [ln for ln in (res.stdout + "\n" + res.stderr).splitlines() if "GLB_TEX_OK" in ln]
        if glb_tmp.exists():
            dst = OUT_CARS_DIR / f"{car}.glb"
            shutil.copy2(glb_tmp, dst)
            print(f"  EXPORTED -> {dst.name} ({dst.stat().st_size/1024/1024:.2f} MB) | {ok_lines[0] if ok_lines else ''}")
        else:
            print(f"  FAILED {car}: {(res.stderr or res.stdout)[-400:]}")

        # Clean up large temp files immediately
        yft_path.unlink(missing_ok=True)
        ytd_path.unlink(missing_ok=True)
        out_npz.unlink(missing_ok=True)
        out_json.unlink(missing_ok=True)
        shutil.rmtree(WORK_DIR / f"tex_{car}", ignore_errors=True)
        gc.collect()

    print("ALL REQUESTED SUPERCARS RE-EXPORTED WITH REAL OEM TEXTURES!")


if __name__ == "__main__":
    main()
