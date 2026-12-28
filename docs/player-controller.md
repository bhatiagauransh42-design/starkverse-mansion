# STARKVERSE — Player Controller & Collision Architecture

## 1. GTA V `.ybn` Mover Collision Pipeline

- **Source Files (`tools/conversion/rsc7_ybn.py`):**
  - Parsed all **7 designer-authored GTA V Mover `.ybn` files** (`starkmansion_exterior.ybn`, `starkmansion_island.ybn`, `starkmansion_island2.ybn`, `starkmansion_interior1.ybn`, `stark_interior2.ybn`, `starkmansion_bathroom1.ybn`, `stark_exterior_pool.ybn`), explicitly skipping the 14.4 MB high-poly weapon-impact `hi@*.ybn` files so physics never runs on overly dense render/bullet geometry.
  - Transformed MLO-local bounds by their exact `CMloInstanceDef` world transforms and welded vertices (`bmesh.ops.remove_doubles` at `0.025m`) in `tools/blender/export_collision_glb.py`.
  - Output: `mansion_collision.glb` (`2.24 MB`, `67,507` welded vertices, `128,511` triangles, `0` materials/textures).
- **Floor Height Verification (`tools/validation/verify_spawn_floors.py`):**
  - Raycast-verified exact floor elevations across all 4 vertical levels (`21.21m` Sub-Basement Suit Hub -> `25.14m` Hall of Armor -> `32.89m` Living Rotunda & Pool Terrace -> `33.17m` Courtyard -> `35.29m` Guest House -> `37.50m` Upper Trophy Suite).

## 2. Third-Person Rapier Controller (`src/player/PlayerController.tsx`)

- **Physics Body:** Dynamic `<RigidBody>` with locked rotations (`enabledRotations={[false, false, false]}`), Continuous Collision Detection (`ccd`), and frictionless `<CapsuleCollider args={[0.52, 0.34]} />` (`1.72m` total height).
- **Movement & Stair Climbing:**
  - `WASD` camera-relative movement (`4.4 m/s` walk, `7.8 m/s` `Shift` sprint, `6.6 m/s` `Space` jump).
  - Downward Rapier raycast ground detection + idle slope gravity lock (zero stair sliding when standing still).
  - Dual shin/knee forward Rapier raycast step-up assist so stairs between floors climb smoothly without snagging.
- **Obstruction-Free Third-Person Camera:**
  - Pointer-lock mouse look (with click-and-drag fallback + scroll-wheel zoom `1.4m`–`5.8m`).
  - Casts a Rapier ray from shoulder pivot `(x, y + 0.64, z)` along the camera boom and pulls in immediately (`timeOfImpact - 0.22m`) whenever a wall, pillar, or ceiling obstructs line of sight.
- **Seamless Mode Toggle:** Press `V` or use the HUD `3RD PERSON` / `ORBIT CAM` buttons anytime.
