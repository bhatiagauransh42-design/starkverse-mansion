import json

plan = json.load(open(r"assets\converted\mansion\exports\interior\interior_zones_plan.json", encoding="utf-8"))
ax, ay, az = plan["anchor_gta"]
targets = {
    "stark_main_floor", "arc_reactor", "stark_mk2", "stark_mk3", "stark_mk5",
    "stark_immk42", "hub", "stark_jarvis", "stark_cinema_screen",
    "starkmansion_newinteriors_2", "starkmansion_newinteriors", "starkmansion_bathroom_shell",
}
for z, zi in plan["zones"].items():
    for e in zi["entities"]:
        if e["archetype"] in targets:
            gx, gy, gz = e["gta_world_pos"]
            tx, ty, tz = round(gx - ax, 2), round(gz - az, 2), round(-(gy - ay), 2)
            print(f"{e['archetype']:30s} -> Three.js [{tx:7.2f}, {ty:7.2f}, {tz:7.2f}]  ({z})")
