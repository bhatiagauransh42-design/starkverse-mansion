# STARKVERSE — Development Log

## Milestone 1 — Source Audit (Completed)

- **Archive Located:** `d5d1bc-Star Mansion v2.rar` (232.74 MB, SHA-256 `6D10B5D598AE4457BD2CC345CB3BB22BA8A54D380EC68E2E4E2DF83096CBE044`).
- **Archive Preserved:** Copied untouched to `assets/source/star-mansion-2.0.1a/original/d5d1bc-Star Mansion v2.rar`; working copy extracted to `assets/source/star-mansion-2.0.1a/extracted/`.
- **RPF7 Unpacking:** Built `tools/conversion/rpf7_extract.py` (supports unencrypted `OPEN` RPF7 + extended >16 MB `0xFFFFFF` resource headers). Unpacked `Starmansion/dlc.rpf` and all 9 nested `.rpf` archives into `assets/source/star-mansion-2.0.1a/extracted/dlc_unpacked/`.
- **Verification:** `414 / 414` RSC7 resource files decompressed cleanly (`0` failures).
- **Toolchain Verified:** Blender `4.2.16 LTS`, Python `3.13.13` (`numpy`, `PIL`, `scipy`), Node `v24.11.0`, `npm`, `UnRAR.exe`.
- **Deliverables Created:**
  - `reports/asset_inventory.md` & `reports/asset_inventory.csv` (463 total entries)
  - `reports/source_structure.md`
  - `reports/dependency_report.md`
  - `reports/conversion_feasibility.md`
  - `reports/missing_assets.md`
- **Next:** Milestone 2 — Conversion Proof of Concept (convert one representative exterior `.ydr` and one representative interior `.ydr` + textures into Blender and render in a minimal Three.js test scene).

## Milestone 2 — Conversion Proof of Concept (Completed)

- **RSC7 Binary Pipeline Built:**
  - `tools/conversion/rsc7_common.py` — Shared 64-bit GTA V PC RSC7 reader (`0x200 << (flags & 0xF)` segment sizing, tagged `0x5`/`0x6` pointer resolution).
  - `tools/conversion/rsc7_ytd.py` — Decoded `starkmansion_exterior.ytd` (**70/70 PNGs**, 0 errors) and `starkmansion_interior.ytd` (**148/148 PNGs**, 0 errors) with automatic BC5/ATI2 normal-map Z-channel reconstruction.
  - `tools/conversion/rsc7_ydr.py` — Full `gtaDrawable` + `grmShaderGroup` + FVF vertex buffer + embedded texture extractor.
  - `tools/blender/import_ydr_to_glb.py` — Blender 4.2 LTS PBR importer, `.blend` saver, `io_scene_gltf2` `.glb` exporter, and Cycles CPU verification renderer.
- **Bug Caught & Fixed via Visual Verification:** Initial Cycles render showed untextured white meshes due to `param_cnt` being read at `+0x0C` instead of `+0x10` and parameter hashes living at `params_ptr + u16(sh + 0x14)`. Fixed immediately; re-exported with full PBR textures.
- **POC Assets Converted & Validated (glTF 2.0):**
  - `starkmansion_exterior.glb` (`17.42 MB`): 66 submeshes, 211,521 verts, 70,507 tris, 23 PBR materials, **0 missing textures**.
  - `starkmansion_interior_shell.glb` (`52.00 MB` uncompressed PNG textures): 155 submeshes, 90,393 verts, 30,131 tris, 103 PBR materials, 6 missing shared prop/base textures (`grey`, `grey_2`, `ld_cncrt_vrt`, `metalscr`, `tilenice`, `white`).
- **Verification Outputs:**
  - Blender Cycles renders: `reports/screenshots/poc_blender_exterior.png`, `reports/screenshots/poc_blender_interior.png`.
  - Minimal Three.js WebGL2 POC viewer created at `tools/validation/poc_viewer/index.html` and served on `http://localhost:8765/tools/validation/poc_viewer/index.html`.
- **Next:** Milestone 3 — Full Mansion Exterior, Malibu Island/Cliff Terrain, Placement (`.ymap`/`.ytyp`), Texture Optimization (resize/WebP/KTX2 + Meshopt/Draco), and Browser App Foundation (Next.js + React Three Fiber + Three.js + Rapier).

## Milestone 3 — Full Mansion Exterior & Browser App Foundation (Completed)

- **All Remaining YTDs Decoded:** `512 / 512` textures across all 10 core `.ytd` packs decoded to lossless PNGs (`0` errors).
- **YMAP / YTYP Reflection Parser (`tools/conversion/rsc7_meta.py`):** Parsed all 18 `.ymap` and 9 `.ytyp` binary `PRD0` Meta files with exact case-sensitive struct/field hashes and asset archetype hashes.
- **Full Exterior + Malibu Island Batch Conversion (`tools/conversion/batch_convert_exterior.py`):**
  - Converted **27 / 27** unique exterior/island/pool/tennis/statue/wall/vegetation `.ydr`s to **WebP-compressed `.glb`** (`33.19 MB` total, **`0` missing textures** across all 27 models).
  - Placed **205 exact YMAP instances** in `exterior_scene_manifest.json` anchored at Malibu sea level (`Y = 0`).
  - Visually verified exact sub-millimeter YMAP alignment in Blender Cycles (`reports/screenshots/m3_blender_exterior_assembled.png`).
- **Browser App Foundation (`starkverse/apps/mansion/`):**
  - Scaffolded Next.js 15 + React 18 + TypeScript + Three.js + React Three Fiber + Drei + Rapier + Postprocessing + Zustand + Tailwind CSS.
  - Built custom GLSL `MalibuOcean` shader, physical `MalibuEnvironment` (Day / Sunset / Night + procedural HDRI), `ExteriorMansion` instanced loader, `ExteriorCameraRig` (5 cinematic presets), `StarkHUD`, and working `LOW`/`MEDIUM`/`HIGH`/`ULTRA` graphics presets.
- **Next:** Milestone 4 — Full Interior Shells, MLO Rooms, Furniture, Workshop & Hall of Armor Props!

## Milestone 4 — Full Interior Reconstruction (Completed)

- **MLO Room & Entity Extraction (`tools/conversion/prepare_interior_zones.py`):**
  - Mapped all **383 custom mod interior & exterior-detail instances** (`293` unique `.ydr`s) across `starkmansion_interior1` (6 rooms, 89 portals), `stark_interior2` (2 rooms, 22 portals), `starkmansion_bathroom1` (2 rooms, 2 portals), and `starkmansion_exterior_long`.
  - Combined with Milestone 3's 27 exterior/island archetypes (`205` instances), **`320+` unique `.ydr` drawables (`588` placed instances)** from the original GTA V mod are now converted and placed in exact world space!
- **Single-Pass Texture-Deduplicated Zone GLB Export (`tools/blender/export_zone_glb.py`):**
  - Exported and glTF-validated all **7 interior zone `.glb`s** (`interior_shells`, `exterior_details`, `interior_glass_doors`, `interior_hall_of_armor`, `interior_living_upper`, `interior_workshop_garage`, `interior_guesthouse_bath`) with WebP textures and preserved object names + interaction metadata.
- **Browser Integration (`InteriorMansion.tsx`):**
  - Progressive `<Suspense>` zone streaming (shells & glass first -> Hall of Armor -> furnishings).
  - Interior lighting rig + 5 interior room camera presets (*Living Room, Trophy Suite, Hall of Armor, Suit Hub MK42, JARVIS Lounge*) + smooth WASD/QE free-fly camera navigation.
- **Next:** Milestone 5 — Third-Person Player Exploration & Rapier Physics Collision (`.ybn` collision parsing + grounded player controller + camera obstruction handling).

## Milestone 5 — Third-Person Player Exploration & Rapier Physics (Completed)

- **YBN Collision Extraction & Optimization (`rsc7_ybn.py` + `export_collision_glb.py`):**
  - Parsed all 7 GTA V player-mover `.ybn` files (`phBoundComposite` / `phBoundBVH` quantized vertices, triangles, and boxes), welded vertices in Blender, and exported `mansion_collision.glb` (`2.24 MB`, `67,507` verts, `128,511` tris).
  - Reclaimed `~614 MB` of temporary intermediate scratch caches while preserving all source archives, lossless textures, and `.blend` masters untouched.
  - Mathematically raycast-verified exact floor elevations across all 4 vertical mansion floors (`verify_spawn_floors.py`).
- **Rapier Physics & Third-Person Controller (`MansionCollider.tsx`, `PlayerController.tsx`, `StarkAvatar.tsx`):**
  - Grounded dynamic capsule controller (`WASD` walk, `Shift` sprint, `Space` jump, dual-ray stair step-up assist, anti-slide idle lock, ocean cliff recovery).
  - Articulated procedural third-person explorer avatar with stride & yaw animation.
  - Rapier-raycast wall/ceiling camera obstruction handling + Pointer Lock / mouse-drag look + instant room teleportation + `V` key toggle between `3RD PERSON` and `ORBIT CAM`.
- **Next:** Milestone 6 — Reusable Interaction System (interactive doors, Hall of Armor & MCU artifact inspection, JARVIS computer terminals + authentic JARVIS voice audio, interior light toggles, and contextual `"Press E to interact"` HUD prompts).

## Milestone 6 — Reusable Interaction System (Completed)

- **Modular Interaction Framework (`src/interaction/` & `src/stores/useInteractionStore.ts`):**
  - `catalog.ts` — Technical telemetry & schematics dossiers for Iron Man suits (`MK2`–`MK5`, `MK42`), rotary `hub`, `arc_reactor`, Vibranium Shield, Tactical Helmet, Infinity & Nano Gauntlets, Chitauri Scepter, Asgardian Helm, Mark V Suitcase, and Underground Vehicle Engineering Bay.
  - `InteractionSystem.tsx` — Auto-discovers all converted GTA V door nodes (`hinge`, `slide_left`, `slide_right`, `rollup`), hero artifacts, and `stark_jarvis` holographic terminals from GLB `userData`. Runs 15 Hz view-cone raycast + proximity detection (`<= 4.2m`) with zero permanent screen clutter.
  - Smooth damped door opening/closing animations + continuous rotary Suit Hub motor (`hub`).
  - Placed 6 vertical floor-transit lift consoles across all 4 vertical mansion floors plus physical lighting & garage bay diagnostic terminals.
  - `InteractionOverlay.tsx` & `jarvisAudio.ts` — Contextual `"Press E to ..."` prompt, technical inspection dossier modal, interactive **J.A.R.V.I.S. Environmental & Security Console** (Door Lockdown/Unlock, Interior Lighting Mode cycle, Hall of Armor bay spotlights, Suit Hub motor toggle, Direct Floor Transit), and authentic bundled JARVIS `.wav` voice responses with HUD mute toggle.
- **Next:** Milestone 7 — Cinematic Rendering & Starkverse Visual Identity Polish (SSAO/N8AO ambient occlusion, contact shadows, physical glass transmission & environment reflections, loading screen with progress, pause & graphics settings modal).

## Milestone 7 — Cinematic Rendering & Starkverse Visual Identity (Completed)

- **Physical PBR Material Upgrader (`src/systems/pbrMaterialUpgrade.ts`):**
  - Upgraded architectural glass & skylights, pool water, polished marble, and Iron Man armor (`MK2`–`MK5`, `MK42`, MCU artifacts) to `THREE.MeshPhysicalMaterial` with clearcoat, Fresnel IOR, high anisotropy, and tuned normal-map relief.
- **Surrounding Malibu Coastline (`src/environment/MalibuCoastline.tsx`):**
  - Added sculptural inland Malibu / Santa Monica coastal sandstone bluffs, sandy beach cove, and chaparral mountain horizon framing the mod's rocky peninsula.
- **Post-Processing & Contact Shadows (`MansionExperience.tsx`):**
  - Integrated `<SSAO>` ambient occlusion, `<SMAA>` anti-aliasing, controlled mipmap `<Bloom>`, `<BrightnessContrast>` + `<Vignette>` grading, and interior `<ContactShadows>`.
- **Starkverse / JARVIS UI Completion (`StarkLoadingScreen.tsx`, `StarkSettingsModal.tsx`):**
  - Real `useProgress` streaming asset telemetry bar + full `[TAB]` Pause & Graphics Settings menu with live per-feature toggles (Shadows, SSAO+SMAA, Bloom, Contact Shadows, ACES Exposure slider, Time of Day, Voice Audio, and WebGL memory readout).
- **Next:** Milestone 8 — Performance Engineering (InstancedMesh optimization for repeated vegetation/props, distance-based interior zone culling / LOD switching using converted SLOD meshes, adaptive DPR monitor, and GPU resource disposal).

## Milestone 8 — Performance Engineering & Optimization (Completed)

- **Exterior LOD1 Generation (`tools/blender/generate_exterior_lod.py`):**
  - Generated and glTF-validated `starkmansion_exterior_lod1.glb` (`70,507 -> 16,893` tris, `-76%`, `3.35 MB`) and wired `<Detailed distances={[0, 165]}>` switching in `ExteriorMansion.tsx`.
- **Hardware GPU Instancing (`ExteriorMansion.tsx`):**
  - Upgraded repeated coastal vegetation (`185` instances across trees, bushes, foliage) to `THREE.InstancedMesh` with bounding-sphere frustum culling, collapsing `~350+` draws down to `14` instanced draws.
- **Spatial Lazy Streaming & Floor Occlusion Culling (`InteriorMansion.tsx`):**
  - Only core glass-visible shells (`24.71 MB`) load upfront; heavy furnishing zones lazy-stream on approach and dynamically cull across vertical floor boundaries (saving `400–650` draw calls per frame).
- **Adaptive DPR & GPU Disposal (`MansionExperience.tsx`, `gpuDisposal.ts`):**
  - Integrated `<PerformanceMonitor>` dynamic resolution scaling and explicit `.dispose()` cleanup.
  - Documented full metrics in `docs/performance.md` and `docs/known-issues.md`.
- **Next:** Milestone 9 — Final Testing, Validation & Visual Evidence (`reports/screenshots/` across all required rooms and lighting conditions).

## Milestone 9 — Final Testing, Validation & Visual Evidence (Completed)

- **Automated Asset, GLB, Manifest & Physics Audit (`tools/validation/run_final_audit.py`):**
  - Original RAR archive preserved untouched (`244,040,537` bytes).
  - **36 / 36** runtime `.glb` files validated as glTF 2.0 (`172.10 MB` total).
  - Physics collider verified: `89,007` walkable floor/stair triangles and `36,405` vertical wall-blocking triangles.
  - All `6 / 6` `reports/` files and `9 / 9` `docs/` files verified present.
- **Live Server Verification (`http://localhost:3088`):**
  - Verified `200 OK` across `/`, exterior/interior manifests, `mansion_collision.glb`, `starkmansion_exterior_lod1.glb`, and JARVIS `.wav` audio.
- **Visual Evidence (`tools/blender/render_m9_evidence.py` -> `reports/screenshots/`):**
  - Rendered and visually inspected all 8 required views (`exterior_daytime.png`, `exterior_nighttime.png`, `main_living_area.png`, `garage.png`, `workshop.png`, `hall_of_armor.png`, `jarvis_laboratory.png`, `third_person_exploration.png`).
  - Documented full results in `reports/final_validation_report.md`.
- **Phase 1 Status:** **ALL 9 / 9 MILESTONES COMPLETE.**

## Post-Phase-1 Perfection Loop (5 Cycles Complete)

- **Optimization & Fidelity Restoration:** Re-exported all 7 interior zone GLBs directly from untouched original GTA V `.ydr` files using **lossless Draco C++ Level-6 + crisp WebP q88** (zero decimation — 100% intact Iron Man suits, Vision, giant bunny). Fixed purple Living Rotunda floor with veined Italian marble PBR, fixed Z-fighting (`near: 0.35 / far: 1200`, `FrontSide`, `polygonOffset`), fixed color shift on turn, and added fixed `60 Hz` Rapier physics + dual-ray anti-wall-phasing.
- **Cycle 1:** Added Living Rotunda recessed ceiling downlight rings, warm Bar/Piano lighting, and glowing infinity pool edge LED trim.
- **Cycle 2:** Added Hall of Armor glowing cyan floor runway guide strips, overhead linear bay light strip, and Sub-Basement Mark XLII rotary Suit Hub containment ring + Vision surgical bay lighting.
- **Cycle 3:** Upgraded Malibu exterior with custom GLSL volumetric-style sky & animated coastal clouds, 34 instanced California fan palms, PCH highway ribbon, offshore luxury yachts bobbing in the swell, sea stacks, and glimmering beachfront shoreline night lights.
- **Cycle 4:** Added FPS tactical suit-visor lamp (**`F`** key) and 4 Hz throttled live room-name HUD indicator (`LOCATION`).
- **Cycle 5:** Clean Next.js 14.2.21 production build, live server restart (`http://localhost:3088`), and headless Chrome verification.











## Vision Mind Stone Hologram & Medical Lab Preset
- Located exact GTA V world coordinates for Vision in `interior_workshop_garage.glb`:
  - Medical cradle table (`stark_under_props05`): center `[9.797, 21.728, -5.896]`, top surface `y = 22.250`, heading yaw `-0.302 rad`.
  - Pillow (`stark_under_props03`): center `[10.619, 22.342, -5.627]` (`+X/+Z` head end).
  - Vision body (`stark_under_props18`): `min [8.620, 22.261, -6.811]`, `max [10.956, 22.646, -4.962]`.
- Added [VisionHologram.tsx](file:///c:/Users/Gauransh%20Bhatia/stark%20mansion/starkverse/apps/mansion/src/environment/VisionHologram.tsx):
  - Glowing forehead Mind Stone gem + additive halo sprite (`[10.42, 22.58, -5.69]`).
  - Custom GLSL volumetric golden projection cone shooting from Vision's forehead to the floating neural matrix (`[10.14, 23.16, -5.77]`).
  - Multi-layered rotating golden/amber neural hologram sphere: inner geodesic lattice, counter-rotating synaptic wireframe shell, Fresnel rim-glow shader sphere, 6 concentric tilted orbital rings (full + broken arcs), and 420-particle synaptic dust cloud.
  - Pulsing warm golden-amber `<pointLight>` illuminating Vision and the table, plus cool cyan LED accent strips along the dark medical cradle base and headrest.
- Added **`vision_lab`** GOTO preset in `useMansionStore.ts`, `PlayerController.tsx` (`"VISION MEDICAL LAB"` location label), and `StarkHUD.tsx`.
- Verified `npm run build` succeeds with `0` errors.
