# STARKVERSE — Known Issues & Limitations

1. **Vanilla GTA V Base-Game Prop Hashes Excluded:**
   - `starkmansion_exterior_02_critical.ymap` and the MLO `.ytyp` files contain references to ~70 vanilla GTA V base-game foliage/small-prop hashes not bundled inside `d5d1bc-Star Mansion v2.rar`. Per Critical Project Rules, no copyrighted base-game GTA V archives were accessed and no fake placeholder blocks were substituted; all **320 placed custom mod `.ydr` models (`588` instances)** are rendered.
2. **6 Shared Base-Game Texture Names in Interior Shell:**
   - `starkmansion_interior_shell.ydr` references 6 generic GTA V shared texture names (`grey`, `grey_2`, `ld_cncrt_vrt`, `metalscr`, `tilenice`, `white`) not stored inside the mod's `.ytd` dictionaries. Our Blender PBR builder assigns physically plausible matte concrete, brushed metal, and polished tile `Principled BSDF` fallback parameters to those 6 materials.
3. **Garage Vehicles:**
   - `GTA V Directory/Scripts/StarMansion/Garage/225514697/vehicle_0..5.cfg` contains GTA V vehicle spawn configurations rather than 3D vehicle geometry. The underground garage bays are fully navigable and include an interactive Vehicle Engineering Bay telemetry station.
4. **Temporary Third-Person Explorer Avatar:**
   - Because the mod contains no character `.ydd`/`.ydr` ped model, `StarkAvatar.tsx` provides a clean articulated procedural humanoid avatar (per Phase Four guidelines) until a final rigged character mesh is supplied.
5. **Redistribution & IP Permissions (Rule 15):**
   - `READ ME.txt` credits *JDeezNutz, Dekurwinator, meimeiriver, Raymax, Rechkunov* without an open redistribution license, and bundled audio/props reference Marvel/MCU IP. Keep this build strictly local/private unless formal creator and IP permissions are obtained.
