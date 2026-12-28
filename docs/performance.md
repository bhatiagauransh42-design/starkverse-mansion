# STARKVERSE — Performance Engineering & Optimization

## 1. Asset & Texture Compression Metrics

| Pipeline Stage | Uncompressed / Naive Baseline | Optimized Runtime Output | Reduction |
|---|---:|---:|---:|
| `starkmansion_exterior` | `17.42 MB` (PNG GLB) | `8.57 MB` (WebP GLB) / `3.35 MB` (LOD1) | **-51% / -81%** |
| `interior_shells` (all 9 shells combined) | `>140 MB` (individual PNG GLBs) | `16.74 MB` (deduplicated 2K WebP GLB) | **-88%** |
| All 383 Interior & Detail Entities (7 zones) | `>520 MB` (293 separate PNG GLBs) | `133.31 MB` (7 deduplicated WebP GLBs) | **-74%** |
| Mover Physics Collider (`7 .ybn` files) | `448,577` raw verts (`164,722` tris) | `2.24 MB` (`67,507` welded verts, `128,511` tris) | **-85% verts** |

*Note:* Full-resolution lossless source PNG textures (`1,012` unique textures, `329.85 MB`) remain preserved separately under `assets/converted/mansion/textures/`.

## 2. Runtime Draw-Call & Culling Optimizations

1. **Hardware GPU Instancing (`THREE.InstancedMesh` in `ExteriorMansion.tsx`):**
   - Repeated exterior coastal foliage & props (`>= 3` placements across `starkbush_sml`, `starkbush_mdm`, `starktree1`–`4`, `starkveg1`–`2`, totaling **185 instances**) are rendered via `THREE.InstancedMesh` with precomputed bounding spheres (`computeBoundingSphere()`) for accurate frustum culling and shadow-caster pruning on `<1m` shrubs.
   - Reduces exterior foliage draw calls from `~350+` individual mesh draws down to **`14` instanced draws**.
2. **2-Tier Exterior Architecture LOD (`<Detailed distances={[0, 165]}>`):**
   - Automatically transitions `starkmansion_exterior` from `70,507` triangles (`<165m`) to `starkmansion_exterior_lod1.glb` (`16,893` triangles, `-76%`, generated via Blender 4.2 decimation) beyond `165m`.
3. **On-Demand Spatial Zone Streaming & Vertical Floor Occlusion Culling (`InteriorMansion.tsx`):**
   - Only architectural core zones visible through exterior glass (`interior_shells`, `exterior_details`, `interior_glass_doors` = `24.71 MB`) mount on initial aerial load.
   - Heavy furnishing zones (`interior_hall_of_armor`, `interior_living_upper`, `interior_workshop_garage`, `interior_guesthouse_bath`) lazy-stream via React `<Suspense>` only once the player/camera enters range.
   - 8 Hz vertical floor occlusion culler hides underground workshop/garage meshes (`225` meshes) when outdoors/upstairs (`y > 32.2m`) and hides upstairs living/bedroom meshes (`402` meshes) + upstairs point lights when exploring the underground Hall of Armor / Sub-Basement Hub (`y < 27.6m`), saving **`400–650` draw calls per frame**.
4. **Adaptive Resolution (`<PerformanceMonitor>`) & GPU Memory Disposal (`gpuDisposal.ts`):**
   - Dynamically scales canvas `dpr` within each preset's `[minDpr, maxDpr]` window based on real frame times.
   - Explicit `.dispose()` cleanup on `InstancedMesh` buffers and upgraded `MeshPhysicalMaterial`s prevents VRAM leaks across preset/component lifecycles.

## 3. Adaptive Graphics Presets (`src/config/graphics.ts`)

| Preset | DPR Window | Shadow Map | Anisotropy | Env Map | SSAO + SMAA | Bloom & Grading | Contact Shadows |
|---|---|---:|---:|---:|---|---|---|
| **LOW** | `0.75 – 1.0` | Off (`1024` ready) | `2x` | `128px` | Off | Off | Off |
| **MEDIUM** | `1.0 – 1.25` | `2048²` PCFSoft | `4x` | `256px` | Off | On | Off |
| **HIGH** | `1.0 – 1.5` | `2048²` PCFSoft | `8x` | `256px` | On (`12` samples) | On | On |
| **ULTRA** | `1.25 – 2.0` | `4096²` PCFSoft | `16x` | `512px` | On (`21` samples) | On | On |
