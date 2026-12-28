# Star Mansion 2.0.1a — Source Structure Report

## 1. Original Archive Details

- **Filename:** `d5d1bc-Star Mansion v2.rar`
- **Original Location:** `c:\Users\Gauransh Bhatia\stark mansion\d5d1bc-Star Mansion v2.rar`
- **Preserved Copy:** `assets/source/star-mansion-2.0.1a/original/d5d1bc-Star Mansion v2.rar`
- **Format:** RAR archive (verified intact with `UnRAR.exe t`, `All OK`)
- **Size:** 244,040,537 bytes (232.74 MB)
- **Nested Archives:** 1 root GTA V RPF7 (`Starmansion/dlc.rpf`, 248.48 MB) containing 9 nested RPF7 archives (all unencrypted `OPEN`).

## 2. Top-Level RAR Directory Tree

```text
d5d1bc-Star Mansion v2.rar
├── READ ME.txt                          (Credits: JDeezNutz, Dekurwinator, meimeiriver, Raymax, Rechkunov)
├── Starmansion/
│   └── dlc.rpf                          (248.48 MB, RPF7 OPEN — contains all 3D, texture, map, collision assets)
└── GTA V Directory/                     (Single-player GTA V runtime plugins & JARVIS audio — NOT executed)
    ├── HeapAdjuster.asi / .ini
    ├── PackfileLimitAdjuster.asi / .ini
    ├── Sesame.asi                       (Door script plugin for GTA V)
    ├── SoundEmitter.asi / .ini          (Contains JARVIS speaker world coordinates)
    ├── irrKlang.dll
    ├── Scripts/StarMansion/
    │   ├── StarMansion.dll
    │   └── Garage/225514697/vehicle_0..5.cfg
    └── SoundEmitter/
        ├── 19x *.wav                    (JARVIS voice lines: welcomehome.wav, whichsuit.wav, etc.)
        └── anyhelp.sfk
```

## 3. Unpacked `dlc.rpf` Hierarchy (`assets/source/star-mansion-2.0.1a/extracted/dlc_unpacked/`)

```text
dlc.rpf (OPEN)
├── content.xml                          (DLC mount manifest & changesets)
├── setup2.xml                           (DLC pack metadata, timestamp 06/01/2022)
└── x64/
    ├── audio/
    │   ├── config/
    │   │   ├── starkmansion_interior1_game.dat151.nametable
    │   │   ├── starkmansion_interior1_game.dat151.rel
    │   │   └── starkmansion_interior1_mix.dat15.rel
    │   └── occlusion.rpf (OPEN)         (2 .ymt audio occlusion files)
    └── levels/gta5/
        ├── navmeshes.rpf (OPEN)         (0 resource entries / empty or nav data)
        ├── paths.rpf (OPEN)             (0 resource entries / empty or path data)
        ├── overlay_metadata.rpf (OPEN)  (3 .gfx, 1 .ydd, 1 .ymap, 3 .ytd — minimap & base map override)
        ├── interiors/
        │   ├── starkmansion.rpf (OPEN)            (10 interior shell .ydr + starkmansion_interior.ytd)
        │   └── starkmansion_placement.rpf (OPEN)  (5 .ybn, 4 .ymap, 4 .ytyp, 1 _manifest.ymf)
        ├── props/
        │   └── stark_props.rpf (OPEN)             (321 prop .ydr, 3 .ytd, 1 .ytyp, 1 .ycd)
        └── starkmansion/
            ├── stark_exterior.rpf (OPEN)          (30 exterior/island .ydr, 2 .ydd, 6 .ytd)
            └── stark_metadata.rpf (OPEN)          (4 .ybn, 13 .ymap, 4 .ytyp, 1 _manifest.ymf)
```
