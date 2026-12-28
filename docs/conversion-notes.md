# STARKVERSE — Conversion Notes & Technical Decisions

## 1. Why Zone-Grouped GLBs with Individual Named Entity Nodes?

During Milestone 4, inspecting `starkmansion_interior_1.ytyp`, `starkmansion_interior_2.ytyp`, `starkmansion_bathroom.ytyp`, and `starkmansion_exterior_long.ymap` revealed **383 placed custom mod instances** referencing **293 unique `.ydr` drawables** that share textures heavily from `starkmansion_interior.ytd` (`148` textures) and `stark_bathroom.ytd` (`85` textures).

Exporting 293 standalone `.glb` files would duplicate shared PBR textures dozens of times across files (bloating network transfer to >500 MB and causing ~300 separate HTTP fetches). Instead, `tools/conversion/prepare_interior_zones.py` + `tools/blender/export_zone_glb.py` assemble the 383 entities into **7 logical, texture-deduplicated zone `.glb`s** (`133.31 MB` total across all 383 furnished entities, with `interior_shells.glb` at only `16.74 MB`):

1. `interior_shells.glb` (`16.74 MB`, 9 architectural shells, 2K WebP textures)
2. `exterior_details.glb` (`3.47 MB`, 9 exterior railings/doors/chairs/scope)
3. `interior_glass_doors.glb` (`4.50 MB`, 48 interactive doors & glass walls — each kept as its own named `Object3D` node at its exact hinge/pivot world position)
4. `interior_hall_of_armor.glb` (`24.62 MB`, 26 hero props: Iron Man `MK2`–`MK5`, `MK42`, rotary `hub`, `arc_reactor`, `stark_jarvis`, `captain_america_shield`, `infinity_gauntlet`, `chitauri_scepter`, `loki_helmet`, 2K WebP textures)
5. `interior_living_upper.glb` (`56.04 MB`, 108 living rotunda, bar, kitchen, bedroom, and trophy room props)
6. `interior_workshop_garage.glb` (`24.01 MB`, 99 underground garage, workshop benches, lab monitors, and private cinema props)
7. `interior_guesthouse_bath.glb` (`3.93 MB`, 84 MLO 2 guest house lounge + MLO 3 bathroom props)

Every single entity retains its exact GTA V archetype name and custom glTF extras (`archetype`, `kind`: `door` | `glass` | `inspectable_hero` | `static`), enabling per-object raycasting and door animations in Milestone 6.

## 2. MLO Local-to-World Coordinate Math

- `CMloInstanceDef` (in `.ymap`) stores a **direct** quaternion `Q_mlo = (mx, my, mz, mw)` and world position `P_mlo`.
- `CEntityDef` (inside `CMloArchetypeDef.entities` in `.ytyp`) stores local position `p_local` and an **inverted** local quaternion `q_local = (-ex, -ey, -ez, ew)`.
- Verified exact alignment: `starkmansion_exterior` (`CEntityDef` inverted -> `[0, 0, +0.58291, 0.81254]` at `Z = 31.8381`) matches `starkmansion_interior1` (`CMloInstanceDef` direct -> `[0, 0, +0.58291, 0.81254]` at `Z = 31.8381`) to 5 decimal places.
