# STARKVERSE — Scene Structure & Coordinate System

## 1. World Origin & Coordinate Alignment

- **GTA V Anchor:** `(-3348.26001, 1783.46997, 0.0)` (Malibu / Pacific Bluffs coast, `Z = 0.0` = sea level).
- **Three.js World Space (Y-up meters):**
  - `tx = gx - (-3348.26001)`
  - `ty = gz` (`Y = 0.0m` is Pacific Ocean surface; mansion sits at `Y = +31.84m`)
  - `tz = -(gy - 1783.46997)`
- **Quaternion Conversion:**
  - `CEntityDef` (`.ymap` entities) store inverted quaternions `(qx, qy, qz, qw)` -> negate `(qx, qy, qz)`.
  - `CMloInstanceDef` (interior MLOs) store direct quaternions `(qx, qy, qz, qw)`.
  - Z-up -> Y-up conjugation: `(qx, qy, qz, qw)_gta -> (qx, qz, -qy, qw)_threejs`.

## 2. Exterior Assembly (`exterior_scene_manifest.json`)

- **27 unique `.ydr` archetypes** converted to **WebP-compressed `.glb`** (`33.19 MB` total, `0` missing textures).
- **205 placed instances** from `starkmansion_exterior_01_strm.ymap`, `starkmansion_exterior_02_critical.ymap`, and `starkmansion_exterior_pool.ymap`:
  - `starkmansion_exterior` (main cantilevered residence, `70,507` tris)
  - `starkmansion_island_01` – `09` + `starkmansion_island_04_lights` (full Malibu cliff peninsula & rocky coastline)
  - `stark_tenniscourt`, `starkmansion_statue`, `starkwall`, `prop_starkgate_ld` (2x), `stark_exterior_pool_shell`, `stark_exterior_pool_water`
  - Coastal vegetation: `starktree1`–`4`, `starkbush_mdm`, `starkbush_sml`, `starkveg1`–`2`, `starkmansion_island_fur02`–`03`
