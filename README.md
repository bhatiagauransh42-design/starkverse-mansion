# STARKVERSE — Phase 1: Star Mansion 2.0.1a

**[Cloudflare Live Site → https://starkverse-mansion.craft-frontend.workers.dev](https://starkverse-mansion.craft-frontend.workers.dev)**  
**[GitHub Pages Mirror → https://bhatiagauransh42-design.github.io/starkverse-mansion/](https://bhatiagauransh42-design.github.io/starkverse-mansion/)**

![Star Mansion Exterior — Malibu Coastline](./reports/screenshots/m3_blender_exterior_assembled.png)

A cinematic, first-person (FPS) interactive 3D web reconstruction of Tony Stark's Malibu mansion, built by reverse-engineering the **Star Mansion 2.0.1a** GTA V mod (`d5d1bc-Star Mansion v2.rar`) via a reproducible Python + Blender 4.2 pipeline into **Next.js 14 / React Three Fiber / Three.js / Rapier Physics**.

> **Important Legal & Asset Notice:**  
> This repository contains the **original source code, conversion tooling, shaders, React/Next.js browser runtime, documentation, and audit reports**.  
> The original third-party GTA V mod archive (`d5d1bc-Star Mansion v2.rar`) and its extracted/converted binary assets (`.ydr`, `.ytd`, `.ybn`, `.ymap`, `.glb`, `.wav`) are **intentionally excluded via `.gitignore`** to respect the original mod creators (*JDeezNutz, Dekurwinator, meimeiriver, Raymax, Rechkunov*) and GitHub's file size limits.

---

## Walkthrough Showcase Videos

> Compiled at `1280×720 @ 30fps` (H.264 MP4) from the Blender Cycles and runtime renders in [`reports/screenshots/`](./reports/screenshots) using [`tools/validation/build_walkthrough_videos.py`](./tools/validation/build_walkthrough_videos.py).

- **[Full Mansion Walkthrough (`stark_mansion_full_walkthrough.mp4`, 4.2 MB)](./reports/videos/stark_mansion_full_walkthrough.mp4)** — Malibu exterior (day & night), living rotunda, Hall of Armor, workshop, underground garage, and J.A.R.V.I.S. laboratory.
- **[Exterior → Hall of Armor Highlight Reel (`stark_mansion_exterior_to_armor.mp4`, 1.6 MB)](./reports/videos/stark_mansion_exterior_to_armor.mp4)** — Quick showcase reel from the cliffside exterior to the armor vault.

https://raw.githubusercontent.com/bhatiagauransh42-design/starkverse-mansion/main/reports/videos/stark_mansion_full_walkthrough.mp4

https://raw.githubusercontent.com/bhatiagauransh42-design/starkverse-mansion/main/reports/videos/stark_mansion_exterior_to_armor.mp4

---

## Visual Showcase

| Exterior (Daytime) | Exterior (Nighttime) |
| :---: | :---: |
| ![Exterior Daytime](./reports/screenshots/exterior_daytime.png) | ![Exterior Nighttime](./reports/screenshots/exterior_nighttime.png) |

| Hall of Armor (Blender Cycles 1280×720) | Living Area (Blender Cycles 1280×720) |
| :---: | :---: |
| ![Hall of Armor Cycles](./reports/screenshots/m4_blender_hall_of_armor.png) | ![Living Area Cycles](./reports/screenshots/m4_blender_living_area.png) |

| Hall of Armor (Runtime View) | Main Living Rotunda |
| :---: | :---: |
| ![Hall of Armor](./reports/screenshots/hall_of_armor.png) | ![Main Living Area](./reports/screenshots/main_living_area.png) |

| Workshop & Suit Bay | Underground Garage |
| :---: | :---: |
| ![Workshop](./reports/screenshots/workshop.png) | ![Garage](./reports/screenshots/garage.png) |

| J.A.R.V.I.S. Laboratory | Exploration View |
| :---: | :---: |
| ![JARVIS Laboratory](./reports/screenshots/jarvis_laboratory.png) | ![Exploration](./reports/screenshots/third_person_exploration.png) |

<details>
<summary><b>Conversion Proof-of-Concept Renders</b></summary>

| POC Exterior | POC Interior |
| :---: | :---: |
| ![POC Exterior](./reports/screenshots/poc_blender_exterior.png) | ![POC Interior](./reports/screenshots/poc_blender_interior.png) |

</details>

---

## Features

### 1. Reproducible GTA V → glTF/GLB Reverse-Engineering Pipeline
- Pure-Python RPF7 archive extractor (`tools/conversion/rpf7_extract.py`) supporting unencrypted `OPEN` nested packs.
- RSC7 parsers for GTA V resources:
  - `.ydr` drawable geometry & embedded textures (`tools/conversion/rsc7_ydr.py`)
  - `.ytd` texture dictionaries → lossless PNG (`tools/conversion/rsc7_ytd.py`)
  - `.ybn` physics collision bounds (`tools/conversion/rsc7_ybn.py`)
  - `.ymap` / `.ytyp` placement & metadata (`tools/conversion/rsc7_meta.py`)
- Blender 4.2 automation scripts (`tools/blender/`):
  - `import_ydr_to_glb.py` — clean YDR → GLB exporter with WebP textures
  - `export_zone_glb.py` — lossless Draco C++ Level-6 interior zone exports (zero decimation)
  - `export_collision_glb.py` — welded player-mover trimesh collision export (`mansion_collision.glb`)
  - `restore_damaged_exterior.py` — zero-decimation restoration of all exterior `.ydr` archetypes

### 2. Cinematic Browser Runtime (`starkverse/apps/mansion`)
- **Pure First-Person Exploration:** Pointer Lock mouse look (+ drag fallback), `WASD` movement, `Shift` sprint, `Space` jump, `F` suit-visor tactical lamp, subtle head-bob, stair step-up assist, and dual-height Rapier horizontal raycast anti-wall-phasing.
- **Exact Rapier Physics Collision:** Zero-copy `<TrimeshCollider>` with gravity-lock handshake until collider registration completes (`timeStep={1/60}`).
- **Hero Scenes & Custom Shaders:**
  - **Vision Medical Lab (`VisionHologram.tsx`):** Mind Stone forehead glow, custom GLSL volumetric golden projection beam, multi-layered rotating neural sphere (6 orbital rings, Fresnel shell, 480-particle golden synaptic cloud), and rail-aligned cyan cradle LED strips.
  - **Hall of Armor (`HallOfArmorBayLights.tsx`):** 5 vertical cool-white/ice-blue LED light pillars, dark recessed gunmetal vault framing, pedestal rings, and mirror-chrome / automotive clearcoat PBR upgrades for MK2–MK6.
  - **Pacific Ocean (`MalibuOcean.tsx`):** Physical Schlick Fresnel reflections, analytic sky dome + drifting sunlit cloud reflection ray, subsurface turquoise wave glow, sun glitter path, and animated lacy foam rings hugging every sea-stack rock.
  - **Malibu Coastline (`MalibuCoastline.tsx`):** High-res `156×172` ridged Santa Monica canyon mountains with slope/elevation biome shading, isotropic non-striped rock PBR, sculpted craggy sea-stack rocks with wet tidal bands, PCH highway ribbon, instanced California fan palms, bobbing Pacific yachts, and shoreline night lights.
- **Procedural PBR & Material Pipeline (`src/systems/pbrMaterialUpgrade.ts`, `proceduralPBR.ts`):**
  - Seamless tileable procedural PBR (`map` + Sobel `normalMap` + `roughnessMap`) for marble, cast concrete, brushed titanium, coastal rock, and non-striped mountain terrain.
  - Fixes missing/broken `blank_normal` purple floor material with veined Italian travertine marble.
  - Cutout alpha-tested double-sided vegetation (`alphaTest: 0.38`, `DoubleSide`) for all trees, palm fronds, and shrubs.
  - Double-sided handling for GTA V island terrain triangle soup (`shader_8bbe541f`).
- **Graphics Presets & Zero-Lag Engineering:**
  - `LOW`, `MEDIUM` (default, crisp native DPR + 8x anisotropy + 2048 frozen static shadows + native AA), `HIGH` (bloom glow for Mind Stone, Hall of Armor & Arc Reactors), and `ULTRA` (4096 shadows + SSAO + SMAA + ContactShadows).
  - Adaptive `PerformanceMonitor` DPR scaling, progressive lazy zone streaming, and floor-level occlusion culling.
- **Stark/JARVIS-Inspired HUD:** Minimal translucent dark-navy/cyan interface with room presets (`GOTO`), live room indicator, time-of-day selector (`Day` / `Sunset` / `Night`), settings panel (`TAB`), and optional JARVIS audio clips.

### 3. Alternate Pure-JS Edition (`starkverse/mansion-js`)
- Lightweight zero-download procedural Three.js WebGL2 FPS edition preserved separately.

---

## Project Structure

```text
starkverse/
  apps/
    mansion/                # Next.js 14 + R3F + Three.js + Rapier runtime
      src/
        app/                # Next.js App Router entry
        config/             # Graphics presets & Day/Sunset/Night lighting profiles
        environment/        # Malibu exterior, coastline, ocean, interior, VisionHologram, HallOfArmorBayLights
        experience/         # Canvas, Physics, PerformanceMonitor, EffectComposer
        interaction/        # Modular interaction catalog, raycasting & JARVIS audio
        player/             # Pure FPS Rapier controller
        shaders/            # Custom GLSL Pacific Ocean shader
        stores/             # Zustand state stores (zero-rerender playerPosRef)
        systems/            # PBR upgrade, procedural textures, GPU disposal
        ui/                 # Stark HUD, loading screen, settings & interaction overlays
      public/draco/gltf/    # Local offline Draco WASM decoder
  mansion-js/               # Alternate procedural pure-JS Three.js edition
tools/
  conversion/               # Python RPF7 / RSC7 parsers & batch converters
  blender/                  # Blender 4.2 GLB & collision export scripts
docs/                       # Architecture, pipeline, rendering, performance & dev log
reports/                    # Asset inventory CSV/MD, feasibility & validation reports
```

---

## Local Setup

### 1. Install & Run the Browser App
```bash
cd starkverse/apps/mansion
npm install
npm run build
npx next start -p 3088
```
Open `http://localhost:3088` in your browser.

> **Note:** To load the full mansion geometry and JARVIS audio, first place your own copy of `d5d1bc-Star Mansion v2.rar` in the workspace and run the conversion scripts under `tools/conversion/` and `tools/blender/` (requires Python 3.10+ and Blender 4.2).

### 2. Controls
- **WASD:** Move
- **Shift:** Sprint
- **Space:** Jump
- **Mouse:** First-person camera (click viewport for Pointer Lock; click-drag fallback supported)
- **E:** Interact
- **F:** Toggle suit-visor lamp
- **TAB / P:** Open settings
- **ESC:** Release Pointer Lock

---

## Tech Stack
- **Frontend:** Next.js 14.2.21, React 18.3.1, TypeScript, Tailwind CSS, Zustand
- **3D & Physics:** Three.js, React Three Fiber 8, Drei 9, `@react-three/postprocessing`, `@react-three/rapier` 1.5
- **Pipeline:** Python 3, Blender 4.2, Draco C++ Level-6 compression, WebP textures
- **Documentation:** See [`docs/`](./docs) and [`reports/`](./reports) for detailed technical notes, inventories, and verification logs.
