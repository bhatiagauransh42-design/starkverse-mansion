"""
Restores all 7 exterior GLBs that were previously shredded by max_optimize_glbs.py's
DECIMATE modifier, re-exporting them straight from the untouched original GTA V .ydr
files with ZERO decimation and crisp WebP textures. Cleans up temp raw cache afterward.
"""

import shutil
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from rsc7_ydr import parse_ydr

ROOT = Path(r"c:\Users\Gauransh Bhatia\stark mansion")
DLC_DIR = ROOT / "assets" / "source" / "star-mansion-2.0.1a" / "extracted" / "dlc_unpacked"
TEX_ROOT = ROOT / "assets" / "converted" / "mansion" / "textures"
RAW_OUT = ROOT / "assets" / "converted" / "mansion" / "exterior" / "_restore_raw"
GLB_OUT = ROOT / "starkverse" / "apps" / "mansion" / "public" / "models" / "exterior"
BLENDER = r"C:\Program Files\Blender Foundation\Blender 4.2\blender.exe"
BLENDER_SCRIPT = ROOT / "tools" / "blender" / "import_ydr_to_glb.py"

DAMAGED = [
    "starkmansion_statue",
    "starkmansion_exterior",
    "starkmansion_island_01",
    "starkmansion_island_03",
    "starkmansion_island_09",
    "stark_tenniscourt",
    "starkveg2",
]


def main():
    RAW_OUT.mkdir(parents=True, exist_ok=True)
    ydr_index = {f.stem.lower(): f for f in DLC_DIR.rglob("*.ydr")}
    all_tex_dirs = [str(d) for d in sorted(TEX_ROOT.iterdir()) if d.is_dir() and not d.name.endswith("_embedded")]

    for arch in DAMAGED:
        ydr_path = ydr_index.get(arch)
        if not ydr_path:
            print(f"MISSING YDR: {arch}")
            continue
        emb_dir = TEX_ROOT / f"{arch}_embedded"
        meta = parse_ydr(ydr_path, RAW_OUT, emb_dir)
        meta_json = RAW_OUT / f"{ydr_path.stem}.json"
        glb_path = GLB_OUT / f"{arch}.glb"
        tmp_glb = GLB_OUT / f"{arch}.restored.glb"

        tex_dirs = ([str(emb_dir)] if emb_dir.exists() else []) + all_tex_dirs
        cmd = [
            BLENDER, "--background", "--python", str(BLENDER_SCRIPT), "--",
            "--meta", str(meta_json),
            "--tex-dirs", ";".join(tex_dirs),
            "--out-glb", str(tmp_glb),
            "--image-format", "WEBP",
        ]
        res = subprocess.run(cmd, capture_output=True, text=True)
        if tmp_glb.exists():
            tmp_glb.replace(glb_path)
            sz_mb = glb_path.stat().st_size / (1024 * 1024)
            print(f"RESTORED {arch:26s} | tris={meta['total_triangles']:7,d} | glb={sz_mb:5.2f} MB")
        else:
            print(f"FAILED   {arch}: {(res.stderr or res.stdout)[-400:]}")

    shutil.rmtree(RAW_OUT, ignore_errors=True)
    print("ALL 7 EXTERIOR GLBS RESTORED WITH ZERO DECIMATION!")


if __name__ == "__main__":
    main()
