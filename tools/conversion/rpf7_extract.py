"""
RPF7 (GTA V) Unencrypted ('OPEN') Archive Inspector & Extractor.
Only reads archives with encryption == b'OPEN' (0x4E45504F).
Never attempts to decrypt or bypass encrypted archives.
"""

import os
import sys
import struct
import zlib
import json
from pathlib import Path

RPF7_MAGIC = b"7FPR"
RPF7_OPEN = b"OPEN"


def read_cstring(buf: bytes, offset: int) -> str:
    end = buf.find(b"\x00", offset)
    if end == -1:
        return buf[offset:].decode("utf-8", errors="replace")
    return buf[offset:end].decode("utf-8", errors="replace")


def parse_rpf7(data: bytes, archive_name: str = "root"):
    """Parse an unencrypted RPF7 buffer and return its tree of entries."""
    if len(data) < 16:
        raise ValueError(f"{archive_name}: file too small for RPF7 header")

    magic, entry_count, names_len, enc = struct.unpack_from("<4sII4s", data, 0)
    if magic != RPF7_MAGIC:
        raise ValueError(f"{archive_name}: invalid magic {magic!r}")
    if enc != RPF7_OPEN:
        return {
            "archive": archive_name,
            "encrypted": True,
            "encryption_tag": enc.hex(),
            "entry_count": entry_count,
            "entries": [],
        }

    entries_offset = 16
    names_offset = 16 + entry_count * 16
    names_buf = data[names_offset : names_offset + names_len]

    raw_entries = []
    for i in range(entry_count):
        off = entries_offset + i * 16
        # Read as 4 uint32s
        w0, w1, w2, w3 = struct.unpack_from("<IIII", data, off)
        raw_entries.append((w0, w1, w2, w3))

    parsed = []

    def walk(idx: int, parent_path: str):
        w0, w1, w2, w3 = raw_entries[idx]
        name_off = w0 & 0xFFFF
        name = read_cstring(names_buf, name_off)
        # Directory check: w1 == 0x7FFFFF00 (specifically bits in w1: 0x7FFFFF00)
        if w1 == 0x7FFFFF00:
            dir_path = f"{parent_path}/{name}" if parent_path else name
            first_child = w2
            child_count = w3
            parsed.append({
                "type": "directory",
                "path": dir_path,
                "name": name,
                "child_count": child_count,
            })
            for c in range(first_child, first_child + child_count):
                walk(c, dir_path)
            return

        # Check if Resource Entry (bit 31 of w1 is set) vs Binary Entry
        is_resource = (w1 & 0x80000000) != 0
        file_path = f"{parent_path}/{name}" if parent_path else name

        if is_resource:
            # Resource entry (RSC7):
            # name_offset: 16 bits (w0 & 0xFFFF)
            # size (compressed/on-disk): 24 bits: ((w0 >> 16) & 0xFFFF) | ((w1 & 0xFF) << 16)
            # offset (in 512-byte sectors): (w1 >> 8) & 0x7FFFFF
            # system_flags: w2
            # graphics_flags: w3
            # Wait: check standard RPF7 resource layout:
            # Byte 0-1: name_offset (uint16)
            # Byte 2-4: file_size (24-bit uint)
            # Byte 5-7: file_offset (24-bit uint, bit 23 is 1 -> resource flag, so mask 0x7FFFFF)
            # Byte 8-11: system_flags (uint32)
            # Byte 12-15: graphics_flags (uint32)
            raw_bytes = struct.pack("<IIII", w0, w1, w2, w3)
            file_size = raw_bytes[2] | (raw_bytes[3] << 8) | (raw_bytes[4] << 16)
            file_offset_sectors = (raw_bytes[5] | (raw_bytes[6] << 8) | (raw_bytes[7] << 16)) & 0x7FFFFF
            file_offset = file_offset_sectors * 512
            sys_flags = w2
            gfx_flags = w3

            # Compute virtual & physical sizes for RSC7 header reconstruction
            def calc_size(flags: int) -> int:
                s0 = ((flags >> 27) & 0x1) << 0
                s1 = ((flags >> 26) & 0x1) << 1
                s2 = ((flags >> 25) & 0x1) << 2
                s3 = ((flags >> 24) & 0x1) << 3
                s4 = ((flags >> 17) & 0x7F) << 4
                s5 = ((flags >> 11) & 0x3F) << 5
                s6 = ((flags >> 7) & 0xF) << 6
                s7 = ((flags >> 5) & 0x3) << 7
                s8 = ((flags >> 4) & 0x1) << 8
                base = 0x2000 << (flags & 0xF)
                return base * (s0 + s1 + s2 + s3 + s4 + s5 + s6 + s7 + s8)

            sys_size = calc_size(sys_flags)
            gfx_size = calc_size(gfx_flags)

            # In RPF7, if file_size == 0xFFFFFF, actual size is stored in first 16 bytes of resource?
            # Actually standard RPF7 resource files have RSC7 header inside or prepended.
            # Let's check the first 4 bytes at file_offset!
            payload = data[file_offset : file_offset + file_size]
            has_rsc7_hdr = payload[:4] == b"RSC7"

            parsed.append({
                "type": "resource",
                "path": file_path,
                "name": name,
                "offset": file_offset,
                "disk_size": file_size,
                "sys_flags": sys_flags,
                "gfx_flags": gfx_flags,
                "sys_size": sys_size,
                "gfx_size": gfx_size,
                "has_rsc7_hdr": has_rsc7_hdr,
            })
        else:
            # Binary entry:
            # Byte 0-1: name_offset (uint16)
            # Byte 2-4: file_size (compressed size, 24-bit; 0 means uncompressed -> use real_size)
            # Byte 5-7: file_offset (24-bit sectors * 512)
            # Byte 8-11: real_size (uncompressed size)
            # Byte 12-15: encryption_type (0 = none, 1 = encrypted)
            raw_bytes = struct.pack("<IIII", w0, w1, w2, w3)
            comp_size = raw_bytes[2] | (raw_bytes[3] << 8) | (raw_bytes[4] << 16)
            file_offset_sectors = (raw_bytes[5] | (raw_bytes[6] << 8) | (raw_bytes[7] << 16)) & 0x7FFFFF
            file_offset = file_offset_sectors * 512
            real_size = w2
            enc_type = w3

            parsed.append({
                "type": "binary",
                "path": file_path,
                "name": name,
                "offset": file_offset,
                "comp_size": comp_size,
                "real_size": real_size,
                "enc_type": enc_type,
            })

    if entry_count > 0:
        walk(0, "")

    return {
        "archive": archive_name,
        "encrypted": False,
        "encryption_tag": "OPEN",
        "entry_count": entry_count,
        "entries": parsed,
    }


def extract_entry_bytes(rpf_data: bytes, entry: dict) -> bytes:
    if entry["type"] == "binary":
        if entry["enc_type"] != 0:
            raise PermissionError(f"Binary entry {entry['path']} is encrypted (enc_type={entry['enc_type']})")
        off = entry["offset"]
        if entry["comp_size"] == 0:
            return rpf_data[off : off + entry["real_size"]]
        else:
            comp = rpf_data[off : off + entry["comp_size"]]
            # RPF7 binary entries use raw deflate (-15)
            return zlib.decompress(comp, -15)
    elif entry["type"] == "resource":
        off = entry["offset"]
        size = entry["disk_size"]
        if size == 0xFFFFFF:
            # Extended size stored in first 16 bytes of resource in RPF7
            ext_hdr = rpf_data[off : off + 16]
            size = (ext_hdr[2] << 24) | (ext_hdr[5] << 16) | (ext_hdr[14] << 8) | ext_hdr[7]
            # The actual compressed stream starts after the 16-byte extended header
            raw = rpf_data[off + 16 : off + size]
        else:
            raw = rpf_data[off : off + size]
            if raw[:4] == b"RSC7":
                return raw
            # Standard RPF7 resource entries in OPEN RPFs store a 16-byte header at off
            # Wait: check if raw[:4] == b'RSC7'; if not, check whether raw starts directly with deflate
        if raw[:4] == b"RSC7":
            return raw
        sys_f = entry["sys_flags"]
        gfx_f = entry["gfx_flags"]
        version = (((sys_f >> 28) & 0xF) << 4) | ((gfx_f >> 28) & 0xF)
        hdr = struct.pack("<4sIII", b"RSC7", version, sys_f, gfx_f)
        return hdr + raw
    return b""


def extract_rpf_recursive(rpf_bytes: bytes, out_dir: Path, archive_label: str, inventory: list):
    info = parse_rpf7(rpf_bytes, archive_label)
    if info["encrypted"]:
        inventory.append({
            "archive": archive_label,
            "path": archive_label,
            "type": "encrypted_rpf",
            "encryption_tag": info["encryption_tag"],
            "size": len(rpf_bytes),
        })
        return

    for e in info["entries"]:
        if e["type"] == "directory":
            continue
        rel_path = e["path"].lstrip("/")
        target = out_dir / rel_path
        target.parent.mkdir(parents=True, exist_ok=True)

        data = extract_entry_bytes(rpf_bytes, e)
        ext = Path(e["name"]).suffix.lower()

        if ext == ".rpf" and data[:4] == RPF7_MAGIC:
            # Save the nested .rpf info and recurse into a folder named <stem>_rpf
            nested_dir = target.parent / (target.stem + "_rpf")
            inventory.append({
                "archive": archive_label,
                "path": rel_path,
                "name": e["name"],
                "ext": ext,
                "type": "nested_rpf",
                "size": len(data),
            })
            extract_rpf_recursive(data, nested_dir, f"{archive_label}::{rel_path}", inventory)
        else:
            target.write_bytes(data)
            inventory.append({
                "archive": archive_label,
                "path": rel_path,
                "extracted_path": str(target),
                "name": e["name"],
                "ext": ext,
                "type": e["type"],
                "size": len(data),
                "sys_size": e.get("sys_size", 0),
                "gfx_size": e.get("gfx_size", 0),
            })


def main():
    if len(sys.argv) < 3:
        print("Usage: python rpf7_extract.py <input.rpf> <output_dir> [inventory_json]")
        sys.exit(1)

    in_path = Path(sys.argv[1])
    out_dir = Path(sys.argv[2])
    inv_path = Path(sys.argv[3]) if len(sys.argv) > 3 else None

    rpf_bytes = in_path.read_bytes()
    inventory = []
    extract_rpf_recursive(rpf_bytes, out_dir, in_path.name, inventory)

    print(f"Total entries processed: {len(inventory)}")
    by_ext = {}
    for item in inventory:
        ext = item.get("ext", item["type"])
        by_ext.setdefault(ext, [0, 0])
        by_ext[ext][0] += 1
        by_ext[ext][1] += item.get("size", 0)

    print("\nBreakdown by extension:")
    for ext, (cnt, sz) in sorted(by_ext.items(), key=lambda kv: -kv[1][1]):
        print(f"  {ext:12s} : {cnt:4d} files  ({sz / (1024*1024):8.2f} MB)")

    if inv_path:
        inv_path.parent.mkdir(parents=True, exist_ok=True)
        inv_path.write_text(json.dumps(inventory, indent=2), encoding="utf-8")
        print(f"\nInventory written to {inv_path}")


if __name__ == "__main__":
    main()
