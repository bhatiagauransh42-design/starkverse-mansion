import json
from collections import defaultdict
from pathlib import Path

inv = json.load(open(r"assets\source\star-mansion-2.0.1a\reports\dlc_rpf_inventory.json", encoding="utf-8"))

by_arch = defaultdict(list)
for item in inv:
    if item["type"] == "nested_rpf":
        continue
    by_arch[item["archive"]].append(item)

for arch, items in sorted(by_arch.items()):
    tot_mb = sum(x["size"] for x in items) / (1024 * 1024)
    exts = defaultdict(int)
    for x in items:
        exts[x.get("ext", "?")] += 1
    ext_str = ", ".join(f"{k}:{v}" for k, v in sorted(exts.items()))
    print(f"\n=== {arch} ({len(items)} files, {tot_mb:.2f} MB) [{ext_str}] ===")
    for x in sorted(items, key=lambda i: (i.get("ext", ""), i["name"])):
        print(f"  {x['name']:50s} {x['size']/1024:8.1f} KB  ({x['type']})")
