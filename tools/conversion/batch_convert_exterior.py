"""
Milestone 3 Batch Exterior & Malibu Island Converter.
Parses all exterior, island, pool, railing, and exterior prop YDRs placed by
starkmansion_exterior_01_strm.ymap + starkmansion_exterior_02_critical.ymap +
starkmansion_exterior_pool.ymap, converts each unique YDR to a WebP-compressed GLB
via Blender 4.2, and emits exterior_scene_manifest.json with exact Three.js Y-up transforms.
"""

import json
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from rsc7_ydr import parse_ydr

ROOT = Path(r"c:\Users\Gauransh Bhatia\stark mansion")
DLC_DIR = ROOT / "assets" / "source" / "star-mansion-2.0.1a" / "extracted" / "dlc_unpacked"
TEX_ROOT = ROOT / "assets" / "converted" / "mansion" / "textures"
RAW_OUT = ROOT / "assets" / "converted" / "mansion" / "exterior" / "raw"
GLB_OUT = ROOT / "assets" / "converted" / "mansion" / "exports" / "exterior"
YMAP_JSON = ROOT / "assets" / "converted" / "mansion" / "exports" / "ymap_placements.json"
BLENDER = r"C:\Program Files\Blender Foundation\Blender 4.2\blender.exe"
BLENDER_SCRIPT = ROOT / "tools" / "blender" / "import_ydr_to_glb.py"

# World anchor in GTA V Z-up meters: mansion exterior XY, sea level Z=0
ANCHOR_GTA = (-3348.26001, 1783.46997, 0.0)


def gta_to_three_pos(pos: list[float]) -> list[float]:
    gx = pos[0] - ANCHOR_GTA[0]
    gy = pos[1] - ANCHOR_GTA[1]
    gz = pos[2] - ANCHOR_GTA[2]
    return [round(gx, 4), round(gz, 4), round(-gy, 4)]


def gta_entity_to_three_quat(rot: list[float], is_mlo: bool = False) -> list[float]:
    qx, qy, qz, qw = rot
    if not is_mlo:
        # GTA V CEntityDef stores inverse quaternion
        qx, qy, qz = -qx, -qy, -qz
    # Z-up -> Y-up (-90 deg X conjugation): (x, y, z, w) -> (x, z, -y, w)
    return [round(qx, 6), round(qz, 6), round(-qy, 6), round(qw, 6)]


def build_ydr_index() -> dict[str, Path]:
    idx = {}
    for f in DLC_DIR.rglob("*.ydr"):
        idx[f.stem.lower()] = f
    return idx


def main():
    RAW_OUT.mkdir(parents=True, exist_ok=True)
    GLB_OUT.mkdir(parents=True, exist_ok=True)

    ydr_index = build_ydr_index()
    ymaps = json.loads(YMAP_JSON.read_text(encoding="utf-8"))

    # Collect all exterior entities from exterior_01_strm (main architecture + island 01..09)
    # and custom exterior props from exterior_02_critical (railings, chairs, bushes, etc.)
    instances = []
    source_ymaps = ["starkmansion_exterior_01_strm", "starkmansion_exterior_02_critical"]
    for yk in source_ymaps:
        for e in ymaps.get(yk, {}).get("entities", []):
            arch = str(e.get("archetypeName", "")).lower()
            if not arch or arch.startswith("0x") or arch not in ydr_index:
                continue
            # Skip smoke emitter billboard if any
            if arch == "starksmoke":
                continue
            pos = e.get("position", [0, 0, 0])
            rot = e.get("rotation", [0, 0, 0, 1])
            sxy = float(e.get("scaleXY", 1.0) or 1.0)
            sz = float(e.get("scaleZ", 1.0) or 1.0)
            instances.append({
                "archetype": arch,
                "source_ymap": yk,
                "position": gta_to_three_pos(pos),
                "quaternion": gta_entity_to_three_quat(rot, is_mlo=False),
                "scale": [round(sxy, 4), round(sz, 4), round(sxy, 4)],
            })

    # Add exterior pool shell & water from starkmansion_exterior_pool MLO
    pool_ents = ymaps.get("starkmansion_exterior_pool", {}).get("entities", [])
    if pool_ents:
        pe = pool_ents[0]
        ppos = gta_to_three_pos(pe["position"])
        pquat = gta_entity_to_three_quat(pe["rotation"], is_mlo=True)
        for pa in ["stark_exterior_pool_shell", "stark_exterior_pool_water"]:
            if pa in ydr_index:
                instances.append({
                    "archetype": pa,
                    "source_ymap": "starkmansion_exterior_pool",
                    "position": ppos,
                    "quaternion": pquat,
                    "scale": [1.0, 1.0, 1.0],
                })

    unique_archs = sorted({inst["archetype"] for inst in instances})
    print(f"Found {len(instances)} exterior instances across {len(unique_archs)} unique YDR archetypes:")
    print(" ", ", ".join(unique_archs))

    # Build texture search path list (all unpacked YTD folders)
    all_tex_dirs = [str(d) for d in sorted(TEX_ROOT.iterdir()) if d.is_dir() and not d.name.endswith("_embedded")]

    converted_info = {}
    for arch in unique_archs:
        ydr_path = ydr_index[arch]
        glb_path = GLB_OUT / f"{arch}.glb"
        emb_dir = TEX_ROOT / f"{arch}_embedded"
        meta = parse_ydr(ydr_path, RAW_OUT, emb_dir)
        meta_json = RAW_OUT / f"{ydr_path.stem}.json"

        tex_dirs = ([str(emb_dir)] if emb_dir.exists() else []) + all_tex_dirs
        cmd = [
            BLENDER, "--background", "--python", str(BLENDER_SCRIPT), "--",
            "--meta", str(meta_json),
            "--tex-dirs", ";".join(tex_dirs),
            "--out-glb", str(glb_path),
            "--image-format", "WEBP",
        ]
        res = subprocess.run(cmd, capture_output=True, text=True)
        ok_line = [ln for ln in (res.stdout + "\n" + res.stderr).splitlines() if "CONVERTED" in ln]
        sz_mb = glb_path.stat().st_size / (1024 * 1024) if glb_path.exists() else 0.0
        print(f"  [{arch:30s}] tris={meta['total_triangles']:6d} glb={sz_mb:5.2f} MB | {ok_line[0] if ok_line else 'ERR'}")
        converted_info[arch] = {
            "glb": f"/models/exterior/{arch}.glb",
            "triangles": meta["total_triangles"],
            "vertices": meta["total_vertices"],
            "glb_bytes": glb_path.stat().st_size if glb_path.exists() else 0,
        }

    manifest = {
        "anchor_gta": list(ANCHOR_GTA),
        "coordinate_system": "Three.js Y-up meters (Y=0 is Malibu Pacific Ocean sea level)",
        "unique_archetypes": len(unique_archs),
        "total_instances": len(instances),
        "archetypes": converted_info,
        "instances": instances,
    }
    manifest_path = GLB_OUT / "exterior_scene_manifest.json"
    manifest_path.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    tot_mb = sum(v["glb_bytes"] for v in converted_info.values()) / (1024 * 1024)
    print(f"\nDONE! {len(unique_archs)} GLBs ({tot_mb:.2f} MB total), {len(instances)} placed instances -> {manifest_path}")


if __name__ == "__main__":
    main()
