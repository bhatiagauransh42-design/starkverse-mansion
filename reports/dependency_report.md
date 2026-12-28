# Star Mansion 2.0.1a — Dependency & Licensing Report

## 1. Internal Asset Dependencies (from `content.xml` and RPF structure)

1. **Exterior Assembly**:
   - `stark_metadata.rpf` (`starkmansion_exterior_01.ymap`, `starkmansion_exterior_02.ymap`, `starkmansion_exterior_02_critical.ymap`, `starkmansion_exterior_long.ymap`) places archetypes defined in `starkmansion_exterior.ytyp`, `starkmansion_exterior_01_strm.ytyp`, `starkmansion_exterior_02_strm.ytyp`.
   - Those archetypes reference geometry in `stark_exterior.rpf` (`starkmansion_exterior.ydr`, `starkmansion_island_01..09.ydr`, `stark_tenniscourt.ydr`, railings, statue) and textures in `starkmansion_exterior.ytd` (plus embedded textures inside `.ydr` files).
2. **Interior MLO Assembly**:
   - `starkmansion_placement.rpf` places 4 interior MLOs:
     - `starkmansion_interior_1` (`.ymap` + `.ytyp`) — main mansion interior
     - `starkmansion_interior_2` (`.ymap` + `.ytyp`) — underground workshop / garage / Hall of Armor
     - `starkmansion_bathroom` (`.ymap` + `.ytyp`) — bathroom interior
     - `starkmansion_exterior_pool` (`.ymap` + `.ytyp`) — exterior pool shell & water
   - Each `.ytyp` defines rooms, portals, and entity placements referencing both `interiors/starkmansion.rpf` shell `.ydr`s and `props/stark_props.rpf` furniture/props, textured via `starkmansion_interior.ytd` and prop `.ytd`s.
3. **External Base-Game (GTA V) Dependencies**:
   - Some `.ymap` or MLO `.ytyp` entity lists may reference vanilla GTA V props (e.g., palms/foliage, generic props, or base-game shared textures). These will be enumerated automatically once `.ymap` and `.ytyp` binaries are parsed in Milestone 2; any missing vanilla GTA V props will be logged in `missing_assets.md` and replaced with clean, licensed web-ready equivalents.
   - `hei_ch1_03_critical_0.ymap` in `overlay_metadata.rpf` patches the vanilla GTA V Pacific Bluffs cliff tile (`ch1_03`) so the mansion island blends into the GTA V coastline. Because we do not own/include GTA V base game files in this workspace, the surrounding Malibu coastline beyond `starkmansion_island_01..09.ydr` (ocean, distant cliffs, beach, sky) will be built cleanly for the browser scene.

## 2. Installed Local Toolchain Audit

| Tool | Status | Version / Path | Role in Pipeline |
|---|---|---|---|
| **Blender** | Installed | `4.2.16 LTS` (`C:\Program Files\Blender Foundation\Blender 4.2\blender.exe`) | Mesh cleanup, PBR material setup, LODs, GLB export (`io_scene_gltf2`) |
| **Python** | Installed | `3.13.13` (`numpy`, `PIL/Pillow`, `scipy`, `zlib`, `struct`) | RPF7 extraction, RSC7 binary parsing (`YDR`/`YTD`/`YMAP`/`YTYP`/`YBN`), DDS->PNG conversion |
| **Node.js / npm** | Installed | `Node v24.11.0`, `npm` | Next.js / React Three Fiber / Three.js / Rapier browser app |
| **WinRAR / UnRAR** | Installed | `C:\Program Files\WinRAR\UnRAR.exe` | RAR verification & extraction |
| **Git** | Installed | `C:\Program Files\Git\cmd\git.exe` | Version control |
| **CodeWalker** | Not installed | — | Optional external GTA V XML exporter (requires .NET Desktop Runtime + GTA V install) |
| **OpenIV** | Not installed | — | Optional manual RPF/OIV tool |
| **Sollumz (Blender addon)** | Not installed | — | Optional CodeWalker XML importer for Blender |
| **.NET SDK** | Not installed | Runtime stub only | Not required if using our direct Python RSC7 -> Blender pipeline |

## 3. Credits, Permissions & Redistribution Notes (Rule 15)

From `READ ME.txt`, the original GTA V mod credits:
- **JDeezNutz**
- **Dekurwinator**
- **meimeiriver**
- **Raymax**
- **Rechkunov**

**Important Legal / Redistribution Notice:**
- `READ ME.txt` does **not** include an open-source or redistribution license.
- The mod also includes third-party GTA V script binaries (`HeapAdjuster.asi`, `PackfileLimitAdjuster.asi`, `Sesame.asi`, `SoundEmitter.asi`, `irrKlang.dll`) and MCU-themed audio/props (`SoundEmitter/*.wav`, Iron Man suits, etc.).
- **Action:** All work in this repository is strictly for local reverse-engineering, technical reconstruction, and private development/testing. Before any public hosting or redistribution of converted assets or audio, explicit permission from the original mod creators and compliance with applicable IP/copyright rights must be obtained.
