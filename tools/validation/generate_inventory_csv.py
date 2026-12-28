import csv
import json
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(r"c:\Users\Gauransh Bhatia\stark mansion")
EXTRACTED = ROOT / "assets" / "source" / "star-mansion-2.0.1a" / "extracted"
INV_JSON = ROOT / "assets" / "source" / "star-mansion-2.0.1a" / "reports" / "dlc_rpf_inventory.json"
REPORTS_DIR = ROOT / "reports"
SRC_REPORTS_DIR = ROOT / "assets" / "source" / "star-mansion-2.0.1a" / "reports"
REPORTS_DIR.mkdir(parents=True, exist_ok=True)


def classify_role(source_pack: str, name: str, ext: str) -> tuple[str, str]:
    """Return (role, conversion_status)."""
    n = name.lower()
    p = source_pack.lower()
    if ext in (".asi", ".dll"):
        return ("gta5_native_plugin_not_executed", "not_applicable")
    if ext == ".wav":
        return ("jarvis_voice_audio", "direct_web_compatible")
    if ext == ".sfk":
        return ("audio_peak_cache", "not_applicable")
    if ext in (".ini", ".cfg", ".txt"):
        return ("config_or_readme", "reference_only")
    if ext == ".xml":
        return ("dlc_manifest_xml", "reference_only")
    if ext in (".rel", ".nametable", ".ymt"):
        return ("gta5_audio_occlusion_metadata", "reference_only")
    if ext == ".gfx":
        return ("gta5_scaleform_minimap", "not_needed_for_3d")
    if ext == ".ymf":
        return ("gta5_streaming_manifest", "parse_for_dependencies")
    if ext == ".ycd":
        return ("animation_clip_dictionary", "deferred_phase2")
    if ext == ".ybn":
        if "interior" in p or "interior" in n or "bathroom" in n or "pool" in n:
            return ("interior_collision", "convertible_rsc7_ybn")
        return ("exterior_or_island_collision", "convertible_rsc7_ybn")
    if ext == ".ymap":
        if "interior" in p or "interior" in n or "bathroom" in n or "pool" in n:
            return ("interior_placement", "convertible_rsc7_ymap")
        if "light" in n or "fire" in n:
            return ("lighting_placement", "convertible_rsc7_ymap")
        if "grass" in n:
            return ("vegetation_placement", "convertible_rsc7_ymap")
        return ("exterior_placement", "convertible_rsc7_ymap")
    if ext == ".ytyp":
        if "props" in p:
            return ("props_archetype_defs", "convertible_rsc7_ytyp")
        if "interior" in p:
            return ("interior_mlo_rooms_portals", "convertible_rsc7_ytyp")
        return ("exterior_archetype_defs", "convertible_rsc7_ytyp")
    if ext == ".ytd":
        if "minimap" in n:
            return ("minimap_textures", "not_needed_for_3d")
        if "interior" in p or "interior" in n:
            return ("interior_textures", "convertible_rsc7_ytd")
        if "props" in p:
            return ("props_textures", "convertible_rsc7_ytd")
        return ("exterior_textures", "convertible_rsc7_ytd")
    if ext == ".ydd":
        if "minimap" in n:
            return ("minimap_geometry", "not_needed_for_3d")
        return ("exterior_lod_drawable_dict", "convertible_rsc7_ydd")
    if ext == ".ydr":
        if "interiors/starkmansion.rpf" in p:
            return ("interior_shell_geometry", "convertible_rsc7_ydr")
        if "stark_exterior.rpf" in p:
            if "island" in n:
                return ("island_cliff_terrain_geometry", "convertible_rsc7_ydr")
            if "lod" in n or "slod" in n:
                return ("exterior_lod_geometry", "convertible_rsc7_ydr")
            return ("exterior_architecture_geometry", "convertible_rsc7_ydr")
        if "stark_props.rpf" in p:
            if any(k in n for k in ["mk", "armor", "helmet", "shield", "gauntlet", "scepter", "arc_reactor", "briefcase", "jarvis", "holo", "hub"]):
                return ("ironman_workshop_hero_prop", "convertible_rsc7_ydr")
            if any(k in n for k in ["door", "gate", "window", "glass", "lift", "elevator"]):
                return ("interactive_door_glass_prop", "convertible_rsc7_ydr")
            if any(k in n for k in ["light", "lamp", "chandel", "sconce", "led"]):
                return ("lighting_fixture_prop", "convertible_rsc7_ydr")
            return ("furniture_and_decor_prop", "convertible_rsc7_ydr")
        return ("drawable_geometry", "convertible_rsc7_ydr")
    return ("other", "unknown")


rows = []

# 1. Non-RPF extracted files from RAR
for f in sorted(EXTRACTED.rglob("*")):
    if not f.is_file():
        continue
    rel = f.relative_to(EXTRACTED)
    if rel.parts[0] == "dlc_unpacked":
        continue
    if rel.name == "dlc.rpf":
        rows.append({
            "source_container": "d5d1bc-Star Mansion v2.rar",
            "relative_path": str(rel).replace("\\", "/"),
            "filename": rel.name,
            "extension": ".rpf",
            "size_bytes": f.stat().st_size,
            "entry_type": "root_rpf7_open",
            "role": "gta5_dlc_archive_unpacked",
            "conversion_status": "unpacked_100pct",
        })
        continue
    ext = f.suffix.lower() or "(none)"
    role, status = classify_role("rar_root", f.name, ext)
    rows.append({
        "source_container": "d5d1bc-Star Mansion v2.rar",
        "relative_path": str(rel).replace("\\", "/"),
        "filename": f.name,
        "extension": ext,
        "size_bytes": f.stat().st_size,
        "entry_type": "rar_file",
        "role": role,
        "conversion_status": status,
    })

# 2. Unpacked dlc.rpf files
inv = json.loads(INV_JSON.read_text(encoding="utf-8"))
for item in inv:
    if item["type"] == "nested_rpf":
        continue
    ext = item.get("ext", "") or "(none)"
    role, status = classify_role(item["archive"], item["name"], ext)
    rows.append({
        "source_container": item["archive"],
        "relative_path": item["path"],
        "filename": item["name"],
        "extension": ext,
        "size_bytes": item["size"],
        "entry_type": item["type"],
        "role": role,
        "conversion_status": status,
    })

# Write CSV to both reports/ and assets/source/.../reports/
fieldnames = ["source_container", "relative_path", "filename", "extension", "size_bytes", "entry_type", "role", "conversion_status"]
for out_csv in [REPORTS_DIR / "asset_inventory.csv", SRC_REPORTS_DIR / "asset_inventory.csv"]:
    with open(out_csv, "w", newline="", encoding="utf-8") as fp:
        w = csv.DictWriter(fp, fieldnames=fieldnames)
        w.writeheader()
        w.writerows(rows)

# Print summary stats for markdown reports
print(f"Total rows written to asset_inventory.csv: {len(rows)}")
role_counts = Counter(r["role"] for r in rows)
print("\nBy Role:")
for k, v in role_counts.most_common():
    sz = sum(r["size_bytes"] for r in rows if r["role"] == k)
    print(f"  {k:36s}: {v:4d} files ({sz/1024/1024:7.2f} MB)")

print("\nHero/Workshop/Interactive Props sample:")
for r in rows:
    if r["role"] in ("ironman_workshop_hero_prop", "interactive_door_glass_prop"):
        print(f"  [{r['role']}] {r['filename']} ({r['size_bytes']/1024:.1f} KB)")
