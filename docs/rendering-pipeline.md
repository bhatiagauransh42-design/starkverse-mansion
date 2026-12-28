# STARKVERSE — WebGL2 Cinematic Rendering Pipeline

## 1. Baseline & Tone Mapping

- **WebGL2 High-Performance Context** with **ACES Filmic Tone Mapping** (`THREE.ACESFilmicToneMapping`) and live user-adjustable exposure compensation (`0.65x`–`1.45x`).
- **3 Atmospheric Profiles (`src/config/graphics.ts`):**
  - **Malibu Daylight:** Physical `<Sky>` (`turbidity 3.5`, `rayleigh 1.2`), crisp `3.1` intensity solar directional shadows, deep teal-to-azure Pacific Ocean.
  - **Golden Hour Sunset:** Low-elevation warm solar key (`#ff9b52`), warm coastal mist (`#c98b73`), automatic interior & terrace accent lighting.
  - **Pacific Night:** `<Stars>` skyfield, cool moonlight rim, full architectural warm residential lighting + cool cyan Hall of Armor spotlighting.

## 2. Physically-Based Material Upgrades (`src/systems/pbrMaterialUpgrade.ts`)

- **Architectural Glass & Skylights:** Upgraded to `THREE.MeshPhysicalMaterial` (`ior: 1.52`, `clearcoat: 1.0`, `clearcoatRoughness: 0.03`, `reflectivity: 0.92`, `opacity: 0.24`, `depthWrite: false`, `envMapIntensity: 2.1`).
- **Iron Man Suits (`MK2`–`MK5`, `MK42`) & Metallic Artifacts:** Automotive clearcoat `THREE.MeshPhysicalMaterial` (`metalness >= 0.86`, `roughness <= 0.22`, `clearcoat: 0.88`, `clearcoatRoughness: 0.07`, `envMapIntensity: 1.85`).
- **Polished Italian Marble & Granite:** Subtle clearcoat (`0.42`) + anisotropic normal/albedo filtering (`up to 16x` on `ULTRA`).
- **BC5 Normal Reconstruction:** All 2-channel GTA V `ATI2/BC5` tangent-space normal maps have reconstructed Z channels (`sqrt(1 - x^2 - y^2)`) with `1.2x` micro-relief normal scaling.

## 3. Surrounding Malibu Environment

- **Original Mod Cliff Peninsula:** `starkmansion_island_01`–`09` + custom coastal trees/vegetation (`205` YMAP-placed instances).
- **Pacific Ocean (`src/shaders/MalibuOcean.tsx`):** Custom GLSL wave-normal ocean at `Y = 0` with Fresnel sky reflections, sun specular glints, shallow cliff-base water color shift, and distance fog.
- **Santa Monica Coastal Mountains & Cove (`src/environment/MalibuCoastline.tsx`):** Procedural vertex-colored coastal sandstone bluffs, sandy cove, and chaparral ridges framing the inland horizon (`x > 235m`) without overlapping original mod geometry.

## 4. Post-Processing & Shadow Pipeline

- **Directional PCFSoft Shadow Maps:** `1024²` (`LOW`) -> `2048²` (`MEDIUM`/`HIGH`) -> `4096²` (`ULTRA`) with tuned `normalBias: 0.04`.
- **Interior Contact Shadows:** Baked single-frame `<ContactShadows>` grounding furniture and armor bays in the Main Living Rotunda (`Y = 32.91m`) and Hall of Armor (`Y = 25.16m`).
- **EffectComposer (`HIGH` / `ULTRA` or custom override):**
  - Screen-Space Ambient Occlusion (`<SSAO>`, `12`–`21` samples, `radius: 0.22`)
  - Controlled Mipmap-Blur `<Bloom>` (`luminanceThreshold: 0.93`, `intensity: 0.22`–`0.28` — never washing out residential interiors)
  - Subtle `<BrightnessContrast>` & `<Vignette>` color grading
  - `<SMAA>` subpixel morphological anti-aliasing
