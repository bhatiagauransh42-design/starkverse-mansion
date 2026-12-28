# Star Mansion 2.0.1a — Asset Inventory Report

**Generated:** Milestone 1 (Phase Zero — Source Audit)  
**Source Archive:** `d5d1bc-Star Mansion v2.rar`  
**Preserved Copy:** `assets/source/star-mansion-2.0.1a/original/d5d1bc-Star Mansion v2.rar`  
**Archive Size:** 244,040,537 bytes (232.74 MB)  
**SHA-256:** `6D10B5D598AE4457BD2CC345CB3BB22BA8A54D380EC68E2E4E2DF83096CBE044`  
**Archive Integrity:** Verified `All OK` via `UnRAR.exe t` (exit code 0)  
**RPF7 Integrity:** `Starmansion/dlc.rpf` + all 9 nested `.rpf` archives are unencrypted (`OPEN`, `0x4E45504F`). All **414 / 414** RSC7 resource files decompressed cleanly (`0` failures).

Full per-file catalog: [`asset_inventory.csv`](./asset_inventory.csv) (463 entries).

---

## 1. Format Breakdown (Unpacked `dlc.rpf` + `GTA V Directory`)

| Format | Count | Total Size (MB) | Category | Conversion Status |
|---|---:|---:|---|---|
| `.ydr` | 361 | 183.00 | GTA V Drawable 3D Models (exterior, interior, island, props) | Convertible (RSC7 -> Python/Blender -> GLB) |
| `.ytd` | 13 | 47.53 | GTA V Texture Dictionaries (DDS: albedo, normal, spec, emissive) | Convertible (RSC7 -> DDS/PNG/KTX2); 3 minimap YTDs skipped |
| `.ybn` | 9 | 11.31 | GTA V Collision Bounds (BVH/PolyMesh) | Convertible (RSC7 -> simplified Rapier colliders) |
| `.ydd` | 3 | 6.21 | GTA V Drawable Dictionaries (LODs + minimap) | Convertible (2 LOD dicts); 1 minimap YDD skipped |
| `.wav` | 19 | 5.59 | JARVIS Voice Audio (`GTA V Directory/SoundEmitter/`) | Direct browser Web Audio compatible (license check required) |
| `.asi` / `.dll` | 6 | 2.20 | GTA V native script plugins (`StarMansion.dll`, `Sesame.asi`, etc.) | **Not executed / Not applicable** |
| `.ymap` | 18 | 0.10 | GTA V World Placement Maps (coords, rotations, LODs, lights, grass) | Convertible (RSC7 -> JSON transform manifests) |
| `.ycd` | 1 | 0.07 | Animation Clip Dictionary (`starkmansion.ycd`) | Deferred / optional inspection |
| `.ytyp` | 9 | 0.05 | Archetype & MLO Definitions (rooms, portals, entities, props) | Convertible (RSC7 -> JSON room/archetype manifests) |
| `.gfx` | 3 | 0.05 | Scaleform Minimap Flash assets | Not needed for 3D browser runtime |
| `.xml` | 2 | 0.01 | `content.xml`, `setup2.xml` (DLC load order) | Parsed / Reference only |
| `.ymt` / `.rel` / `.nametable` | 5 | 0.01 | GTA V Audio occlusion & game/mix metadata | Reference only |
| `.ini` / `.cfg` / `.txt` | 10 | 0.01 | `READ ME.txt`, `SoundEmitter.ini`, garage vehicle configs | Reference only (contains world coords & credits) |
| `.ymf` | 2 | 0.00 | Streaming manifests (`_manifest.ymf`) | Parsed for dependency mapping |
| `.sfk` | 1 | 0.00 | SoundForge peak cache (`anyhelp.sfk`) | Not applicable |

---

## 2. Functional Asset Breakdown

| Functional Role | Files | Size (MB) | Key Examples |
|---|---:|---:|---|
| Exterior Architecture | 11 `.ydr` | 9.82 | `starkmansion_exterior.ydr` (4.4 MB), `stark_tenniscourt.ydr`, `stark_railing1-3.ydr`, `starkmansion_statue.ydr`, `starkwall.ydr` |
| Malibu Island / Cliff Terrain | 12 `.ydr` | 10.52 | `starkmansion_island_01.ydr` .. `09.ydr`, `starkmansion_island_04_lights.ydr` |
| Exterior LODs | 7 `.ydr` + 2 `.ydd` | 10.94 | `starkmansion_exterior_slod1-3.ydr`, `starkmansion_lods.ydd`, `stark_vegetation_lod.ydd` |
| Interior Shells & Floors | 10 `.ydr` | 10.76 | `starkmansion_interior_shell.ydr`, `stark_interior1_shell.ydr`, `starkmansion_newinteriors.ydr`, `starkmansion_newinteriors_2.ydr`, `stark_underground_floor.ydr`, `stark_garagefloor.ydr`, `stark_main_floor.ydr`, `starkmansion_bathroom_shell.ydr`, `stark_exterior_pool_shell.ydr`, `stark_exterior_pool_water.ydr` |
| Iron Man / Workshop Hero Props | 22 `.ydr` | 19.04 | `stark_MK2..MK5.ydr`, `stark_imMK42.ydr`, `arc_reactor.ydr`, `stark_jarvis.ydr`, `hub.ydr`, `hublift.ydr`, `stark_undersuithub2.ydr`, `captain_america_shield.ydr`, `infinity_gauntlet.ydr`, `chitauri_scepter.ydr`, `loki_helmet.ydr`, `ironman_briefcase.ydr` |
| Interactive Doors, Glass & Gates | 49 `.ydr` | 24.28 | `stark_frontdoorent.ydr`, `stark_garage_door.ydr`, `stark_lab_door_l/r.ydr`, `stark_lab_slide_door.ydr`, `stark_upstairs_door1-5.ydr`, `stark_GLASSroof_upper.ydr`, `starkglass1-10.ydr`, `starkopenwindows.ydr` |
| Lighting Fixtures | 16 `.ydr` | 2.52 | Custom lamps, ceiling fixtures, sconces |
| Furniture & Decorations | 234 `.ydr` | 101.30 | Living room, bedroom, bar, gym, cinema (`Stark_cinema_screen.ydr`), workshop benches, decor |
| Textures (`.ytd`) | 10 core `.ytd` | 47.00 | `starkmansion_interior.ytd` (23.49 MB compressed / 45.03 MB raw), `starkmansion_exterior.ytd` (20.31 MB compressed / 28.02 MB raw), 3 prop YTDs (2.53 MB) |
| Collision Bounds (`.ybn`) | 9 `.ybn` | 11.31 | `hi@starkmansion_interior.ybn` (7.5 MB), `starkmansion_interior1.ybn`, `stark_interior2.ybn`, `hi@starkmansion_exterior.ybn`, `starkmansion_exterior.ybn`, `starkmansion_island.ybn`, `starkmansion_island2.ybn`, `stark_exterior_pool.ybn`, `starkmansion_bathroom1.ybn` |
| Placement & MLO Definitions | 18 `.ymap` + 9 `.ytyp` | 0.15 | `starkmansion_interior_1/2.ytyp`, `starkmansion_exterior_01/02.ymap`, `fireandlights.ymap`, `starkmansion_lodlights.ymap`, `starkmansion_procedural_grass.ymap` |

---

## 3. Notable Technical Findings During Extraction

1. **Extended-Size (>16 MB) RPF7 Resource Entries**: Both `starkmansion_interior.ytd` (24,632,880 bytes) and `starkmansion_exterior.ytd` (21,299,940 bytes) use RPF7's `0xFFFFFF` extended-size header (`ext_hdr[2,5,14,7]`). Our extractor (`tools/conversion/rpf7_extract.py`) handles this cleanly and verified 100% lossless deflate decompression on all 414 RSC7 resources.
2. **World Anchor Coordinates**: `SoundEmitter.ini` places the mansion around GTA V coordinates `(-3350, 1800, 50)` (Pacific Bluffs / Malibu coast). Exact entity transforms will be parsed from the `.ymap` and `.ytyp` files in Milestone 2.
3. **Zero Encryption**: No archive or entry required decryption or DRM bypass.
