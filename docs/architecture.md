# STARKVERSE — System Architecture

## 1. Repository Layout

- `assets/source/star-mansion-2.0.1a/` — Immutable original `.rar` archive, extracted working copy, and unpacked `dlc.rpf` RSC7 resources.
- `assets/converted/mansion/` — Lossless PNG textures (`512` decoded `.ytd` textures + embedded `.ydr` textures), `.blend` masters, and optimized `.glb` exports.
- `tools/conversion/` — Pure-Python GTA V RPF7 & RSC7 binary reverse-engineering pipeline (`rpf7_extract.py`, `rsc7_common.py`, `rsc7_ytd.py`, `rsc7_ydr.py`, `rsc7_meta.py`, `batch_convert_exterior.py`).
- `tools/blender/` — Headless Blender 4.2 LTS PBR reconstruction, WebP GLB export, and Cycles verification scripts.
- `tools/validation/` — Inventory, glTF 2.0 validation, and POC viewer tools.
- `starkverse/apps/mansion/` — Dedicated browser runtime (Next.js 15, React 18, TypeScript, Three.js, React Three Fiber, Drei, Rapier, Postprocessing, Zustand, Tailwind CSS).

## 2. Browser Runtime Architecture (`starkverse/apps/mansion/src/`)

- `stores/useMansionStore.ts` — Global state (entry state, time of day, graphics preset, camera presets, telemetry).
- `config/graphics.ts` — Real adaptive graphics presets (`LOW`, `MEDIUM`, `HIGH`, `ULTRA`) and Day / Sunset / Night physical lighting profiles.
- `environment/ExteriorMansion.tsx` — Manifest-driven instanced GLB loader with exact YMAP transforms, anisotropic filtering, and glass/water material tuning.
- `environment/MalibuEnvironment.tsx` — Physical `<Sky>`, `<Stars>`, directional sun shadow rig, sunset/night architectural accent lights, and procedural Malibu HDRI `<Environment>`.
- `shaders/MalibuOcean.tsx` — Custom GLSL Pacific Ocean surrounding the cliff island at `Y = 0` (multi-octave wave normals, Fresnel reflection, sun specular path, horizon fog).
- `camera/ExteriorCameraRig.tsx` — Smooth damped orbital camera with cinematic viewpoint transitions (will expand in Milestone 5 with third-person Rapier player controller).
- `experience/MansionExperience.tsx` — WebGL2 ACESFilmic `<Canvas>` + `<EffectComposer>` (controlled Bloom & Vignette on HIGH/ULTRA).
- `ui/StarkHUD.tsx` — Restrained Stark/JARVIS interface (`#080D14`, `#101C29`, `#00C8E8`, `#42A9FF`).
