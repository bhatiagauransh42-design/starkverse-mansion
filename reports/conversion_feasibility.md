# Star Mansion 2.0.1a — Conversion Feasibility Report

## Executive Summary

**Feasibility: HIGH (100% of source archives are unencrypted and structurally intact).**

All 414 GTA V RSC7 resource files inside `Starmansion/dlc.rpf` (361 `.ydr`, 13 `.ytd`, 9 `.ybn`, 3 `.ydd`, 18 `.ymap`, 9 `.ytyp`, 1 `.ycd`) extracted and decompressed with **0 errors**.

## Conversion Pipeline Architecture

Because CodeWalker and OpenIV are not installed on this machine (and CodeWalker expects a local GTA V installation for full operation), we have two legitimate engineering paths:

### Primary Path (Self-Contained, Automated, Zero External Dependencies): Direct Python RSC7 Parser -> Blender 4.2 -> GLB
1. **RPF7 Extraction (`tools/conversion/rpf7_extract.py`)**: Already built and verified (414/414 RSC7 resources extracted).
2. **YTD / Embedded Texture Extraction (`tools/conversion/rsc7_ytd.py`)**:
   - Parse GTA V `RageTextureDictionary` (RSC7 version 13) virtual/physical segments.
   - Extract all DXGI/D3D DDS textures (`DXT1/BC1`, `DXT3/BC2`, `DXT5/BC3`, `ATI1/BC4`, `ATI2/BC5` normal maps, `BC7`, `A8R8G8B8`).
   - Decode to lossless PNG (and optionally KTX2 for browser runtime) via Python (`Pillow` / `numpy` BCn decoder), preserving exact texture names and shader slots (diffuse, bump/normal, specular/roughness, emissive, opacity).
3. **YDR / YDD Geometry & Material Extraction (`tools/conversion/rsc7_ydr.py`)**:
   - Parse GTA V `Drawable` (RSC7 version 165) -> `ShaderGroup` (shaders, texture refs, embedded `TextureDictionary`, material params) + `DrawableModels` (LODs: High/Med/Low/VLow) -> `Geometry` (`VertexBuffer`, `VertexDeclaration` / FVF, `IndexBuffer`).
   - Export directly to Blender 4.2 via Blender Python (`bpy`) with exact vertex positions, normals, tangents, multi-UV channels, vertex colors, and PBR `Principled BSDF` material graphs mapped from GTA V shaders (`default`, `normal`, `normal_spec`, `glass`, `emissive`, `decal`, etc.).
   - Export browser-ready `.glb` files via Blender's built-in `io_scene_gltf2`.
4. **YMAP / YTYP Placement & MLO Parsing (`tools/conversion/rsc7_meta.py`)**:
   - Parse GTA V `PsoFile` / `RbfFile` / `Meta` (RSC7 version 2) binary structures in `.ymap` and `.ytyp` files to extract exact world coordinates, quaternion rotations, scales, MLO room definitions, portals, and entity-to-archetype bindings.
5. **YBN Collision Parsing (`tools/conversion/rsc7_ybn.py`)**:
   - Parse GTA V `Bounds` (`PhBoundComposite`, `PhBoundBVH`, `PhBoundGeometry`, `PhBoundBox`) to generate clean, simplified physics colliders for Rapier.

### Optional Secondary Path (If Desired Later)
- Install **CodeWalker** (for `.ydr.xml` / `.ytd.xml` export) + **Sollumz** addon for Blender 4.2. Not required if our direct Python RSC7 parser passes Milestone 2 Proof-of-Concept validation cleanly.

## Per-Format Feasibility Matrix

| Format | Files | Feasibility | Notes & Risks |
|---|---:|---|---|
| `.ydr` | 361 | **High** | Standard GTA V PC RSC7 v165 Drawables. Need to support standard FVF vertex layouts (pos, normal, color, UV0/UV1, tangent) and multi-material submeshes. |
| `.ytd` | 13 (10 needed) | **High** | Standard RSC7 v13 TextureDictionaries. Note: BC5 normal maps store X,Y and require reconstructing Z (`sqrt(1 - x^2 - y^2)`) in Python for Three.js PBR. |
| `.ymap` | 18 | **High** | Standard GTA V Meta/PSO/RBF format. Gives exact world transforms for exterior, island, interiors, lights, and props. |
| `.ytyp` | 9 | **High** | Standard GTA V Meta/PSO/RBF format. Defines MLO rooms, portals, and interior entity placements. |
| `.ybn` | 9 | **Medium-High** | Standard RSC7 v43 Bounds. Complex BVH meshes will be simplified/cleaned in Blender for Rapier trimesh/convex colliders. |
| `.ydd` | 3 (2 needed) | **High** | Dictionary of Drawables (LOD meshes). |
| `.wav` | 19 | **Direct** | Standard PCM WAV files; playable via Web Audio API (subject to permissions). |
| `.ycd` | 1 | **Low-Medium** | Animation clip dictionary; doors/elevators can be cleanly animated procedurally in Three.js/Rapier instead. |
| `.asi` / `.dll` | 6 | **N/A** | Compiled x64 GTA V plugins; never executed. Behavior (doors, JARVIS triggers) will be re-implemented cleanly in TypeScript. |
