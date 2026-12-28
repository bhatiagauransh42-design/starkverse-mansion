# Star Mansion 2.0.1a — Missing Assets & Gaps Report

**Status:** Initial audit (Milestone 1). Will be updated with exact missing prop/texture hashes after `.ymap`/`.ytyp` and `.ydr` material parsing in Milestone 2.

## 1. Confirmed Present in Source Archive
- Main mansion exterior (`starkmansion_exterior.ydr`) + 3 SLODs + LOD dictionary
- Coastal cliff / Malibu island terrain (`starkmansion_island_01..09.ydr`)
- Exterior tennis court, pool shell & water, railings, statues, walls
- All 4 interior MLO shells (main floor, underground workshop/garage, new interiors, bathroom)
- 321 custom props including Iron Man suits (`MK2`, `MK3`, `MK4`, `MK5`, `MK42`), Hall of Armor hub/lift, Arc Reactor, JARVIS console, interactive doors, glass walls/roofs, furniture, cinema screen, gym, bar
- Exterior, interior, and prop texture dictionaries (`starkmansion_exterior.ytd`, `starkmansion_interior.ytd`, 3 prop `.ytd`s)
- 9 collision bound files (`.ybn`)
- 18 placement maps (`.ymap`) and 9 archetype/MLO definitions (`.ytyp`)

## 2. Confirmed Missing / External Dependencies (Not Bundled in Mod)
1. **Surrounding Malibu Ocean & Distant Coastline**:
   - The mod provides the immediate cliff/island (`starkmansion_island_01..09.ydr`), while in GTA V the ocean, distant Pacific Bluffs cliffs, roads, and sky come from the GTA V base game.
   - **Plan:** Build a realistic animated ocean shader, distant Malibu coastal silhouette/terrain skirt, atmospheric sky/HDRI, and exterior road approach in Three.js / Blender so the island never floats on an empty plane.
2. **Vanilla GTA V Shared Props / Shared Textures (TBD in Milestone 2)**:
   - Any entity in `.ymap` / `.ytyp` referencing a base-game GTA V archetype (not defined in `stark_props.rpf` or `stark_exterior.rpf`) will be logged here once `.ymap`/`.ytyp` parsing completes.
3. **Garage Vehicles**:
   - `GTA V Directory/Scripts/StarMansion/Garage/225514697/vehicle_0..5.cfg` only stores GTA V vehicle spawn configs (no 3D car meshes are included in the mod).
   - **Plan:** Garage bays will be accurately reconstructed and interactive; licensed/open-source vehicle models can be added later if desired.
4. **Player Avatar**:
   - No player character model is bundled in the mod.
   - **Plan:** Use a clean rigged placeholder third-person character for Milestone 5 exploration (per Phase Four rules) until a final avatar is integrated.
5. **Empty/Stub Navigation Packs**:
   - `navmeshes.rpf` and `paths.rpf` contain no standalone mesh assets for browser rendering (GTA V AI pathfinding data only).
