"""
Milestone 4: Parse all placed interior & exterior_long YDRs, compute exact MLO-to-World
transforms, generate downscaled texture cache for props (preserving full-res lossless PNGs
in assets/converted/mansion/textures/), and emit zone definitions for single-pass Blender GLB export.
"""

import json
import math
import sys
from pathlib import Path
from PIL import Image

sys.path.insert(0, str(Path(__file__).parent))
from rsc7_ydr import parse_ydr

ROOT = Path(r"c:\Users\Gauransh Bhatia\stark mansion")
DLC_DIR = ROOT / "assets" / "source" / "star-mansion-2.0.1a" / "extracted" / "dlc_unpacked"
TEX_ROOT = ROOT / "assets" / "converted" / "mansion" / "textures"
TEX_CACHE_1K = ROOT / "assets" / "converted" / "mansion" / "materials" / "tex_cache_1024"
TEX_CACHE_2K = ROOT / "assets" / "converted" / "mansion" / "materials" / "tex_cache_2048"
RAW_OUT = ROOT / "assets" / "converted" / "mansion" / "interior" / "raw"
ZONES_DIR = ROOT / "assets" / "converted" / "mansion" / "exports" / "interior"
YMAP_JSON = ROOT / "assets" / "converted" / "mansion" / "exports" / "ymap_placements.json"
YTYP_JSON = ROOT / "assets" / "converted" / "mansion" / "exports" / "ytyp_archetypes.json"

ANCHOR_GTA = (-3348.26001, 1783.46997, 0.0)

SHELL_NAMES = {
    "starkmansion_interior_shell", "starkmansion_newinteriors", "starkmansion_newinteriors_2",
    "stark_main_floor", "stark_floorstones", "stark_floorruground",
    "stark_interior1_shell", "stark_interior1_bathroom", "starkmansion_bathroom_shell",
}

HERO_KEYWORDS = [
    "mk2", "mk3", "mk4", "mk5", "mk42", "arc_reactor", "stark_jarvis",
    "captain_america", "chitauri", "infinity_gauntlet", "iron_gauntlet",
    "ironman_briefcase", "loki_helmet", "undersuithub", "underhubconn",
    "hubglass", "hubtrolley",
]
HERO_EXACT = {"hub", "hub2", "hublift"}

DOOR_GLASS_KEYWORDS = [
    "door", "glass", "window", "blinds",
]


def quat_mul(a: list[float], b: list[float]) -> list[float]:
    ax, ay, az, aw = a
    bx, by, bz, bw = b
    return [
        aw * bx + ax * bw + ay * bz - az * by,
        aw * by - ax * bz + ay * bw + az * bx,
        aw * bz + ax * by - ay * bx + az * bw,
        aw * bw - ax * bx - ay * by - az * bz,
    ]


def quat_rot_vec(q: list[float], v: list[float]) -> list[float]:
    qx, qy, qz, qw = q
    vx, vy, vz = v
    # t = 2 * cross(q.xyz, v)
    tx = 2.0 * (qy * vz - qz * vy)
    ty = 2.0 * (qz * vx - qx * vz)
    tz = 2.0 * (qx * vy - qy * vx)
    # v' = v + qw * t + cross(q.xyz, t)
    return [
        vx + qw * tx + (qy * tz - qz * ty),
        vy + qw * ty + (qz * tx - qx * tz),
        vz + qw * tz + (qx * ty - qy * tx),
    ]


def quat_normalize(q: list[float]) -> list[float]:
    n = math.sqrt(sum(c * c for c in q)) or 1.0
    return [c / n for c in q]


def build_tex_caches(all_tex_dirs: list[Path]):
    TEX_CACHE_1K.mkdir(parents=True, exist_ok=True)
    TEX_CACHE_2K.mkdir(parents=True, exist_ok=True)
    seen = set()
    count = 0
    for d in all_tex_dirs:
        if not d.exists():
            continue
        for p in d.glob("*.png"):
            k = p.stem.lower()
            if k in seen:
                continue
            seen.add(k)
            out1k = TEX_CACHE_1K / p.name
            out2k = TEX_CACHE_2K / p.name
            if out1k.exists() and out2k.exists():
                continue
            img = Image.open(p)
            w, h = img.size
            if max(w, h) > 2048:
                scale = 2048.0 / max(w, h)
                img2k = img.resize((max(1, int(w * scale)), max(1, int(h * scale))), Image.Resampling.LANCZOS)
            else:
                img2k = img
            img2k.save(out2k, format="PNG")

            if max(w, h) > 1024:
                scale = 1024.0 / max(w, h)
                img1k = img.resize((max(1, int(w * scale)), max(1, int(h * scale))), Image.Resampling.LANCZOS)
            else:
                img1k = img
            img1k.save(out1k, format="PNG")
            count += 1
    print(f"Texture cache ready ({len(seen)} unique textures indexed, {count} newly resized).")


def classify_mlo_entity(arch: str, mlo_name: str, local_z: float) -> tuple[str, str]:
    """Return (zone_id, interaction_kind)."""
    if arch in SHELL_NAMES:
        return ("interior_shells", "static")
    is_hero = arch in HERO_EXACT or any(k in arch for k in HERO_KEYWORDS)
    if is_hero:
        return ("interior_hall_of_armor", "inspectable_hero")
    if "door" in arch:
        return ("interior_glass_doors", "door")
    if any(k in arch for k in DOOR_GLASS_KEYWORDS):
        return ("interior_glass_doors", "glass")
    if mlo_name in ("stark_interior2", "starkmansion_bathroom1"):
        return ("interior_guesthouse_bath", "static")
    if local_z < -1.5:
        return ("interior_workshop_garage", "static")
    return ("interior_living_upper", "static")


def main():
    RAW_OUT.mkdir(parents=True, exist_ok=True)
    ZONES_DIR.mkdir(parents=True, exist_ok=True)

    ydr_index = {f.stem.lower(): f for f in DLC_DIR.rglob("*.ydr")}
    ymaps = json.loads(YMAP_JSON.read_text(encoding="utf-8"))
    ytyps = json.loads(YTYP_JSON.read_text(encoding="utf-8"))

    # 1. Locate MLO world instances from YMAPs
    mlo_world = {}
    for yk in ["starkmansion_interior_1", "starkmansion_interior_2", "starkmansion_bathroom"]:
        ents = ymaps.get(yk, {}).get("entities", [])
        if ents:
            e = ents[0]
            mlo_world[str(e["archetypeName"]).lower()] = {
                "pos": e["position"],
                "rot": quat_normalize(e["rotation"]),  # CMloInstanceDef uses direct quaternion!
            }

    zones: dict[str, list[dict]] = {
        "exterior_details": [],
        "interior_shells": [],
        "interior_glass_doors": [],
        "interior_hall_of_armor": [],
        "interior_living_upper": [],
        "interior_workshop_garage": [],
        "interior_guesthouse_bath": [],
    }

    # 2. Collect exterior_long custom props
    for i, e in enumerate(ymaps.get("starkmansion_exterior_long", {}).get("entities", [])):
        arch = str(e.get("archetypeName", "")).lower()
        if arch not in ydr_index:
            continue
        gx, gy, gz = e["position"]
        qx, qy, qz, qw = quat_normalize(e["rotation"])
        # CEntityDef inverse quaternion
        qx, qy, qz = -qx, -qy, -qz
        sxy = float(e.get("scaleXY", 1.0) or 1.0)
        sz = float(e.get("scaleZ", 1.0) or 1.0)
        zones["exterior_details"].append({
            "id": f"extlong_{i:03d}__{arch}",
            "archetype": arch,
            "kind": "door" if "door" in arch else "static",
            "gta_world_pos": [round(gx, 4), round(gy, 4), round(gz, 4)],
            "gta_world_quat": [round(qx, 6), round(qy, 6), round(qz, 6), round(qw, 6)],
            "gta_scale": [round(sxy, 4), round(sxy, 4), round(sz, 4)],
        })

    # 3. Collect all MLO interior entities
    rooms_manifest = []
    for yk in ["starkmansion_interior_1", "starkmansion_interior_2", "starkmansion_bathroom"]:
        for a in ytyps.get(yk, {}).get("archetypes", []):
            if a.get("_struct") != "CMloArchetypeDef":
                continue
            mlo_name = str(a.get("name", "")).lower()
            mw = mlo_world.get(mlo_name)
            if not mw:
                continue
            mpos = mw["pos"]
            mrot = mw["rot"]

            for ri, rm in enumerate(a.get("rooms", [])):
                bmin = rm.get("bbMin", [0, 0, 0])
                bmax = rm.get("bbMax", [0, 0, 0])
                center_local = [(bmin[0]+bmax[0])*0.5, (bmin[1]+bmax[1])*0.5, (bmin[2]+bmax[2])*0.5]
                cw = quat_rot_vec(mrot, center_local)
                gw = [mpos[0] + cw[0], mpos[1] + cw[1], mpos[2] + cw[2]]
                rooms_manifest.append({
                    "mlo": mlo_name,
                    "room_index": ri,
                    "three_center": [
                        round(gw[0] - ANCHOR_GTA[0], 3),
                        round(gw[2] - ANCHOR_GTA[2], 3),
                        round(-(gw[1] - ANCHOR_GTA[1]), 3),
                    ],
                    "size": [round(bmax[0]-bmin[0], 2), round(bmax[2]-bmin[2], 2), round(bmax[1]-bmin[1], 2)],
                })

            for ei, e in enumerate(a.get("entities", [])):
                arch = str(e.get("archetypeName", "")).lower()
                if arch not in ydr_index:
                    continue
                lpos = e["position"]
                lrot_raw = quat_normalize(e["rotation"])
                # CEntityDef inside MLO also stores inverted quaternion
                lrot = [-lrot_raw[0], -lrot_raw[1], -lrot_raw[2], lrot_raw[3]]

                rot_pos = quat_rot_vec(mrot, lpos)
                wpos = [mpos[0] + rot_pos[0], mpos[1] + rot_pos[1], mpos[2] + rot_pos[2]]
                wquat = quat_normalize(quat_mul(mrot, lrot))

                sxy = float(e.get("scaleXY", 1.0) or 1.0)
                sz = float(e.get("scaleZ", 1.0) or 1.0)

                zone_id, kind = classify_mlo_entity(arch, mlo_name, lpos[2])
                zones[zone_id].append({
                    "id": f"{mlo_name}_{ei:03d}__{arch}",
                    "archetype": arch,
                    "mlo": mlo_name,
                    "kind": kind,
                    "local_z": round(lpos[2], 3),
                    "gta_world_pos": [round(wpos[0], 4), round(wpos[1], 4), round(wpos[2], 4)],
                    "gta_world_quat": [round(wquat[0], 6), round(wquat[1], 6), round(wquat[2], 6), round(wquat[3], 6)],
                    "gta_scale": [round(sxy, 4), round(sxy, 4), round(sz, 4)],
                })

    # 4. Parse all unique YDRs needed across all 7 zones
    unique_archs = sorted({item["archetype"] for zlist in zones.values() for item in zlist})
    print(f"Parsing {len(unique_archs)} unique interior/detail YDRs...")
    parsed_count = 0
    emb_dirs = []
    for arch in unique_archs:
        json_out = RAW_OUT / f"{ydr_index[arch].stem}.json"
        emb_dir = TEX_ROOT / f"{arch}_embedded"
        if not json_out.exists():
            parse_ydr(ydr_index[arch], RAW_OUT, emb_dir)
            parsed_count += 1
        if emb_dir.exists():
            emb_dirs.append(emb_dir)
    print(f"Parsed {parsed_count} new YDRs ({len(unique_archs)} total ready).")

    # 5. Build downscaled texture caches (2048px for shells/hero, 1024px for props)
    base_tex_dirs = [d for d in sorted(TEX_ROOT.iterdir()) if d.is_dir() and not d.name.endswith("_embedded")]
    build_tex_caches(emb_dirs + base_tex_dirs)

    # 6. Save zone build plan + browser runtime manifest
    plan = {
        "anchor_gta": list(ANCHOR_GTA),
        "raw_dir": str(RAW_OUT),
        "tex_cache_1k": str(TEX_CACHE_1K),
        "tex_cache_2k": str(TEX_CACHE_2K),
        "zones": {
            zid: {
                "glb_filename": f"{zid}.glb",
                "tex_tier": "2k" if zid in ("interior_shells", "interior_hall_of_armor") else "1k",
                "entity_count": len(zitems),
                "unique_archetypes": len({x["archetype"] for x in zitems}),
                "entities": zitems,
            }
            for zid, zitems in zones.items()
        },
        "rooms": rooms_manifest,
    }
    plan_path = ZONES_DIR / "interior_zones_plan.json"
    plan_path.write_text(json.dumps(plan, indent=2), encoding="utf-8")

    for zid, zinfo in plan["zones"].items():
        print(f"  Zone {zid:26s}: {zinfo['entity_count']:3d} entities ({zinfo['unique_archetypes']:3d} unique YDRs) [{zinfo['tex_tier']}]")
    print(f"Saved zone plan -> {plan_path}")


if __name__ == "__main__":
    main()
