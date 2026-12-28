"""
GTA V RSC7 Texture Dictionary (.ytd and embedded .ydr TextureDictionary) Extractor & Decoder.
Extracts DDS textures and decodes them to lossless PNGs using Pillow + NumPy,
with automatic BC5/ATI2 normal-map Z-channel reconstruction.
"""

import io
import json
import struct
import sys
from pathlib import Path

import numpy as np
from PIL import Image

from rsc7_common import Rsc7Reader

# D3DFORMAT / FourCC constants used by GTA V PC grcTextureDX11
FMT_DXT1 = 0x31545844  # b'DXT1'
FMT_DXT3 = 0x33545844  # b'DXT3'
FMT_DXT5 = 0x35545844  # b'DXT5'
FMT_ATI1 = 0x31495441  # b'ATI1' (BC4)
FMT_ATI2 = 0x32495441  # b'ATI2' (BC5)
FMT_BC7  = 0x20374342  # b'BC7 '
FMT_A8R8G8B8 = 21
FMT_X8R8G8B8 = 22
FMT_A8B8G8R8 = 32
FMT_A8 = 28
FMT_L8 = 50
FMT_A1R5G5B5 = 25

FMT_NAMES = {
    FMT_DXT1: "DXT1",
    FMT_DXT3: "DXT3",
    FMT_DXT5: "DXT5",
    FMT_ATI1: "ATI1",
    FMT_ATI2: "ATI2",
    FMT_BC7: "BC7",
    FMT_A8R8G8B8: "A8R8G8B8",
    FMT_X8R8G8B8: "X8R8G8B8",
    FMT_A8B8G8R8: "A8B8G8R8",
    FMT_A8: "A8",
    FMT_L8: "L8",
    FMT_A1R5G5B5: "A1R5G5B5",
}


def compute_mip0_size(width: int, height: int, fmt: int) -> int:
    bw = max(1, (width + 3) // 4)
    bh = max(1, (height + 3) // 4)
    if fmt in (FMT_DXT1, FMT_ATI1):
        return bw * bh * 8
    elif fmt in (FMT_DXT3, FMT_DXT5, FMT_ATI2, FMT_BC7):
        return bw * bh * 16
    elif fmt in (FMT_A8R8G8B8, FMT_X8R8G8B8, FMT_A8B8G8R8):
        return width * height * 4
    elif fmt in (FMT_A8, FMT_L8):
        return width * height
    elif fmt == FMT_A1R5G5B5:
        return width * height * 2
    return width * height * 4


def build_dds_bytes(width: int, height: int, fmt: int, pixel_data: bytes) -> bytes:
    """Build a valid single-mip DDS file buffer for Pillow decoding."""
    DDSD_CAPS = 0x1
    DDSD_HEIGHT = 0x2
    DDSD_WIDTH = 0x4
    DDSD_PIXELFORMAT = 0x1000
    DDSD_LINEARSIZE = 0x80000
    DDSCAPS_TEXTURE = 0x1000
    DDPF_FOURCC = 0x4
    DDPF_RGB = 0x40
    DDPF_ALPHAPIXELS = 0x1

    flags = DDSD_CAPS | DDSD_HEIGHT | DDSD_WIDTH | DDSD_PIXELFORMAT | DDSD_LINEARSIZE
    pitch = len(pixel_data)

    if fmt in (FMT_DXT1, FMT_DXT3, FMT_DXT5, FMT_ATI1, FMT_ATI2):
        pf = struct.pack("<II4sIIIII", 32, DDPF_FOURCC, struct.pack("<I", fmt), 0, 0, 0, 0, 0)
        hdr = struct.pack(
            "<4sIIIIIII44s32sIIIII",
            b"DDS ", 124, flags, height, width, pitch, 0, 1,
            b"\x00" * 44, pf, DDSCAPS_TEXTURE, 0, 0, 0, 0
        )
        return hdr + pixel_data
    elif fmt == FMT_BC7:
        # DX10 extended header with DXGI_FORMAT_BC7_UNORM (98)
        pf = struct.pack("<II4sIIIII", 32, DDPF_FOURCC, b"DX10", 0, 0, 0, 0, 0)
        hdr = struct.pack(
            "<4sIIIIIII44s32sIIIII",
            b"DDS ", 124, flags, height, width, pitch, 0, 1,
            b"\x00" * 44, pf, DDSCAPS_TEXTURE, 0, 0, 0, 0
        )
        dx10 = struct.pack("<IIIII", 98, 3, 0, 1, 0)
        return hdr + dx10 + pixel_data
    elif fmt in (FMT_A8R8G8B8, FMT_X8R8G8B8, FMT_A8B8G8R8):
        pf_flags = DDPF_RGB | (DDPF_ALPHAPIXELS if fmt != FMT_X8R8G8B8 else 0)
        if fmt == FMT_A8B8G8R8:
            rm, gm, bm, am = 0x000000FF, 0x0000FF00, 0x00FF0000, 0xFF000000
        else:
            rm, gm, bm, am = 0x00FF0000, 0x0000FF00, 0x000000FF, 0xFF000000
        pf = struct.pack("<II4sIIIII", 32, pf_flags, b"\x00\x00\x00\x00", 32, rm, gm, bm, am)
        hdr = struct.pack(
            "<4sIIIIIII44s32sIIIII",
            b"DDS ", 124, DDSD_CAPS | DDSD_HEIGHT | DDSD_WIDTH | DDSD_PIXELFORMAT,
            height, width, width * 4, 0, 1,
            b"\x00" * 44, pf, DDSCAPS_TEXTURE, 0, 0, 0, 0
        )
        return hdr + pixel_data
    return b""


def decode_texture_to_pil(width: int, height: int, fmt: int, pixel_data: bytes, name: str = "") -> Image.Image:
    if fmt == FMT_A8 or fmt == FMT_L8:
        arr = np.frombuffer(pixel_data[: width * height], dtype=np.uint8).reshape((height, width))
        return Image.fromarray(arr, mode="L").convert("RGBA")

    dds_bytes = build_dds_bytes(width, height, fmt, pixel_data)
    if not dds_bytes:
        raise ValueError(f"Unsupported texture format {hex(fmt)} for {name}")

    img = Image.open(io.BytesIO(dds_bytes))
    img.load()

    # For ATI2 / BC5 normal maps, reconstruct Z channel: z = sqrt(max(0, 1 - x^2 - y^2))
    if fmt == FMT_ATI2:
        rgb = np.array(img.convert("RGB"), dtype=np.float32)
        nx = (rgb[:, :, 0] / 255.0) * 2.0 - 1.0
        ny = (rgb[:, :, 1] / 255.0) * 2.0 - 1.0
        nz = np.sqrt(np.clip(1.0 - nx * nx - ny * ny, 0.0, 1.0))
        out = np.zeros_like(rgb, dtype=np.uint8)
        out[:, :, 0] = np.clip((nx * 0.5 + 0.5) * 255.0, 0, 255).astype(np.uint8)
        out[:, :, 1] = np.clip((ny * 0.5 + 0.5) * 255.0, 0, 255).astype(np.uint8)
        out[:, :, 2] = np.clip((nz * 0.5 + 0.5) * 255.0, 0, 255).astype(np.uint8)
        return Image.fromarray(out, mode="RGB")

    return img


def extract_texture_dict(reader: Rsc7Reader, dict_offset: int, out_dir: Path, save_dds: bool = False) -> list[dict]:
    """Extract all textures from a pgDictionary<grcTextureDX11> at dict_offset."""
    out_dir.mkdir(parents=True, exist_ok=True)
    tex_list_ptr = reader.ptr(dict_offset + 0x30)
    tex_count = reader.u16(dict_offset + 0x38)

    results = []
    if tex_list_ptr is None or tex_count == 0:
        return results

    for i in range(tex_count):
        tex_off = reader.ptr(tex_list_ptr + i * 8)
        if tex_off is None:
            continue
        name = reader.cstr_ptr(tex_off + 0x28)
        width = reader.u16(tex_off + 0x50)
        height = reader.u16(tex_off + 0x52)
        depth = reader.u16(tex_off + 0x54)
        stride = reader.u16(tex_off + 0x56)
        fmt = reader.u32(tex_off + 0x58)
        levels = reader.u8(tex_off + 0x5C)
        data_off = reader.ptr(tex_off + 0x70)

        mip0_sz = compute_mip0_size(width, height, fmt)
        fmt_name = FMT_NAMES.get(fmt, hex(fmt))
        safe_name = "".join(c if c.isalnum() or c in ("_", "-", ".") else "_" for c in name) or f"tex_{i}"

        entry = {
            "name": name,
            "safe_name": safe_name,
            "width": width,
            "height": height,
            "levels": levels,
            "format": fmt_name,
            "status": "ok",
            "png_path": None,
        }

        if data_off is None or data_off + mip0_sz > len(reader.buf):
            entry["status"] = f"error: data out of bounds (off={data_off}, sz={mip0_sz}, buf={len(reader.buf)})"
            results.append(entry)
            continue

        pixel_data = reader.buf[data_off : data_off + mip0_sz]
        if save_dds:
            dds = build_dds_bytes(width, height, fmt, pixel_data)
            if dds:
                (out_dir / f"{safe_name}.dds").write_bytes(dds)

        try:
            img = decode_texture_to_pil(width, height, fmt, pixel_data, name)
            png_path = out_dir / f"{safe_name}.png"
            img.save(png_path, format="PNG")
            entry["png_path"] = str(png_path)
            entry["mode"] = img.mode
        except Exception as e:
            entry["status"] = f"decode_error: {e}"

        results.append(entry)

    return results


def main():
    if len(sys.argv) < 3:
        print("Usage: python rsc7_ytd.py <input.ytd> <output_dir>")
        sys.exit(1)

    in_path = Path(sys.argv[1])
    out_dir = Path(sys.argv[2])
    reader = Rsc7Reader(in_path)
    results = extract_texture_dict(reader, 0, out_dir)
    ok = sum(1 for r in results if r["status"] == "ok")
    err = [r for r in results if r["status"] != "ok"]
    print(f"{in_path.name}: {ok}/{len(results)} textures decoded to PNG ({len(err)} errors)")
    for e in err[:10]:
        print("  ERR:", e["name"], e["format"], e["status"])
    (out_dir / "_manifest.json").write_text(json.dumps(results, indent=2), encoding="utf-8")


if __name__ == "__main__":
    main()
