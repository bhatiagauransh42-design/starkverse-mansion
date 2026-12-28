# STARKVERSE — Asset Conversion Pipeline

## Pipeline Overview

```text
d5d1bc-Star Mansion v2.rar (preserved original)
  └─> UnRAR.exe -> assets/source/star-mansion-2.0.1a/extracted/Starmansion/dlc.rpf
        └─> tools/conversion/rpf7_extract.py (OPEN RPF7 + 0xFFFFFF extended-size support)
              └─> assets/source/star-mansion-2.0.1a/extracted/dlc_unpacked/ (414 RSC7 resources)
                    ├─> tools/conversion/rsc7_ytd.py -> PNG textures (+ BC5 normal Z-reconstruction)
                    ├─> tools/conversion/rsc7_ydr.py -> .json + .npz (meshes, normals, UVs, shaders, embedded textures)
                    └─> tools/blender/import_ydr_to_glb.py (Blender 4.2 LTS)
                          ├─> .blend (editable PBR master)
                          ├─> .glb (glTF 2.0 Y-up browser asset)
                          └─> Cycles CPU verification PNG
```

## Key Technical Decisions

1. **Direct Python RSC7 Parsing**: Eliminates external Windows GUI dependencies (CodeWalker/OpenIV) and makes every conversion 100% deterministic, scriptable, and reproducible.
2. **Coordinate System & UV Conventions**:
   - GTA V uses Z-up meters (1 unit = 1 meter). Blender uses Z-up meters, so geometry imports at 1:1 architectural scale (`starkmansion_exterior`: `115.8m × 90.1m × 25.2m`).
   - GTA V uses DirectX V-down UVs; `import_ydr_to_glb.py` flips `v = 1.0 - v` during Blender UV assignment.
   - Blender's `io_scene_gltf2` (`export_yup=True`) converts Z-up -> glTF/Three.js Y-up automatically.
3. **Normal Maps (BC5 / ATI2)**:
   - GTA V stores tangent-space normals in 2-channel BC5 (`ATI2`). `rsc7_ytd.py` reconstructs the blue Z-channel (`z = sqrt(max(0, 1 - x^2 - y^2))`) so normals work natively with Three.js & Blender `NormalMap` nodes.
4. **Shader -> PBR Mapping**:
   - Reads exact GTA V `grmShaderFx` parameter count (`+0x10`) and hash table (`params_ptr + u16(sh + 0x14)`), mapping `DiffuseSampler` -> Base Color, `BumpSampler` -> Normal Map (Non-Color), `SpecSampler` -> inverted Roughness, `emissive*` -> Emission, and `glass*`/alpha buckets -> Transmission/Alpha.
