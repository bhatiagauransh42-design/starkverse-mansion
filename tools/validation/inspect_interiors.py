import json
from pathlib import Path

ROOT = Path(r"c:\Users\Gauransh Bhatia\stark mansion")
ymaps = json.loads((ROOT / "assets/converted/mansion/exports/ymap_placements.json").read_text(encoding="utf-8"))
ytyps = json.loads((ROOT / "assets/converted/mansion/exports/ytyp_archetypes.json").read_text(encoding="utf-8"))
dlc_dir = ROOT / "assets/source/star-mansion-2.0.1a/extracted/dlc_unpacked"
ydr_stems = {f.stem.lower() for f in dlc_dir.rglob("*.ydr")}

for yk, yv in ytyps.items():
    for a in yv["archetypes"]:
        n = str(a.get("name", "")).lower()
        an = str(a.get("assetName", "")).lower()
        if n and an and n != an and not n.startswith("0x") and not an.startswith("0x"):
            print(f"Alias in {yk}: name={n} -> assetName={an}")

print("\n=== MLO1 Key Entities (Shells, Floors, Iron Man Suits, Hub, Doors) ===")
for a in ytyps["starkmansion_interior_1"]["archetypes"]:
    if a.get("_struct") == "CMloArchetypeDef":
        for e in a.get("entities", []):
            en = str(e.get("archetypeName", "")).lower()
            if any(k in en for k in ["shell", "floor", "newinterior", "mk", "hub", "arc_reactor", "door", "gauntlet", "shield", "scepter", "loki"]):
                print(f"  {en:35s} pos={e.get('position')} rot={e.get('rotation')}")

print("\n=== MLO2 Key Entities ===")
for a in ytyps["starkmansion_interior_2"]["archetypes"]:
    if a.get("_struct") == "CMloArchetypeDef":
        for e in a.get("entities", []):
            en = str(e.get("archetypeName", "")).lower()
            if any(k in en for k in ["shell", "jarvis", "door", "bath", "tv"]):
                print(f"  {en:35s} pos={e.get('position')} rot={e.get('rotation')}")
