import json

ymaps = json.load(open(r"assets\converted\mansion\exports\ymap_placements.json", encoding="utf-8"))
for k in [
    "starkmansion_exterior_01",
    "starkmansion_exterior_01_strm",
    "starkmansion_exterior_02",
    "starkmansion_interior_1",
    "starkmansion_interior_2",
    "starkmansion_bathroom",
    "starkmansion_exterior_pool",
]:
    print(f"\n=== {k} ({ymaps[k]['entity_count']} entities) ===")
    for e in ymaps[k]["entities"]:
        print(
            f"  {str(e.get('archetypeName')):35s} pos={e.get('position')} "
            f"rot={e.get('rotation')} sXY={e.get('scaleXY')} sZ={e.get('scaleZ')}"
        )

# Also summarize starkmansion_exterior_02_critical and starkmansion_exterior_long custom vs vanilla
for k in ["starkmansion_exterior_02_critical", "starkmansion_exterior_long"]:
    ents = ymaps[k]["entities"]
    custom = [e for e in ents if not str(e.get("archetypeName", "")).startswith("0x")]
    vanilla = [e for e in ents if str(e.get("archetypeName", "")).startswith("0x")]
    print(f"\n=== {k}: {len(custom)} custom mod entities, {len(vanilla)} vanilla GTA V entities ===")
    for e in custom[:30]:
        print(f"  {str(e.get('archetypeName')):35s} pos={e.get('position')} rot={e.get('rotation')}")
